import { createElement, useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import InputAdornment from "@mui/material/InputAdornment";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ArrowForward from "@mui/icons-material/ArrowForward";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import { useQuery } from "@tanstack/react-query";
import { Link as RouterLink } from "react-router-dom";

import { listarServicios } from "../../../api/portal";
import { listarTramites } from "../../../api/tramites";
import { formatearPesos } from "../../../lib/formato";
import { useSesion } from "../../auth/useSesion";
import type { Servicio } from "../../../types/ventas";
import { rutaDeServicio } from "./rutas";
import { agrupar, iconoDeServicio } from "./secciones";

/** Lower case without accents, so "vehiculo" finds "vehículo". */
function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/** The route of a service the client can start now, if any. */
function rutaDisponible(servicio: Servicio): string | undefined {
  return servicio.se_vende_en_portal ? rutaDeServicio(servicio.codigo) : undefined;
}

export function CatalogoServicios() {
  const servicios = useQuery({
    queryKey: ["portal", "servicios"],
    queryFn: ({ signal }) => listarServicios(signal),
  });
  const [busqueda, setBusqueda] = useState("");

  const visibles = (servicios.data ?? []).filter((servicio) => servicio.visible_en_portal);
  const termino = normalizar(busqueda.trim());
  const encontrados = termino
    ? visibles.filter((servicio) =>
        normalizar(`${servicio.nombre} ${servicio.descripcion}`).includes(termino),
      )
    : visibles;
  const grupos = agrupar(encontrados);

  // A bookable card with no route is an admin change the frontend cannot
  // serve yet: say so while developing instead of failing in production.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    for (const servicio of servicios.data ?? []) {
      if (servicio.visible_en_portal && servicio.se_vende_en_portal && !rutaDeServicio(servicio.codigo)) {
        console.warn(
          `El servicio "${servicio.codigo}" se vende en el portal, pero no tiene ruta en ` +
            "CatalogoServicios/rutas.ts: se muestra como Próximamente.",
        );
      }
    }
  }, [servicios.data]);

  return (
    <>
      {/* The whole landing fits a desktop screen without scrolling: a slim
          hero with the search beside the title, then every section in one
          row of cards. Narrower screens stack them. */}
      <Box
        component="section"
        sx={{
          bgcolor: "primary.soft",
          borderRadius: 3,
          px: { xs: 3, md: 4 },
          py: { xs: 3, md: 3 },
          mb: 3.5,
          display: "flex",
          alignItems: { md: "center" },
          flexDirection: { xs: "column", md: "row" },
          justifyContent: "space-between",
          gap: { xs: 2.5, md: 4 },
        }}
      >
        <Box>
          <Typography
            sx={{
              fontSize: 11.5,
              fontWeight: 600,
              letterSpacing: ".08em",
              textTransform: "uppercase",
              color: "primary.strong",
              mb: 0.75,
            }}
          >
            Trámites en línea
          </Typography>
          <Typography variant="h1" sx={{ fontSize: { xs: 26, md: 30 }, mb: 0.5 }}>
            ¿Qué trámite necesitas hoy?
          </Typography>
          <Typography sx={{ color: "text.secondary", fontSize: 14.5 }}>
            Elige un servicio para comenzar. Tus datos se completan desde trámites anteriores.
          </Typography>
        </Box>
        <TextField
          placeholder="Buscar trámite o documento"
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
          slotProps={{
            htmlInput: { "aria-label": "Buscar servicio" },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlined sx={{ color: "text.hint" }} />
                </InputAdornment>
              ),
            },
          }}
          sx={{ width: { xs: "100%", md: 380 }, flexShrink: 0, bgcolor: "background.paper", borderRadius: 1 }}
        />
      </Box>

      {servicios.isPending ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
          <CircularProgress aria-label="Cargando servicios" />
        </Box>
      ) : servicios.isError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void servicios.refetch()}>
              Reintentar
            </Button>
          }
        >
          No pudimos cargar los servicios. Intenta de nuevo en unos minutos.
        </Alert>
      ) : visibles.length === 0 ? (
        <Typography sx={{ color: "text.secondary" }}>Pronto publicaremos nuestros servicios.</Typography>
      ) : encontrados.length === 0 ? (
        <Typography sx={{ color: "text.secondary" }}>
          No encontramos servicios para «{busqueda.trim()}».
        </Typography>
      ) : (
        <Box
          sx={{
            display: "grid",
            // Each section is as wide as its number of cards, so every card
            // in the row has the same width.
            gridTemplateColumns: {
              xs: "1fr",
              lg: grupos.map((grupo) => `${grupo.servicios.length}fr`).join(" "),
            },
            gap: { xs: 3.5, lg: 2.5 },
          }}
        >
          {grupos.map(({ seccion, servicios: deLaSeccion }, posicion) => (
            <Box
              component="section"
              key={seccion.titulo}
              aria-labelledby={`seccion-catalogo-${posicion}`}
              sx={{ minWidth: 0, display: "flex", flexDirection: "column" }}
            >
              <Typography variant="h2" id={`seccion-catalogo-${posicion}`} sx={{ fontSize: 17, mb: 0.25 }}>
                {seccion.titulo}
              </Typography>
              <Typography
                sx={{
                  color: "text.secondary",
                  fontSize: 13,
                  mb: 1.5,
                  whiteSpace: { lg: "nowrap" },
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {seccion.bajada}
              </Typography>
              <Box
                sx={{
                  flex: 1,
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "1fr",
                    sm: "repeat(2, 1fr)",
                    lg: `repeat(${deLaSeccion.length}, minmax(0, 1fr))`,
                  },
                  gap: 1.5,
                }}
              >
                {deLaSeccion.map((servicio) => (
                  <TarjetaServicio key={servicio.codigo} servicio={servicio} />
                ))}
              </Box>
            </Box>
          ))}
        </Box>
      )}

      <TramitesEnCurso />
    </>
  );
}

