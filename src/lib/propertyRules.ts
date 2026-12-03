import { ContractFormData, PropertyType } from '@/types/contract';

export interface PropertyCapabilities {
  label: string;
  hasParcela: boolean;
  hasAreaTechada: boolean;
  hasPatio: boolean;
  hasPlantas: boolean;
  hasAmbientesGenerales: boolean;
  hasUbicacionParcela: boolean;
  hasPisoNivel: boolean;
  hasModelo: boolean;
  hasUsoTerreno: boolean;
  canHaveEstacionamiento: boolean;
  canHaveConstruccionRegistry: boolean;
  conjuntoLabel: string;
  unidadLabel: string;
  areaTechadaLabel: string;
}

export const PROPERTY_RULES: Record<PropertyType, PropertyCapabilities> = {
  'Town House': {
    label: 'Town House',
    hasParcela: true,
    hasAreaTechada: true,
    hasPatio: true,
    hasPlantas: true,
    hasAmbientesGenerales: false,
    hasUbicacionParcela: true,
    hasPisoNivel: false,
    hasModelo: true,
    hasUsoTerreno: false,
    canHaveEstacionamiento: true,
    canHaveConstruccionRegistry: true,
    conjuntoLabel: 'Conjunto Residencial',
    unidadLabel: 'N.º de Town House',
    areaTechadaLabel: 'Área Techada Total (m²)',
  },
  Casa: {
    label: 'Casa',
    hasParcela: true,
    hasAreaTechada: true,
    hasPatio: true,
    hasPlantas: true,
    hasAmbientesGenerales: false,
    hasUbicacionParcela: true,
    hasPisoNivel: false,
    hasModelo: false,
    hasUsoTerreno: false,
    canHaveEstacionamiento: true,
    canHaveConstruccionRegistry: true,
    conjuntoLabel: 'Urbanización / Conjunto (opcional)',
    unidadLabel: 'N.º / Identificación de Casa',
    areaTechadaLabel: 'Área de Construcción Techada (m²)',
  },
  Quinta: {
    label: 'Quinta',
    hasParcela: true,
    hasAreaTechada: true,
    hasPatio: true,
    hasPlantas: true,
    hasAmbientesGenerales: false,
    hasUbicacionParcela: true,
    hasPisoNivel: false,
    hasModelo: false,
    hasUsoTerreno: false,
    canHaveEstacionamiento: true,
    canHaveConstruccionRegistry: true,
    conjuntoLabel: 'Urbanización / Conjunto (opcional)',
    unidadLabel: 'Nombre / N.º de Quinta',
    areaTechadaLabel: 'Área de Construcción Techada (m²)',
  },
  Apartamento: {
    label: 'Apartamento',
    hasParcela: false,
    hasAreaTechada: true,
    hasPatio: false,
    hasPlantas: false,
    hasAmbientesGenerales: true,
    hasUbicacionParcela: false,
    hasPisoNivel: true,
    hasModelo: false,
    hasUsoTerreno: false,
    canHaveEstacionamiento: true,
    canHaveConstruccionRegistry: false,
    conjuntoLabel: 'Edificio / Conjunto Residencial',
    unidadLabel: 'N.º de Apartamento',
    areaTechadaLabel: 'Área de Construcción del Apartamento (m²)',
  },
  'Local Comercial': {
    label: 'Local Comercial',
    hasParcela: false,
    hasAreaTechada: true,
    hasPatio: false,
    hasPlantas: false,
    hasAmbientesGenerales: true,
    hasUbicacionParcela: false,
    hasPisoNivel: true,
    hasModelo: false,
    hasUsoTerreno: false,
    canHaveEstacionamiento: true,
    canHaveConstruccionRegistry: false,
    conjuntoLabel: 'Centro Comercial / Edificio',
    unidadLabel: 'N.º de Local',
    areaTechadaLabel: 'Área de Construcción del Local (m²)',
  },
  'Parcela de Terreno': {
    label: 'Parcela de Terreno',
    hasParcela: true,
    hasAreaTechada: false,
    hasPatio: false,
    hasPlantas: false,
    hasAmbientesGenerales: false,
    hasUbicacionParcela: false,
    hasPisoNivel: false,
    hasModelo: false,
    hasUsoTerreno: true,
    canHaveEstacionamiento: false,
    canHaveConstruccionRegistry: false,
    conjuntoLabel: 'Sector / Urbanización / Conjunto (opcional)',
    unidadLabel: 'N.º de Parcela / Lote',
    areaTechadaLabel: 'No aplica',
  },
};

