/** Shell for Easy Office staff. */

import { useState } from "react";
import AppBar from "@mui/material/AppBar";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import { useTheme } from "@mui/material/styles";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import CloseRounded from "@mui/icons-material/CloseRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";
import { Outlet, useNavigate } from "react-router-dom";

import { Marca } from "../components/Marca";
import { NavLinks } from "../components/NavLinks";
import { PERMISOS } from "../features/auth/permisos";
import { tienePermiso, useLogout, useSesion } from "../features/auth/useSesion";
import { useResumenAlertas } from "../features/backoffice/Alertas/useAlertas";
import { RUTA_INGRESO } from "../routes/RequireAuth";

const RUTA_ALERTAS = "/backoffice/alertas";
const ID_MENU = "menu-backoffice";

const LINKS: { to: string; label: string; end?: boolean; permiso?: string }[] = [
  { to: "/backoffice", label: "Panel", end: true, permiso: PERMISOS.verPanelOperativo },
  { to: "/backoffice/clientes", label: "Clientes", permiso: PERMISOS.verClientes },
  { to: RUTA_ALERTAS, label: "Alertas", permiso: PERMISOS.verAlertas },
  { to: "/backoffice/tramites", label: "Trámites", permiso: PERMISOS.verTramites },
  { to: "/backoffice/ventas", label: "Ventas", permiso: PERMISOS.verVentas },
  { to: "/backoffice/tipos-tramite", label: "Tipos de trámite" },
  { to: "/backoffice/auditoria", label: "Auditoría", permiso: PERMISOS.consultarAuditoria },
];

export function BackofficeLayout() {
  const { data: usuario } = useSesion();
  const logout = useLogout();
  const navigate = useNavigate();
  const { data: resumenAlertas } = useResumenAlertas(tienePermiso(usuario, PERMISOS.verAlertas));
  const pendientes = resumenAlertas?.pendientes ?? 0;
  // Below `lg` the brand, the links and the user do not fit one row: the
  // links and the user move into a side menu, so no page scrolls sideways.
  const compacto = useMediaQuery(useTheme().breakpoints.down("lg"), { noSsr: true });
  const [menuAbierto, setMenuAbierto] = useState(false);

  const links = LINKS.filter(({ permiso }) => !permiso || tienePermiso(usuario, permiso)).map((link) =>
    link.to === RUTA_ALERTAS && pendientes > 0
      ? { ...link, insignia: { cantidad: pendientes, que: "pendientes" } }
      : link,
  );

  const cerrarSesion = () =>
    logout.mutate(undefined, { onSettled: () => navigate(RUTA_INGRESO, { replace: true }) });
  const cerrarMenu = () => setMenuAbierto(false);
  const quien = usuario ? `${usuario.name || usuario.email} · ${usuario.rol ?? "Sin rol"}` : "";

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <AppBar position="static" color="default">
        <Toolbar sx={{ gap: 3 }}>
          <Marca contexto="Backoffice" />
          {compacto ? (
            <IconButton
              edge="end"
              onClick={() => setMenuAbierto(true)}
              aria-label={
                pendientes === 0
                  ? "Abrir menú"
                  : `Abrir menú, ${pendientes} ${pendientes === 1 ? "alerta pendiente" : "alertas pendientes"}`
              }
              aria-controls={ID_MENU}
              aria-expanded={menuAbierto}
              sx={{ ml: "auto" }}
            >
              <Badge color="error" variant="dot" invisible={pendientes === 0}>
                <MenuRounded />
              </Badge>
            </IconButton>
          ) : (
            <>
              <NavLinks links={links} />
              {usuario && (
                <Box sx={{ ml: "auto", display: "flex", alignItems: "center", gap: 2 }}>
                  <Typography sx={{ fontSize: 13.5 }}>{quien}</Typography>
                  <Button
                    variant="outlined"
                    size="small"
                    onClick={cerrarSesion}
                    disabled={logout.isPending}
                  >
                    Cerrar sesión
                  </Button>
                </Box>
              )}
            </>
          )}
        </Toolbar>
      </AppBar>

      {compacto && (
        <Drawer
          anchor="right"
          open={menuAbierto}
          onClose={cerrarMenu}
          slotProps={{ paper: { id: ID_MENU, "aria-label": "Menú del backoffice", sx: { width: 280, maxWidth: "85vw" } } }}
        >
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 2, py: 1.5 }}>
            <Typography sx={{ fontWeight: 600 }}>Menú</Typography>
            <IconButton onClick={cerrarMenu} aria-label="Cerrar menú">
              <CloseRounded />
            </IconButton>
          </Box>
          <Divider />
          <Box sx={{ p: 1.5 }}>
            <NavLinks links={links} orientacion="vertical" onElegir={cerrarMenu} />
          </Box>
          {usuario && (
            <>
              <Divider />
              <Box sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1.5 }}>
                <Typography sx={{ fontSize: 13.5, color: "text.secondary" }}>{quien}</Typography>
                <Button variant="outlined" onClick={cerrarSesion} disabled={logout.isPending}>
                  Cerrar sesión
                </Button>
              </Box>
            </>
          )}
        </Drawer>
      )}

      <Container component="main" maxWidth={false} sx={{ flex: 1, py: 4 }}>
        <Outlet />
      </Container>
    </Box>
  );
}
