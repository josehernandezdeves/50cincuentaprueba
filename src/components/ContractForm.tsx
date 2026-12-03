'use client';

import React, { useState } from 'react';
import {
  Building2,
  CalendarClock,
  DollarSign,
  Info,
  Plus,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ContractFormData,
  ContractParty,
  PartyGender,
  PartyPersonType,
  PaymentInstallment,
  PaymentMethod,
  PaymentSplit,
  PropertyType,
  SinglePaymentMethod,
} from '@/types/contract';
import { formatUSDNumber } from '@/lib/numberToSpanishWords';
import {
  PROPERTY_RULES,
  recalculateFinancials,
  usesBankTransferAnywhere,
  usesZelleAnywhere,
} from '@/lib/propertyRules';

interface ContractFormProps {
  data: ContractFormData;
  onChange: (updated: ContractFormData) => void;
}

type TabKey = 'partes' | 'inmueble' | 'reserva' | 'pagos' | 'plazos';

const TABS: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
  { key: 'partes', label: '1. Partes', icon: <UserCheck className="w-4 h-4" /> },
  {
    key: 'inmueble',
    label: '2. Inmueble',
    icon: <Building2 className="w-4 h-4" />,
  },
  {
    key: 'reserva',
    label: '3. Precio y Reserva',
    icon: <DollarSign className="w-4 h-4" />,
  },
  {
    key: 'pagos',
    label: '4. Cuotas y Banco',
    icon: <CalendarClock className="w-4 h-4" />,
  },
  {
    key: 'plazos',
    label: '5. Plazos y Firma',
    icon: <ShieldAlert className="w-4 h-4" />,
  },
];