export function usesZelleAnywhere(data: ContractFormData): boolean {
  if (data.metodoPagoReserva === 'vía Zelle') return true;
  if (
    data.metodoPagoReserva === 'Pago Mixto' &&
    data.reservaSplits.some((s) => s.metodo === 'vía Zelle')
  ) {
    return true;
  }

  if (!data.usarCuotas) {
    if (data.saldoUnicoMetodo === 'vía Zelle') return true;
    if (
      data.saldoUnicoMetodo === 'Pago Mixto' &&
      data.saldoUnicoSplits.some((s) => s.metodo === 'vía Zelle')
    ) {
      return true;
    }
    return false;
  }

  return data.cronogramaPagos.some(
    (c) =>
      c.metodo === 'vía Zelle' ||
      (c.metodo === 'Pago Mixto' &&
        (c.splits || []).some((s) => s.metodo === 'vía Zelle'))
  );
}

export function usesBankTransferAnywhere(data: ContractFormData): boolean {
  if (
    data.metodoPagoReserva === 'Transferencia Bancaria' ||
    data.metodoPagoReserva === 'Depósito Bancario'
  ) {
    return true;
  }
  if (
    data.metodoPagoReserva === 'Pago Mixto' &&
    data.reservaSplits.some(
      (s) =>
        s.metodo === 'Transferencia Bancaria' ||
        s.metodo === 'Depósito Bancario'
    )
  ) {
    return true;
  }

  if (!data.usarCuotas) {
    if (
      data.saldoUnicoMetodo === 'Transferencia Bancaria' ||
      data.saldoUnicoMetodo === 'Depósito Bancario'
    ) {
      return true;
    }
    if (
      data.saldoUnicoMetodo === 'Pago Mixto' &&
      data.saldoUnicoSplits.some(
        (s) =>
          s.metodo === 'Transferencia Bancaria' ||
          s.metodo === 'Depósito Bancario'
      )
    ) {
      return true;
    }
    return false;
  }

  return data.cronogramaPagos.some(
    (c) =>
      c.metodo === 'Transferencia Bancaria' ||
      c.metodo === 'Depósito Bancario' ||
      (c.metodo === 'Pago Mixto' &&
        (c.splits || []).some(
          (s) =>
            s.metodo === 'Transferencia Bancaria' ||
            s.metodo === 'Depósito Bancario'
        ))
  );
}

export function recalculateFinancials(
  data: ContractFormData
): ContractFormData {
  const precioTotal = Math.max(0, Number(data.precioTotal) || 0);
  const montoReserva =
    data.reservaModo === 'porcentaje'
      ? Math.round((precioTotal * (data.porcentajeReserva || 0)) / 100 * 100) / 100
      : Math.max(0, Number(data.montoReserva) || 0);

  const montoComisionTotal =
    data.comisionModo === 'porcentaje'
      ? Math.round((precioTotal * (data.porcentajeComision || 0)) / 100 * 100) / 100
      : Math.max(0, Number(data.montoComisionTotal) || 0);

  const montoReservaCompania = Math.min(montoReserva, montoComisionTotal);
  const montoReservaVendedor = Math.max(
    0,
    Math.round((montoReserva - montoReservaCompania) * 100) / 100
  );
  const montoRestante = Math.max(
    0,
    Math.round((precioTotal - montoReserva) * 100) / 100
  );

  // Penalidad vendedor = devolución reserva + % extra
  const extraPct = Number(data.penalidadVendedorPorcentajeExtra) || 0;
  const penalidadVendedorComprador =
    Math.round(
      (montoReservaVendedor + (montoReserva * extraPct) / 100) * 100
    ) / 100;

  return {
    ...data,
    precioTotal,
    montoReserva,
    montoComisionTotal,
    montoReservaCompania,
    montoReservaVendedor,
    montoRestante,
    penalidadCompradorVendedor: montoReservaVendedor,
    penalidadCompradorCompania: montoReservaCompania,
    penalidadVendedorComprador,
    penalidadVendedorCompania: montoReservaCompania,
  };
}
