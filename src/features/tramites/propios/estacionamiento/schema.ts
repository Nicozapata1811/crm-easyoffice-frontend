/**
 * Validation of the parking-space lease (PLT-04): the lessor and the lessee
 * (the client, a natural person) with their civil data and email, the
 * apartment the space belongs to and its title's registration, the space,
 * the rent, the lessor's bank account and the terms. The backend validates
 * again and its answer is the authoritative one.
 */

import { z } from "zod";

import { normalizeRut } from "../../../../lib/rut";
import type { SolicitudEstacionamiento } from "../../../../types/tramites";
import { ESTADOS_CIVILES } from "../../../tramites/formulario/estadosCiviles";
import { requerido } from "../../../tramites/formulario/schema";
import type { DatosDelFormulario, SolicitudGuardada } from "../formularios";
import { persona } from "../vehiculo/schema";

const MAX_MONTO = 999_999_999;

/** The account types the lease prints after "en la cuenta". */
export const TIPOS_CUENTA = [
  ["corriente", "Cuenta corriente"],
  ["vista", "Cuenta vista"],
  ["ahorro", "Cuenta de ahorro"],
  ["rut", "CuentaRUT"],
] as const;

// ASSUMPTION: pending validation with Easy Office. The blank between the
// Conservador's city and "del año" (OB-14).
export const REGISTRO_POR_DEFECTO = "Registro de Propiedad";

const entero = (mensaje: string, minimo: number, maximo: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, mensaje)
    .refine((valor) => Number(valor) >= minimo && Number(valor) <= maximo, mensaje);

const parte = persona.extend({
  nacionalidad: requerido("Falta la nacionalidad.", 60),
  estado_civil: z.enum(
    ESTADOS_CIVILES.map(([valor]) => valor),
    "Elige el estado civil.",
  ),
  profesion: requerido("Falta la profesión u oficio.", 100),
  region: requerido("Elige la región.", 100),
  // The lease prints both parties' email.
  email: z.string().trim().pipe(z.email("Revisa el correo.")),
});

export function crearEstacionamientoSchema(hoy: string, rutCliente: string) {
  const anioMaximo = Number(hoy.slice(0, 4));
  return z
    .object({
      fecha: z
        .string()
        .min(1, "Indica la fecha del documento.")
        .refine((fecha) => fecha <= hoy, "La fecha del documento no puede ser futura."),
      arrendador: parte,
      arrendatario: parte.refine((datos) => normalizeRut(datos.rut) === normalizeRut(rutCliente), {
        message: "El arrendatario es el cliente: su RUT debe ser el de la ficha.",
        path: ["rut"],
      }),
      inmueble: z.object({
        numero_depto: requerido("Falta el número del departamento.", 20),
        direccion: requerido("Falta la dirección."),
        comuna: requerido("Falta la comuna.", 100),
        region: requerido("Elige la región.", 100),
        fojas: requerido("Faltan las fojas.", 20),
        numero: requerido("Falta el número de inscripción.", 20),
        conservador: requerido("Falta la ciudad del Conservador.", 100),
        registro: requerido("Falta el registro.", 100),
        anio: entero(`Indica el año de la inscripción, entre 1850 y ${anioMaximo}.`, 1850, anioMaximo),
      }),
      estacionamiento: z.object({
        numero: requerido("Falta el número del estacionamiento.", 20),
        piso: requerido("Falta el piso.", 20),
      }),
      renta: entero("Indica la renta mensual, en pesos y sin puntos.", 1, MAX_MONTO),
      cuenta: z.object({
        tipo: z.enum(TIPOS_CUENTA.map(([tipo]) => tipo), "Elige el tipo de cuenta."),
        banco: requerido("Falta el banco.", 100),
        numero: z
          .string()
          .trim()
          .regex(/^\d[\d-]{2,18}\d$/, "Escribe el número de cuenta: de 4 a 20 dígitos, puede llevar guiones."),
        correo_aviso: z.string().trim().pipe(z.email("Revisa el correo.")),
      }),
      plazo_meses: entero("Indica el plazo en meses, entre 1 y 99.", 1, 99),
      fecha_inicio: z.string().min(1, "Indica desde cuándo rige el arriendo."),
      renovacion_meses: entero("Indica la renovación en meses, entre 1 y 99.", 1, 99),
    })
    .superRefine((datos, ctx) => {
      if (datos.arrendador.rut && normalizeRut(datos.arrendador.rut) === normalizeRut(datos.arrendatario.rut)) {
        ctx.addIssue({
          code: "custom",
          path: ["arrendador", "rut"],
          message: "El arrendador no puede ser el arrendatario.",
        });
      }
    });
}

