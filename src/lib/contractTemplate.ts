import {
  AIPatchOperation,
  ContractBlock,
  ContractFormData,
  ContractParty,
  PaymentInstallment,
  PaymentSplit,
} from '@/types/contract';
import {
  amountToSpanishUSD,
  areaToSpanishWords,
  daysToSpanishWords,
  formatUSDNumber,
  numberToSpanishWords,
  percentageToSpanishWords,
} from './numberToSpanishWords';
import { PROPERTY_RULES, recalculateFinancials } from './propertyRules';

export const DEFAULT_BUYER: ContractParty = {
  id: 'buyer_1',
  personaTipo: 'natural',
  genero: 'femenino',
  nombre: '',
  nacionalidad: 'venezolana',
  cedulaTipo: 'V-',
  cedulaNumero: '',
  razonSocial: '',
  rifTipo: 'J-',
  rifNumero: '',
  registroMercantil: '',
  repGenero: 'masculino',
  repNombre: '',
  repCargo: 'Director General',
  repNacionalidad: 'venezolano',
  repCedulaTipo: 'V-',
  repCedulaNumero: '',
};

export const DEFAULT_SELLER: ContractParty = {
  id: 'seller_1',
  personaTipo: 'natural',
  genero: 'masculino',
  nombre: '',
  nacionalidad: 'venezolano',
  cedulaTipo: 'V-',
  cedulaNumero: '',
  razonSocial: '',
  rifTipo: 'J-',
  rifNumero: '',
  registroMercantil: '',
  repGenero: 'masculino',
  repNombre: '',
  repCargo: 'Director General',
  repNacionalidad: 'venezolano',
  repCedulaTipo: 'V-',
  repCedulaNumero: '',
};

export const ADMIN_COMPANY_DEFAULTS = {
  companiaNombre: '50CINCUENTA NEGOCIOS INMOBILIARIOS, C.A.',
  companiaRif: 'J 500673167',
  companiaNombreComercial: '50Cincuenta Negocios Inmobiliarios',
  companiaRepresentante: 'ANA VICTORIA LAREZ',
  companiaRepresentanteCedula: 'V-18.401.218',
};

const BASE_DEFAULT_DATA: ContractFormData = {
  companiaNombre: '',
  companiaRif: '',
  companiaNombreComercial: '',
  companiaRepresentante: '',
  companiaRepresentanteCedula: '',

  compradores: [DEFAULT_BUYER],
  vendedores: [DEFAULT_SELLER],

  inmuebleTipo: 'Town House',
  inmuebleUnidadNumero: '',
  inmuebleTipoModelo: '',
  inmueblePisoNivel: '',
  inmuebleConjunto: '',
  inmuebleDireccion: '',
  inmuebleCatastro: '',
  terrenoUso: 'residencial',

  superficieParcela: 0,
  areaTechadaTotal: 0,
  areaExteriorPatio: 0,
  tieneEstacionamiento: false,
  areaEstacionamiento: 0,
  puestosEstacionamiento: 1,
  areaUbicacionParcela: 0,
  numeroPlantas: 2,

  linderoNorte: '',
  linderoSur: '',
  linderoEste: '',
  linderoOeste: '',

  plantaBajaTotal: 0,
  plantaBajaTechada: 0,
  plantaBajaAmbientes: '',
  plantaBajaExterior: 0,
  plantaAltaTechada: 0,
  plantaAltaAmbientes: '',
  ambientesGenerales: '',

  tieneCondominio: false,
  porcentajeCondominio: 0,
  registroOficinaTerreno: '',
  registroFechaTerreno: '',
  registroNumeroTerreno: '',
  registroFoliosTerreno: '',
  registroProtocoloTerreno: '',
  registroTomoTerreno: '',
  registroTrimestreTerreno: '',
  registroAnioTerreno: '',

  incluyeRegistroConstruccion: false,
  registroOficinaConstruccion: '',
  registroFechaConstruccion: '',
  registroNumeroConstruccion: '',
  registroAsientoConstruccion: '',
  registroMatriculaConstruccion: '',
  registroAnioFolioConstruccion: '',

  precioTotal: 0,
  reservaModo: 'porcentaje',
  porcentajeReserva: 10,
  montoReserva: 0,
  metodoPagoReserva: 'Efectivo USD',
  reservaSplits: [],
  cuentaZelleVendedor: '',

  comisionModo: 'porcentaje',
  porcentajeComision: 5,
  montoComisionTotal: 0,
  montoReservaVendedor: 0,
  montoReservaCompania: 0,

  tieneCoCorredor: false,
  coCorredorNombre: '',
  coCorredorCedulaTipo: 'V-',
  coCorredorCedulaNumero: '',
  coCorredorEmpresa: '',

  montoRestante: 0,
  usarCuotas: false,
  saldoPlazoTipo: 'dias',
  saldoPlazoDias: 30,
  saldoFechaEspecifica: '',
  saldoUnicoMetodo: 'Efectivo USD',
  saldoUnicoZelleCuenta: '',
  saldoUnicoSplits: [],
  incluirCuentaBancaria: false,
  bancoNombre: '',
  bancoDireccion: '',
  bancoNumeroCuenta: '',
  bancoTitular: '',
  bancoAba: '',
  bancoSwift: '',
  cronogramaPagos: [],

  diasVigencia: 30,
  diasProrroga: 15,

  penalidadCompradorVendedor: 0,
  penalidadCompradorCompania: 0,
  penalidadVendedorPorcentajeExtra: 100,
  penalidadVendedorComprador: 0,
  penalidadVendedorCompania: 0,
  penalidadVendedorPlazoDias: 10,

  ciudadFirma: '',
  diaFirma: 1,
  mesFirma: 'diciembre',
  anioFirma: 2026,
  numeroEjemplares: 3,
};

export const DEFAULT_CONTRACT_DATA: ContractFormData =
  recalculateFinancials(BASE_DEFAULT_DATA);

export function getInitialContractData(isAdmin: boolean): ContractFormData {
  return recalculateFinancials({
    ...BASE_DEFAULT_DATA,
    ...(isAdmin ? ADMIN_COMPANY_DEFAULTS : {}),
  });
}

function orBlank(val: string | undefined, fallback = '________________'): string {
  const trimmed = (val || '').trim();
  return trimmed ? esc(trimmed) : fallback;
}

