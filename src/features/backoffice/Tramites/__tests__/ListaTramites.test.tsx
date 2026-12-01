/** All data here is synthetic. */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getSesion } from "../../../../api/auth";
import { listarTiposIniciables, listarTramitesBackoffice } from "../../../../api/tramites";
import type { UsuarioSesion } from "../../../../types/sesion";
import { ListaTramites } from "../ListaTramites";

vi.mock("../../../../api/auth", () => ({ getSesion: vi.fn(), logout: vi.fn() }));
vi.mock("../../../../api/tramites", () => ({
  listarTiposIniciables: vi.fn(),
  listarTramitesBackoffice: vi.fn(),
}));

const EJECUTIVO: UsuarioSesion = {
  id: 2,
  email: "ejecutivo@example.test",
  name: "Ejecutivo de Prueba",
  tipo: "staff",
  cliente: null,
  rol: "Ejecutivo",
  permisos: ["tramites.view_tramite", "tramites.iniciar_tramite"],
};

function renderLista() {
  const router = createMemoryRouter(
    [
      { path: "/backoffice/tramites", element: <ListaTramites /> },
      { path: "/backoffice/tramites/nuevo/:tipo", element: <p>Formulario nuevo</p> },
    ],
    { initialEntries: ["/backoffice/tramites"] },
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

describe("ListaTramites: new case", () => {
  beforeEach(() => {
    vi.mocked(getSesion).mockResolvedValue(EJECUTIVO);
    vi.mocked(listarTramitesBackoffice).mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    vi.mocked(listarTiposIniciables).mockResolvedValue([
      { codigo: "bodega", nombre: "Bodega virtual", tipos_cliente: ["empresa"], formulario: null },
      { codigo: "arriendo-vehiculo", nombre: "Arriendo de vehículo", tipos_cliente: ["empresa"], formulario: "PLT-03" },
    ]);
  });
  afterEach(() => vi.clearAllMocks());

  it("offers one button whose menu lists the types and opens the chosen one", async () => {
    const user = userEvent.setup();
    const router = renderLista();

    const boton = await screen.findByRole("button", { name: "Nuevo trámite" });
    // No longer one button per type.
    expect(screen.queryByRole("link", { name: /Nuevo trámite:/ })).not.toBeInTheDocument();

    await user.click(boton);
    const opciones = screen.getAllByRole("menuitem").map((opcion) => opcion.textContent);
    expect(opciones).toEqual(["Bodega virtual", "Arriendo de vehículo"]);

    await user.click(screen.getByRole("menuitem", { name: "Arriendo de vehículo" }));
    expect(router.state.location.pathname).toBe("/backoffice/tramites/nuevo/arriendo-vehiculo");
  });

  it("shows no button to staff who may not start cases", async () => {
    vi.mocked(getSesion).mockResolvedValue({ ...EJECUTIVO, permisos: ["tramites.view_tramite"] });
    renderLista();

    await screen.findByRole("heading", { name: "Trámites" });
    await vi.waitFor(() => expect(listarTramitesBackoffice).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Nuevo trámite" })).not.toBeInTheDocument();
    expect(listarTiposIniciables).not.toHaveBeenCalled();
  });
});
