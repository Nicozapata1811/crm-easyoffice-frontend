/** All data here is synthetic. */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { listarClientes } from "../../../../../api/clientes";
import {
  buscarPersona,
  crearTramiteBackoffice,
  editarTramiteBackoffice,
  listarTiposIniciables,
  obtenerFormularioTramite,
  obtenerTramiteBackoffice,
} from "../../../../../api/tramites";
import {
  FORMULARIO_ESTACIONAMIENTO,
  SOLICITUD_ESTACIONAMIENTO,
  TRAMITE_ESTACIONAMIENTO,
} from "../../../../tramites/__tests__/fixtures";
import { renderEn } from "../../../../backoffice/Clientes/__tests__/renderConSesion";
import { NuevoTramite } from "../../../../backoffice/NuevoTramite/NuevoTramite";
import { aSolicitudEstacionamiento, crearEstacionamientoSchema, valoresIniciales } from "../schema";

vi.mock("../../../../../api/clientes", () => ({ listarClientes: vi.fn() }));
vi.mock("../../../../../api/tramites", () => ({
  obtenerFormularioTramite: vi.fn(),
  obtenerTramiteBackoffice: vi.fn(),
  crearTramiteBackoffice: vi.fn(),
  editarTramiteBackoffice: vi.fn(),
  listarTiposIniciables: vi.fn(),
  buscarPersona: vi.fn(),
}));

const PERSONA = {
  id: 9,
  folio: "CLI-000009",
  tipo: "persona" as const,
  rut: "33333444-5",
  nombre: "Francisca Belén Ficticia Prueba",
  email: "arrendataria@persona-ficticia.example",
  telefono: "",
  activo: true,
  created_at: "2026-10-01T10:00:00-03:00",
};

type Usuario = ReturnType<typeof userEvent.setup>;

function renderNuevo(ruta = "/backoffice/tramites/nuevo/arriendo-estacionamiento") {
  return renderEn(ruta, [
    { path: "/backoffice/tramites/nuevo/:tipo", element: <NuevoTramite /> },
    { path: "/backoffice/tramites/:tramiteId/editar", element: <NuevoTramite /> },
    { path: "/backoffice/tramites/:tramiteId", element: <p>Detalle</p> },
  ]);
}

async function abrirFormulario(user: Usuario) {
  await user.click(await screen.findByRole("button", { name: /Francisca Belén Ficticia Prueba/ }));
  await screen.findByRole("heading", { name: "Arriendo de estacionamiento" });
}

const arrendador = () => within(screen.getByRole("group", { name: "Arrendador" }));
const arrendatario = () => within(screen.getByRole("group", { name: "Arrendatario" }));
const generar = () => screen.getByRole("button", { name: "Generar el borrador del contrato" });

