/** All data here is synthetic. */

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getSesion, logout } from "../../api/auth";
import { obtenerResumenAlertas } from "../../api/contratos";
import type { UsuarioSesion } from "../../types/sesion";
import { BackofficeLayout } from "../BackofficeLayout";

vi.mock("../../api/auth", () => ({ getSesion: vi.fn(), logout: vi.fn() }));
vi.mock("../../api/contratos", () => ({ obtenerResumenAlertas: vi.fn() }));

const EJECUTIVO: UsuarioSesion = {
  id: 2,
  email: "ejecutivo@example.test",
  name: "Ejecutivo de Prueba",
  tipo: "staff",
  cliente: null,
  rol: "Ejecutivo",
  permisos: ["clientes.view_cliente", "core.view_dashboard", "contratos.view_alertavencimiento"],
};

/** Makes every media query match or not: jsdom has no matchMedia of its own. */
function pantalla(angosta: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((consulta: string) => ({
      matches: angosta,
      media: consulta,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

function renderLayout() {
  const router = createMemoryRouter(
    [
      {
        path: "/backoffice",
        element: <BackofficeLayout />,
        children: [
          { index: true, element: <p>Inicio</p> },
          { path: "clientes", element: <p>Listado de clientes</p> },
        ],
      },
      { path: "/backoffice/ingresar", element: <p>Ingreso</p> },
    ],
    { initialEntries: ["/backoffice"] },
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

describe("BackofficeLayout", () => {
  beforeEach(() => {
    vi.mocked(getSesion).mockResolvedValue(EJECUTIVO);
    vi.mocked(obtenerResumenAlertas).mockResolvedValue({ pendientes: 3, umbrales: [30] });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("keeps the links and the user in the bar on a wide screen", async () => {
    pantalla(false);
    renderLayout();

    // The links that need a permission appear once the session has loaded.
    const nav = screen.getByRole("navigation");
    expect(await within(nav).findByRole("link", { name: "Clientes" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Abrir menú/ })).not.toBeInTheDocument();
  });

  it("moves the links and the user into a menu on a narrow screen", async () => {
    pantalla(true);
    const user = userEvent.setup();
    const router = renderLayout();

    const abrir = await screen.findByRole("button", { name: "Abrir menú, 3 alertas pendientes" });
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cerrar sesión" })).not.toBeInTheDocument();
    expect(abrir).toHaveAttribute("aria-expanded", "false");

    await user.click(abrir);

    const menu = screen.getByRole("dialog", { name: "Menú del backoffice" });
    const nav = within(menu).getByRole("navigation");
    expect(within(nav).getByRole("link", { name: "Alertas, 3 pendientes" })).toBeInTheDocument();
    expect(within(menu).getByText("Ejecutivo de Prueba · Ejecutivo")).toBeInTheDocument();
    expect(within(menu).getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();

    // Choosing a link goes there and closes the menu.
    await user.click(within(nav).getByRole("link", { name: "Clientes" }));
    expect(router.state.location.pathname).toBe("/backoffice/clientes");
    await vi.waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Menú del backoffice" })).not.toBeInTheDocument(),
    );
  });

  it("words a single pending alert in the singular", async () => {
    pantalla(true);
    vi.mocked(obtenerResumenAlertas).mockResolvedValue({ pendientes: 1, umbrales: [30] });
    renderLayout();

    expect(await screen.findByRole("button", { name: "Abrir menú, 1 alerta pendiente" })).toBeInTheDocument();
  });

  it("closes the menu with its close button", async () => {
    pantalla(true);
    const user = userEvent.setup();
    renderLayout();

    await user.click(await screen.findByRole("button", { name: /Abrir menú/ }));
    await user.click(screen.getByRole("button", { name: "Cerrar menú" }));

    await vi.waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Menú del backoffice" })).not.toBeInTheDocument(),
    );
  });

  it("signs out from the menu", async () => {
    pantalla(true);
    vi.mocked(logout).mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderLayout();

    await user.click(await screen.findByRole("button", { name: /Abrir menú/ }));
    await user.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    expect(logout).toHaveBeenCalled();
  });
});
