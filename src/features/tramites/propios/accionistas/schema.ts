/**
 * Validation of the shareholders' agreement (PLT-05): one or more
 * shareholders with their civil data, shares and capital; one or more
 * articles, each of a different kind, in the order they will print; the
 * agent; the city and the date. The backend validates again and its answer
 * is the authoritative one.
 */

import { z } from "zod";

import { isValidRut, normalizeRut } from "../../../../lib/rut";
import type {
  ArticuloAcuerdo,
  SolicitudAcuerdo,
} from "../../../../types/tramites";
import { ESTADOS_CIVILES } from "../../../tramites/formulario/estadosCiviles";
import { requerido } from "../../../tramites/formulario/schema";
import type { DatosDelFormulario, SolicitudGuardada } from "../formularios";
import { persona } from "../vehiculo/schema";

const MAX_MONTO = 999_999_999;
const RUT_INVALIDO = "Revisa el RUT: el dígito verificador no calza.";

/** The article kinds the agreement can hold, in the template's order. */
export const ARTICULOS = [
  ["representante", "Cambio de representante legal y gerente"],
  ["razon_social", "Cambio de razón social"],
  ["nombre_fantasia", "Cambio de nombre de fantasía"],
] as const;

export type TipoArticulo = (typeof ARTICULOS)[number][0];

const entero = (mensaje: string) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, mensaje)
    .refine((valor) => Number(valor) >= 1 && Number(valor) <= MAX_MONTO, mensaje);

const accionista = persona.extend({
  nacionalidad: requerido("Falta la nacionalidad.", 60),
  estado_civil: z.enum(
    ESTADOS_CIVILES.map(([valor]) => valor),
    "Elige el estado civil.",
  ),
  profesion: requerido("Falta la profesión u oficio.", 100),
  region: requerido("Elige la región.", 100),
  acciones: entero("Indica cuántas acciones tiene."),
  capital: entero("Indica el capital, en pesos y sin puntos."),
});

/**
 * An article keeps every kind's fields as text; only its own kind's are
 * required, and only those are sent.
 */
const articulo = z
  .object({
    tipo: z.enum(ARTICULOS.map(([tipo]) => tipo)),
    saliente: z.string().trim().max(200, "Es demasiado largo."),
    entrante_nombre: z.string().trim().max(200, "Es demasiado largo."),
    entrante_rut: z.string().trim(),
    nueva: z.string().trim().max(255, "Es demasiado largo."),
    actual: z.string().trim().max(255, "Es demasiado largo."),
    nuevo: z.string().trim().max(255, "Es demasiado largo."),
  })
  .superRefine((datos, ctx) => {
    const falta = (campo: string, mensaje: string) => ctx.addIssue({ code: "custom", path: [campo], message: mensaje });
    if (datos.tipo === "representante") {
      if (!datos.saliente) falta("saliente", "Indica quién deja de ser representante.");
      if (!datos.entrante_nombre) falta("entrante_nombre", "Indica quién asume.");
      if (!isValidRut(datos.entrante_rut)) falta("entrante_rut", RUT_INVALIDO);
    }
    if (datos.tipo === "razon_social" && !datos.nueva) falta("nueva", "Indica la nueva razón social.");
    if (datos.tipo === "nombre_fantasia") {
      if (!datos.actual) falta("actual", "Indica el nombre de fantasía actual.");
      if (!datos.nuevo) falta("nuevo", "Indica el nuevo nombre de fantasía.");
      else if (datos.nuevo.toLowerCase() === datos.actual.toLowerCase()) {
        falta("nuevo", "El nombre nuevo debe ser distinto del actual.");
      }
    }
  });

