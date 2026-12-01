import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin } from "@/lib/supabase";

const SESSION_COOKIE = "50c_session";
const BUCKET = "property-photos";

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const sessionEmail = cookieStore
      .get(SESSION_COOKIE)
      ?.value?.trim()
      .toLowerCase();

    if (!sessionEmail) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }

    const formData = await req.formData();
    const files = formData.getAll("files") as File[];

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: "No se recibieron imágenes." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // Ensure public bucket exists
    const { data: buckets } = await supabase.storage.listBuckets();
    const exists = (buckets || []).some((b) => b.name === BUCKET);
    if (!exists) {
      await supabase.storage.createBucket(BUCKET, { public: true });
    }

    const uploadedUrls: string[] = [];

    for (const file of files) {
      if (!(file instanceof File)) continue;
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const safeFolder = sessionEmail.replace(/[^a-z0-9]/g, "_");
      const filePath = `${safeFolder}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const arrayBuffer = await file.arrayBuffer();
      const { error: uploadErr } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, arrayBuffer, {
          contentType: file.type || "image/jpeg",
          upsert: false,
        });

      if (uploadErr) {
        return NextResponse.json(
          { error: "Error subiendo imagen.", details: uploadErr.message },
          { status: 500 }
        );
      }

      const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
      if (pub?.publicUrl) {
        uploadedUrls.push(pub.publicUrl);
      }
    }

    return NextResponse.json({ urls: uploadedUrls });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Error procesando las imágenes.",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
