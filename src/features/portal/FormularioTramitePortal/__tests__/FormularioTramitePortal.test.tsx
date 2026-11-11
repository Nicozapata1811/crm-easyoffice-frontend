/** All data here is synthetic. */

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../../../../api/client";
import {
  buscarPersona,
  crearTramitePortal,
  editarTramitePortal,
  obtenerFormularioPortal,
  obtenerTramite,
} from "../../../../api/tramites";
import { renderEn } from "../../../backoffice/Clientes/__tests__/renderConSesion";
import {
  FORMULARIO_ESTACIONAMIENTO,
  FORMULARIO_PORTAL_BODEGA,
  FORMULARIO_VEHICULO,
  SOLICITUD_ESTACIONAMIENTO,
  TRAMITE,
  TRAMITE_BODEGA,
} from "../../../tramites/__tests__/fixtures";
import { EditarSolicitud, NuevaSolicitud } from "../Solicitudes";

vi.mock("../../../../api/tramites", () => ({
  obtenerFormularioPortal: vi.fn(),
  obtenerFormularioDomicilio: vi.fn(),
  obtenerTramite: vi.fn(),
  crearTramitePortal: vi.fn(),
  editarTramitePortal: vi.fn(),
  crearDomicilio: vi.fn(),
  editarDomicilio: vi.fn(),
  buscarPersona: vi.fn(),
}));

const TRAMITE_PORTAL = {
  ...TRAMITE,
  id: 9,
  tipo: "Bodega virtual",
  tipo_codigo: "bodega",
  datos: { plan: "semestral", sucursal: 1, bodega: 10, fecha_inicio: "2026-10-20" },
  contrato: TRAMITE_BODEGA.contrato,
};

function renderNueva() {
  return renderEn("/tramites/bodega/nuevo", [
    { path: "/tramites/:tipo/nuevo", element: <NuevaSolicitud /> },
    { path: "/tramites/:tramiteId/documento", element: <p>Borrador</p> },
  ]);
}

async function elegir(user: ReturnType<typeof userEvent.setup>, plan: RegExp) {
  await user.click(await screen.findByRole("radio", { name: /Bodega de Ejemplo Costa/ }));
  await user.click(screen.getByRole("radio", { name: plan }));
  await user.click(screen.getByRole("button", { name: "Generar el borrador del contrato" }));
}

