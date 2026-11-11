/** All data here is synthetic. */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../../../../../api/client";
import { listarClientes } from "../../../../../api/clientes";
import {
  buscarPersona,
  crearTramiteBackoffice,
  editarTramiteBackoffice,
  listarTiposIniciables,
  obtenerFormularioTramite,
  obtenerTramiteBackoffice,
} from "../../../../../api/tramites";
import { erroresDeCampo } from "../../../../tramites/errores";
import { FORMULARIO_ACUERDO, SOLICITUD_ACUERDO, TRAMITE_ACUERDO } from "../../../../tramites/__tests__/fixtures";
import { renderEn } from "../../../../backoffice/Clientes/__tests__/renderConSesion";
import { NuevoTramite } from "../../../../backoffice/NuevoTramite/NuevoTramite";
import { aSolicitudAcuerdo, crearAcuerdoSchema, valoresIniciales } from "../schema";

vi.mock("../../../../../api/clientes", () => ({ listarClientes: vi.fn() }));
vi.mock("../../../../../api/tramites", () => ({
  obtenerFormularioTramite: vi.fn(),
  obtenerTramiteBackoffice: vi.fn(),
  crearTramiteBackoffice: vi.fn(),
  editarTramiteBackoffice: vi.fn(),
  listarTiposIniciables: vi.fn(),
  buscarPersona: vi.fn(),
}));

const EMPRESA = {
  id: 41,
  folio: "CLI-000041",
  tipo: "empresa" as const,
  rut: "76543210-3",
  nombre: "Comercial Ficticia del Sur SpA",
  email: "contacto@empresa-ficticia.example",
  telefono: "",
  activo: true,
  created_at: "2026-10-01T10:00:00-03:00",
};

type Usuario = ReturnType<typeof userEvent.setup>;

function renderNuevo(ruta = "/backoffice/tramites/nuevo/acuerdo-accionistas") {
  return renderEn(ruta, [
    { path: "/backoffice/tramites/nuevo/:tipo", element: <NuevoTramite /> },
    { path: "/backoffice/tramites/:tramiteId/editar", element: <NuevoTramite /> },
    { path: "/backoffice/tramites/:tramiteId", element: <p>Detalle</p> },
  ]);
}

async function abrirFormulario(user: Usuario) {
  await user.click(await screen.findByRole("button", { name: /Comercial Ficticia del Sur SpA/ }));
  await screen.findByRole("heading", { name: "Acuerdo de accionistas" });
}

const accionista = (numero: number) => within(screen.getByRole("group", { name: `Accionista ${numero}` }));
const articulo = (numero: number) => within(screen.getByRole("group", { name: `Artículo ${numero}` }));
const generar = () => screen.getByRole("button", { name: "Generar el borrador del acuerdo" });

