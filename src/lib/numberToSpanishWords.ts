const UNIDADES = [
  '',
  'UN',
  'DOS',
  'TRES',
  'CUATRO',
  'CINCO',
  'SEIS',
  'SIETE',
  'OCHO',
  'NUEVE',
];

const ESPECIALES = [
  'DIEZ',
  'ONCE',
  'DOCE',
  'TRECE',
  'CATORCE',
  'QUINCE',
  'DIECISÉIS',
  'DIECISIETE',
  'DIECIOCHO',
  'DIECINUEVE',
];

const VEINTIS = [
  'VEINTE',
  'VEINTIÚN',
  'VEINTIDÓS',
  'VEINTITRÉS',
  'VEINTICUATRO',
  'VEINTICINCO',
  'VEINTISÉIS',
  'VEINTISIETE',
  'VEINTIOCHO',
  'VEINTINUEVE',
];

const DECENAS = [
  '',
  '',
  'VEINTE',
  'TREINTA',
  'CUARENTA',
  'CINCUENTA',
  'SESENTA',
  'SETENTA',
  'OCHENTA',
  'NOVENTA',
];

const CENTENAS = [
  '',
  'CIENTO',
  'DOSCIENTOS',
  'TRESCIENTOS',
  'CUATROCIENTOS',
  'QUINIENTOS',
  'SEISCIENTOS',
  'SETECIENTOS',
  'OCHOCIENTOS',
  'NOVECIENTOS',
];

function convertirGrupo(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'CIEN';

  const c = Math.floor(n / 100);
  const resto = n % 100;
  let salida = CENTENAS[c] ? CENTENAS[c] + (resto > 0 ? ' ' : '') : '';

  if (resto === 0) return salida.trim();
  if (resto < 10) {
    salida += UNIDADES[resto];
  } else if (resto < 20) {
    salida += ESPECIALES[resto - 10];
  } else if (resto < 30) {
    salida += VEINTIS[resto - 20];
  } else {
    const d = Math.floor(resto / 10);
    const u = resto % 10;
    salida += DECENAS[d] + (u > 0 ? ' Y ' + UNIDADES[u] : '');
  }

  return salida.trim();
}

export function numberToSpanishWords(num: number): string {
  const entero = Math.floor(Math.abs(num));
  if (entero === 0) return 'CERO';
  if (entero === 1) return 'UNO';

  const millones = Math.floor(entero / 1_000_000);
  const miles = Math.floor((entero % 1_000_000) / 1000);
  const resto = entero % 1000;

  const partes: string[] = [];

  if (millones > 0) {
    partes.push(
      millones === 1
        ? 'UN MILLÓN'
        : `${convertirGrupo(millones)} MILLONES`
    );
  }

  if (miles > 0) {
    partes.push(miles === 1 ? 'MIL' : `${convertirGrupo(miles)} MIL`);
  }

  if (resto > 0) {
    partes.push(convertirGrupo(resto));
  }

  return partes.join(' ').trim();
}

export function formatUSDNumber(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const [intPart, decPart] = safe.toFixed(2).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formattedInt},${decPart}`;
}

export function amountToSpanishUSD(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const entero = Math.floor(safe);
  const centavos = Math.round((safe - entero) * 100);
  const words = entero === 1 ? 'UN' : numberToSpanishWords(entero);
  const centStr = String(centavos).padStart(2, '0');
  const plural = entero === 1 ? 'DÓLAR' : 'DÓLARES';
  return `${words} ${plural} DE LOS ESTADOS UNIDOS DE NORTEAMÉRICA con ${centStr}/100 CÉNTIMOS (USD$. ${formatUSDNumber(safe)})`;
}

export function formatAreaNumber(area: number): string {
  const safe = Number.isFinite(area) ? area : 0;
  const [intPart, decPart] = safe.toFixed(2).split('.');
  return `${intPart},${decPart}`;
}

export function areaToSpanishWords(area: number, unitLabel = 'MTS2'): string {
  const safe = Number.isFinite(area) ? Math.max(0, area) : 0;
  const entero = Math.floor(safe);
  const decimales = Math.round((safe - entero) * 100);
  const enteroWords = entero === 1 ? 'UN' : numberToSpanishWords(entero);
  const metroWord = entero === 1 ? 'METRO CUADRADO' : 'METROS CUADRADOS';

  if (decimales === 0) {
    return `${enteroWords} ${metroWord} (${formatAreaNumber(safe)} ${unitLabel})`;
  }

  const decWords = numberToSpanishWords(decimales);
  const decUnit =
    decimales === 1 ? 'CENTÍMETRO CUADRADO' : 'CENTÍMETROS CUADRADOS';
  return `${enteroWords} ${metroWord} CON ${decWords} ${decUnit} (${formatAreaNumber(safe)} ${unitLabel})`;
}

export function percentageToSpanishWords(pct: number): string {
  const safe = Number.isFinite(pct) ? Math.max(0, pct) : 0;
  const entero = Math.floor(safe);
  const centesimas = Math.round((safe - entero) * 100);
  const enteroWords = numberToSpanishWords(entero).toLowerCase();
  const formatted = formatAreaNumber(safe);

  if (centesimas === 0) {
    return `${enteroWords} por ciento (${formatted}%)`;
  }
  const centWords = numberToSpanishWords(centesimas).toLowerCase();
  return `${enteroWords} enteros con ${centWords} centésimas por ciento (${formatted}%)`;
}

export function daysToSpanishWords(days: number): string {
  const safe = Math.max(0, Math.floor(days));
  const words = numberToSpanishWords(safe).toLowerCase();
  const padded = safe < 10 ? `0${safe}` : `${safe}`;
  return `${words} (${padded})`;
}
