/**
 * How the landing groups and orders the services, by their `codigo`.
 *
 * The backend says which services are visible and bookable; the landing's
 * layout is the frontend's. A visible service missing here goes to
 * "Otros servicios" at the end, in the backend's order, so a service added
 * in the admin still shows.
 */

import type { SvgIconComponent } from "@mui/icons-material";
import ApartmentOutlined from "@mui/icons-material/ApartmentOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import DirectionsCarOutlined from "@mui/icons-material/DirectionsCarOutlined";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import LocalParkingOutlined from "@mui/icons-material/LocalParkingOutlined";
import WarehouseOutlined from "@mui/icons-material/WarehouseOutlined";

export interface Seccion {
  titulo: string;
  bajada: string;
  /** Service codes, in the order their cards show. */
  servicios: readonly string[];
}

export const SECCIONES: readonly Seccion[] = [
  {
    titulo: "Tu oficina",
    bajada: "Domicilio y bodega en una sede de Easy Office, con contrato y firma en línea.",
    servicios: ["domicilio-tributario", "bodega"],
  },
  {
    titulo: "Contratos y documentos",
    bajada: "Completa los datos y te enviamos el documento listo para revisar y firmar.",
    servicios: ["acuerdo-accionistas", "arriendo-vehiculo", "arriendo-estacionamiento"],
  },
];

export const OTROS: Omit<Seccion, "servicios"> = {
  titulo: "Otros servicios",
  bajada: "Más servicios de Easy Office.",
};

const ICONOS: Readonly<Record<string, SvgIconComponent>> = {
  "domicilio-tributario": ApartmentOutlined,
  bodega: WarehouseOutlined,
  "acuerdo-accionistas": GroupsOutlined,
  "arriendo-vehiculo": DirectionsCarOutlined,
  "arriendo-estacionamiento": LocalParkingOutlined,
};

export function iconoDeServicio(codigo: string): SvgIconComponent {
  return Object.hasOwn(ICONOS, codigo) ? ICONOS[codigo] : DescriptionOutlined;
}

/** Groups the services by section, dropping empty sections. */
export function agrupar<T extends { codigo: string }>(
  servicios: readonly T[],
): { seccion: Omit<Seccion, "servicios">; servicios: T[] }[] {
  const porCodigo = new Map(servicios.map((servicio) => [servicio.codigo, servicio]));
  const ubicados = new Set(SECCIONES.flatMap((seccion) => seccion.servicios));
  const grupos: { seccion: Omit<Seccion, "servicios">; servicios: T[] }[] = SECCIONES.map((seccion) => ({
    seccion,
    servicios: seccion.servicios.flatMap((codigo) => porCodigo.get(codigo) ?? []),
  }));
  grupos.push({ seccion: OTROS, servicios: servicios.filter((s) => !ubicados.has(s.codigo)) });
  return grupos.filter((grupo) => grupo.servicios.length > 0);
}
