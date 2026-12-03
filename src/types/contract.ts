export type PartyGender = 'femenino' | 'masculino';
export type PartyPersonType = 'natural' | 'juridica';
export type IdPrefix = 'V-' | 'E-' | 'J-' | 'G-' | 'P-';

export interface ContractParty {
  id: string;
  personaTipo: PartyPersonType;
  // Persona Natural
  genero: PartyGender;
  nombre: string;
  nacionalidad: string;
  cedulaTipo: 'V-' | 'E-' | 'P-';
  cedulaNumero: string;
  // Persona Jurídica
  razonSocial: string;
  rifTipo: 'J-' | 'G-' | 'V-';
  rifNumero: string;
  registroMercantil: string;
  repGenero: PartyGender;
  repNombre: string;
  repCargo: string;
  repNacionalidad: string;
  repCedulaTipo: 'V-' | 'E-' | 'P-';
  repCedulaNumero: string;
}

export type PropertyType =
  | 'Town House'
  | 'Casa'
  | 'Quinta'
  | 'Apartamento'
  | 'Local Comercial'
  | 'Parcela de Terreno';

export type SinglePaymentMethod =
  | 'vía Zelle'
  | 'Transferencia Bancaria'
  | 'Efectivo USD'
  | 'Depósito Bancario';

export type PaymentMethod = SinglePaymentMethod | 'Pago Mixto';

export interface PaymentSplit {
  id: string;
  metodo: SinglePaymentMethod;
  monto: number;
  detalle?: string; // ej. correo Zelle o referencia bancaria
}

export interface PaymentInstallment {
  id: string;
  fecha: string;
  monto: number;
  metodo: PaymentMethod;
  zelleCuenta?: string;
  splits?: PaymentSplit[];
  nota?: string;
}

export interface ContractFormData {
  // Compañía (50Cincuenta por defecto)
  companiaNombre: string;
  companiaRif: string;
  companiaNombreComercial: string;
  companiaRepresentante: string;
  companiaRepresentanteCedula: string;

  // Múltiples Compradores y Vendedores
  compradores: ContractParty[];
  vendedores: ContractParty[];

  // Inmueble - Identificación y ubicación
  inmuebleTipo: PropertyType;
  inmuebleUnidadNumero: string;
  inmuebleTipoModelo: string;
  inmueblePisoNivel: string; // para Apartamento / Local
  inmuebleConjunto: string;
  inmuebleDireccion: string;
  inmuebleCatastro: string;
  terrenoUso: string; // ej. "residencial" / "comercial" para Parcela de Terreno

  // Superficies
  superficieParcela: number;
  areaTechadaTotal: number;
  areaExteriorPatio: number;
  tieneEstacionamiento: boolean;
  areaEstacionamiento: number;
  puestosEstacionamiento: number;
  areaUbicacionParcela: number;
  numeroPlantas: number;

  // Linderos
  linderoNorte: string;
  linderoSur: string;
  linderoEste: string;
  linderoOeste: string;

  // Distribución (para casas/townhouse/quinta o ambientes internos para apto/local)
  plantaBajaTotal: number;
  plantaBajaTechada: number;
  plantaBajaAmbientes: string;
  plantaBajaExterior: number;
  plantaAltaTechada: number;
  plantaAltaAmbientes: string;
  ambientesGenerales: string; // para Apartamento (1 planta) o Local Comercial

  // Condominio y Registro
  tieneCondominio: boolean;
  porcentajeCondominio: number;
  registroOficinaTerreno: string;
  registroFechaTerreno: string;
  registroNumeroTerreno: string;
  registroFoliosTerreno: string;
  registroProtocoloTerreno: string;
  registroTomoTerreno: string;
  registroTrimestreTerreno: string;
  registroAnioTerreno: string;

  incluyeRegistroConstruccion: boolean;
  registroOficinaConstruccion: string;
  registroFechaConstruccion: string;
  registroNumeroConstruccion: string;
  registroAsientoConstruccion: string;
  registroMatriculaConstruccion: string;
  registroAnioFolioConstruccion: string;

  // Precio Total, Reserva y Comisión (cálculo automático)
  precioTotal: number;
  reservaModo: 'porcentaje' | 'manual';
  porcentajeReserva: number;
  montoReserva: number;
  metodoPagoReserva: PaymentMethod;
  reservaSplits: PaymentSplit[];
  cuentaZelleVendedor: string;

  comisionModo: 'porcentaje' | 'manual';
  porcentajeComision: number;
  montoComisionTotal: number; // % del precioTotal o manual
  montoReservaVendedor: number;
  montoReservaCompania: number;

  tieneCoCorredor: boolean;
  coCorredorNombre: string;
  coCorredorCedulaTipo: 'V-' | 'E-' | 'P-';
  coCorredorCedulaNumero: string;
  coCorredorEmpresa: string;

  // Cláusula Tercera B - Saldo y Pagos
  montoRestante: number;
  usarCuotas: boolean;
  saldoPlazoTipo: 'dias' | 'fecha_especifica' | 'protocolizacion';
  saldoPlazoDias: number;
  saldoFechaEspecifica: string; // YYYY-MM-DD
  saldoUnicoMetodo: PaymentMethod;
  saldoUnicoZelleCuenta: string;
  saldoUnicoSplits: PaymentSplit[];
  incluirCuentaBancaria: boolean;
  bancoNombre: string;
  bancoDireccion: string;
  bancoNumeroCuenta: string;
  bancoTitular: string;
  bancoAba: string;
  bancoSwift: string;
  cronogramaPagos: PaymentInstallment[];

  // Cláusula Sexta - Vigencia
  diasVigencia: number;
  diasProrroga: number;

  // Cláusulas Séptima y Octava - Penalidades
  penalidadCompradorVendedor: number;
  penalidadCompradorCompania: number;
  penalidadVendedorPorcentajeExtra: number;
  penalidadVendedorComprador: number;
  penalidadVendedorCompania: number;
  penalidadVendedorPlazoDias: number;

  // Cierre
  ciudadFirma: string;
  diaFirma: number;
  mesFirma: string;
  anioFirma: number;
  numeroEjemplares: number;
}

export interface ContractBlock {
  id: string;
  title: string;
  summary: string;
  /** HTML con formato exacto (negritas, subrayados, comillas) para renderizado fiel */
  html: string;
  /** Texto plano del bloque para lectura/parcheo quirúrgico por IA */
  text: string;
}

export type PatchOpType =
  | 'replace_text'
  | 'replace_block'
  | 'insert_after'
  | 'delete_block';

export interface AIPatchOperation {
  id: string;
  op: PatchOpType;
  blockId: string;
  targetText?: string;
  newText: string;
  newTitle?: string;
  reason: string;
  status?: 'pending' | 'accepted' | 'rejected';
}

export interface AIPatchResponse {
  selectedBlocks: string[];
  totalBlocks: number;
  patches: AIPatchOperation[];
  modelUsed: string;
  summary: string;
}

export interface ContractDraft {
  id: string;
  name: string;
  updatedAt: string;
  data: ContractFormData;
  patches: AIPatchOperation[];
}