const MESES = [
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

const SINGLE_METHODS: SinglePaymentMethod[] = [
  'vía Zelle',
  'Transferencia Bancaria',
  'Efectivo USD',
  'Depósito Bancario',
];

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 transition';
const selectCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 transition';
const labelCls = 'block text-xs font-semibold text-slate-600 mb-1';

function createEmptyParty(role: 'buyer' | 'seller'): ContractParty {
  return {
    id: `${role}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    personaTipo: 'natural',
    genero: role === 'buyer' ? 'femenino' : 'masculino',
    nombre: '',
    nacionalidad: role === 'buyer' ? 'venezolana' : 'venezolano',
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
}

function PartyEditorCard({
  party,
  index,
  roleLabel,
  canRemove,
  onUpdate,
  onRemove,
}: {
  party: ContractParty;
  index: number;
  roleLabel: string;
  canRemove: boolean;
  onUpdate: (updated: ContractParty) => void;
  onRemove: () => void;
}) {
  const setField = <K extends keyof ContractParty>(
    key: K,
    val: ContractParty[K]
  ) => onUpdate({ ...party, [key]: val });

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <span className="text-xs font-bold text-slate-800">
          {roleLabel} #{index + 1}
        </span>

        <div className="flex items-center gap-2">
          <select
            className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 focus:outline-none"
            value={party.personaTipo}
            onChange={(e) =>
              setField('personaTipo', e.target.value as PartyPersonType)
            }
          >
            <option value="natural">Persona Natural</option>
            <option value="juridica">Persona Jurídica (Empresa)</option>
          </select>

          {canRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="p-1 text-slate-400 hover:text-red-600 transition cursor-pointer"
              title={`Eliminar ${roleLabel.toLowerCase()}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {party.personaTipo === 'natural' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Género</label>
            <select
              className={selectCls}
              value={party.genero}
              onChange={(e) => {
                const g = e.target.value as PartyGender;
                onUpdate({
                  ...party,
                  genero: g,
                  nacionalidad: g === 'femenino' ? 'venezolana' : 'venezolano',
                });
              }}
            >
              <option value="femenino">Femenino (la ciudadana)</option>
              <option value="masculino">Masculino (el ciudadano)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Nacionalidad</label>
            <input
              type="text"
              list="nacionalidades-sugeridas"
              className={inputCls}
              value={party.nacionalidad}
              onChange={(e) => setField('nacionalidad', e.target.value)}
              placeholder="Ej. venezolana, polaco, española..."
            />
            <datalist id="nacionalidades-sugeridas">
              <option value="venezolana" />
              <option value="venezolano" />
              <option value="polaca" />
              <option value="polaco" />
              <option value="española" />
              <option value="español" />
              <option value="colombiana" />
              <option value="colombiano" />
              <option value="italiana" />
              <option value="italiano" />
              <option value="estadounidense" />
              <option value="extranjera" />
              <option value="extranjero" />
            </datalist>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Nombre completo</label>
            <input
              type="text"
              className={inputCls}
              value={party.nombre}
              onChange={(e) => setField('nombre', e.target.value.toUpperCase())}
              placeholder="Ej. MARÍA ALEJANDRA PÉREZ GÓMEZ"
            />
          </div>
          <div>
            <label className={labelCls}>Tipo de Documento</label>
            <select
              className={selectCls}
              value={party.cedulaTipo}
              onChange={(e) =>
                setField('cedulaTipo', e.target.value as 'V-' | 'E-' | 'P-')
              }
            >
              <option value="V-">V- (Venezolano)</option>
              <option value="E-">E- (Extranjero)</option>
              <option value="P-">P- (Pasaporte)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Número de Cédula / Pasaporte</label>
            <input
              type="text"
              className={inputCls}
              value={party.cedulaNumero}
              onChange={(e) => setField('cedulaNumero', e.target.value)}
              placeholder="20.456.789"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className={labelCls}>Razón Social (Empresa)</label>
            <input
              type="text"
              className={inputCls}
              value={party.razonSocial}
              onChange={(e) =>
                setField('razonSocial', e.target.value.toUpperCase())
              }
              placeholder="Ej. INVERSIONES MARGARITA, C.A."
            />
          </div>
          <div>
            <label className={labelCls}>Tipo R.I.F.</label>
            <select
              className={selectCls}
              value={party.rifTipo}
              onChange={(e) =>
                setField('rifTipo', e.target.value as 'J-' | 'G-' | 'V-')
              }
            >
              <option value="J-">J- (Mercantil)</option>
              <option value="G-">G- (Gubernamental)</option>
              <option value="V-">V- (Firma Personal)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Número de R.I.F.</label>
            <input
              type="text"
              className={inputCls}
              value={party.rifNumero}
              onChange={(e) => setField('rifNumero', e.target.value)}
              placeholder="40123456-7"
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>
              Datos Registro Mercantil (opcional)
            </label>
            <input
              type="text"
              className={inputCls}
              value={party.registroMercantil}
              onChange={(e) => setField('registroMercantil', e.target.value)}
              placeholder="Ej. inscrita en el Registro Mercantil Primero del Edo. Nueva Esparta..."
            />
          </div>

          <div className="sm:col-span-2 border-t border-slate-100 pt-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-blue-700">
              Representante Legal que firma
            </span>
          </div>

          <div>
            <label className={labelCls}>Cargo</label>
            <input
              type="text"
              className={inputCls}
              value={party.repCargo}
              onChange={(e) => setField('repCargo', e.target.value)}
              placeholder="Director General / Presidente"
            />
          </div>
          <div>
            <label className={labelCls}>Género Representante</label>
            <select
              className={selectCls}
              value={party.repGenero}
              onChange={(e) => {
                const g = e.target.value as PartyGender;
                onUpdate({
                  ...party,
                  repGenero: g,
                  repNacionalidad:
                    g === 'femenino' ? 'venezolana' : 'venezolano',
                });
              }}
            >
              <option value="masculino">Masculino (el ciudadano)</option>
              <option value="femenino">Femenino (la ciudadana)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Nombre del Representante Legal</label>
            <input
              type="text"
              className={inputCls}
              value={party.repNombre}
              onChange={(e) =>
                setField('repNombre', e.target.value.toUpperCase())
              }
              placeholder="Nombre completo del representante"
            />
          </div>
          <div>
            <label className={labelCls}>Tipo Doc. Representante</label>
            <select
              className={selectCls}
              value={party.repCedulaTipo}
              onChange={(e) =>
                setField('repCedulaTipo', e.target.value as 'V-' | 'E-' | 'P-')
              }
            >
              <option value="V-">V-</option>
              <option value="E-">E-</option>
              <option value="P-">P-</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Cédula Representante</label>
            <input
              type="text"
              className={inputCls}
              value={party.repCedulaNumero}
              onChange={(e) => setField('repCedulaNumero', e.target.value)}
              placeholder="15.123.456"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function ContractForm({ data, onChange }: ContractFormProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('partes');

  const rules = PROPERTY_RULES[data.inmuebleTipo];
  const showZelle = usesZelleAnywhere(data);
  const showBankRecommended = usesBankTransferAnywhere(data);

  const update = <K extends keyof ContractFormData>(
    key: K,
    value: ContractFormData[K]
  ) => {
    onChange({ ...data, [key]: value });
  };

  const updateFinancial = (patch: Partial<ContractFormData>) => {
    const next = recalculateFinancials({ ...data, ...patch });
    // Sincronizar visibilidad sugerida de cuenta bancaria si cambia método de reserva
    if (patch.metodoPagoReserva !== undefined || patch.reservaSplits !== undefined) {
      next.incluirCuentaBancaria = usesBankTransferAnywhere(next);
    }
    onChange(next);
  };

  // --- Handlers Partes ---
  const updateParty = (
    listKey: 'compradores' | 'vendedores',
    id: string,
    updatedParty: ContractParty
  ) => {
    update(
      listKey,
      data[listKey].map((p) => (p.id === id ? updatedParty : p))
    );
  };

  const addParty = (listKey: 'compradores' | 'vendedores') => {
    update(listKey, [
      ...data[listKey],
      createEmptyParty(listKey === 'compradores' ? 'buyer' : 'seller'),
    ]);
  };

  const removeParty = (listKey: 'compradores' | 'vendedores', id: string) => {
    if (data[listKey].length <= 1) return;
    update(
      listKey,
      data[listKey].filter((p) => p.id !== id)
    );
  };

  // --- Handlers Reserva Mixta ---
  const addReservaSplit = () => {
    const newSplit: PaymentSplit = {
      id: `rs_${Date.now()}`,
      metodo: 'Efectivo USD',
      monto: 1000,
      detalle: '',
    };
    updateFinancial({ reservaSplits: [...data.reservaSplits, newSplit] });
  };

  const updateReservaSplit = (
    id: string,
    field: keyof PaymentSplit,
    val: string | number
  ) => {
    const updated = data.reservaSplits.map((s) =>
      s.id === id ? { ...s, [field]: val } : s
    );
    updateFinancial({ reservaSplits: updated });
  };

  const removeReservaSplit = (id: string) => {
    if (data.reservaSplits.length <= 1) return;
    updateFinancial({
      reservaSplits: data.reservaSplits.filter((s) => s.id !== id),
    });
  };

  // --- Handlers Cuotas ---
  const addInstallment = () => {
    const newItem: PaymentInstallment = {
      id: `cuota_${Date.now()}`,
      fecha: '15 de agosto de 2026',
      monto: 5000,
      metodo: 'Transferencia Bancaria',
      splits: [
        { id: `cs_${Date.now()}_1`, metodo: 'Efectivo USD', monto: 2500 },
        {
          id: `cs_${Date.now()}_2`,
          metodo: 'Transferencia Bancaria',
          monto: 2500,
        },
      ],
    };
    const next = {
      ...data,
      cronogramaPagos: [...data.cronogramaPagos, newItem],
    };
    next.incluirCuentaBancaria = usesBankTransferAnywhere(next);
    onChange(next);
  };

  const updateInstallment = (
    id: string,
    patch: Partial<PaymentInstallment>
  ) => {
    const nextList = data.cronogramaPagos.map((item) => {
      if (item.id !== id) return item;
      const merged = { ...item, ...patch };
      if (
        patch.metodo === 'Pago Mixto' &&
        (!merged.splits || merged.splits.length === 0)
      ) {
        const half = Math.round((merged.monto / 2) * 100) / 100;
        merged.splits = [
          { id: `cs_${Date.now()}_a`, metodo: 'Efectivo USD', monto: half },
          {
            id: `cs_${Date.now()}_b`,
            metodo: 'vía Zelle',
            monto: Math.max(0, merged.monto - half),
            detalle: data.cuentaZelleVendedor || '',
          },
        ];
      }
      return merged;
    });
    const next = { ...data, cronogramaPagos: nextList };
    next.incluirCuentaBancaria = usesBankTransferAnywhere(next);
    onChange(next);
  };

  const removeInstallment = (id: string) => {
    const next = {
      ...data,
      cronogramaPagos: data.cronogramaPagos.filter((item) => item.id !== id),
    };
    next.incluirCuentaBancaria = usesBankTransferAnywhere(next);
    onChange(next);
  };

  const addInstallmentSplit = (cuotaId: string) => {
    const nextList = data.cronogramaPagos.map((c) => {
      if (c.id !== cuotaId) return c;
      const current = c.splits || [];
      return {
        ...c,
        splits: [
          ...current,
          { id: `cs_${Date.now()}`, metodo: 'Efectivo USD' as SinglePaymentMethod, monto: 1000 },
        ],
      };
    });
    const next = { ...data, cronogramaPagos: nextList };
    next.incluirCuentaBancaria = usesBankTransferAnywhere(next);
    onChange(next);
  };

  const updateInstallmentSplit = (
    cuotaId: string,
    splitId: string,
    patch: Partial<PaymentSplit>
  ) => {
    const nextList = data.cronogramaPagos.map((c) => {
      if (c.id !== cuotaId) return c;
      const splits = (c.splits || []).map((s) =>
        s.id === splitId ? { ...s, ...patch } : s
      );
      const total = splits.reduce((acc, s) => acc + (Number(s.monto) || 0), 0);
      return { ...c, splits, monto: total };
    });
    const next = { ...data, cronogramaPagos: nextList };
    next.incluirCuentaBancaria = usesBankTransferAnywhere(next);
    onChange(next);
  };

  const removeInstallmentSplit = (cuotaId: string, splitId: string) => {
    const nextList = data.cronogramaPagos.map((c) => {
      if (c.id !== cuotaId) return c;
      const splits = (c.splits || []).filter((s) => s.id !== splitId);
      const total = splits.reduce((acc, s) => acc + (Number(s.monto) || 0), 0);
      return { ...c, splits, monto: total };
    });
    const next = { ...data, cronogramaPagos: nextList };
    next.incluirCuentaBancaria = usesBankTransferAnywhere(next);
    onChange(next);
  };

  const addSaldoUnicoSplit = () => {
    const next = {
      ...data,
      saldoUnicoSplits: [
        ...data.saldoUnicoSplits,
        {
          id: `su_${Date.now()}`,
          metodo: 'Efectivo USD' as SinglePaymentMethod,
          monto: 1000,
          detalle: '',
        },
      ],
    };
    next.incluirCuentaBancaria = usesBankTransferAnywhere(next);
    onChange(next);
  };

  const updateSaldoUnicoSplit = (
    splitId: string,
    patch: Partial<PaymentSplit>
  ) => {
    const next = {
      ...data,
      saldoUnicoSplits: data.saldoUnicoSplits.map((s) =>
        s.id === splitId ? { ...s, ...patch } : s
      ),
    };
    next.incluirCuentaBancaria = usesBankTransferAnywhere(next);
    onChange(next);
  };

  const removeSaldoUnicoSplit = (splitId: string) => {
    if (data.saldoUnicoSplits.length <= 1) return;
    const next = {
      ...data,
      saldoUnicoSplits: data.saldoUnicoSplits.filter((s) => s.id !== splitId),
    };
    next.incluirCuentaBancaria = usesBankTransferAnywhere(next);
    onChange(next);
  };

  const sumaCuotas = data.cronogramaPagos.reduce(
    (acc, c) => acc + (Number(c.monto) || 0),
    0
  );
  const sumaReservaMixta = data.reservaSplits.reduce(
    (acc, s) => acc + (Number(s.monto) || 0),
    0
  );
  const sumaSaldoMixto = data.saldoUnicoSplits.reduce(
    (acc, s) => acc + (Number(s.monto) || 0),
    0
  );

  return (
    <div className="flex flex-col h-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Tabs */}
      <div className="flex flex-wrap gap-1 bg-slate-100/90 p-2 border-b border-slate-200">
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Form Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* ======================== TAB 1: PARTES ======================== */}
        {activeTab === 'partes' && (
          <>
            {/* Compradores */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-800">
                    Comprador(es) ({data.compradores.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => addParty('compradores')}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar comprador
                </button>
              </div>

              <div className="space-y-3">
                {data.compradores.map((buyer, idx) => (
                  <PartyEditorCard
                    key={buyer.id}
                    party={buyer}
                    index={idx}
                    roleLabel="Comprador"
                    canRemove={data.compradores.length > 1}
                    onUpdate={(updated) =>
                      updateParty('compradores', buyer.id, updated)
                    }
                    onRemove={() => removeParty('compradores', buyer.id)}
                  />
                ))}
              </div>
            </section>

            {/* Vendedores */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-800">
                    Vendedor(es) ({data.vendedores.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => addParty('vendedores')}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar vendedor
                </button>
              </div>

              <div className="space-y-3">
                {data.vendedores.map((seller, idx) => (
                  <PartyEditorCard
                    key={seller.id}
                    party={seller}
                    index={idx}
                    roleLabel="Vendedor"
                    canRemove={data.vendedores.length > 1}
                    onUpdate={(updated) =>
                      updateParty('vendedores', seller.id, updated)
                    }
                    onRemove={() => removeParty('vendedores', seller.id)}
                  />
                ))}
              </div>
            </section>

            {/* Compañía */}
            <details className="rounded-xl border border-slate-200 bg-white p-4">
              <summary className="text-sm font-bold text-slate-700 cursor-pointer select-none">
                Datos de La Compañía (50Cincuenta Negocios Inmobiliarios)
              </summary>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Razón Social</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.companiaNombre}
                    onChange={(e) => update('companiaNombre', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>RIF</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.companiaRif}
                    onChange={(e) => update('companiaRif', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Nombre Comercial</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.companiaNombreComercial}
                    onChange={(e) =>
                      update('companiaNombreComercial', e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Director General</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.companiaRepresentante}
                    onChange={(e) =>
                      update('companiaRepresentante', e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Cédula Director General</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.companiaRepresentanteCedula}
                    onChange={(e) =>
                      update('companiaRepresentanteCedula', e.target.value)
                    }
                  />
                </div>
              </div>
            </details>
          </>
        )}

        {/* ======================== TAB 2: INMUEBLE ======================== */}
        {activeTab === 'inmueble' && (
          <>
            <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-200 pb-2">
                Tipo e Identificación del Inmueble
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Tipo de Propiedad</label>
                  <select
                    className={selectCls}
                    value={data.inmuebleTipo}
                    onChange={(e) => {
                      const nextTipo = e.target.value as PropertyType;
                      const nextRules = PROPERTY_RULES[nextTipo];
                      onChange({
                        ...data,
                        inmuebleTipo: nextTipo,
                        tieneEstacionamiento: nextRules.canHaveEstacionamiento
                          ? data.tieneEstacionamiento
                          : false,
                        incluyeRegistroConstruccion:
                          nextRules.canHaveConstruccionRegistry
                            ? data.incluyeRegistroConstruccion
                            : false,
                      });
                    }}
                  >
                    <option value="Town House">Town House</option>
                    <option value="Casa">Casa</option>
                    <option value="Quinta">Quinta</option>
                    <option value="Apartamento">Apartamento</option>
                    <option value="Local Comercial">Local Comercial</option>
                    <option value="Parcela de Terreno">
                      Parcela de Terreno (Terreno sin construcción)
                    </option>
                  </select>
                </div>

                <div>
                  <label className={labelCls}>{rules.unidadLabel}</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.inmuebleUnidadNumero}
                    onChange={(e) =>
                      update('inmuebleUnidadNumero', e.target.value)
                    }
                  />
                </div>

                {/* Banner contextual según tipo */}
                <div className="sm:col-span-3 flex items-start gap-2 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-800">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
                  <span>
                    {data.inmuebleTipo === 'Parcela de Terreno' &&
                      'Modo Terreno: se omiten automáticamente áreas techadas, patio, plantas, distribución y registro de vivienda.'}
                    {(data.inmuebleTipo === 'Apartamento' ||
                      data.inmuebleTipo === 'Local Comercial') &&
                      `Modo ${data.inmuebleTipo}: se omiten parcela de terreno y plantas de casa; se usa Piso/Nivel y lista directa de ambientes.`}
                    {(data.inmuebleTipo === 'Town House' ||
                      data.inmuebleTipo === 'Casa' ||
                      data.inmuebleTipo === 'Quinta') &&
                      `Modo ${data.inmuebleTipo}: incluye parcela, área techada, patio, distribución por plantas y registro de construcción opcional.`}
                  </span>
                </div>

                {rules.hasModelo && (
                  <div>
                    <label className={labelCls}>Tipo / Modelo</label>
                    <input
                      type="text"
                      className={inputCls}
                      value={data.inmuebleTipoModelo}
                      onChange={(e) =>
                        update('inmuebleTipoModelo', e.target.value)
                      }
                    />
                  </div>
                )}

                {rules.hasPisoNivel && (
                  <div>
                    <label className={labelCls}>Piso / Nivel</label>
                    <input
                      type="text"
                      className={inputCls}
                      value={data.inmueblePisoNivel}
                      onChange={(e) =>
                        update('inmueblePisoNivel', e.target.value)
                      }
                      placeholder="Ej. Piso 4 / Nivel Planta Baja"
                    />
                  </div>
                )}

                {rules.hasUsoTerreno && (
                  <div>
                    <label className={labelCls}>Uso del Terreno</label>
                    <select
                      className={selectCls}
                      value={data.terrenoUso}
                      onChange={(e) => update('terrenoUso', e.target.value)}
                    >
                      <option value="residencial">Residencial</option>
                      <option value="comercial">Comercial</option>
                      <option value="turístico">Turístico</option>
                      <option value="industrial">Industrial</option>
                      <option value="mixto">Mixto</option>
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className={labelCls}>{rules.conjuntoLabel}</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.inmuebleConjunto}
                    onChange={(e) =>
                      update('inmuebleConjunto', e.target.value.toUpperCase())
                    }
                    placeholder="Dejar vacío si no aplica"
                  />
                </div>

                <div>
                  <label className={labelCls}>Catastro Municipal</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.inmuebleCatastro}
                    onChange={(e) => update('inmuebleCatastro', e.target.value)}
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className={labelCls}>Dirección Completa</label>
                  <textarea
                    rows={2}
                    className={inputCls}
                    value={data.inmuebleDireccion}
                    onChange={(e) => update('inmuebleDireccion', e.target.value)}
                  />
                </div>
              </div>
            </section>

            {/* Superficies dinámicas */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h3 className="text-sm font-bold text-slate-800">
                  Superficies (Conversión automática a letras)
                </h3>
                <span className="text-[11px] text-slate-500">En m²</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {rules.hasParcela && (
                  <div>
                    <label className={labelCls}>Superficie Parcela (m²)</label>
                    <input
                      type="number"
                      step="0.01"
                      className={inputCls}
                      value={data.superficieParcela}
                      onChange={(e) =>
                        update('superficieParcela', Number(e.target.value))
                      }
                    />
                  </div>
                )}

                {rules.hasAreaTechada && (
                  <div>
                    <label className={labelCls}>{rules.areaTechadaLabel}</label>
                    <input
                      type="number"
                      step="0.01"
                      className={inputCls}
                      value={data.areaTechadaTotal}
                      onChange={(e) =>
                        update('areaTechadaTotal', Number(e.target.value))
                      }
                    />
                  </div>
                )}

                {rules.hasPatio && (
                  <div>
                    <label className={labelCls}>Patio / Área Exterior (m²)</label>
                    <input
                      type="number"
                      step="0.01"
                      className={inputCls}
                      value={data.areaExteriorPatio}
                      onChange={(e) =>
                        update('areaExteriorPatio', Number(e.target.value))
                      }
                    />
                  </div>
                )}

                {rules.hasUbicacionParcela && (
                  <div>
                    <label className={labelCls}>Huella en Parcela (m²)</label>
                    <input
                      type="number"
                      step="0.01"
                      className={inputCls}
                      value={data.areaUbicacionParcela}
                      onChange={(e) =>
                        update('areaUbicacionParcela', Number(e.target.value))
                      }
                    />
                  </div>
                )}

                {/* Condominio */}
                <div className="col-span-2 sm:col-span-3 flex flex-wrap items-center gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={data.tieneCondominio}
                      onChange={(e) =>
                        update('tieneCondominio', e.target.checked)
                      }
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    Pertenece a Documento de Condominio (%)
                  </label>
                  {data.tieneCondominio && (
                    <div className="w-36">
                      <input
                        type="number"
                        step="0.01"
                        className={inputCls}
                        value={data.porcentajeCondominio}
                        onChange={(e) =>
                          update('porcentajeCondominio', Number(e.target.value))
                        }
                        placeholder="% Condominio"
                      />
                    </div>
                  )}
                </div>

                {/* Estacionamiento */}
                {rules.canHaveEstacionamiento && (
                  <div className="col-span-2 sm:col-span-3 border-t border-slate-200 pt-3 space-y-2">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.tieneEstacionamiento}
                        onChange={(e) =>
                          update('tieneEstacionamiento', e.target.checked)
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                      Incluye puesto(s) de estacionamiento
                    </label>
                    {data.tieneEstacionamiento && (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Área Estac. (m²)</label>
                          <input
                            type="number"
                            step="0.01"
                            className={inputCls}
                            value={data.areaEstacionamiento}
                            onChange={(e) =>
                              update(
                                'areaEstacionamiento',
                                Number(e.target.value)
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>N.º de Puestos</label>
                          <select
                            className={selectCls}
                            value={data.puestosEstacionamiento}
                            onChange={(e) =>
                              update(
                                'puestosEstacionamiento',
                                Number(e.target.value)
                              )
                            }
                          >
                            <option value={1}>1 puesto</option>
                            <option value={2}>2 puestos</option>
                            <option value={3}>3 puestos</option>
                            <option value={4}>4 puestos</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Linderos + Distribución (solo si aplica) */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-200 pb-2">
                Linderos {rules.hasPlantas || rules.hasAmbientesGenerales ? 'y Distribución' : '(Sin distribución interna por ser Terreno)'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Norte</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.linderoNorte}
                    onChange={(e) => update('linderoNorte', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Sur</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.linderoSur}
                    onChange={(e) => update('linderoSur', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Este</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.linderoEste}
                    onChange={(e) => update('linderoEste', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Oeste</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.linderoOeste}
                    onChange={(e) => update('linderoOeste', e.target.value)}
                  />
                </div>

                {rules.hasPlantas && (
                  <>
                    <div>
                      <label className={labelCls}>Número de Plantas</label>
                      <select
                        className={selectCls}
                        value={data.numeroPlantas}
                        onChange={(e) =>
                          update('numeroPlantas', Number(e.target.value))
                        }
                      >
                        <option value={1}>1 planta (Planta Única)</option>
                        <option value={2}>2 plantas (PB y PA)</option>
                        <option value={3}>3 plantas</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>
                        Ambientes {data.numeroPlantas <= 1 ? 'Planta Única' : 'Planta Baja'}
                      </label>
                      <input
                        type="text"
                        className={inputCls}
                        value={data.plantaBajaAmbientes}
                        onChange={(e) =>
                          update('plantaBajaAmbientes', e.target.value)
                        }
                      />
                    </div>
                    {data.numeroPlantas > 1 && (
                      <div className="sm:col-span-2">
                        <label className={labelCls}>Ambientes Planta Alta</label>
                        <input
                          type="text"
                          className={inputCls}
                          value={data.plantaAltaAmbientes}
                          onChange={(e) =>
                            update('plantaAltaAmbientes', e.target.value)
                          }
                        />
                      </div>
                    )}
                  </>
                )}

                {rules.hasAmbientesGenerales && (
                  <div className="sm:col-span-2">
                    <label className={labelCls}>
                      Distribución / Ambientes del {data.inmuebleTipo}
                    </label>
                    <input
                      type="text"
                      className={inputCls}
                      value={data.ambientesGenerales}
                      onChange={(e) =>
                        update('ambientesGenerales', e.target.value)
                      }
                      placeholder="Ej. sala, comedor, cocina, 3 habitaciones, 2 baños..."
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Registro */}
            <details className="rounded-xl border border-slate-200 bg-white p-4">
              <summary className="text-sm font-bold text-slate-700 cursor-pointer select-none">
                Datos de Protocolización / Registro Inmobiliario
              </summary>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Oficina de Registro</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.registroOficinaTerreno}
                    onChange={(e) =>
                      update('registroOficinaTerreno', e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Fecha Registro</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.registroFechaTerreno}
                    onChange={(e) =>
                      update('registroFechaTerreno', e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Número / Folios</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      className={inputCls}
                      value={data.registroNumeroTerreno}
                      onChange={(e) =>
                        update('registroNumeroTerreno', e.target.value)
                      }
                      placeholder="Nro."
                    />
                    <input
                      type="text"
                      className={inputCls}
                      value={data.registroFoliosTerreno}
                      onChange={(e) =>
                        update('registroFoliosTerreno', e.target.value)
                      }
                      placeholder="Folios"
                    />
                  </div>
                </div>

                {rules.canHaveConstruccionRegistry && (
                  <>
                    <div className="sm:col-span-2 flex items-center gap-2 pt-2">
                      <input
                        id="chkConstruccion"
                        type="checkbox"
                        checked={data.incluyeRegistroConstruccion}
                        onChange={(e) =>
                          update(
                            'incluyeRegistroConstruccion',
                            e.target.checked
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                      <label
                        htmlFor="chkConstruccion"
                        className="text-xs font-semibold text-slate-700"
                      >
                        Incluir registro adicional de Vivienda Unifamiliar / Construcción
                      </label>
                    </div>
                    {data.incluyeRegistroConstruccion && (
                      <>
                        <div>
                          <label className={labelCls}>Fecha Construcción</label>
                          <input
                            type="text"
                            className={inputCls}
                            value={data.registroFechaConstruccion}
                            onChange={(e) =>
                              update(
                                'registroFechaConstruccion',
                                e.target.value
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Matrícula Inmueble</label>
                          <input
                            type="text"
                            className={inputCls}
                            value={data.registroMatriculaConstruccion}
                            onChange={(e) =>
                              update(
                                'registroMatriculaConstruccion',
                                e.target.value
                              )
                            }
                          />
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </details>
          </>
        )}

        {/* ======================== TAB 3: PRECIO, RESERVA Y COMISIÓN ======================== */}
        {activeTab === 'reserva' && (
          <>
            {/* Precio + Cálculo automático */}
            <section className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-blue-200/80 pb-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Precio de Venta y Cálculo Automático
                </h3>
                <span className="text-[11px] font-semibold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                  Auto-calculado
                </span>
              </div>

              <div>
                <label className={labelCls}>Precio Total de Venta (USD)</label>
                <input
                  type="number"
                  className={`${inputCls} font-bold text-base`}
                  value={data.precioTotal}
                  onChange={(e) =>
                    updateFinancial({ precioTotal: Number(e.target.value) })
                  }
                />
              </div>

              {/* Reserva */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3 rounded-lg border border-slate-200">
                <div>
                  <label className={labelCls}>Cálculo Reserva</label>
                  <select
                    className={selectCls}
                    value={data.reservaModo}
                    onChange={(e) =>
                      updateFinancial({
                        reservaModo: e.target.value as 'porcentaje' | 'manual',
                      })
                    }
                  >
                    <option value="porcentaje">% sobre Precio</option>
                    <option value="manual">Monto Fijo USD</option>
                  </select>
                </div>

                {data.reservaModo === 'porcentaje' ? (
                  <div>
                    <label className={labelCls}>% de Reserva</label>
                    <select
                      className={selectCls}
                      value={data.porcentajeReserva}
                      onChange={(e) =>
                        updateFinancial({
                          porcentajeReserva: Number(e.target.value),
                        })
                      }
                    >
                      <option value={5}>5%</option>
                      <option value={10}>10% (Estándar)</option>
                      <option value={15}>15%</option>
                      <option value={20}>20%</option>
                      <option value={25}>25%</option>
                      <option value={30}>30%</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className={labelCls}>Monto Reserva Manual (USD)</label>
                    <input
                      type="number"
                      className={inputCls}
                      value={data.montoReserva}
                      onChange={(e) =>
                        updateFinancial({
                          montoReserva: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                )}

                <div>
                  <label className={labelCls}>Monto Reserva Calculado</label>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-blue-700">
                    USD$ {formatUSDNumber(data.montoReserva)}
                  </div>
                </div>
              </div>

              {/* Comisión */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3 rounded-lg border border-slate-200">
                <div>
                  <label className={labelCls}>Cálculo Comisión</label>
                  <select
                    className={selectCls}
                    value={data.comisionModo}
                    onChange={(e) =>
                      updateFinancial({
                        comisionModo: e.target.value as 'porcentaje' | 'manual',
                      })
                    }
                  >
                    <option value="porcentaje">% sobre Precio</option>
                    <option value="manual">Monto Fijo USD</option>
                  </select>
                </div>

                {data.comisionModo === 'porcentaje' ? (
                  <div>
                    <label className={labelCls}>% Comisión Inmobiliaria</label>
                    <select
                      className={selectCls}
                      value={data.porcentajeComision}
                      onChange={(e) =>
                        updateFinancial({
                          porcentajeComision: Number(e.target.value),
                        })
                      }
                    >
                      <option value={3}>3%</option>
                      <option value={4}>4%</option>
                      <option value={5}>5% (Estándar)</option>
                      <option value={6}>6%</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className={labelCls}>Comisión Manual (USD)</label>
                    <input
                      type="number"
                      className={inputCls}
                      value={data.montoComisionTotal}
                      onChange={(e) =>
                        updateFinancial({
                          montoComisionTotal: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                )}

                <div>
                  <label className={labelCls}>Comisión Total</label>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900">
                    USD$ {formatUSDNumber(data.montoComisionTotal)}
                  </div>
                </div>

                <div className="sm:col-span-3 flex flex-wrap gap-3 text-xs text-slate-600 border-t border-slate-100 pt-2">
                  <span>
                    Para Vendedor:{' '}
                    <strong className="text-slate-900">
                      USD$ {formatUSDNumber(data.montoReservaVendedor)}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>
                    Para La Compañía (de reserva):{' '}
                    <strong className="text-blue-700">
                      USD$ {formatUSDNumber(data.montoReservaCompania)}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>
                    Saldo Restante:{' '}
                    <strong className="text-slate-900">
                      USD$ {formatUSDNumber(data.montoRestante)}
                    </strong>
                  </span>
                </div>
              </div>
            </section>

            {/* Método de Pago de Reserva (Simple o Mixto) */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-200 pb-2">
                Método de Pago de la Reserva
              </h3>

              <div>
                <label className={labelCls}>Modalidad de Pago</label>
                <select
                  className={selectCls}
                  value={data.metodoPagoReserva}
                  onChange={(e) => {
                    const m = e.target.value as PaymentMethod;
                    const splits =
                      m === 'Pago Mixto' && data.reservaSplits.length === 0
                        ? [
                            {
                              id: `rs_${Date.now()}_1`,
                              metodo: 'Efectivo USD' as SinglePaymentMethod,
                              monto: Math.round((data.montoReserva / 2) * 100) / 100,
                              detalle: '',
                            },
                            {
                              id: `rs_${Date.now()}_2`,
                              metodo: 'Transferencia Bancaria' as SinglePaymentMethod,
                              monto: Math.max(
                                0,
                                Math.round(
                                  (data.montoReserva -
                                    Math.round((data.montoReserva / 2) * 100) / 100) *
                                    100
                                ) / 100
                              ),
                              detalle: '',
                            },
                          ]
                        : data.reservaSplits;
                    updateFinancial({
                      metodoPagoReserva: m,
                      reservaSplits: splits,
                    });
                  }}
                >
                  <option value="vía Zelle">vía Zelle</option>
                  <option value="Transferencia Bancaria">
                    Transferencia Bancaria
                  </option>
                  <option value="Efectivo USD">Efectivo USD</option>
                  <option value="Depósito Bancario">Depósito Bancario</option>
                  <option value="Pago Mixto">
                    Pago Mixto (Efectivo + Zelle / Transferencia, etc.)
                  </option>
                </select>
              </div>

              {data.metodoPagoReserva === 'Pago Mixto' && (
                <div className="space-y-2.5 bg-white p-3 rounded-lg border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">
                      Desglose Pago Mixto (Suma: USD${' '}
                      {formatUSDNumber(sumaReservaMixta)} /{' '}
                      {formatUSDNumber(data.montoReserva)})
                    </span>
                    <button
                      type="button"
                      onClick={addReservaSplit}
                      className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Agregar parte
                    </button>
                  </div>

                  {data.reservaSplits.map((split) => (
                    <div
                      key={split.id}
                      className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded-lg border border-slate-200"
                    >
                      <div className="col-span-4">
                        <select
                          className={selectCls}
                          value={split.metodo}
                          onChange={(e) =>
                            updateReservaSplit(
                              split.id,
                              'metodo',
                              e.target.value as SinglePaymentMethod
                            )
                          }
                        >
                          {SINGLE_METHODS.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-3">
                        <input
                          type="number"
                          className={inputCls}
                          value={split.monto}
                          onChange={(e) =>
                            updateReservaSplit(
                              split.id,
                              'monto',
                              Number(e.target.value)
                            )
                          }
                        />
                      </div>
                      <div className="col-span-4">
                        {split.metodo === 'vía Zelle' ? (
                          <input
                            type="text"
                            className={inputCls}
                            value={split.detalle || ''}
                            onChange={(e) =>
                              updateReservaSplit(
                                split.id,
                                'detalle',
                                e.target.value
                              )
                            }
                            placeholder="Correo Zelle"
                          />
                        ) : (
                          <span className="text-[11px] text-slate-400 px-2">
                            Sin correo requerido
                          </span>
                        )}
                      </div>
                      <div className="col-span-1 flex justify-center">
                        {data.reservaSplits.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeReservaSplit(split.id)}
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Solo pedir correo Zelle si realmente se usa Zelle en algún lugar */}
              {(data.metodoPagoReserva === 'vía Zelle' || showZelle) &&
                data.metodoPagoReserva !== 'Pago Mixto' && (
                  <div>
                    <label className={labelCls}>
                      Cuenta / Correo Zelle del Vendedor
                    </label>
                    <input
                      type="text"
                      className={inputCls}
                      value={data.cuentaZelleVendedor}
                      onChange={(e) =>
                        update('cuentaZelleVendedor', e.target.value)
                      }
                      placeholder="correo@gmail.com"
                    />
                  </div>
                )}
            </section>

            {/* Co-Corredor */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h3 className="text-sm font-bold text-slate-800">
                  Co-Corredor / Segundo Intermediario
                </h3>
                <select
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
                  value={data.tieneCoCorredor ? 'si' : 'no'}
                  onChange={(e) =>
                    update('tieneCoCorredor', e.target.value === 'si')
                  }
                >
                  <option value="si">Con Co-Corredor</option>
                  <option value="no">Solo 50Cincuenta</option>
                </select>
              </div>

              {data.tieneCoCorredor && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Nombre del Co-Corredor</label>
                    <input
                      type="text"
                      className={inputCls}
                      value={data.coCorredorNombre}
                      onChange={(e) =>
                        update('coCorredorNombre', e.target.value.toUpperCase())
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Tipo Cédula</label>
                    <select
                      className={selectCls}
                      value={data.coCorredorCedulaTipo}
                      onChange={(e) =>
                        update(
                          'coCorredorCedulaTipo',
                          e.target.value as 'V-' | 'E-' | 'P-'
                        )
                      }
                    >
                      <option value="V-">V-</option>
                      <option value="E-">E-</option>
                      <option value="P-">P-</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Número de Cédula</label>
                    <input
                      type="text"
                      className={inputCls}
                      value={data.coCorredorCedulaNumero}
                      onChange={(e) =>
                        update('coCorredorCedulaNumero', e.target.value)
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Empresa Inmobiliaria Aliada</label>
                    <input
                      type="text"
                      className={inputCls}
                      value={data.coCorredorEmpresa}
                      onChange={(e) =>
                        update('coCorredorEmpresa', e.target.value.toUpperCase())
                      }
                    />
                  </div>
                </div>
              )}
            </section>
          </>
        )}

        {/* ======================== TAB 4: CUOTAS Y BANCO ======================== */}
        {activeTab === 'pagos' && (
          <>
            {/* Selector: Pago Único vs Pago en Cuotas */}
            <section className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200/80 pb-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Modalidad del Saldo Restante (USD$ {formatUSDNumber(data.montoRestante)})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Elige si el restante se paga en un solo día/plazo o dividido en cuotas
                  </p>
                </div>

                <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...data, usarCuotas: false };
                      next.incluirCuentaBancaria = usesBankTransferAnywhere(next);
                      onChange(next);
                    }}
                    className={`px-3 py-1 rounded-md transition cursor-pointer ${
                      !data.usarCuotas
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Pago Único
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...data, usarCuotas: true };
                      next.incluirCuentaBancaria = usesBankTransferAnywhere(next);
                      onChange(next);
                    }}
                    className={`px-3 py-1 rounded-md transition cursor-pointer ${
                      data.usarCuotas
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    En Cuotas
                  </button>
                </div>
              </div>

              {!data.usarCuotas && (
                <div className="space-y-3 bg-white p-3.5 rounded-xl border border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Cuándo se paga el restante</label>
                      <select
                        className={selectCls}
                        value={
                          data.saldoPlazoTipo === 'dias'
                            ? `dias_${data.saldoPlazoDias}`
                            : data.saldoPlazoTipo
                        }
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v.startsWith('dias_')) {
                            onChange({
                              ...data,
                              saldoPlazoTipo: 'dias',
                              saldoPlazoDias: Number(v.replace('dias_', '')),
                            });
                          } else if (v === 'fecha_especifica') {
                            update('saldoPlazoTipo', 'fecha_especifica');
                          } else {
                            update('saldoPlazoTipo', 'protocolizacion');
                          }
                        }}
                      >
                        <option value="dias_15">15 días continuos</option>
                        <option value="dias_30">30 días continuos (Usual)</option>
                        <option value="dias_45">45 días continuos</option>
                        <option value="dias_60">60 días continuos</option>
                        <option value="dias_90">90 días continuos</option>
                        <option value="protocolizacion">
                          Al momento de la protocolización
                        </option>
                        <option value="fecha_especifica">
                          Día específico (Calendario)
                        </option>
                      </select>
                    </div>

                    {data.saldoPlazoTipo === 'fecha_especifica' && (
                      <div>
                        <label className={labelCls}>
                          Selecciona el día en el calendario
                        </label>
                        <input
                          type="date"
                          className={inputCls}
                          value={data.saldoFechaEspecifica}
                          onChange={(e) =>
                            update('saldoFechaEspecifica', e.target.value)
                          }
                        />
                      </div>
                    )}

                    <div className={data.saldoPlazoTipo === 'fecha_especifica' ? 'sm:col-span-2' : ''}>
                      <label className={labelCls}>
                        Método de pago del restante
                      </label>
                      <select
                        className={selectCls}
                        value={data.saldoUnicoMetodo}
                        onChange={(e) => {
                          const m = e.target.value as PaymentMethod;
                          const splits =
                            m === 'Pago Mixto' &&
                            data.saldoUnicoSplits.length === 0
                              ? [
                                  {
                                    id: `su_${Date.now()}_1`,
                                    metodo:
                                      'Efectivo USD' as SinglePaymentMethod,
                                    monto:
                                      Math.round((data.montoRestante / 2) * 100) /
                                      100,
                                    detalle: '',
                                  },
                                  {
                                    id: `su_${Date.now()}_2`,
                                    metodo:
                                      'Transferencia Bancaria' as SinglePaymentMethod,
                                    monto: Math.max(
                                      0,
                                      Math.round(
                                        (data.montoRestante -
                                          Math.round(
                                            (data.montoRestante / 2) * 100
                                          ) /
                                            100) *
                                          100
                                      ) / 100
                                    ),
                                    detalle: '',
                                  },
                                ]
                              : data.saldoUnicoSplits;
                          const next = {
                            ...data,
                            saldoUnicoMetodo: m,
                            saldoUnicoSplits: splits,
                          };
                          next.incluirCuentaBancaria =
                            usesBankTransferAnywhere(next);
                          onChange(next);
                        }}
                      >
                        <option value="Transferencia Bancaria">
                          Transferencia Bancaria
                        </option>
                        <option value="vía Zelle">vía Zelle</option>
                        <option value="Efectivo USD">Efectivo USD</option>
                        <option value="Depósito Bancario">
                          Depósito Bancario
                        </option>
                        <option value="Pago Mixto">
                          Pago Mixto (Efectivo + Transferencia / Zelle, etc.)
                        </option>
                      </select>
                    </div>
                  </div>

                  {data.saldoUnicoMetodo === 'vía Zelle' && (
                    <div>
                      <label className={labelCls}>
                        Cuenta / Correo Zelle para el saldo restante
                      </label>
                      <input
                        type="text"
                        className={inputCls}
                        value={data.saldoUnicoZelleCuenta}
                        onChange={(e) =>
                          update('saldoUnicoZelleCuenta', e.target.value)
                        }
                        placeholder="correo@gmail.com"
                      />
                    </div>
                  )}

                  {data.saldoUnicoMetodo === 'Pago Mixto' && (
                    <div className="bg-slate-50 rounded-lg border border-slate-200 p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700">
                          Desglose Pago Mixto (Suma:{' '}
                          <span
                            className={
                              Math.abs(sumaSaldoMixto - data.montoRestante) <
                              0.01
                                ? 'text-blue-700'
                                : 'text-amber-600'
                            }
                          >
                            USD$ {formatUSDNumber(sumaSaldoMixto)}
                          </span>{' '}
                          / {formatUSDNumber(data.montoRestante)})
                        </span>
                        <button
                          type="button"
                          onClick={addSaldoUnicoSplit}
                          className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          Agregar parte
                        </button>
                      </div>

                      {data.saldoUnicoSplits.map((s) => (
                        <div
                          key={s.id}
                          className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-slate-200"
                        >
                          <div className="col-span-4">
                            <select
                              className={selectCls}
                              value={s.metodo}
                              onChange={(e) =>
                                updateSaldoUnicoSplit(s.id, {
                                  metodo: e.target.value as SinglePaymentMethod,
                                })
                              }
                            >
                              {SINGLE_METHODS.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="col-span-3">
                            <input
                              type="number"
                              className={inputCls}
                              value={s.monto}
                              onChange={(e) =>
                                updateSaldoUnicoSplit(s.id, {
                                  monto: Number(e.target.value),
                                })
                              }
                            />
                          </div>
                          <div className="col-span-4">
                            {s.metodo === 'vía Zelle' ? (
                              <input
                                type="text"
                                className={inputCls}
                                value={s.detalle || ''}
                                onChange={(e) =>
                                  updateSaldoUnicoSplit(s.id, {
                                    detalle: e.target.value,
                                  })
                                }
                                placeholder="Correo Zelle"
                              />
                            ) : (
                              <span className="text-[11px] text-slate-400 px-2">
                                Sin correo requerido
                              </span>
                            )}
                          </div>
                          <div className="col-span-1 flex justify-center">
                            {data.saldoUnicoSplits.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeSaldoUnicoSplit(s.id)}
                                className="text-slate-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>

            {data.usarCuotas && (
              <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      Cronograma de Pagos ({data.cronogramaPagos.length} cuotas)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Suma cuotas:{' '}
                      <strong
                        className={
                          Math.abs(sumaCuotas - data.montoRestante) < 0.01
                            ? 'text-blue-700'
                            : 'text-amber-600'
                        }
                      >
                        USD$ {formatUSDNumber(sumaCuotas)}
                      </strong>{' '}
                      / Saldo Restante:{' '}
                      <strong>USD$ {formatUSDNumber(data.montoRestante)}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addInstallment}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Agregar cuota
                  </button>
                </div>

                <div className="space-y-3">
                  {data.cronogramaPagos.map((cuota, idx) => (
                    <div
                      key={cuota.id}
                      className="bg-white p-3 rounded-lg border border-slate-200 space-y-2.5"
                    >
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-1 text-xs font-bold text-slate-400 text-center">
                          #{idx + 1}
                        </div>
                        <div className="col-span-4">
                          <input
                            type="text"
                            className={inputCls}
                            value={cuota.fecha}
                            onChange={(e) =>
                              updateInstallment(cuota.id, {
                                fecha: e.target.value,
                              })
                            }
                            placeholder="Fecha"
                          />
                        </div>
                        <div className="col-span-3">
                          <input
                            type="number"
                            className={inputCls}
                            value={cuota.monto}
                            disabled={cuota.metodo === 'Pago Mixto'}
                            onChange={(e) =>
                              updateInstallment(cuota.id, {
                                monto: Number(e.target.value),
                              })
                            }
                          />
                        </div>
                        <div className="col-span-3">
                          <select
                            className={selectCls}
                            value={cuota.metodo}
                            onChange={(e) =>
                              updateInstallment(cuota.id, {
                                metodo: e.target.value as PaymentMethod,
                              })
                            }
                          >
                            <option value="Transferencia Bancaria">
                              Transferencia
                            </option>
                            <option value="vía Zelle">Zelle</option>
                            <option value="Efectivo USD">Efectivo USD</option>
                            <option value="Depósito Bancario">Depósito</option>
                            <option value="Pago Mixto">Pago Mixto</option>
                          </select>
                        </div>
                        <div className="col-span-1 flex justify-center">
                          <button
                            type="button"
                            onClick={() => removeInstallment(cuota.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 transition cursor-pointer"
                            title="Eliminar cuota"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {cuota.metodo === 'vía Zelle' && (
                        <div className="pl-7">
                          <input
                            type="text"
                            className={inputCls}
                            value={cuota.zelleCuenta || ''}
                            onChange={(e) =>
                              updateInstallment(cuota.id, {
                                zelleCuenta: e.target.value,
                              })
                            }
                            placeholder="Correo Zelle para esta cuota (opcional)"
                          />
                        </div>
                      )}

                      {cuota.metodo === 'Pago Mixto' && (
                        <div className="ml-6 bg-slate-50 rounded-lg border border-slate-200 p-2.5 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-600">
                              Desglose mixto de esta cuota
                            </span>
                            <button
                              type="button"
                              onClick={() => addInstallmentSplit(cuota.id)}
                              className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                            >
                              + Agregar parte
                            </button>
                          </div>

                          {(cuota.splits || []).map((s) => (
                            <div
                              key={s.id}
                              className="grid grid-cols-12 gap-2 items-center"
                            >
                              <div className="col-span-4">
                                <select
                                  className={selectCls}
                                  value={s.metodo}
                                  onChange={(e) =>
                                    updateInstallmentSplit(cuota.id, s.id, {
                                      metodo: e.target
                                        .value as SinglePaymentMethod,
                                    })
                                  }
                                >
                                  {SINGLE_METHODS.map((m) => (
                                    <option key={m} value={m}>
                                      {m}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-span-3">
                                <input
                                  type="number"
                                  className={inputCls}
                                  value={s.monto}
                                  onChange={(e) =>
                                    updateInstallmentSplit(cuota.id, s.id, {
                                      monto: Number(e.target.value),
                                    })
                                  }
                                />
                              </div>
                              <div className="col-span-4">
                                {s.metodo === 'vía Zelle' && (
                                  <input
                                    type="text"
                                    className={inputCls}
                                    value={s.detalle || ''}
                                    onChange={(e) =>
                                      updateInstallmentSplit(cuota.id, s.id, {
                                        detalle: e.target.value,
                                      })
                                    }
                                    placeholder="Correo Zelle"
                                  />
                                )}
                              </div>
                              <div className="col-span-1 flex justify-center">
                                {(cuota.splits || []).length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      removeInstallmentSplit(cuota.id, s.id)
                                    }
                                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Cuenta bancaria solo si aplica o si se habilita */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h3 className="text-sm font-bold text-slate-800">
                  Cuenta Bancaria Receptora (Cláusula Tercera B)
                </h3>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.incluirCuentaBancaria}
                    onChange={(e) =>
                      update('incluirCuentaBancaria', e.target.checked)
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  Incluir datos bancarios
                </label>
              </div>

              {!showBankRecommended && !data.incluirCuentaBancaria && (
                <p className="text-xs text-slate-500">
                  No se ha seleccionado transferencia ni depósito bancario en los pagos, por lo que los datos de cuenta bancaria no se incluyen en el documento.
                </p>
              )}

              {data.incluirCuentaBancaria && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Banco</label>
                    <input
                      type="text"
                      className={inputCls}
                      value={data.bancoNombre}
                      onChange={(e) => update('bancoNombre', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Titular</label>
                    <input
                      type="text"
                      className={inputCls}
                      value={data.bancoTitular}
                      onChange={(e) => update('bancoTitular', e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Dirección del Banco</label>
                    <input
                      type="text"
                      className={inputCls}
                      value={data.bancoDireccion}
                      onChange={(e) => update('bancoDireccion', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Número de Cuenta</label>
                    <input
                      type="text"
                      className={inputCls}
                      value={data.bancoNumeroCuenta}
                      onChange={(e) =>
                        update('bancoNumeroCuenta', e.target.value)
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelCls}>ABA</label>
                      <input
                        type="text"
                        className={inputCls}
                        value={data.bancoAba}
                        onChange={(e) => update('bancoAba', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>SWIFT</label>
                      <input
                        type="text"
                        className={inputCls}
                        value={data.bancoSwift}
                        onChange={(e) => update('bancoSwift', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}
            </section>
          </>
        )}

        {/* ======================== TAB 5: PLAZOS Y FIRMA ======================== */}
        {activeTab === 'plazos' && (
          <>
            <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-200 pb-2">
                Cláusula Sexta: Vigencia y Prórroga
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Vigencia (días continuos)</label>
                  <select
                    className={selectCls}
                    value={data.diasVigencia}
                    onChange={(e) =>
                      update('diasVigencia', Number(e.target.value))
                    }
                  >
                    <option value={15}>15 días continuos</option>
                    <option value={30}>30 días continuos</option>
                    <option value={45}>45 días continuos</option>
                    <option value={60}>60 días continuos</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Prórroga única (días)</label>
                  <select
                    className={selectCls}
                    value={data.diasProrroga}
                    onChange={(e) =>
                      update('diasProrroga', Number(e.target.value))
                    }
                  >
                    <option value={10}>10 días continuos</option>
                    <option value={15}>15 días continuos</option>
                    <option value={30}>30 días continuos</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-200 pb-2">
                Cláusulas Séptima y Octava: Penalidades
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>
                    Penalidad Comprador → Vendedor (USD)
                  </label>
                  <input
                    type="number"
                    className={inputCls}
                    value={data.penalidadCompradorVendedor}
                    onChange={(e) =>
                      update(
                        'penalidadCompradorVendedor',
                        Number(e.target.value)
                      )
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Penalidad Comprador → Compañía (USD)
                  </label>
                  <input
                    type="number"
                    className={inputCls}
                    value={data.penalidadCompradorCompania}
                    onChange={(e) =>
                      update(
                        'penalidadCompradorCompania',
                        Number(e.target.value)
                      )
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Penalidad Vendedor (% extra sobre reserva)
                  </label>
                  <select
                    className={selectCls}
                    value={data.penalidadVendedorPorcentajeExtra}
                    onChange={(e) =>
                      updateFinancial({
                        penalidadVendedorPorcentajeExtra: Number(
                          e.target.value
                        ),
                      })
                    }
                  >
                    <option value={100}>100% (Doble)</option>
                    <option value={50}>50%</option>
                    <option value={25}>25%</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Plazo devolución (días)</label>
                  <input
                    type="number"
                    className={inputCls}
                    value={data.penalidadVendedorPlazoDias}
                    onChange={(e) =>
                      update(
                        'penalidadVendedorPlazoDias',
                        Number(e.target.value)
                      )
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Penalidad Vendedor → Comprador (USD)
                  </label>
                  <input
                    type="number"
                    className={inputCls}
                    value={data.penalidadVendedorComprador}
                    onChange={(e) =>
                      update(
                        'penalidadVendedorComprador',
                        Number(e.target.value)
                      )
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Penalidad Vendedor → Compañía (USD)
                  </label>
                  <input
                    type="number"
                    className={inputCls}
                    value={data.penalidadVendedorCompania}
                    onChange={(e) =>
                      update(
                        'penalidadVendedorCompania',
                        Number(e.target.value)
                      )
                    }
                  />
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-200 pb-2">
                Lugar, Fecha y Ejemplares
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2">
                  <label className={labelCls}>Ciudad de Firma</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={data.ciudadFirma}
                    onChange={(e) => update('ciudadFirma', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Día</label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    className={inputCls}
                    value={data.diaFirma}
                    onChange={(e) => update('diaFirma', Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className={labelCls}>Mes</label>
                  <select
                    className={selectCls}
                    value={data.mesFirma}
                    onChange={(e) => update('mesFirma', e.target.value)}
                  >
                    {MESES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Año</label>
                  <input
                    type="number"
                    className={inputCls}
                    value={data.anioFirma}
                    onChange={(e) => update('anioFirma', Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className={labelCls}>Ejemplares</label>
                  <select
                    className={selectCls}
                    value={data.numeroEjemplares}
                    onChange={(e) =>
                      update('numeroEjemplares', Number(e.target.value))
                    }
                  >
                    <option value={2}>2 ejemplares</option>
                    <option value={3}>3 ejemplares</option>
                    <option value={4}>4 ejemplares</option>
                  </select>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