function esc(value: string): string {
  return (value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatSinglePartyHtml(party: ContractParty): string {
  if (party.personaTipo === 'juridica') {
    const rif = `${party.rifTipo}${party.rifNumero || 'XX.XXX.XXX-X'}`;
    const repCedula = `${party.repCedulaTipo}${party.repCedulaNumero || 'XX.XXX.XXX'}`;
    const repTitle =
      party.repGenero === 'femenino' ? 'la ciudadana' : 'el ciudadano';
    const regInfo = party.registroMercantil?.trim()
      ? `, ${esc(party.registroMercantil.trim())}`
      : '';
    return `la sociedad mercantil <strong>${esc(party.razonSocial || 'RAZÓN SOCIAL')}</strong>, inscrita en el Registro de Información Fiscal (R.I.F.) bajo el Nro. <strong>${esc(rif)}</strong>${regInfo}, representada en este acto por su ${esc(party.repCargo || 'Representante Legal')}, ${repTitle} <strong>${esc(party.repNombre || 'REPRESENTANTE LEGAL')}</strong>, ${esc(party.repNacionalidad)}, mayor de edad, titular de la cédula de identidad Nro. <strong>${esc(repCedula)}</strong>`;
  }

  const cedula = `${party.cedulaTipo}${party.cedulaNumero || 'XX.XXX.XXX'}`;
  const ciudadano = party.genero === 'femenino' ? 'la ciudadana' : 'el ciudadano';
  return `${ciudadano} <strong>${esc(party.nombre || 'NOMBRE COMPLETO')}</strong>, ${esc(party.nacionalidad)}, mayor de edad, titular de la cédula de identidad Nro. <strong>${esc(cedula)}</strong>`;
}

function joinListWithY(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} y ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}

interface RoleGrammar {
  label: string; // ej. LA OFERENTE COMPRADORA / LOS OFERENTES COMPRADORES
  shortSignLabel: string; // ej. LA COMPRADORA. / LOS COMPRADORES.
  isPlural: boolean;
  pronoun: string; // esta / este / estos
  relativePronoun: string; // Quien / Quienes
}

function getBuyerGrammar(parties: ContractParty[]): RoleGrammar {
  if (parties.length > 1) {
    return {
      label: 'LOS OFERENTES COMPRADORES',
      shortSignLabel: 'COMPRADOR(A)',
      isPlural: true,
      pronoun: 'estos',
      relativePronoun: 'Quienes',
    };
  }
  const p = parties[0];
  if (p?.personaTipo === 'natural' && p.genero === 'masculino') {
    return {
      label: 'EL OFERENTE COMPRADOR',
      shortSignLabel: 'EL COMPRADOR.',
      isPlural: false,
      pronoun: 'este',
      relativePronoun: 'Quien',
    };
  }
  return {
    label: 'LA OFERENTE COMPRADORA',
    shortSignLabel: 'LA COMPRADORA.',
    isPlural: false,
    pronoun: 'esta',
    relativePronoun: 'Quien',
  };
}

function getSellerGrammar(parties: ContractParty[]): RoleGrammar {
  if (parties.length > 1) {
    return {
      label: 'LOS OFERENTES VENDEDORES',
      shortSignLabel: 'VENDEDOR(A)',
      isPlural: true,
      pronoun: 'estos',
      relativePronoun: 'Quienes',
    };
  }
  const p = parties[0];
  if (p?.personaTipo === 'juridica' || (p?.personaTipo === 'natural' && p.genero === 'femenino')) {
    return {
      label: 'LA OFERENTE VENDEDORA',
      shortSignLabel: 'LA VENDEDORA.',
      isPlural: false,
      pronoun: 'esta',
      relativePronoun: 'Quien',
    };
  }
  return {
    label: 'EL OFERENTE VENDEDOR',
    shortSignLabel: 'EL VENDEDOR.',
    isPlural: false,
    pronoun: 'este',
    relativePronoun: 'Quien',
  };
}

function formatSingleMethodPhrase(
  metodo: string,
  zelleCuenta?: string
): string {
  if (metodo === 'vía Zelle') {
    return zelleCuenta?.trim()
      ? `vía Zelle a la cuenta: ${esc(zelleCuenta.trim())}`
      : 'vía Zelle';
  }
  if (metodo === 'Efectivo USD') {
    return 'en efectivo en Dólares de los Estados Unidos de Norteamérica';
  }
  if (metodo === 'Transferencia Bancaria' || metodo === 'Transferencia') {
    return 'mediante transferencia bancaria';
  }
  if (metodo === 'Depósito Bancario') {
    return 'mediante depósito bancario';
  }
  return esc(metodo);
}

function formatSplitsText(splits: PaymentSplit[]): string {
  const parts = splits.map((s) => {
    const methodDesc = formatSingleMethodPhrase(s.metodo, s.detalle);
    return `la cantidad de <strong>${amountToSpanishUSD(s.monto)}</strong> ${methodDesc}`;
  });
  return `mediante pago mixto discriminado de la siguiente manera: ${joinListWithY(parts)}`;
}

function formatIsoDateToSpanish(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return isoDate || 'la fecha acordada';
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const meses = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ];
  const mesNombre = meses[(m || 1) - 1] || 'enero';
  const diaStr = d < 10 ? `0${d}` : `${d}`;
  return `${diaStr} de ${mesNombre} de ${y}`;
}

function formatInstallmentHtml(cuota: PaymentInstallment): string {
  if (cuota.metodo === 'Pago Mixto' && cuota.splits && cuota.splits.length > 0) {
    const splitParts = cuota.splits.map((s) => {
      const m =
        s.metodo === 'vía Zelle'
          ? `vía Zelle${s.detalle?.trim() ? ` (${esc(s.detalle.trim())})` : ''}`
          : s.metodo === 'Efectivo USD'
          ? 'en Efectivo USD'
          : esc(s.metodo);
      return `<strong>(USD$. ${formatUSDNumber(s.monto)})</strong> ${m}`;
    });
    return `${esc(cuota.fecha)}, la cantidad total de <strong>(USD$. ${formatUSDNumber(cuota.monto)})</strong> mediante pago mixto: ${joinListWithY(splitParts)}`;
  }

  const methodDesc =
    cuota.metodo === 'vía Zelle'
      ? `vía Zelle${cuota.zelleCuenta?.trim() ? ` a la cuenta ${esc(cuota.zelleCuenta.trim())}` : ''}`
      : cuota.metodo === 'Efectivo USD'
      ? 'en Efectivo USD'
      : esc(cuota.metodo);

  return `${esc(cuota.fecha)}, la cantidad de <strong>(USD$. ${formatUSDNumber(cuota.monto)})</strong> (${methodDesc})`;
}

