"""
Sube las fotos reales desde el ZIP al bucket público 'property-photos' de Supabase Storage
y actualiza la columna JSONB `photos` de cada propiedad en `public.properties`.

Es 100% idempotente:
  - Si una propiedad ya tiene fotos cargadas en `public.properties`, la omite (usa --force para re-subir).
  - Si un archivo ya existe en Storage (HTTP 409 / Duplicate), lo omite sin error.

Uso:
  python scripts/upload-photos-supabase.py "D:\Descargas sin organizar\CAPTACIONES ASESORES 50CINCUENTA-20261125T112925Z-1-001.zip"
"""
import concurrent.futures, json, mimetypes, os, sys, urllib.error, urllib.parse, urllib.request, zipfile

sys.stdout.reconfigure(encoding="utf-8")

BUCKET = "property-photos"
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DATA_PATH = os.path.join(ROOT, "scripts", "data", "captaciones_50cincuenta.json")


def load_env():
    env_path = os.path.join(ROOT, ".env.local")
    if os.path.exists(env_path):
        with open(env_path, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def api_request(url, method="GET", headers=None, data=None):
    req = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
    except Exception as e:
        return 0, str(e).encode("utf-8")


def main():
    if len(sys.argv) < 2:
        print("Uso: python scripts/upload-photos-supabase.py <ruta_al_zip> [--force]")
        sys.exit(1)

    zip_path = sys.argv[1]
    force = "--force" in sys.argv[2:]
    load_env()

    base_url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "").rstrip("/")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not base_url or not service_key:
        print("Error: faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local")
        sys.exit(1)

    auth_headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
    }

    # 1. Asegurar bucket público
    status, body = api_request(
        f"{base_url}/storage/v1/bucket",
        method="POST",
        headers={**auth_headers, "Content-Type": "application/json"},
        data=json.dumps({"id": BUCKET, "name": BUCKET, "public": True}).encode("utf-8"),
    )
    if status in (200, 201):
        print(f"[storage] Bucket '{BUCKET}' creado (público).", flush=True)
    elif status in (400, 409):
        print(f"[storage] Bucket '{BUCKET}' ya existe.", flush=True)
    else:
        print(f"[storage] Aviso al verificar bucket: HTTP {status} {body.decode('utf-8', 'ignore')[:200]}", flush=True)

    with open(DATA_PATH, encoding="utf-8") as f:
        records = json.load(f)

    # 2. Consultar qué propiedades ya tienen fotos en DB
    existing_photos = {}
    st, body = api_request(
        f"{base_url}/rest/v1/properties?select=id,photos&limit=500",
        headers=auth_headers,
    )
    if st == 200:
        for row in json.loads(body.decode("utf-8")):
            existing_photos[row["id"]] = row.get("photos") or []

    uploaded_count = 0
    reused_count = 0
    failed_count = 0
    skipped_props = 0
    patched_props = 0

    def upload_one(item):
        storage_path, caption, raw_bytes = item
        mime, _ = mimetypes.guess_type(storage_path)
        mime = mime or "image/jpeg"
        upload_url = f"{base_url}/storage/v1/object/{BUCKET}/{urllib.parse.quote(storage_path)}"
        st_up, err_body = api_request(
            upload_url,
            method="POST",
            headers={
                **auth_headers,
                "Content-Type": mime,
                "x-upsert": "true" if force else "false",
            },
            data=raw_bytes,
        )
        public_url = f"{base_url}/storage/v1/object/public/{BUCKET}/{storage_path}"
        return st_up, storage_path, caption, public_url, err_body

    with zipfile.ZipFile(zip_path, "r") as z:
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            for idx, r in enumerate(records, 1):
                pid = r["id"]
                if not force and len(existing_photos.get(pid, [])) > 0:
                    skipped_props += 1
                    continue

                # Leer bytes desde ZIP en el hilo principal (ZipFile no es thread-safe)
                tasks = []
                for pm in r.get("photos_meta", []):
                    raw_bytes = z.read(pm["zip_entry"])
                    tasks.append((pm["storage_path"], pm["caption"], raw_bytes))

                photos_payload = []
                for st_up, storage_path, caption, public_url, err_body in pool.map(upload_one, tasks):
                    if st_up in (200, 201):
                        uploaded_count += 1
                        photos_payload.append({"url": public_url, "caption": caption})
                    elif st_up in (400, 409) and b"already exists" in err_body.lower() or st_up == 409:
                        reused_count += 1
                        photos_payload.append({"url": public_url, "caption": caption})
                    else:
                        failed_count += 1
                        print(f"  [warn] Falló {storage_path}: HTTP {st_up} {err_body.decode('utf-8', 'ignore')[:120]}", flush=True)

                if photos_payload:
                    patch_url = f"{base_url}/rest/v1/properties?id=eq.{urllib.parse.quote(pid)}"
                    st_p, _ = api_request(
                        patch_url,
                        method="PATCH",
                        headers={**auth_headers, "Content-Type": "application/json", "Prefer": "return=minimal"},
                        data=json.dumps({"photos": photos_payload}, ensure_ascii=False).encode("utf-8"),
                    )
                    if st_p in (200, 204):
                        patched_props += 1
                    if idx % 10 == 0 or idx == len(records):
                        print(f"[{idx}/{len(records)}] {pid} ({r['title']}): {len(photos_payload)} fotos -> HTTP {st_p}", flush=True)

    print(
        f"\n✅ Terminado. Propiedades actualizadas: {patched_props} | Omitidas (ya tenían fotos): {skipped_props} | "
        f"Fotos nuevas subidas: {uploaded_count} | Ya existentes en Storage: {reused_count} | Fallidas: {failed_count}",
        flush=True,
    )


if __name__ == "__main__":
    main()
