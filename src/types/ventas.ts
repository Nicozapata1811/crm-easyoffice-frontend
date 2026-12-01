/** Sales and payments as GET /api/portal/* and /api/ventas/ return them. */

/**
 * A service as GET /api/portal/servicios/ lists it: the landing's cards
 * (`visible_en_portal`) and anything bookable online (`se_vende_en_portal`).
 * The two flags are independent: a bookable add-on may be hidden, and a
 * visible service may not be bookable yet. Only bookable services always
 * have a price.
 */
export interface Servicio {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string;
  precio_base: string | null;
  precio_incluye_iva: boolean;
  /** The list price with VAT, what the client pays; null without a price. */
  precio_total: string | null;
  precio_confirmado: boolean;
  ciclo_pago_default: string | null;
  visible_en_portal: boolean;
  se_vende_en_portal: boolean;
}

export interface ItemVenta {
  servicio: string;
  nombre: string;
  precio_unitario: string;
  cantidad: number;
  /** What is charged for the line, VAT included. */
  subtotal: string;
  neto: string;
  iva: string;
}

export type EstadoVenta = "pendiente_pago" | "pagada" | "reembolsada" | "anulada";

export type EstadoOrden =
  | "creando"
  | "pendiente"
  | "pagada"
  | "rechazada"
  | "expirada"
  | "cancelada"
  | "reembolsada"
  | "error";

export type TipoCheckout = "modal" | "redireccion";

/** A payment method the client can choose (GET /api/portal/medios-pago/). */
export interface MedioPago {
  codigo: string;
  nombre: string;
  descripcion: string;
  checkout: { tipo: TipoCheckout; script_url: string | null };
}

export interface OrdenPago {
  id: number;
  venta: number;
  proveedor: string;
  id_externo: string | null;
  monto: string;
  estado: EstadoOrden;
  checkout: TipoCheckout;
  checkout_script_url: string | null;
  redirect_url: string;
  created_at: string;
  updated_at: string;
}

export interface Pago {
  id: number;
  tipo: "venta" | "reembolso";
  id_externo: string | null;
  monto: string;
  medio: string;
  marca: string;
  tipo_tarjeta: string;
  ultimos_digitos: string;
  cuotas: number | null;
  billetera: string;
  pagado_en: string;
}

export interface Venta {
  id: number;
  folio: string;
  estado: EstadoVenta;
  /** neto + iva = total, what the client pays. */
  neto: string;
  iva: string;
  total: string;
  pagada_en: string | null;
  created_at: string;
  items: ItemVenta[];
  ultima_orden: OrdenPago | null;
}

export interface VentaBackoffice extends Omit<Venta, "ultima_orden"> {
  cliente: { id: number; folio: string; nombre: string };
  ordenes: (OrdenPago & { detalle_error: string; pagos: Pago[] })[];
}