export function crearAcuerdoSchema(hoy: string) {
  return z.object({
    ciudad: requerido("Falta la ciudad.", 100),
    fecha: z
      .string()
      .min(1, "Indica la fecha del documento.")
      .refine((fecha) => fecha <= hoy, "La fecha del documento no puede ser futura."),
    accionistas: z
      .array(accionista)
      .min(1, "Agrega al menos un accionista.")
      .superRefine((accionistas, ctx) => {
        const vistos = new Set<string>();
        accionistas.forEach((persona, indice) => {
          const rut = normalizeRut(persona.rut);
          if (vistos.has(rut)) {
            ctx.addIssue({ code: "custom", path: [indice, "rut"], message: "Este accionista ya está en la lista." });
          }
          vistos.add(rut);
        });
      }),
    articulos: z.array(articulo).min(1, "Elige al menos una materia que el acuerdo modifica."),
    mandatario: z.object({
      nombre: requerido("Falta el nombre del mandatario.", 200),
      rut: z.string().trim().refine(isValidRut, RUT_INVALIDO),
    }),
  });
}

export type AcuerdoEntrada = z.input<ReturnType<typeof crearAcuerdoSchema>>;
export type AcuerdoForm = z.output<ReturnType<typeof crearAcuerdoSchema>>;

export const ACCIONISTA_VACIO: AcuerdoEntrada["accionistas"][number] = {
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
  acciones: "",
  capital: "",
};

/** A blank article of a kind; the trade-name one starts from the client's record. */
export function articuloVacio(tipo: TipoArticulo, nombreFantasia = ""): AcuerdoEntrada["articulos"][number] {
  return {
    tipo,
    saliente: "",
    entrante_nombre: "",
    entrante_rut: "",
    nueva: "",
    actual: tipo === "nombre_fantasia" ? nombreFantasia : "",
    nuevo: "",
  };
}

/** The company as the agreement's form receives it. */
export function empresaDe(formulario: DatosDelFormulario): {
  rut: string;
  razon_social: string;
  nombre_fantasia: string;
} {
  const empresa = (formulario.datos as unknown as { empresa: Record<string, string> }).empresa;
  return {
    rut: empresa.rut,
    razon_social: empresa.razon_social,
    nombre_fantasia: empresa.nombre_fantasia ?? "",
  };
}

/** The form's starting values: the case being edited, or one blank shareholder. */
export function valoresIniciales(formulario: DatosDelFormulario, tramite?: SolicitudGuardada): AcuerdoEntrada {
  const guardado = tramite?.formulario as SolicitudAcuerdo | null | undefined;
  if (guardado) {
    return {
      ciudad: guardado.ciudad,
      fecha: guardado.fecha,
      accionistas: guardado.accionistas.map((persona) => ({
        ...ACCIONISTA_VACIO,
        ...persona,
        estado_civil: persona.estado_civil as AcuerdoEntrada["accionistas"][number]["estado_civil"],
        acciones: String(persona.acciones),
        capital: String(persona.capital),
      })),
      articulos: guardado.articulos.map((guardadoArticulo) => ({
        ...articuloVacio(guardadoArticulo.tipo),
        ...guardadoArticulo,
      })),
      mandatario: { ...guardado.mandatario },
    };
  }
  return {
    ciudad: "",
    fecha: formulario.fecha_min,
    accionistas: [{ ...ACCIONISTA_VACIO }],
    articulos: [],
    mandatario: { nombre: "", rut: "" },
  };
}

function aArticulo(datos: AcuerdoForm["articulos"][number]): ArticuloAcuerdo {
  if (datos.tipo === "representante") {
    return {
      tipo: datos.tipo,
      saliente: datos.saliente,
      entrante_nombre: datos.entrante_nombre,
      entrante_rut: normalizeRut(datos.entrante_rut),
    };
  }
  if (datos.tipo === "razon_social") return { tipo: datos.tipo, nueva: datos.nueva };
  return { tipo: datos.tipo, actual: datos.actual, nuevo: datos.nuevo };
}

/** The validated form as the API expects it. */
export function aSolicitudAcuerdo(form: AcuerdoForm): SolicitudAcuerdo {
  return {
    ciudad: form.ciudad,
    fecha: form.fecha,
    accionistas: form.accionistas.map((persona) => ({
      ...persona,
      rut: normalizeRut(persona.rut),
      acciones: Number(persona.acciones),
      capital: Number(persona.capital),
    })),
    articulos: form.articulos.map(aArticulo),
    mandatario: { nombre: form.mandatario.nombre, rut: normalizeRut(form.mandatario.rut) },
  };
}