/** For a logged-in client: how many of their cases are under way. */
function TramitesEnCurso() {
  const { data: usuario } = useSesion();
  const esCliente = usuario?.tipo === "cliente";
  const tramites = useQuery({
    queryKey: ["portal", "tramites", "lista"],
    queryFn: ({ signal }) => listarTramites(signal),
    enabled: esCliente,
  });
  const enCurso = (tramites.data?.results ?? []).filter((tramite) => tramite.estado !== "completado").length;
  if (!esCliente || enCurso === 0) return null;

  return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.25,
          mt: 3,
          pt: 2.5,
          borderTop: 1, borderColor: "divider",
        }}
      >
        <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
          {enCurso === 1 ? "Tienes 1 trámite en curso —" : `Tienes ${enCurso} trámites en curso —`}
        </Typography>
        <Box
          component={RouterLink}
          to="/mis-tramites"
          sx={{
            fontSize: 12,
            px: 1.5,
            py: 0.75,
            borderRadius: 20,
            bgcolor: "primary.soft",
            color: "text.primary",
            fontWeight: 500,
            textDecoration: "none",
          }}
        >
          Ver mis trámites →
        </Box>
      </Box>
  );
}

/**
 * One service card. A service the client can start now is a link to its
 * flow; the rest are shown dimmed as "Próximamente" and do nothing.
 */
function TarjetaServicio({ servicio }: { servicio: Servicio }) {
  const ruta = rutaDisponible(servicio);
  const enlace = ruta ? { component: RouterLink, to: ruta } : {};

  return (
    <Paper
      {...enlace}
      sx={{
        p: 2.25,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        color: "inherit",
        textDecoration: "none",
        opacity: ruta ? 1 : 0.55,
        cursor: ruta ? "pointer" : "default",
        transition: "border-color .15s, box-shadow .15s, transform .15s",
        "&:hover": ruta
          ? { borderColor: "primary.main", boxShadow: "0 6px 20px rgba(28,28,28,.08)", transform: "translateY(-2px)" }
          : undefined,
        "&:hover .comenzar": { bgcolor: "primary.main", color: "text.primary" },
        "&:focus-visible": ruta ? { outline: "2px solid", outlineColor: "primary.strong" } : undefined,
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1.5 }}>
        <Box
          aria-hidden
          sx={{
            width: 38,
            height: 38,
            flexShrink: 0,
            borderRadius: 2,
            display: "grid",
            placeItems: "center",
            bgcolor: ruta ? "primary.soft" : "neutral.soft",
            color: ruta ? "primary.strong" : "text.secondary",
          }}
        >
          {createElement(iconoDeServicio(servicio.codigo), { fontSize: "small" })}
        </Box>
        {ruta ? (
          <Box
            sx={{
              fontSize: 10.5,
              fontWeight: 600,
              color: "primary.strong",
              bgcolor: "primary.soft",
              px: 1,
              py: 0.375,
              borderRadius: 20,
              whiteSpace: "nowrap",
            }}
          >
            Disponible ahora
          </Box>
        ) : (
          <Box
            sx={{
              fontSize: 10.5,
              bgcolor: "background.default",
              border: 1,
              borderColor: "divider",
              px: 1,
              py: 0.375,
              borderRadius: 20,
              color: "text.secondary",
              whiteSpace: "nowrap",
            }}
          >
            Próximamente
          </Box>
        )}
      </Box>

      <Typography variant="h3" sx={{ fontSize: 15.5, mb: 0.5, lineHeight: 1.3 }}>
        {servicio.nombre}
      </Typography>
      <Typography
        sx={{
          fontSize: 12.8,
          color: "text.secondary",
          mb: 1.75,
          lineHeight: 1.5,
          display: "-webkit-box",
          WebkitLineClamp: 3,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
        }}
      >
        {servicio.descripcion}
      </Typography>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          borderTop: 1,
          borderColor: "divider",
          pt: 1.5,
          mt: "auto",
        }}
      >
        {/* ASSUMPTION: pending validation with Easy Office. Prices are not
            confirmed. A price that does not include VAT (the documents' list
            prices, "más IVA") says so; whether the others include it is
            unresolved (RN-44). */}
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 11, color: "text.hint" }}>Precio</Typography>
          <Typography sx={{ fontSize: 14.5, fontWeight: 600, whiteSpace: "nowrap" }}>
            {servicio.precio_base === null
              ? "Por confirmar"
              : `${formatearPesos(Number(servicio.precio_base))}${servicio.precio_incluye_iva ? "" : " + IVA"}`}
          </Typography>
        </Box>
        {ruta && (
          <Box
            className="comenzar"
            aria-hidden
            title="Comenzar"
            sx={{
              width: 32,
              height: 32,
              flexShrink: 0,
              borderRadius: "50%",
              display: "grid",
              placeItems: "center",
              bgcolor: "primary.soft",
              color: "primary.strong",
              transition: "background-color .15s, color .15s",
            }}
          >
            <ArrowForward sx={{ fontSize: 17 }} />
          </Box>
        )}
      </Box>
    </Paper>
  );
}
