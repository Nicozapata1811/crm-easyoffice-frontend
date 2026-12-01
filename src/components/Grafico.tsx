/**
 * A Chart.js chart on a canvas, with its figures in a hidden table.
 *
 * Chart.js draws on a canvas, which screen readers cannot read: the canvas is
 * hidden from them and `tabla` (a visually hidden table with the same
 * figures) stands in for it. Only the Chart.js parts the app uses are
 * registered, so the bundle stays small.
 */

import { useEffect, useRef, type ReactNode } from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartConfiguration,
  type ChartType,
} from "chart.js";

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
);

interface GraficoProps<T extends ChartType> {
  /** Memoise it: a new configuration redraws the chart. */
  configuracion: ChartConfiguration<T>;
  /** Height of the drawing area in pixels; the width follows the container. */
  alto: number;
  /** The same figures as a table, for screen readers and tests. */
  tabla: ReactNode;
}

export function Grafico<T extends ChartType>({ configuracion, alto, tabla }: GraficoProps<T>) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const tema = useTheme();

  useEffect(() => {
    const canvas = lienzo.current;
    if (!canvas) return;
    Chart.defaults.font.family = tema.typography.fontFamily;
    Chart.defaults.color = tema.palette.text.secondary;
    const grafico = new Chart(canvas, configuracion);
    return () => grafico.destroy();
  }, [configuracion, tema]);

  return (
    <>
      <Box sx={{ position: "relative", height: alto }}>
        <canvas ref={lienzo} aria-hidden="true" />
      </Box>
      <Box
        sx={{
          position: "absolute",
          width: 1,
          height: 1,
          p: 0,
          m: -1,
          overflow: "hidden",
          clip: "rect(0 0 0 0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      >
        {tabla}
      </Box>
    </>
  );
}
