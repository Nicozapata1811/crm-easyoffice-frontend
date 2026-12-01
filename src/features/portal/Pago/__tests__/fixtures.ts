/** All data here is synthetic. */

import type { MedioPago, OrdenPago, Servicio, Venta } from "../../../../types/ventas";

export const ORDEN: OrdenPago = {
  id: 41,
  venta: 9,
  proveedor: "klap",
  id_externo: null,
  monto: "18400",
  estado: "creando",
  checkout: "modal",
  checkout_script_url: "https://klap.invalid/checkout.js",
  redirect_url: "",
  created_at: "2026-10-10T12:00:00Z",
  updated_at: "2026-10-10T12:00:00Z",
};

export const ORDEN_LISTA: OrdenPago = { ...ORDEN, estado: "pendiente", id_externo: "KLAP-41" };

export const ORDEN_FLOW: OrdenPago = {
  ...ORDEN_LISTA,
  proveedor: "flow",
  id_externo: "3567899",
  checkout: "redireccion",
  checkout_script_url: null,
  redirect_url: "https://flow.invalid/pay?token=TOK",
};

export const MEDIOS: MedioPago[] = [
  {
    codigo: "klap",
    nombre: "Klap",
    descripcion: "Tarjetas de crédito, débito y prepago",
    checkout: { tipo: "modal", script_url: "https://klap.invalid/checkout.js" },
  },
  {
    codigo: "flow",
    nombre: "Flow",
    descripcion: "Webpay, transferencia y otros medios",
    checkout: { tipo: "redireccion", script_url: null },
  },
];

export const SERVICIOS: Servicio[] = [
  {
    id: 1,
    codigo: "domicilio-tributario",
    nombre: "Domicilio tributario",
    descripcion: "",
    precio_base: "14900",
    precio_incluye_iva: true,
    precio_total: "14900",
    precio_confirmado: false,
    ciclo_pago_default: "anual",
    visible_en_portal: true,
    se_vende_en_portal: true,
  },
  {
    id: 2,
    codigo: "firma-electronica-avanzada",
    nombre: "Firma electrónica avanzada",
    descripcion: "",
    precio_base: "3500",
    precio_incluye_iva: true,
    precio_total: "3500",
    precio_confirmado: false,
    ciclo_pago_default: null,
    visible_en_portal: false,
    se_vende_en_portal: true,
  },
];

export const VENTA: Venta = {
  id: 9,
  folio: "VEN-000009",
  estado: "pendiente_pago",
  neto: "15462",
  iva: "2938",
  total: "18400",
  pagada_en: null,
  created_at: "2026-10-10T12:00:00Z",
  items: [],
  ultima_orden: null,
};
