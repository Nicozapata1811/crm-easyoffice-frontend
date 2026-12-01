/** All data here is synthetic. */

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "@mui/material/styles";

import { formatearFecha } from "../../../../lib/formato";
import { theme } from "../../../../theme";
import type { IndicadoresPanel, Periodo } from "../../../../types/panel";
import { dashboardService } from "../dashboardService";
import { PanelOperativo } from "../PanelOperativo";
import { resolverPeriodo } from "../periodos";

// jsdom has no canvas: a stand-in records what each chart is asked to draw.
const graficos = vi.hoisted(() => ({
  creados: [] as { config: { type: string }; destroy: ReturnType<typeof import("vitest").vi.fn> }[],
}));
vi.mock("chart.js", async (original) => {
  const { vi: vitest } = await import("vitest");
  class ChartFalso {
    static register = vitest.fn();
    static defaults = { font: {}, color: "" };
    destroy = vitest.fn();
    config: { type: string };
    constructor(_canvas: unknown, config: { type: string }) {
      this.config = config;
      graficos.creados.push(this);
    }
  }
  return { ...(await original<typeof import("chart.js")>()), Chart: ChartFalso };
});

/** The rows of the hidden table that carries a chart's figures. */
function filasDe(region: HTMLElement, tabla: string): string[] {
  const cuerpo = within(region).getByRole("table", { name: tabla }).querySelector("tbody")!;
  return [...cuerpo.querySelectorAll("tr")].map((fila) =>
    [...fila.children].map((celda) => celda.textContent).join(" | "),
  );
}

const INDICADORES_RF14 = [
  "Total de clientes",
  "Clientes nuevos",
  "Servicios activos",
  "Servicios por vencer",
  "Servicios vencidos",
  "Ventas totales",
  "Ventas por servicio",
  "Ventas por ejecutivo",
  "Trámites pendientes",
  "Documentos pendientes de firma",
  "Ventas por día",
  "Estado de los contratos",
  "Trámites pendientes por motivo",
];

function indicadores(periodo: Periodo, cambios: Partial<IndicadoresPanel> = {}): IndicadoresPanel {
  return {
    periodo,
    fecha_referencia: periodo.hasta,
    clientes: { total: 40, nuevos: 5 },
    servicios: { activos: 96, por_vencer: 7, vencidos: 4, dias_aviso: 30 },
    ventas: {
      moneda: "CLP",
      total: 90_000,
      por_servicio: [{ servicio: "Domicilio tributario", monto: 90_000, cantidad: 2 }],
      por_ejecutivo: [
        { ejecutivo: "Ejecutiva de Prueba", monto: 50_000, cantidad: 1 },
        { ejecutivo: "En línea (sin ejecutivo)", monto: 40_000, cantidad: 1 },
      ],
      por_dia: [
        { fecha: periodo.desde, monto: 50_000, cantidad: 1 },
        { fecha: "2026-11-02", monto: 0, cantidad: 0 },
        { fecha: periodo.hasta, monto: 40_000, cantidad: 1 },
      ],
    },
    tramites_pendientes: 18,
    tramites_pendientes_por_motivo: [
      { motivo: "firma", nombre: "Firma pendiente", cantidad: 6 },
      { motivo: "pago", nombre: "Pago pendiente", cantidad: 12 },
    ],
    documentos_pendientes_firma: 6,
    datos_de_ejemplo: [],
    ...cambios,
  };
}

