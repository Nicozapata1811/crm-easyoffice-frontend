import { useMemo, useState } from "react";
import FileDownloadOutlined from "@mui/icons-material/FileDownloadOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";

import { PageHeading } from "../../../components/PageHeading";
import { formatearEntero, formatearFecha, formatearPesos } from "../../../lib/formato";
import { dashboardService } from "./dashboardService";
import { IndicadorCard } from "./IndicadorCard";
import type { IndicadoresPanel } from "../../../types/panel";
import { BarrasGrafico, EstadoContratosGrafico, VentasPorDiaGrafico, type Barra } from "./GraficosPanel";
import { PERIODOS, resolverPeriodo, type PeriodoId } from "./periodos";

const NOTA_VENTAS =
  "Solo ventas pagadas en línea. Los contratos registrados en el backoffice sin pago en línea no se cuentan.";

export function PanelOperativo() {
  const [periodoId, setPeriodoId] = useState<PeriodoId>("mes-actual");
  const periodo = resolverPeriodo(periodoId);
  const { data, isPending, isError } = useQuery({
    queryKey: ["indicadores", periodo],
    queryFn: ({ signal }) => dashboardService.getIndicators(periodo, signal),
    placeholderData: keepPreviousData,
  });
  const exportar = useMutation({ mutationFn: () => dashboardService.exportIndicators(periodo) });

  const al = data ? `Al ${formatearFecha(data.fecha_referencia)}` : "";

  return (
    <Box sx={{ maxWidth: 1200, mx: "auto" }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 2 }}>
        <PageHeading
          titulo="Panel operativo"
          bajada={`${formatearFecha(periodo.desde)} – ${formatearFecha(periodo.hasta)}`}
        />
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, alignSelf: "flex-start" }}>
          <TextField
            select
            label="Período"
            size="small"
            value={periodoId}
            onChange={(event) => setPeriodoId(event.target.value as PeriodoId)}
            sx={{ minWidth: 200 }}
          >
            {PERIODOS.map(({ id, etiqueta }) => (
              <MenuItem key={id} value={id}>
                {etiqueta}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="outlined"
            onClick={() => exportar.mutate()}
            disabled={!data || exportar.isPending}
            startIcon={
              exportar.isPending ? <CircularProgress size={16} /> : <FileDownloadOutlined />
            }
          >
            Exportar a Excel
          </Button>
        </Box>
      </Box>

      {exportar.isError && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => exportar.reset()}>
          No pudimos generar el archivo Excel. Intenta nuevamente.
        </Alert>
      )}

      {isPending && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress aria-label="Cargando indicadores" />
        </Box>
      )}
      {isError && (
        <Alert severity="error">No pudimos cargar los indicadores. Intenta nuevamente.</Alert>
      )}

      {data && (
        <>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
              gap: 2.5,
              mb: 3,
            }}
          >
            <IndicadorCard
              etiqueta="Total de clientes"
              valor={formatearEntero(data.clientes.total)}
            />
            <IndicadorCard
              etiqueta="Clientes nuevos"
              valor={formatearEntero(data.clientes.nuevos)}
              detalle="En el período"
            />
            <IndicadorCard
              etiqueta="Servicios activos"
              valor={formatearEntero(data.servicios.activos)}
              detalle={`Contratos vigentes · ${al.toLowerCase()}`}
            />
            <IndicadorCard
              etiqueta="Servicios por vencer"
              valor={formatearEntero(data.servicios.por_vencer)}
              detalle={`En los próximos ${data.servicios.dias_aviso} días · ${al.toLowerCase()}`}
              tono="atencion"
            />
            <IndicadorCard
              etiqueta="Servicios vencidos"
              valor={formatearEntero(data.servicios.vencidos)}
              detalle={al}
              tono="alerta"
            />
            <IndicadorCard
              etiqueta="Ventas totales"
              valor={formatearPesos(data.ventas.total)}
              detalle="Pagadas en línea, en el período"
            />
            <IndicadorCard
              etiqueta="Trámites pendientes"
              valor={formatearEntero(data.tramites_pendientes)}
              detalle={al}
            />
            <IndicadorCard
              etiqueta="Documentos pendientes de firma"
              valor={formatearEntero(data.documentos_pendientes_firma)}
              detalle={al}
            />
          </Box>

          <Graficos data={data} al={al} />
          <Typography sx={{ mt: 1.5, fontSize: 12.5, color: "text.hint" }}>{NOTA_VENTAS}</Typography>
        </>
      )}
    </Box>
  );
}

const GRILLA_DOS = { display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2.5 } as const;

function aBarrasDeVentas(filas: { nombre: string; monto: number; cantidad: number }[]): Barra[] {
  return filas.map(({ nombre, monto, cantidad }) => ({
    nombre,
    valor: monto,
    detalle: `${formatearPesos(monto)} · ${formatearEntero(cantidad)} ${cantidad === 1 ? "venta" : "ventas"}`,
  }));
}

/** The charts under the indicator tiles; memoised so they redraw only on new data. */
function Graficos({ data, al }: { data: IndicadoresPanel; al: string }) {
  const porServicio = useMemo(
    () => aBarrasDeVentas(data.ventas.por_servicio.map(({ servicio, ...venta }) => ({ nombre: servicio, ...venta }))),
    [data.ventas.por_servicio],
  );
  const porEjecutivo = useMemo(
    () => aBarrasDeVentas(data.ventas.por_ejecutivo.map(({ ejecutivo, ...venta }) => ({ nombre: ejecutivo, ...venta }))),
    [data.ventas.por_ejecutivo],
  );
  const porMotivo = useMemo(
    () =>
      data.tramites_pendientes_por_motivo.map(({ nombre, cantidad }) => ({
        nombre,
        valor: cantidad,
        detalle: `${formatearEntero(cantidad)} ${cantidad === 1 ? "trámite" : "trámites"}`,
      })),
    [data.tramites_pendientes_por_motivo],
  );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
      <VentasPorDiaGrafico dias={data.ventas.por_dia} />
      <Box sx={GRILLA_DOS}>
        <EstadoContratosGrafico
          activos={data.servicios.activos}
          porVencer={data.servicios.por_vencer}
          vencidos={data.servicios.vencidos}
          dias={data.servicios.dias_aviso}
        />
        <BarrasGrafico
          titulo="Trámites pendientes por motivo"
          bajada={al}
          barras={porMotivo}
          formato={formatearEntero}
          columnaValor="Trámites"
          vacio="Sin trámites pendientes."
        />
      </Box>
      <Box sx={GRILLA_DOS}>
        <BarrasGrafico
          titulo="Ventas por servicio"
          barras={porServicio}
          formato={formatearPesos}
          columnaValor="Ventas"
          vacio="Sin ventas en el período."
        />
        <BarrasGrafico
          titulo="Ventas por ejecutivo"
          barras={porEjecutivo}
          formato={formatearPesos}
          columnaValor="Ventas"
          vacio="Sin ventas en el período."
        />
      </Box>
    </Box>
  );
}