export function buildContractBlocks(data: ContractFormData): ContractBlock[] {
  const buyers = data.compradores.length > 0 ? data.compradores : [DEFAULT_BUYER];
  const sellers = data.vendedores.length > 0 ? data.vendedores : [DEFAULT_SELLER];

  const buyerG = getBuyerGrammar(buyers);
  const sellerG = getSellerGrammar(sellers);
  const rules = PROPERTY_RULES[data.inmuebleTipo];

  const buyersListHtml = joinListWithY(buyers.map(formatSinglePartyHtml));
  const sellersListHtml = joinListWithY(sellers.map(formatSinglePartyHtml));

  const buyerIntroSuffix = buyerG.isPlural
    ? `Quienes en lo sucesivo y a los efectos del presente contrato actuarán de manera conjunta y se denominarán <strong>“${buyerG.label}”</strong>`
    : `${buyerG.relativePronoun} en lo sucesivo y a los efectos del presente contrato se denominará <strong>“${buyerG.label}”</strong>`;

  const sellerIntroSuffix = sellerG.isPlural
    ? `Quienes en lo sucesivo y a los efectos de este contrato actuarán de manera conjunta y se denominarán <strong>“${sellerG.label}”</strong>`
    : `${sellerG.relativePronoun} en lo sucesivo y al efecto de este contrato se denomina <strong>“${sellerG.label}”</strong>`;

  // Verbos dinámicos según singular/plural
  const vSeCompromete = sellerG.isPlural ? 'se comprometen' : 'se compromete';
  const cSeCompromete = buyerG.isPlural ? 'se comprometen' : 'se compromete';
  const cEntrega = buyerG.isPlural ? 'entregan' : 'entrega';
  const sAutoriza = sellerG.isPlural ? 'autorizan' : 'autoriza';
  const sPropone = sellerG.isPlural ? 'proponen' : 'propone';
  const cConviene = buyerG.isPlural ? 'convienen' : 'conviene';
  const cHaceOHara = buyerG.isPlural ? 'hacen o harán' : 'hace o hará';
  const sHayaRecibido = sellerG.isPlural ? 'hayan recibido' : 'haya recibido';
  const scDeclaran = 'declaran';

  // Descripción corta inicial del inmueble según tipo
  let inmuebleObjetoHtml = '';
  const conjuntoClause = data.inmuebleConjunto?.trim()
    ? ` que forma parte del <strong>“${esc(data.inmuebleConjunto)}”</strong>,`
    : '';

  if (data.inmuebleTipo === 'Parcela de Terreno') {
    const usoTxt = data.terrenoUso?.trim()
      ? ` de uso ${esc(data.terrenoUso.trim())},`
      : '';
    inmuebleObjetoHtml = `un (1) inmueble constituido por una (01) Parcela de Terreno${usoTxt} distinguida con el N.º ${orBlank(data.inmuebleUnidadNumero)},${conjuntoClause} ubicada en ${orBlank(data.inmuebleDireccion, '[DIRECCIÓN DEL INMUEBLE]')}, inscrita en el Catastro Municipal ${orBlank(data.inmuebleCatastro)}.`;
  } else if (data.inmuebleTipo === 'Apartamento') {
    const pisoTxt = data.inmueblePisoNivel?.trim()
      ? `, ubicado en el ${esc(data.inmueblePisoNivel)}`
      : '';
    inmuebleObjetoHtml = `un (1) inmueble constituido por un Apartamento distinguido con el N.º ${orBlank(data.inmuebleUnidadNumero)}${pisoTxt},${conjuntoClause} ubicado en ${orBlank(data.inmuebleDireccion, '[DIRECCIÓN DEL INMUEBLE]')}, inscrito en el Catastro Municipal ${orBlank(data.inmuebleCatastro)}.`;
  } else if (data.inmuebleTipo === 'Local Comercial') {
    const pisoTxt = data.inmueblePisoNivel?.trim()
      ? `, ubicado en el ${esc(data.inmueblePisoNivel)}`
      : '';
    inmuebleObjetoHtml = `un (1) inmueble constituido por un Local Comercial distinguido con el N.º ${orBlank(data.inmuebleUnidadNumero)}${pisoTxt},${conjuntoClause} ubicado en ${orBlank(data.inmuebleDireccion, '[DIRECCIÓN DEL INMUEBLE]')}, inscrito en el Catastro Municipal ${orBlank(data.inmuebleCatastro)}.`;
  } else {
    // Town House, Casa, Quinta
    const modeloTxt =
      rules.hasModelo && data.inmuebleTipoModelo?.trim()
        ? `, Tipo “${esc(data.inmuebleTipoModelo)}”`
        : '';
    inmuebleObjetoHtml = `un (1) inmueble constituido por una (01) Parcela de Terreno y la edificación tipo ${esc(data.inmuebleTipo)} sobre ella construida, distinguido con el N.º ${orBlank(data.inmuebleUnidadNumero)}${modeloTxt}${conjuntoClause} ubicado en ${orBlank(data.inmuebleDireccion, '[DIRECCIÓN DEL INMUEBLE]')}, inscrito en el Catastro Municipal ${orBlank(data.inmuebleCatastro)}.`;
  }

  // 1. Intro
  const introHtml = `EMPRESA <strong>${esc(data.companiaNombre)}</strong> INSCRITA EN EL REGISTRO DE INFORMACION FISCAL (R.I.F), No. <strong>${esc(data.companiaRif)}</strong>. La cual opera bajo el nombre de <strong>${esc(data.companiaNombreComercial)}</strong>, representada en este acto por su Director General, <strong>${esc(data.companiaRepresentante)}</strong>, Titular de la Cedula Nro. <strong>${esc(data.companiaRepresentanteCedula)}</strong>, quien en lo sucesivo y a los efectos de este contrato se denominará <strong>“LA COMPAÑÍA”</strong>, se encargará de la intermediación y correduría necesaria para la realización de la <strong>OPCIÓN A COMPRA</strong> de la propiedad que se derive de la reserva y condiciones descritas a continuación. Por una parte, ${buyersListHtml}. ${buyerIntroSuffix}, y por la otra parte, ${sellersListHtml}. ${sellerIntroSuffix}; En ese sentido, las partes han convenido en celebrar el presente <span class="underline"><strong>CONTRATO DE RESERVA DE COMPRA</strong></span>, mediante el cual <strong>“${sellerG.label}”</strong> ${vSeCompromete} a vender y <strong>“${buyerG.label}”</strong> ${cSeCompromete} a comprar, ${inmuebleObjetoHtml}`;

  // 2. Superficies (adaptadas al tipo de inmueble)
  const parkingPhrase =
    rules.canHaveEstacionamiento && data.tieneEstacionamiento
      ? `; y ${areaToSpanishWords(data.areaEstacionamiento, 'MTS2')} de estacionamiento que equivale a ${numberToSpanishWords(data.puestosEstacionamiento).toLowerCase()} (${data.puestosEstacionamiento < 10 ? '0' + data.puestosEstacionamiento : data.puestosEstacionamiento}) ${data.puestosEstacionamiento === 1 ? 'puesto' : 'puestos'} en el área destinada para ello`
      : '';

  let superficiesHtml = '';
  if (data.inmuebleTipo === 'Parcela de Terreno') {
    superficiesHtml = `La parcela de terreno consta de una superficie aproximada de ${areaToSpanishWords(data.superficieParcela, 'mts²')}.`;
  } else if (data.inmuebleTipo === 'Apartamento' || data.inmuebleTipo === 'Local Comercial') {
    superficiesHtml = `El referido ${esc(data.inmuebleTipo.toLowerCase())} consta de una superficie aproximada de construcción de ${areaToSpanishWords(data.areaTechadaTotal, 'Mts²')}${parkingPhrase}.`;
  } else {
    superficiesHtml = `La parcela de terreno consta de una superficie aproximada de ${areaToSpanishWords(data.superficieParcela, 'mts²')}, discriminados en ${areaToSpanishWords(data.areaTechadaTotal, 'Mts²')} de áreas techadas, ${areaToSpanishWords(data.areaExteriorPatio, 'Mts²')} de áreas exteriores de uso exclusivo y corresponden a un patio posterior${parkingPhrase}.`;
  }

  // 3. Linderos, distribución (si aplica), condominio (si aplica) y registro
  let distribucionHtml = '';
  if (rules.hasPlantas) {
    if (data.numeroPlantas <= 1) {
      distribucionHtml = ` El ${esc(data.inmuebleTipo)} está ubicado en un área de la parcela del terreno de aproximadamente ${areaToSpanishWords(data.areaUbicacionParcela, 'Mts2')} y se encuentra conformado por una (01) planta, con la siguiente distribución: <strong>PLANTA ÚNICA:</strong> Consta de una superficie aproximada de ${areaToSpanishWords(data.plantaBajaTotal, 'MTS2')} de los cuales ${areaToSpanishWords(data.plantaBajaTechada, 'MTS2')} SON AREAS TECHADAS INTEGRADAS POR LOS SIGUIENTES AMBIENTES: ${esc(data.plantaBajaAmbientes)}; y ${areaToSpanishWords(data.plantaBajaExterior, 'MTS2')} son áreas exteriores de uso exclusivo.`;
    } else {
      distribucionHtml = ` El ${esc(data.inmuebleTipo)} está ubicado en un área de la parcela del terreno de aproximadamente ${areaToSpanishWords(data.areaUbicacionParcela, 'Mts2')} y se encuentra conformado por ${numberToSpanishWords(data.numeroPlantas).toLowerCase()} (${data.numeroPlantas < 10 ? '0' + data.numeroPlantas : data.numeroPlantas}) plantas, con la siguiente distribución: <strong>PLANTA BAJA:</strong> Consta de una superficie aproximada de ${areaToSpanishWords(data.plantaBajaTotal, 'MTS2')} de los cuales ${areaToSpanishWords(data.plantaBajaTechada, 'MTS2')} SON AREAS TECHADAS INTEGRADAS POR LOS SIGUIENTES AMBIENTES: ${esc(data.plantaBajaAmbientes)}; ${areaToSpanishWords(data.plantaBajaExterior, 'MTS2')} son áreas exteriores de uso exclusivo y corresponden a un patio posterior, y; <strong>PLANTA ALTA:</strong> Consta de un área de construcción de ${areaToSpanishWords(data.plantaAltaTechada, 'MTS2')} correspondientes en su totalidad a áreas techadas, integrada por los siguientes ambientes: ${esc(data.plantaAltaAmbientes)}.`;
    }
  } else if (rules.hasAmbientesGenerales && data.ambientesGenerales?.trim()) {
    distribucionHtml = ` El inmueble se encuentra integrado por los siguientes ambientes: ${esc(data.ambientesGenerales)}.`;
  }
  // Nota: para Parcela de Terreno, distribucionHtml queda vacío porque NO aplica distribución.

  const condominioHtml = data.tieneCondominio
    ? ` Al inmueble descrito con anterioridad le corresponde un porcentaje de Condominio sobre las áreas comunes de ${percentageToSpanishWords(data.porcentajeCondominio)} de conformidad con lo establecido en el Documento de Condominio.`
    : '';

  const construccionText =
    rules.canHaveConstruccionRegistry && data.incluyeRegistroConstruccion
      ? ` y la vivienda unifamiliar por haberla construido a sus propias expensas, según consta de documento debidamente protocolizado ante la ${esc(data.registroOficinaConstruccion)}, en fecha ${esc(data.registroFechaConstruccion)}, quedando inscrito bajo el Número ${esc(data.registroNumeroConstruccion)}, Asiento Registral ${esc(data.registroAsientoConstruccion)} del Inmueble Matriculado con el N.º ${esc(data.registroMatriculaConstruccion)} y correspondiente al libro de Folio Real del año ${esc(data.registroAnioFolioConstruccion)}.`
      : `.`;

  const linderosHtml = `El referido inmueble se encuentra comprendido dentro de los siguientes linderos: <strong>Norte:</strong> ${orBlank(data.linderoNorte)}; <strong>Sur:</strong> ${orBlank(data.linderoSur)}; <strong>Este:</strong> ${orBlank(data.linderoEste)}; y <strong>Oeste:</strong> ${orBlank(data.linderoOeste)}.${distribucionHtml}${condominioHtml} El mismo pertenece según se evidencia en documento debidamente protocolizado ante la ${orBlank(data.registroOficinaTerreno, '[OFICINA DE REGISTRO]')}, en fecha ${orBlank(data.registroFechaTerreno, '[FECHA]')}, el cual quedó inscrito bajo el Número ${orBlank(data.registroNumeroTerreno)}, Folios ${orBlank(data.registroFoliosTerreno)}, del ${orBlank(data.registroProtocoloTerreno, 'Protocolo Primero')}, Tomo ${orBlank(data.registroTomoTerreno)} del ${orBlank(data.registroTrimestreTerreno, '[TRIMESTRE]')} del año ${orBlank(data.registroAnioTerreno, '____')}${construccionText}`;

  // 4. Cláusula PRIMERA (Reserva + método simple o mixto)
  const reservaPagoClause =
    data.metodoPagoReserva === 'Pago Mixto' && data.reservaSplits.length > 0
      ? formatSplitsText(data.reservaSplits)
      : formatSingleMethodPhrase(
          data.metodoPagoReserva,
          data.metodoPagoReserva === 'vía Zelle'
            ? data.cuentaZelleVendedor
            : undefined
        );

  const primeraHtml = `<strong>PRIMERA:</strong> <strong>“${buyerG.label}”</strong> ${cEntrega} en este acto la cantidad de <strong>${amountToSpanishUSD(data.montoReserva)}</strong>, ${reservaPagoClause}, por concepto de <strong>RESERVA</strong>.`;

  // 5. Cláusula SEGUNDA (Distribución e Intermediarios)
  const coCorredorCedula = `${data.coCorredorCedulaTipo}${data.coCorredorCedulaNumero}`;
  const reservaEntregaMetodo =
    data.metodoPagoReserva === 'Pago Mixto'
      ? 'de la misma forma pactada anteriormente'
      : formatSingleMethodPhrase(data.metodoPagoReserva);

  const intermediariosHtml = data.tieneCoCorredor
    ? `que <strong>“${sellerG.label}”</strong> ${sAutoriza} a que sean entregados a los ciudadanos, actuando en este acto como intermediarios <strong>${esc(data.companiaRepresentante)} Y ${esc(data.coCorredorNombre)}</strong>, de nacionalidad venezolanos, mayores de edad, civilmente hábiles, de este domicilio, titulares de las Cédulas de Identidad N° <strong>${esc(data.companiaRepresentanteCedula)}</strong> y N° <strong>${esc(coCorredorCedula)}</strong>, respectivamente, representantes de las empresas <strong>${esc(data.companiaNombreComercial.toUpperCase())}</strong> y <strong>${esc(data.coCorredorEmpresa)}</strong>; cantidad que será entregada ${reservaEntregaMetodo}, a la cuenta o medio dispuesto por <strong>LOS INTERMEDIARIOS</strong>, en calidad de resguardo y honorarios inmobiliarios al momento de la firma del presente contrato, y que será imputada del monto definitivo de la venta.`
    : `que <strong>“${sellerG.label}”</strong> ${sAutoriza} a que sean entregados a <strong>${esc(data.companiaRepresentante)}</strong>, de nacionalidad venezolana, mayor de edad, civilmente hábil, de este domicilio, titular de la Cédula de Identidad N° <strong>${esc(data.companiaRepresentanteCedula)}</strong>, representante de la empresa <strong>${esc(data.companiaNombreComercial.toUpperCase())}</strong>; cantidad que será entregada ${reservaEntregaMetodo}, a la cuenta o medio dispuesto por <strong>LA COMPAÑÍA</strong>, en calidad de resguardo y honorarios inmobiliarios al momento de la firma del presente contrato, y que será imputada del monto definitivo de la venta.`;

  // Destino parte del vendedor (si aplica)
  let vendedorReservaDestino = '';
  if (data.montoReservaVendedor > 0) {
    const medioVendedor =
      data.metodoPagoReserva === 'vía Zelle'
        ? ` Enviados vía Zelle a la cuenta: ${esc(data.cuentaZelleVendedor)}.`
        : data.metodoPagoReserva === 'Pago Mixto'
        ? ' Entregados conforme a la modalidad mixta acordada.'
        : ` Entregados ${formatSingleMethodPhrase(data.metodoPagoReserva)}.`;
    vendedorReservaDestino = `a <strong>“${sellerG.label}”</strong> la Cantidad de <strong>${amountToSpanishUSD(data.montoReservaVendedor)}</strong>.${medioVendedor} y `;
  }

  const excedenteComisionHtml =
    data.montoComisionTotal > data.montoReservaCompania
      ? ` (como abono inicial al total de honorarios del ${numberToSpanishWords(data.porcentajeComision).toLowerCase()} por ciento (${data.porcentajeComision}%) equivalentes a <strong>${amountToSpanishUSD(data.montoComisionTotal)}</strong>, quedando un remanente de <strong>${amountToSpanishUSD(data.montoComisionTotal - data.montoReservaCompania)}</strong> pagadero al momento de la firma definitiva)`
      : '';

  const segundaHtml = `<strong>SEGUNDA:</strong> <strong>“LA COMPAÑÍA”</strong> en su carácter de <strong>AUTORIZADA</strong> declara recibir en nombre de <strong>“${sellerG.label}”</strong>, a su entera y total satisfacción, con la firma del presente documento, la cantidad que corresponde a <strong>${amountToSpanishUSD(data.montoReserva)}</strong>, descritos en la cláusula anterior; los cuales serán imputados al monto total de la compra de los derechos de propiedad del inmueble descrito anteriormente. Y serán distribuidos de la siguiente manera: ${vendedorReservaDestino}a <strong>“LA COMPAÑÍA”</strong> por concepto de Honorarios Profesionales de Correduría y Comisión Inmobiliaria (${data.porcentajeComision}% sobre el precio total de venta), la cantidad de <strong>${amountToSpanishUSD(data.montoReservaCompania)}</strong>${excedenteComisionHtml}, ${intermediariosHtml}`;

  // 6. Cláusula TERCERA A
  const terceraAHtml = `<strong>TERCERA: “${sellerG.label}”</strong> ${sPropone} para la compraventa definitiva del inmueble antes identificado y objeto del presente contrato y así lo ${cConviene} <strong>“${buyerG.label}”</strong> pactando las partes las siguientes condiciones:<br/><span class="inline-block pl-6 mt-1"><strong>A)</strong> El precio total e inalterable del inmueble es la cantidad de <strong>${amountToSpanishUSD(data.precioTotal)}</strong>. <span class="underline">Y que de conformidad con lo que establece el artículo 128 de la Ley del Banco Central de Venezuela, publicada en Gaceta Oficial Extraordinaria Nº6.211, de fecha 30 de diciembre de 2015, la derogatoria de la Ley del Régimen Cambiario según lo establece el Decreto 442.670 publicado en Gaceta Oficial Extraordinaria Nº41.452, de fecha 02 de agosto de 2018, concatenado con el artículo 8 Literal “b”, del Convenio Cambiario Nº1, publicado en Gaceta Oficial Extraordinaria Nº6.405, de fecha 07 de septiembre de 2018, y la sentencia emanada de la Sala de Casación Civil del Tribunal Supremo de Justicia en fecha 29 de mayo de 2021 distinguida con el N°RC 106, inherente al pago de las obligaciones pactadas en moneda extranjera, LAS PARTES convienen que el precio de venta será pagado en DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA, como moneda única y exclusiva de pago, que <strong>“${buyerG.label}”</strong> ${cSeCompromete} a cancelar en su totalidad a <strong>“${sellerG.label}”</strong>.</span></span>`;

  // 7. Cláusula TERCERA B (Cuotas o Pago Único con fecha/días y método simple/mixto)
  const bancoInfoHtml = data.incluirCuentaBancaria
    ? ` Y para las transferencias bancarias a la siguiente cuenta: ${esc(data.bancoNombre)} ${esc(data.bancoDireccion)} NUMERO DE CUENTA: ${esc(data.bancoNumeroCuenta)} ${esc(data.bancoTitular)} aba ${esc(data.bancoAba)} swift: ${esc(data.bancoSwift)}.`
    : '';

  let terceraBHtml = '';
  if (data.usarCuotas) {
    const cuotasText =
      data.cronogramaPagos.length > 0
        ? data.cronogramaPagos
            .map((cuota, idx) => {
              const isLast = idx === data.cronogramaPagos.length - 1;
              const prefix =
                isLast && data.cronogramaPagos.length > 1 ? 'y el ' : '';
              return `${prefix}${formatInstallmentHtml(cuota)}`;
            })
            .join(', ')
        : 'al momento de la protocolización definitiva';

    terceraBHtml = `<span class="inline-block pl-6"><strong>B)</strong> El monto restante es de <strong>${amountToSpanishUSD(data.montoRestante)}</strong>.${bancoInfoHtml} Con montos y fechas que se indican a continuación: ${cuotasText}, para culminar los pagos del monto restante.</span>`;
  } else {
    let plazoPhrase = '';
    if (data.saldoPlazoTipo === 'fecha_especifica') {
      plazoPhrase = `el día <strong>${esc(formatIsoDateToSpanish(data.saldoFechaEspecifica))}</strong>`;
    } else if (data.saldoPlazoTipo === 'protocolizacion') {
      plazoPhrase = 'al momento de la protocolización y firma del documento definitivo de compraventa';
    } else {
      plazoPhrase = `en un plazo máximo de ${daysToSpanishWords(data.saldoPlazoDias)} días continuos contados a partir de la fecha de firma del presente documento`;
    }

    const metodoUnicoPhrase =
      data.saldoUnicoMetodo === 'Pago Mixto' && data.saldoUnicoSplits.length > 0
        ? formatSplitsText(data.saldoUnicoSplits)
        : formatSingleMethodPhrase(
            data.saldoUnicoMetodo,
            data.saldoUnicoMetodo === 'vía Zelle'
              ? data.saldoUnicoZelleCuenta
              : undefined
          );

    terceraBHtml = `<span class="inline-block pl-6"><strong>B)</strong> El monto restante es de <strong>${amountToSpanishUSD(data.montoRestante)}</strong>, el cual será pagado en su totalidad ${plazoPhrase}, ${metodoUnicoPhrase}.${bancoInfoHtml}</span>`;
  }

  // 8. CUARTA
  const cuartaHtml = `<strong>CUARTA: “${buyerG.label}”</strong> ${cSeCompromete} a cancelar los gastos correspondientes a la redacción de los documentos y/o contratos, y los gastos de Notaría y Registro que apliquen.`;

  // 9. QUINTA
  const quintaHtml = `<strong>QUINTA:</strong> Tanto <strong>“${sellerG.label}”</strong> como <strong>“${buyerG.label}”</strong> ${scDeclaran} que el dinero utilizado, tanto para la adquisición original del inmueble objeto de la presente operación; así como, para el pago del precio de venta aquí pactado, provienen de actividades totalmente lícitas.`;

  // 10. SEXTA
  const sextaHtml = `<strong>SEXTA:</strong> El lapso de vigencia de esta opción de compra, es de ${daysToSpanishWords(data.diasVigencia)} días continuos, contados a partir de la fecha de firma de este documento. Esta Oferta, podrá ser prorrogada a petición de una de las partes solo por una vez, por un lapso de ${daysToSpanishWords(data.diasProrroga)} días continuos, contados a partir de la fecha de vencimiento del plazo aquí establecido.`;

  // 11. SEPTIMA
  const septimaDestinos =
    data.penalidadCompradorVendedor > 0
      ? `a <strong>“${sellerG.label}”</strong> la cantidad de <strong>${amountToSpanishUSD(data.penalidadCompradorVendedor)}</strong>. y a <strong>“LA COMPAÑÍA”</strong> la cantidad de <strong>${amountToSpanishUSD(data.penalidadCompradorCompania)}</strong>`
      : `a <strong>“LA COMPAÑÍA”</strong> la cantidad de <strong>${amountToSpanishUSD(data.penalidadCompradorCompania)}</strong>`;

  const septimaHtml = `<strong>SEPTIMA:</strong> El incumplimiento de este <strong>CONTRATO DE RESERVA DE COMPRA</strong>, así como también el lapso establecido para la protocolización y firma del inmueble, tendrá como penalidad por parte de <strong>“${buyerG.label}”</strong> la pérdida total del monto dado en reserva. Serán destinados a las partes afectadas ${septimaDestinos}.`;

  // 12. OCTAVA
  const octavaHtml = `<strong>OCTAVA:</strong> El incumplimiento de este <strong>CONTRATO DE RESERVA DE COMPRA</strong>, así como también el lapso establecido para la protocolización y firma del inmueble, tendrá como penalidad por parte de <strong>“${sellerG.label}”</strong> la devolución del monto de reserva más el ${numberToSpanishWords(data.penalidadVendedorPorcentajeExtra).toLowerCase()} por ciento (${data.penalidadVendedorPorcentajeExtra}%). Que serán destinados a las partes afectadas, a <strong>“${buyerG.label}”</strong> la cantidad de <strong>${amountToSpanishUSD(data.penalidadVendedorComprador)}</strong>. y a <strong>“LA COMPAÑÍA”</strong> la cantidad de <strong>${amountToSpanishUSD(data.penalidadVendedorCompania)}</strong>; y serán entregados en un lapso de ${daysToSpanishWords(data.penalidadVendedorPlazoDias)} días continuos.`;

  // 13. NOVENA
  const novenaHtml = `<strong>NOVENA: “LA COMPAÑÍA”</strong> En ningún caso ${esc(data.companiaNombre)}, y sus trabajadoras, corredoras inmobiliarias, representantes o dependientes, será(n) responsable(s) por el incumplimiento de <strong>“${buyerG.label}”</strong> frente a <strong>“${sellerG.label}”</strong>, con relación a la negociación que aquí se pacta. Bien sea por la demora, retardo o entrega definitiva del inmueble o firma definitiva del contrato de Compraventa, por el estado de entrega de este, por los intereses que se deban, por las cantidades que se acuerdan o pacten por concepto de indemnización, daños y perjuicios o cláusula penal, o bien por la devolución de las cantidades de dinero que <strong>“${sellerG.label}”</strong> ${sHayaRecibido} de parte de <strong>“${buyerG.label}”</strong>. De igual manera, ${buyerG.isPlural ? 'los últimos mencionados declaran' : 'el último de los mencionados declara'} que el pago de las cantidades de dinero que ${cHaceOHara} en este documento o en el contrato de compraventa definitivo que suscribirán en el Registro, no tiene relación alguna con el dinero, capitales, bienes, haberes y valores que sean productos de actividades ilícitas a que se refiere la Ley Orgánica Contra la Delincuencia Organizada y Financiamiento al Terrorismo y/o en la Ley Orgánica de Drogas por la cual <strong>“LA COMPAÑÍA”</strong> queda liberada de cualquier responsabilidad por ese hecho, ya que su actuación o intervención en la negociación que aquí se lleva a cabo es la de ejercer simplemente la Correduría Inmobiliaria, entendiéndose esta actividad como la gestión y promoción para la venta del inmueble, siendo que <strong>“LA COMPAÑÍA”</strong> no tiene ninguna injerencia en el estado del inmueble, sus acabados, en el dinero invertido, en el destino de los fondos o cantidades de dinero recibidas o entregadas, ni en la toma de decisiones de <strong>“${sellerG.label}”</strong>. Así mismo, queda claro y entendido que entre <strong>“LA COMPAÑÍA”</strong>, <strong>“${sellerG.label}”</strong> Y <strong>“${buyerG.label}”</strong> existe una relación netamente Mercantil, de Correduría Inmobiliaria con carácter de exclusividad, y cuyo pago será como consecuencia de la venta de la unidad inmobiliaria identificada en el presente documento.`;

  // 14. Cierre
  const cierreHtml = `En ${orBlank(data.ciudadFirma, '[CIUDAD]')}, a los ${data.diaFirma} Días del mes de ${esc(data.mesFirma)} del ${data.anioFirma}.<br/><br/>Se hacen ${numberToSpanishWords(data.numeroEjemplares).toLowerCase()} (${data.numeroEjemplares}) ejemplares de un mismo tenor y a un solo efecto.`;

  const rawBlocks: Array<{
    id: string;
    title: string;
    summary: string;
    html: string;
  }> = [
    {
      id: 'intro',
      title: 'Encabezado y Partes',
      summary:
        'Identificación de La Compañía, Comprador(es), Vendedor(es) (naturales o jurídicos) e inmueble objeto de reserva.',
      html: introHtml,
    },
    {
      id: 'inmueble_superficies',
      title: 'Superficies del Inmueble',
      summary:
        'Superficie de parcela/construcción, áreas techadas, patio y estacionamiento según tipo de inmueble.',
      html: superficiesHtml,
    },
    {
      id: 'inmueble_linderos',
      title: 'Linderos, Distribución y Registro',
      summary:
        'Linderos N/S/E/O, distribución (cuando aplica), porcentaje de condominio y datos de protocolización.',
      html: linderosHtml,
    },
    {
      id: 'clausula_primera',
      title: 'Cláusula Primera (Reserva)',
      summary: 'Monto inicial de reserva y modalidad de pago (simple o mixto).',
      html: primeraHtml,
    },
    {
      id: 'clausula_segunda',
      title: 'Cláusula Segunda (Distribución e Intermediarios)',
      summary:
        'Distribución entre vendedor y comisión inmobiliaria, cuenta Zelle (si aplica) y co-corredores.',
      html: segundaHtml,
    },
    {
      id: 'clausula_tercera_a',
      title: 'Cláusula Tercera A (Precio y Base Legal USD)',
      summary:
        'Precio total del inmueble y fundamento legal de pago en dólares (BCV/TSJ).',
      html: terceraAHtml,
    },
    {
      id: 'clausula_tercera_b',
      title: 'Cláusula Tercera B (Saldo y Cronograma de Pagos)',
      summary:
        'Monto restante, cuenta bancaria receptora (si aplica) y cronograma de cuotas.',
      html: terceraBHtml,
    },
    {
      id: 'clausula_cuarta',
      title: 'Cláusula Cuarta (Gastos de Notaría y Registro)',
      summary: 'Responsabilidad de pago de redacción, notaría y registro.',
      html: cuartaHtml,
    },
    {
      id: 'clausula_quinta',
      title: 'Cláusula Quinta (Origen Lícito de Fondos)',
      summary: 'Declaración de procedencia lícita del dinero y propiedad.',
      html: quintaHtml,
    },
    {
      id: 'clausula_sexta',
      title: 'Cláusula Sexta (Vigencia y Prórroga)',
      summary: 'Días continuos de vigencia de la opción y prórroga permitida.',
      html: sextaHtml,
    },
    {
      id: 'clausula_septima',
      title: 'Cláusula Séptima (Penalidad Comprador)',
      summary:
        'Pérdida de reserva por incumplimiento del comprador y su distribución.',
      html: septimaHtml,
    },
    {
      id: 'clausula_octava',
      title: 'Cláusula Octava (Penalidad Vendedor)',
      summary:
        'Devolución de reserva más porcentaje de penalidad por incumplimiento del vendedor y plazo.',
      html: octavaHtml,
    },
    {
      id: 'clausula_novena',
      title: 'Cláusula Novena (Exoneración de Responsabilidad)',
      summary:
        'Liberación de responsabilidad de 50Cincuenta, LOCDOFT/Drogas y relación mercantil exclusiva.',
      html: novenaHtml,
    },
    {
      id: 'cierre_fecha',
      title: 'Ciudad, Fecha y Ejemplares',
      summary: 'Lugar, fecha de firma del contrato y número de ejemplares.',
      html: cierreHtml,
    },
  ];

  return rawBlocks.map((b) => ({
    ...b,
    text: stripTags(b.html),
  }));
}