function renderPanel() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <PanelOperativo />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe("PanelOperativo", () => {
  beforeEach(() => {
    graficos.creados.length = 0;
    vi.spyOn(dashboardService, "getIndicators").mockImplementation(async (periodo) =>
      indicadores(periodo),
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it("shows every RF-14 indicator", async () => {
    renderPanel();

    for (const indicador of INDICADORES_RF14) {
      expect(await screen.findByRole("region", { name: indicador })).toBeInTheDocument();
    }
  });

  it("shows no example labels", async () => {
    renderPanel();

    await screen.findByRole("region", { name: "Ventas totales" });
    expect(screen.queryByText(/ejemplo/i)).not.toBeInTheDocument();
  });

  it("dates the point-in-time figures", async () => {
    renderPanel();

    const vencidos = await screen.findByRole("region", { name: "Servicios vencidos" });
    const hasta = resolverPeriodo("mes-actual").hasta;
    expect(within(vencidos).getByText(`Al ${formatearFecha(hasta)}`)).toBeInTheDocument();
  });

  it("charts pending cases by reason", async () => {
    renderPanel();

    const motivos = await screen.findByRole("region", { name: "Trámites pendientes por motivo" });
    expect(filasDe(motivos, "Trámites pendientes por motivo")).toEqual([
      "Firma pendiente | 6 trámites",
      "Pago pendiente | 12 trámites",
    ]);
  });

  it("charts sales per day, listing only the days with sales", async () => {
    renderPanel();

    const porDia = await screen.findByRole("region", { name: "Ventas por día" });
    const { desde, hasta } = resolverPeriodo("mes-actual");
    expect(filasDe(porDia, "Ventas por día")).toEqual([
      `${formatearFecha(desde)} | $50.000 | 1`,
      `${formatearFecha(hasta)} | $40.000 | 1`,
    ]);
    expect(within(porDia).getByText("$90.000 · 2 ventas pagadas en línea")).toBeInTheDocument();
    expect(graficos.creados.map((grafico) => grafico.config.type)).toContain("line");
  });

  it("splits the contracts into up to date, about to expire and expired", async () => {
    renderPanel();

    const contratos = await screen.findByRole("region", { name: "Estado de los contratos" });
    // 96 in force, 7 of them about to expire: 89 up to date.
    expect(filasDe(contratos, "Estado de los contratos")).toEqual([
      "Al día | 89",
      "Por vencer (30 días) | 7",
      "Vencidos | 4",
    ]);
  });

  it("charts sales by service and executive with amount and count", async () => {
    renderPanel();

    const porServicio = await screen.findByRole("region", { name: "Ventas por servicio" });
    expect(filasDe(porServicio, "Ventas por servicio")).toEqual(["Domicilio tributario | $90.000 · 2 ventas"]);
    const porEjecutivo = screen.getByRole("region", { name: "Ventas por ejecutivo" });
    expect(filasDe(porEjecutivo, "Ventas por ejecutivo")).toEqual([
      "Ejecutiva de Prueba | $50.000 · 1 venta",
      "En línea (sin ejecutivo) | $40.000 · 1 venta",
    ]);
  });

  it("destroys its charts when it leaves the screen", async () => {
    const { unmount } = renderPanel();

    await screen.findByRole("region", { name: "Ventas por día" });
    const creados = [...graficos.creados];
    expect(creados.length).toBeGreaterThan(0);
    unmount();

    for (const grafico of creados) expect(grafico.destroy).toHaveBeenCalled();
  });

  it("shows the online sales group and the note on backoffice contracts", async () => {
    renderPanel();

    const porEjecutivo = await screen.findByRole("region", { name: "Ventas por ejecutivo" });
    expect(within(porEjecutivo).getByText("En línea (sin ejecutivo)")).toBeInTheDocument();
    expect(screen.getByText(/Solo ventas pagadas en línea/)).toBeInTheDocument();
  });

  it("shows an empty period without breaking", async () => {
    vi.mocked(dashboardService.getIndicators).mockImplementation(async (periodo) =>
      indicadores(periodo, {
        servicios: { activos: 0, por_vencer: 0, vencidos: 0, dias_aviso: 30 },
        ventas: {
          moneda: "CLP",
          total: 0,
          por_servicio: [],
          por_ejecutivo: [],
          por_dia: [{ fecha: periodo.desde, monto: 0, cantidad: 0 }],
        },
        tramites_pendientes: 0,
        tramites_pendientes_por_motivo: [],
        documentos_pendientes_firma: 0,
      }),
    );
    renderPanel();

    for (const titulo of ["Ventas por día", "Ventas por servicio", "Ventas por ejecutivo"]) {
      const desglose = await screen.findByRole("region", { name: titulo });
      expect(within(desglose).getByText("Sin ventas en el período.")).toBeInTheDocument();
    }
    const motivos = screen.getByRole("region", { name: "Trámites pendientes por motivo" });
    expect(within(motivos).getByText("Sin trámites pendientes.")).toBeInTheDocument();
    const contratos = screen.getByRole("region", { name: "Estado de los contratos" });
    expect(within(contratos).getByText("Sin contratos en el período.")).toBeInTheDocument();
    expect(graficos.creados).toHaveLength(0);
  });

  it("asks for the indicators of the selected period", async () => {
    renderPanel();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("combobox", { name: "Período" }));
    await user.click(screen.getByRole("option", { name: "Últimos 90 días" }));

    await vi.waitFor(() =>
      expect(dashboardService.getIndicators).toHaveBeenLastCalledWith(
        resolverPeriodo("ultimos-90"),
        expect.any(AbortSignal),
      ),
    );
  });

  it("exports the selected period to Excel", async () => {
    const exportar = vi.spyOn(dashboardService, "exportIndicators").mockResolvedValue();
    renderPanel();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Exportar a Excel" }));

    expect(exportar).toHaveBeenCalledWith(resolverPeriodo("mes-actual"));
  });

  it("tells the user when the export fails", async () => {
    vi.spyOn(dashboardService, "exportIndicators").mockRejectedValue(new Error("500"));
    renderPanel();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Exportar a Excel" }));

    expect(await screen.findByText(/No pudimos generar el archivo Excel/)).toBeInTheDocument();
  });
});
