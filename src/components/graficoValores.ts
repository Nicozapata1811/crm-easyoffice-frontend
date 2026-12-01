/** A Chart.js plugin for `Grafico`'s ranked bars. */

import { Chart, type Plugin } from "chart.js";

/** Prints each bar's value just past its end, in `color`, formatted by `formato`. */
export function valoresAlFinal(formato: (valor: number) => string, color: string): Plugin<"bar"> {
  return {
    id: "valoresAlFinal",
    afterDatasetsDraw(grafico) {
      const { ctx } = grafico;
      ctx.save();
      ctx.font = `600 12.5px ${Chart.defaults.font.family ?? "sans-serif"}`;
      ctx.fillStyle = color;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      grafico.data.datasets.forEach((dataset, indice) => {
        grafico.getDatasetMeta(indice).data.forEach((barra, posicion) => {
          const { x, y } = barra.getProps(["x", "y"], true) as { x: number; y: number };
          ctx.fillText(formato(Number(dataset.data[posicion] ?? 0)), x + 8, y);
        });
      });
      ctx.restore();
    },
  };
}