export function applyAIPatchesToBlocks(
  blocks: ContractBlock[],
  patches: AIPatchOperation[]
): ContractBlock[] {
  const acceptedPatches = patches.filter((p) => p.status === 'accepted');
  if (acceptedPatches.length === 0) return blocks;

  let result = blocks.map((b) => ({ ...b }));

  for (const patch of acceptedPatches) {
    if (patch.op === 'replace_block') {
      result = result.map((b) =>
        b.id === patch.blockId
          ? {
              ...b,
              html: esc(patch.newText).replace(/\n/g, '<br/>'),
              text: patch.newText,
            }
          : b
      );
    } else if (patch.op === 'replace_text' && patch.targetText) {
      result = result.map((b) => {
        if (b.id !== patch.blockId) return b;
        const updatedText = b.text.includes(patch.targetText!)
          ? b.text.replace(patch.targetText!, patch.newText)
          : patch.newText;

        const escapedTarget = esc(patch.targetText!);
        const escapedNew = esc(patch.newText);
        let updatedHtml = b.html;
        if (updatedHtml.includes(escapedTarget)) {
          updatedHtml = updatedHtml.replace(escapedTarget, escapedNew);
        } else if (updatedHtml.includes(patch.targetText!)) {
          updatedHtml = updatedHtml.replace(patch.targetText!, escapedNew);
        } else {
          updatedHtml = esc(updatedText).replace(/\n/g, '<br/>');
        }
        return { ...b, html: updatedHtml, text: updatedText };
      });
    } else if (patch.op === 'insert_after') {
      const idx = result.findIndex((b) => b.id === patch.blockId);
      if (idx !== -1) {
        const newBlock: ContractBlock = {
          id: `custom_${patch.id}`,
          title: patch.newTitle || 'Cláusula Especial (IA)',
          summary: patch.reason,
          html: esc(patch.newText).replace(/\n/g, '<br/>'),
          text: patch.newText,
        };
        result.splice(idx + 1, 0, newBlock);
      }
    } else if (patch.op === 'delete_block') {
      result = result.filter((b) => b.id !== patch.blockId);
    }
  }

  return result;
}