describe("FormularioTramitePortal (bodega)", () => {
  beforeEach(() => {
    vi.mocked(obtenerFormularioPortal).mockResolvedValue(FORMULARIO_PORTAL_BODEGA);
    vi.mocked(crearTramitePortal).mockReset().mockResolvedValue(TRAMITE_PORTAL);
  });

  it("pre-fills the company and offers the three plans with the signature included", async () => {
    renderNueva();

    expect(await screen.findByRole("heading", { name: "Bodega virtual" })).toBeInTheDocument();
    expect(obtenerFormularioPortal).toHaveBeenCalledWith("bodega", expect.anything());
    expect(screen.getByLabelText("Razón social")).toHaveValue("Comercial Ficticia del Sur SpA");
    for (const nombre of ["Plan anual", "Plan semestral", "Plan trimestral"]) {
      expect(screen.getByRole("radio", { name: new RegExp(`${nombre} · \\$59\\.990`) })).toBeInTheDocument();
    }
    expect(screen.getAllByText(/Incluye la firma electrónica avanzada/)).toHaveLength(3);
    expect(screen.getByRole("radio", { name: /La Florida/ })).toBeChecked();
  });

  it("needs a plan and a warehouse before generating anything", async () => {
    const user = userEvent.setup();
    renderNueva();
    await screen.findByLabelText("Razón social");

    await user.click(screen.getByRole("button", { name: "Generar el borrador del contrato" }));

    expect(await screen.findByText("Elige un plan.")).toBeInTheDocument();
    expect(screen.getByText("Elige una bodega.")).toBeInTheDocument();
    expect(crearTramitePortal).not.toHaveBeenCalled();
  });

  it.each([
    ["anual", /Plan anual/],
    ["semestral", /Plan semestral/],
    ["trimestral", /Plan trimestral/],
  ])("files the request with the %s plan and goes to the draft", async (plan, nombre) => {
    const user = userEvent.setup();
    const router = renderNueva();

    await elegir(user, nombre);

    expect(crearTramitePortal).toHaveBeenCalledWith(
      "bodega",
      expect.objectContaining({ plan, sucursal: 1, bodega: 10, fecha_inicio: "2026-10-16" }),
    );
    expect(router.state.location.pathname).toBe("/tramites/9/documento");
  });

  it("shows the backend's answer on its field", async () => {
    vi.mocked(crearTramitePortal).mockRejectedValue(
      new ApiError(400, { bodega: ["This warehouse is not available for that date."] }, "rejected"),
    );
    const user = userEvent.setup();
    renderNueva();

    await elegir(user, /Plan anual/);

    expect(await screen.findByText("This warehouse is not available for that date.")).toBeInTheDocument();
  });

  it("tells a client who cannot buy it why, plainly", async () => {
    vi.mocked(obtenerFormularioPortal).mockResolvedValue({
      ...FORMULARIO_PORTAL_BODEGA,
      disponible: false,
      motivo_no_disponible: "El trámite «Bodega virtual» en línea es para empresas.",
      datos: null,
    });
    renderNueva();

    expect(await screen.findByText(/en línea es para empresas/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Razón social")).not.toBeInTheDocument();
  });

  it("edits a request of its type with its saved choices", async () => {
    vi.mocked(obtenerTramite).mockResolvedValue(TRAMITE_PORTAL);
    vi.mocked(editarTramitePortal).mockResolvedValue(TRAMITE_PORTAL);
    const user = userEvent.setup();
    renderEn("/tramites/9/editar", [
      { path: "/tramites/:tramiteId/editar", element: <EditarSolicitud /> },
      { path: "/tramites/:tramiteId/documento", element: <p>Borrador</p> },
    ]);

    expect(await screen.findByRole("radio", { name: /Plan semestral/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Bodega de Ejemplo Costa/ })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Generar el borrador del contrato" }));

    expect(editarTramitePortal).toHaveBeenCalledWith(9, expect.objectContaining({ plan: "semestral", bodega: 10 }));
  });
});

describe("FormularioTramitePortal (a document with its own form)", () => {
  const portal = (datos: typeof FORMULARIO_VEHICULO, codigo: string) => ({
    ...datos,
    nombre: codigo,
    motivo_no_disponible: "",
    formulario: datos.formulario,
  });

  beforeEach(() => {
    vi.mocked(buscarPersona).mockReset();
    vi.mocked(crearTramitePortal).mockReset();
    vi.mocked(editarTramitePortal).mockReset();
  });

  it("draws the vehicle lease form for the client, who never looks people up", async () => {
    vi.mocked(obtenerFormularioPortal).mockResolvedValue(portal(FORMULARIO_VEHICULO, "Arriendo de vehículo"));
    const user = userEvent.setup();
    renderEn("/tramites/arriendo-vehiculo/nuevo", [
      { path: "/tramites/:tipo/nuevo", element: <NuevaSolicitud /> },
    ]);

    expect(await screen.findByRole("heading", { name: "Arriendo de vehículo" })).toBeInTheDocument();
    expect(screen.getByText("El RUT de tu empresa. No se puede cambiar.")).toBeInTheDocument();
    const rut = within(screen.getByRole("group", { name: "Arrendador" })).getByLabelText("RUT");
    await user.type(rut, "32333444-7");
    await user.tab();

    expect(buscarPersona).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "← Volver al catálogo" })).toBeInTheDocument();
    expect(screen.getByText("Total").nextSibling).toHaveTextContent("$35.700");
  });

  it("files the client's request and goes to its draft", async () => {
    vi.mocked(obtenerFormularioPortal).mockResolvedValue(
      portal(FORMULARIO_ESTACIONAMIENTO, "Arriendo de estacionamiento"),
    );
    vi.mocked(obtenerTramite).mockResolvedValue({
      ...TRAMITE,
      id: 21,
      tipo: "Arriendo de estacionamiento",
      tipo_codigo: "arriendo-estacionamiento",
      contrato: null,
      // The client's copy leaves the account number blank: they type it again.
      formulario: { ...SOLICITUD_ESTACIONAMIENTO, cuenta: { ...SOLICITUD_ESTACIONAMIENTO.cuenta, numero: "" } },
    });
    vi.mocked(editarTramitePortal).mockResolvedValue({ ...TRAMITE, id: 21 });
    const user = userEvent.setup();
    renderEn("/tramites/21/editar", [
      { path: "/tramites/:tramiteId/editar", element: <EditarSolicitud /> },
      { path: "/tramites/:tramiteId/documento", element: <p>Borrador</p> },
    ]);

    const numero = await screen.findByLabelText("Número de cuenta");
    expect(numero).toHaveValue("");
    expect(screen.getByText("Escríbelo de nuevo: por seguridad no lo mostramos.")).toBeInTheDocument();
    await user.type(numero, SOLICITUD_ESTACIONAMIENTO.cuenta.numero);
    await user.click(screen.getByRole("button", { name: "Generar el borrador del contrato" }));

    expect(await screen.findByText("Borrador")).toBeInTheDocument();
    expect(editarTramitePortal).toHaveBeenCalledWith(21, SOLICITUD_ESTACIONAMIENTO);
  });
});