describe("FormularioAccionistas (PLT-05)", () => {
  beforeEach(() => {
    vi.mocked(listarClientes).mockResolvedValue({ count: 1, next: null, previous: null, results: [EMPRESA] });
    vi.mocked(listarTiposIniciables).mockResolvedValue([
      {
        codigo: "acuerdo-accionistas",
        nombre: "Acuerdo de accionistas",
        tipos_cliente: ["empresa"],
        formulario: "PLT-05",
      },
    ]);
    vi.mocked(obtenerFormularioTramite).mockResolvedValue(FORMULARIO_ACUERDO);
    vi.mocked(buscarPersona).mockReset();
    vi.mocked(buscarPersona).mockResolvedValue(null);
    vi.mocked(crearTramiteBackoffice).mockReset();
    vi.mocked(editarTramiteBackoffice).mockReset();
  });

  it("starts with the company, one blank shareholder, no article and the price split", async () => {
    const user = userEvent.setup();
    renderNuevo();
    await abrirFormulario(user);

    expect(screen.getByText(/Comercial Ficticia del Sur SpA/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Accionista 1" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Accionista 2" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Quitar accionista/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Artículo 1" })).not.toBeInTheDocument();
    expect(screen.getByText("Total").nextSibling).toHaveTextContent("$59.500");
    expect(screen.getByText("IVA (19 %)").nextSibling).toHaveTextContent("$9.500");
  });

  it("generates nothing without an article, a complete shareholder and the agent", async () => {
    const user = userEvent.setup();
    renderNuevo();
    await abrirFormulario(user);

    await user.click(generar());

    expect(await screen.findByText("Elige al menos una materia que el acuerdo modifica.")).toBeInTheDocument();
    expect(screen.getByText("Falta la nacionalidad.")).toBeInTheDocument();
    expect(screen.getByText("Indica cuántas acciones tiene.")).toBeInTheDocument();
    expect(screen.getByText("Falta el nombre del mandatario.")).toBeInTheDocument();
    expect(screen.getByText("Falta la ciudad.")).toBeInTheDocument();
    expect(crearTramiteBackoffice).not.toHaveBeenCalled();
  });

  it("adds and removes shareholders, renumbering them", async () => {
    const user = userEvent.setup();
    renderNuevo();
    await abrirFormulario(user);
    await user.type(accionista(1).getByLabelText("Nombres"), "Primera");

    await user.click(screen.getByRole("button", { name: "Agregar accionista" }));
    await user.type(accionista(2).getByLabelText("Nombres"), "Segunda");
    await user.click(screen.getByRole("button", { name: "Agregar accionista" }));
    expect(screen.getByRole("group", { name: "Accionista 3" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Quitar accionista 1" }));

    expect(accionista(1).getByLabelText("Nombres")).toHaveValue("Segunda");
    expect(screen.queryByRole("group", { name: "Accionista 3" })).not.toBeInTheDocument();
  });

  it("offers each article once, numbers them in the chosen order and lets them move", async () => {
    const user = userEvent.setup();
    renderNuevo();
    await abrirFormulario(user);

    await user.click(screen.getByRole("button", { name: "Agregar: Cambio de nombre de fantasía" }));
    await user.click(screen.getByRole("button", { name: "Agregar: Cambio de razón social" }));

    expect(screen.queryByRole("button", { name: "Agregar: Cambio de razón social" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Agregar: Cambio de representante/ })).toBeInTheDocument();
    expect(articulo(1).getByText("1. Cambio de nombre de fantasía")).toBeInTheDocument();
    // The current trade name comes from the client's record.
    expect(articulo(1).getByLabelText("Nombre de fantasía actual")).toHaveValue("Ficticia Sur");
    expect(articulo(2).getByText("2. Cambio de razón social")).toBeInTheDocument();
    expect(articulo(2).getByText("Reemplaza a «Comercial Ficticia del Sur SpA».")).toBeInTheDocument();

    await user.click(articulo(2).getByRole("button", { name: "Subir" }));
    expect(articulo(1).getByText("1. Cambio de razón social")).toBeInTheDocument();

    await user.click(articulo(1).getByRole("button", { name: "Quitar" }));
    expect(articulo(1).getByText("1. Cambio de nombre de fantasía")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Agregar: Cambio de razón social" })).toBeInTheDocument();
  });

  it("asks only for the fields of each article's kind", async () => {
    const user = userEvent.setup();
    renderNuevo();
    await abrirFormulario(user);
    await user.click(screen.getByRole("button", { name: /Agregar: Cambio de representante/ }));
    await user.type(articulo(1).getByLabelText("RUT de quien asume"), "33111222-0");

    await user.click(generar());

    expect(await articulo(1).findByText("Indica quién deja de ser representante.")).toBeInTheDocument();
    expect(articulo(1).getByText("Indica quién asume.")).toBeInTheDocument();
    expect(articulo(1).getByText(/dígito verificador no calza/)).toBeInTheDocument();
    expect(screen.queryByText("Indica la nueva razón social.")).not.toBeInTheDocument();
  });

  it("edits a saved agreement and sends it as the API expects, articles in order", async () => {
    vi.mocked(obtenerTramiteBackoffice).mockResolvedValue(TRAMITE_ACUERDO);
    vi.mocked(editarTramiteBackoffice).mockResolvedValue(TRAMITE_ACUERDO);
    const user = userEvent.setup();
    renderNuevo("/backoffice/tramites/13/editar");

    expect(await screen.findByRole("heading", { name: "Editar trámite TRA-000013" })).toBeInTheDocument();
    expect(accionista(2).getByLabelText("RUT")).toHaveValue("32777888-9");
    expect(articulo(1).getByLabelText("Nueva razón social")).toHaveValue("Nueva Ficticia del Norte SpA");
    await user.click(articulo(2).getByRole("button", { name: "Subir" }));
    await user.click(generar());

    await waitFor(() =>
      expect(editarTramiteBackoffice).toHaveBeenCalledWith(13, {
        ...SOLICITUD_ACUERDO,
        articulos: [SOLICITUD_ACUERDO.articulos[1], SOLICITUD_ACUERDO.articulos[0]],
      }),
    );
    expect(await screen.findByText("Detalle")).toBeInTheDocument();
  });

  it("shows the backend's error on the shareholder it names", async () => {
    vi.mocked(obtenerTramiteBackoffice).mockResolvedValue(TRAMITE_ACUERDO);
    vi.mocked(editarTramiteBackoffice).mockRejectedValue(
      new ApiError(400, { accionistas: [{}, { rut: ["Este accionista ya está en la lista."] }] }, "400"),
    );
    const user = userEvent.setup();
    renderNuevo("/backoffice/tramites/13/editar");
    await screen.findByRole("heading", { name: "Editar trámite TRA-000013" });

    await user.click(generar());

    expect(await accionista(2).findByText("Este accionista ya está en la lista.")).toBeInTheDocument();
    expect(screen.getByText("Revisa los campos marcados.")).toBeInTheDocument();
  });
});

describe("shareholders' agreement schema", () => {
  const schema = crearAcuerdoSchema("2026-10-16");
  const validos = valoresIniciales(FORMULARIO_ACUERDO, TRAMITE_ACUERDO);

  it("accepts a saved agreement and returns the API's payload", () => {
    expect(aSolicitudAcuerdo(schema.parse(validos))).toEqual(SOLICITUD_ACUERDO);
  });

  it.each([
    [{ accionistas: [] }, "accionistas"],
    [{ articulos: [] }, "articulos"],
    [{ accionistas: [validos.accionistas[0], validos.accionistas[0]] }, "accionistas.1.rut"],
    [{ accionistas: [{ ...validos.accionistas[0], capital: "1.000" }] }, "accionistas.0.capital"],
    [{ articulos: [{ ...validos.articulos[0], nueva: " " }] }, "articulos.0.nueva"],
    [{ mandatario: { nombre: "Alguien", rut: "32999000-9" } }, "mandatario.rut"],
    [{ fecha: "2026-10-17" }, "fecha"],
  ])("refuses %o", (cambio, campo) => {
    const resultado = schema.safeParse({ ...validos, ...cambio });

    expect(resultado.success).toBe(false);
    expect(resultado.error?.issues.map((issue) => issue.path.join("."))).toContain(campo);
  });
});

describe("erroresDeCampo", () => {
  it("keeps the position of an error inside a list of objects", () => {
    const error = new ApiError(400, { accionistas: [{}, { rut: ["Repetido."] }], ciudad: ["Falta."] }, "400");

    expect(erroresDeCampo(error)).toEqual([
      ["accionistas.1.rut", "Repetido."],
      ["ciudad", "Falta."],
    ]);
  });
});