describe("FormularioEstacionamiento (PLT-04)", () => {
  beforeEach(() => {
    vi.mocked(listarClientes).mockResolvedValue({ count: 1, next: null, previous: null, results: [PERSONA] });
    vi.mocked(listarTiposIniciables).mockResolvedValue([
      {
        codigo: "arriendo-estacionamiento",
        nombre: "Arriendo de estacionamiento",
        tipos_cliente: ["persona"],
        formulario: "PLT-04",
      },
    ]);
    vi.mocked(obtenerFormularioTramite).mockResolvedValue(FORMULARIO_ESTACIONAMIENTO);
    vi.mocked(buscarPersona).mockResolvedValue(null);
    vi.mocked(crearTramiteBackoffice).mockReset();
    vi.mocked(editarTramiteBackoffice).mockReset();
  });

  it("searches people, then pre-fills the lessee from the client's record", async () => {
    const user = userEvent.setup();
    renderNuevo();

    expect(await screen.findByLabelText("Buscar persona")).toBeInTheDocument();
    await waitFor(() =>
      expect(listarClientes).toHaveBeenCalledWith(expect.objectContaining({ tipo: "persona" }), expect.anything()),
    );
    await abrirFormulario(user);

    expect(arrendatario().getByLabelText("RUT")).toHaveValue("33333444-5");
    expect(arrendatario().getByLabelText("Profesión u oficio")).toHaveValue("periodista");
    expect(arrendador().getByLabelText("RUT")).toHaveValue("");
    expect(screen.getByLabelText("Registro")).toHaveValue("Registro de Propiedad");
    expect(screen.getByText("Total").nextSibling).toHaveTextContent("$35.700");
  });

  it("generates nothing while a party, the property or the account is missing or wrong", async () => {
    const user = userEvent.setup();
    renderNuevo();
    await abrirFormulario(user);
    await user.clear(arrendatario().getByLabelText("RUT"));
    await user.type(arrendatario().getByLabelText("RUT"), "33555666-6");
    await user.type(screen.getByLabelText("Número de cuenta"), "12");

    await user.click(generar());

    expect(await screen.findByText("El arrendatario es el cliente: su RUT debe ser el de la ficha.")).toBeInTheDocument();
    expect(arrendador().getByText("Falta la nacionalidad.")).toBeInTheDocument();
    expect(screen.getByText("Falta el número del departamento.")).toBeInTheDocument();
    expect(screen.getByText(/Escribe el número de cuenta/)).toBeInTheDocument();
    expect(screen.getByText("Falta el número del estacionamiento.")).toBeInTheDocument();
    expect(crearTramiteBackoffice).not.toHaveBeenCalled();
  });

  it("edits a saved lease from the case's own values and sends what the API expects", async () => {
    vi.mocked(obtenerTramiteBackoffice).mockResolvedValue(TRAMITE_ESTACIONAMIENTO);
    vi.mocked(editarTramiteBackoffice).mockResolvedValue(TRAMITE_ESTACIONAMIENTO);
    const user = userEvent.setup();
    renderNuevo("/backoffice/tramites/14/editar");

    expect(await screen.findByRole("heading", { name: "Editar trámite TRA-000014" })).toBeInTheDocument();
    expect(arrendador().getByLabelText("RUT")).toHaveValue("33555666-6");
    expect(screen.getByLabelText("Número de cuenta")).toHaveValue("00-123-45678-9");
    await user.clear(screen.getByLabelText("Renta mensual"));
    await user.type(screen.getByLabelText("Renta mensual"), "90000");
    await user.click(generar());

    await waitFor(() =>
      expect(editarTramiteBackoffice).toHaveBeenCalledWith(14, { ...SOLICITUD_ESTACIONAMIENTO, renta: 90000 }),
    );
  });
});

describe("parking-space lease schema", () => {
  const schema = crearEstacionamientoSchema("2026-10-16", "33333444-5");
  const validos = valoresIniciales(FORMULARIO_ESTACIONAMIENTO, TRAMITE_ESTACIONAMIENTO);

  it("accepts a saved lease and returns the API's payload", () => {
    expect(aSolicitudEstacionamiento(schema.parse(validos))).toEqual(SOLICITUD_ESTACIONAMIENTO);
  });

  it.each([
    [{ arrendador: { ...validos.arrendador, rut: "33333444-5" } }, "arrendador.rut"],
    [{ arrendador: { ...validos.arrendador, email: "" } }, "arrendador.email"],
    [{ inmueble: { ...validos.inmueble, anio: "2027" } }, "inmueble.anio"],
    [{ cuenta: { ...validos.cuenta, correo_aviso: "sin-arroba" } }, "cuenta.correo_aviso"],
    [{ renovacion_meses: "0" }, "renovacion_meses"],
    [{ renta: "80.000" }, "renta"],
  ])("refuses %o", (cambio, campo) => {
    const resultado = schema.safeParse({ ...validos, ...cambio });

    expect(resultado.success).toBe(false);
    expect(resultado.error?.issues.map((issue) => issue.path.join("."))).toContain(campo);
  });
});