export type EstacionamientoEntrada = z.input<ReturnType<typeof crearEstacionamientoSchema>>;
export type EstacionamientoForm = z.output<ReturnType<typeof crearEstacionamientoSchema>>;

const PARTE_VACIA: EstacionamientoEntrada["arrendador"] = {
  rut: "",
  nombres: "",
  apellido_paterno: "",
  apellido_materno: "",
  nacionalidad: "",
  estado_civil: "soltero",
  profesion: "",
  domicilio: "",
  comuna: "",
  region: "",
  email: "",
};

type Parte = EstacionamientoEntrada["arrendador"];

function aParte(datos: Partial<Record<keyof Parte, string>> | undefined): Parte {
  const parteGuardada = { ...PARTE_VACIA, ...(datos ?? {}) };
  return {
    ...parteGuardada,
    estado_civil: (parteGuardada.estado_civil || "soltero") as Parte["estado_civil"],
  };
}

/** The client's own person, as the backend's form pre-fills it. */
export function arrendatarioDe(formulario: DatosDelFormulario): Parte {
  const datos = formulario.datos as unknown as { arrendatario?: Partial<Record<keyof Parte, string>> } | null;
  return aParte(datos?.arrendatario);
}

/** The form's starting values: the case being edited, or the client's record. */
export function valoresIniciales(formulario: DatosDelFormulario, tramite?: SolicitudGuardada): EstacionamientoEntrada {
  const guardado = tramite?.formulario as SolicitudEstacionamiento | null | undefined;
  if (guardado) {
    return {
      fecha: guardado.fecha,
      arrendador: aParte(guardado.arrendador),
      arrendatario: aParte(guardado.arrendatario),
      inmueble: { ...guardado.inmueble, anio: String(guardado.inmueble.anio) },
      estacionamiento: { ...guardado.estacionamiento },
      renta: String(guardado.renta),
      cuenta: { ...guardado.cuenta },
      plazo_meses: String(guardado.plazo_meses),
      fecha_inicio: guardado.fecha_inicio,
      renovacion_meses: String(guardado.renovacion_meses),
    };
  }
  return {
    fecha: formulario.fecha_min,
    arrendador: { ...PARTE_VACIA },
    arrendatario: arrendatarioDe(formulario),
    inmueble: {
      numero_depto: "",
      direccion: "",
      comuna: "",
      region: "",
      fojas: "",
      numero: "",
      conservador: "",
      registro: REGISTRO_POR_DEFECTO,
      anio: "",
    },
    estacionamiento: { numero: "", piso: "" },
    renta: "",
    cuenta: { tipo: "corriente", banco: "", numero: "", correo_aviso: "" },
    plazo_meses: "12",
    fecha_inicio: formulario.fecha_min,
    renovacion_meses: "12",
  };
}

/** The validated form as the API expects it. */
export function aSolicitudEstacionamiento(form: EstacionamientoForm): SolicitudEstacionamiento {
  return {
    fecha: form.fecha,
    arrendador: { ...form.arrendador, rut: normalizeRut(form.arrendador.rut) },
    arrendatario: { ...form.arrendatario, rut: normalizeRut(form.arrendatario.rut) },
    inmueble: { ...form.inmueble, anio: Number(form.inmueble.anio) },
    estacionamiento: form.estacionamiento,
    renta: Number(form.renta),
    cuenta: form.cuenta,
    plazo_meses: Number(form.plazo_meses),
    fecha_inicio: form.fecha_inicio,
    renovacion_meses: Number(form.renovacion_meses),
  };
}
