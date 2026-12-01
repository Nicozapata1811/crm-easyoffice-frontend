/**
 * The dashboard's charts (Chart.js). Each is a titled card whose figures are
 * also in a hidden table (see `components/Grafico`). Colours come from
 * `palette.graficos`: one hue for magnitudes, the status trio only for the
 * contracts' state.
 */

import { useMemo, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import { alpha, useTheme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import { Chart, type ChartConfiguration } from "chart.js";

import { Grafico } from "../../../components/Grafico";
import { valoresAlFinal } from "../../../components/graficoValores";
import { formatearEntero, formatearFecha, formatearPesos } from "../../../lib/formato";
import type { VentaPorDia } from "../../../types/panel";

const TAMANO_ETIQUETA = 13;
const fuenteEtiqueta = () => `${TAMANO_ETIQUETA}px ${Chart.defaults.font.family ?? "sans-serif"}`;
const anchoMaximoEtiqueta = (anchoGrafico: number) => Math.floor(anchoGrafico * 0.4);

/** `texto`, shortened with "…" until it fits `ancho` pixels in `ctx`'s font. */
function recortar(ctx: CanvasRenderingContext2D, texto: string, ancho: number): string {
  if (ctx.measureText(texto).width <= ancho) return texto;
  let corto = texto;
  while (corto.length > 1 && ctx.measureText(`${corto}…`).width > ancho) corto = corto.slice(0, -1);
  return `${corto.trimEnd()}…`;
}
const fechaCorta = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short" });
const compacto = new Intl.NumberFormat("es-CL", { notation: "compact", maximumFractionDigits: 1 });

/** "1 nov", from YYYY-MM-DD without shifting it through UTC. */
function formatearDia(iso: string): string {
  const [anio, mes, dia] = iso.split("-").map(Number);
  return fechaCorta.format(new Date(anio, mes - 1, dia));
}

const ventasTexto = (cantidad: number) =>
  `${formatearEntero(cantidad)} ${cantidad === 1 ? "venta" : "ventas"}`;

function Tarjeta({ titulo, bajada, children }: { titulo: string; bajada?: string; children: ReactNode }) {
  return (
    <Paper component="section" aria-label={titulo} sx={{ p: 3, position: "relative", minWidth: 0 }}>
      <Typography variant="h2" component="h2" sx={{ mb: bajada ? 0.25 : 2 }}>
        {titulo}
      </Typography>
      {bajada && (
        <Typography sx={{ fontSize: 12.5, color: "text.hint", mb: 2 }}>{bajada}</Typography>
      )}
      {children}
    </Paper>
  );
}

function Vacio({ children }: { children: ReactNode }) {
  return <Typography sx={{ fontSize: 14, color: "text.hint" }}>{children}</Typography>;
}

function Tabla({ titulo, columnas, filas }: { titulo: string; columnas: string[]; filas: string[][] }) {
  return (
    <table>
      <caption>{titulo}</caption>
      <thead>
        <tr>
          {columnas.map((columna) => (
            <th key={columna} scope="col">
              {columna}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filas.map((fila) => (
          <tr key={fila[0]}>
            {fila.map((celda, indice) => (indice === 0 ? <th key={indice} scope="row">{celda}</th> : <td key={indice}>{celda}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Paid sales per day of the period, as an area line. */
export function VentasPorDiaGrafico({ dias }: { dias: VentaPorDia[] }) {
  const tema = useTheme();
  const { serie } = tema.palette.graficos;
  const hayVentas = dias.some((dia) => dia.monto > 0);

  const configuracion = useMemo<ChartConfiguration<"line">>(
    () => ({
      type: "line",
      data: {
        labels: dias.map((dia) => formatearDia(dia.fecha)),
        datasets: [
          {
            data: dias.map((dia) => dia.monto),
            borderColor: serie,
            backgroundColor: alpha(serie, 0.12),
            borderWidth: 2,
            fill: "origin",
            // Monotone: the curve never dips below zero or past a real value.
            cubicInterpolationMode: "monotone",
            pointRadius: dias.length <= 31 ? 2.5 : 0,
            pointHoverRadius: 5,
            pointBackgroundColor: serie,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 300 },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            displayColors: false,
            callbacks: {
              title: (puntos) => formatearFecha(dias[puntos[0].dataIndex].fecha),
              label: (punto) => {
                const dia = dias[punto.dataIndex];
                return `${formatearPesos(dia.monto)} · ${ventasTexto(dia.cantidad)}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: tema.palette.divider },
            ticks: { maxTicksLimit: 10, maxRotation: 0, autoSkip: true },
          },
          y: {
            beginAtZero: true,
            grid: { color: tema.palette.divider },
            border: { display: false },
            ticks: { maxTicksLimit: 5, callback: (valor) => `$${compacto.format(Number(valor))}` },
          },
        },
      },
    }),
    [dias, serie, tema.palette.divider],
  );

  const total = dias.reduce((suma, dia) => suma + dia.monto, 0);
  const cantidad = dias.reduce((suma, dia) => suma + dia.cantidad, 0);

  return (
    <Tarjeta
      titulo="Ventas por día"
      bajada={hayVentas ? `${formatearPesos(total)} · ${ventasTexto(cantidad)} pagadas en línea` : undefined}
    >
      {hayVentas ? (
        <Grafico
          configuracion={configuracion}
          alto={240}
          tabla={
            <Tabla
              titulo="Ventas por día"
              columnas={["Día", "Monto", "Ventas"]}
              filas={dias
                .filter((dia) => dia.cantidad > 0)
                .map((dia) => [formatearFecha(dia.fecha), formatearPesos(dia.monto), formatearEntero(dia.cantidad)])}
            />
          }
        />
      ) : (
        <Vacio>Sin ventas en el período.</Vacio>
      )}
    </Tarjeta>
  );
}

interface Contratos {
  activos: number;
  porVencer: number;
  vencidos: number;
  dias: number;
}

/**
 * The contracts split by state in one segmented bar. `por_vencer` is part
 * of `activos`, so "Al día" is the difference.
 */
export function EstadoContratosGrafico({ activos, porVencer, vencidos, dias }: Contratos) {
  const tema = useTheme();
  const { alDia: colorAlDia, porVencer: colorPorVencer, vencido: colorVencido } = tema.palette.graficos;
  const partes = useMemo(
    () => [
      { nombre: "Al día", valor: Math.max(activos - porVencer, 0), color: colorAlDia },
      { nombre: `Por vencer (${dias} días)`, valor: porVencer, color: colorPorVencer },
      { nombre: "Vencidos", valor: vencidos, color: colorVencido },
    ],
    [activos, porVencer, vencidos, dias, colorAlDia, colorPorVencer, colorVencido],
  );
  const total = partes.reduce((suma, parte) => suma + parte.valor, 0);

  const configuracion = useMemo<ChartConfiguration<"bar">>(
    () => ({
      type: "bar",
      data: {
        labels: ["Contratos"],
        datasets: partes.map((parte) => ({
          label: `${parte.nombre} · ${formatearEntero(parte.valor)}`,
          data: [parte.valor],
          backgroundColor: parte.color,
          borderColor: tema.palette.background.paper,
          borderWidth: 2,
          borderSkipped: false,
          borderRadius: 4,
          barThickness: 40,
        })),
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 300 },
        plugins: {
          legend: {
            position: "bottom",
            align: "start",
            labels: { usePointStyle: true, pointStyle: "rectRounded", boxWidth: 10, padding: 16, font: { size: 12.5 } },
          },
          tooltip: {
            callbacks: {
              title: () => "",
              label: (punto) => {
                const parte = partes[punto.datasetIndex];
                const porcentaje = total ? Math.round((parte.valor / total) * 100) : 0;
                return `${parte.nombre}: ${formatearEntero(parte.valor)} (${porcentaje} %)`;
              },
            },
          },
        },
        scales: {
          x: { stacked: true, display: false, max: total || 1 },
          y: { stacked: true, display: false },
        },
      },
    }),
    [partes, total, tema.palette.background.paper],
  );

  return (
    <Tarjeta titulo="Estado de los contratos" bajada={`${formatearEntero(total)} contratos`}>
      {total > 0 ? (
        <Grafico
          configuracion={configuracion}
          alto={110}
          tabla={
            <Tabla
              titulo="Estado de los contratos"
              columnas={["Estado", "Contratos"]}
              filas={partes.map((parte) => [parte.nombre, formatearEntero(parte.valor)])}
            />
          }
        />
      ) : (
        <Vacio>Sin contratos en el período.</Vacio>
      )}
    </Tarjeta>
  );
}

export interface Barra {
  nombre: string;
  valor: number;
  /** Tooltip line, e.g. "$59.990 · 2 ventas". */
  detalle: string;
}

interface BarrasProps {
  titulo: string;
  barras: Barra[];
  formato: (valor: number) => string;
  columnaValor: string;
  vacio: string;
  bajada?: string;
}

/** Ranked horizontal bars in one hue, each value printed past its bar. */
export function BarrasGrafico({ titulo, barras, formato, columnaValor, vacio, bajada }: BarrasProps) {
  const tema = useTheme();
  const { serie } = tema.palette.graficos;

  const configuracion = useMemo<ChartConfiguration<"bar">>(
    () => ({
      type: "bar",
      data: {
        labels: barras.map((barra) => barra.nombre),
        datasets: [
          {
            data: barras.map((barra) => barra.valor),
            backgroundColor: serie,
            hoverBackgroundColor: alpha(serie, 0.8),
            borderRadius: 4,
            borderSkipped: "start",
            barThickness: 18,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 300 },
        layout: { padding: { right: 96 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            displayColors: false,
            callbacks: { label: (punto) => barras[punto.dataIndex].detalle },
          },
        },
        scales: {
          x: { display: false, beginAtZero: true },
          y: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: tema.palette.text.primary,
              font: { size: TAMANO_ETIQUETA },
              // On a narrow screen a long name is shortened with "…"; the
              // tooltip and the hidden table keep it whole.
              callback(_valor, indice) {
                const ctx = this.chart.ctx;
                ctx.save();
                ctx.font = fuenteEtiqueta();
                const nombre = recortar(ctx, barras[indice].nombre, anchoMaximoEtiqueta(this.chart.width));
                ctx.restore();
                return nombre;
              },
            },
            // As wide as the longest name, up to 40 % of the chart, so no
            // name is cut at the left edge.
            afterFit: (escala) => {
              const { ctx } = escala;
              ctx.save();
              ctx.font = fuenteEtiqueta();
              const ancho = Math.max(...barras.map((barra) => ctx.measureText(barra.nombre).width));
              ctx.restore();
              escala.width = Math.min(Math.ceil(ancho), anchoMaximoEtiqueta(escala.chart.width)) + 16;
            },
          },
        },
      },
      plugins: [valoresAlFinal(formato, tema.palette.text.secondary)],
    }),
    [barras, formato, serie, tema.palette.text.primary, tema.palette.text.secondary],
  );

  return (
    <Tarjeta titulo={titulo} bajada={bajada}>
      {barras.length > 0 ? (
        <Box>
          <Grafico
            configuracion={configuracion}
            alto={barras.length * 38 + 8}
            tabla={
              <Tabla
                titulo={titulo}
                columnas={["", columnaValor]}
                filas={barras.map((barra) => [barra.nombre, barra.detalle])}
              />
            }
          />
        </Box>
      ) : (
        <Vacio>{vacio}</Vacio>
      )}
    </Tarjeta>
  );
}