export interface PreviewBlockMeta {
  patchId: string;
  op: AIPatchOperation['op'];
  status: 'pending' | 'accepted';
  reason: string;
  oldText?: string;
}

export interface PreviewContractBlock extends ContractBlock {
  aiMeta?: PreviewBlockMeta;
}

export function buildPreviewBlocksWithDiffs(
  blocks: ContractBlock[],
  patches: AIPatchOperation[]
): PreviewContractBlock[] {
  const activePatches = patches.filter((p) => p.status !== 'rejected');
  let result: PreviewContractBlock[] = blocks.map((b) => ({ ...b }));

  for (const patch of activePatches) {
    const status = patch.status === 'accepted' ? 'accepted' : 'pending';

    if (patch.op === 'replace_block') {
      result = result.map((b) => {
        if (b.id !== patch.blockId) return b;
        return {
          ...b,
          html: esc(patch.newText).replace(/\n/g, '<br/>'),
          text: patch.newText,
          aiMeta: {
            patchId: patch.id,
            op: patch.op,
            status,
            reason: patch.reason,
            oldText: b.text,
          },
        };
      });
    } else if (patch.op === 'replace_text' && patch.targetText) {
      result = result.map((b) => {
        if (b.id !== patch.blockId) return b;
        const target = patch.targetText!;
        const escapedTarget = esc(target);
        const escapedNew = esc(patch.newText);

        const diffFragment =
          status === 'pending'
            ? `<del class="bg-red-100 text-red-800 line-through px-1 rounded mx-0.5 print:hidden">${escapedTarget}</del><ins class="bg-blue-100 text-blue-900 no-underline font-semibold px-1 rounded border-b-2 border-blue-500 print:bg-transparent print:text-black print:font-normal print:border-0 print:px-0">${escapedNew}</ins>`
            : `<span class="bg-blue-100/80 text-slate-900 px-1 rounded border-b border-blue-400 print:bg-transparent print:border-0 print:px-0">${escapedNew}</span>`;

        const updatedText = b.text.includes(target)
          ? b.text.replace(target, patch.newText)
          : patch.newText;

        let updatedHtml = b.html;
        if (updatedHtml.includes(escapedTarget)) {
          updatedHtml = updatedHtml.replace(escapedTarget, diffFragment);
        } else if (updatedHtml.includes(target)) {
          updatedHtml = updatedHtml.replace(target, diffFragment);
        } else {
          // Si las etiquetas HTML partían la frase, mostramos el cambio sobre el texto plano
          updatedHtml = b.text.includes(target)
            ? esc(b.text).replace(escapedTarget, diffFragment)
            : diffFragment;
        }

        return {
          ...b,
          html: updatedHtml,
          text: updatedText,
          aiMeta: {
            patchId: patch.id,
            op: patch.op,
            status,
            reason: patch.reason,
            oldText: target,
          },
        };
      });
    } else if (patch.op === 'insert_after') {
      const idx = result.findIndex((b) => b.id === patch.blockId);
      if (idx !== -1) {
        const newBlock: PreviewContractBlock = {
          id: `custom_${patch.id}`,
          title: patch.newTitle || 'Cláusula Especial (IA)',
          summary: patch.reason,
          html: esc(patch.newText).replace(/\n/g, '<br/>'),
          text: patch.newText,
          aiMeta: {
            patchId: patch.id,
            op: patch.op,
            status,
            reason: patch.reason,
          },
        };
        result.splice(idx + 1, 0, newBlock);
      }
    } else if (patch.op === 'delete_block') {
      if (status === 'accepted') {
        result = result.filter((b) => b.id !== patch.blockId);
      } else {
        result = result.map((b) =>
          b.id === patch.blockId
            ? {
                ...b,
                aiMeta: {
                  patchId: patch.id,
                  op: patch.op,
                  status: 'pending',
                  reason: patch.reason,
                },
              }
            : b
        );
      }
    }
  }

  return result;
}
