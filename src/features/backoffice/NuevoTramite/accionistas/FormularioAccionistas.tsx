import { useMemo } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormHelperText from "@mui/material/FormHelperText";
import InputAdornment from "@mui/material/InputAdornment";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FieldPath, FormProvider, useFieldArray, useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";

import { crearTramiteBackoffice, editarTramiteBackoffice } from "../../../../api/tramites";
import { DesgloseVenta } from "../../../../components/DesgloseVenta";
import { PageHeading } from "../../../../components/PageHeading";
import { SectionHeading } from "../../../../components/SectionHeading";
import { codigoDeConflicto, erroresDeCampo } from "../../../tramites/errores";
import { BloquePersona } from "../../../tramites/formulario/BloquePersona";
import { CampoTexto, Grilla } from "../../../tramites/formulario/campos";
import type { FormularioPropioProps } from "../formularios";
import {
  ACCIONISTA_VACIO,
  type AcuerdoEntrada,
  type AcuerdoForm,
  ARTICULOS,
  aSolicitudAcuerdo,
  articuloVacio,
  crearAcuerdoSchema,
  empresaDe,
  valoresIniciales,
} from "./schema";

const Campo = CampoTexto<AcuerdoEntrada>;

/**
 * The shareholders' agreement of a SpA (PLT-05): its shareholders agree to
 * change the statutes. Every shareholder signs; Easy Office is not a party.
 * The articles are chosen here and print in this order, numbered from 1.
 */
export function FormularioAccionistas({ formulario, tramite, tipo, clienteId, onCambiarCliente }: FormularioPropioProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const empresa = empresaDe(formulario);
  const schema = useMemo(() => crearAcuerdoSchema(formulario.fecha_min), [formulario.fecha_min]);
  const form = useForm<AcuerdoEntrada, unknown, AcuerdoForm>({
    resolver: zodResolver(schema),
    mode: "onBlur",
    defaultValues: valoresIniciales(formulario, tramite),
  });
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = form;
  const accionistas = useFieldArray({ control, name: "accionistas" });
  const articulos = useFieldArray({ control, name: "articulos" });
  const elegidos = new Set(articulos.fields.map((articulo) => articulo.tipo));

  const enviar = useMutation({
    mutationFn: (datos: AcuerdoForm) => {
      const solicitud = aSolicitudAcuerdo(datos);
      return tramite
        ? editarTramiteBackoffice(tramite.id, solicitud)
        : crearTramiteBackoffice({ ...solicitud, tipo, cliente: clienteId });
    },
    onSuccess: (guardado) => {
      queryClient.setQueryData(["tramites", guardado.id], guardado);
      void queryClient.invalidateQueries({ queryKey: ["tramites", "lista"] });
      navigate(`/backoffice/tramites/${guardado.id}`);
    },
    onError: (error) => {
      for (const [ruta, mensaje] of erroresDeCampo(error)) {
        setError(ruta as FieldPath<AcuerdoEntrada>, { message: mensaje });
      }
    },
  });
  const conflicto = codigoDeConflicto(enviar.error);
  const conErrores = erroresDeCampo(enviar.error).length > 0;

  return (
    <Box sx={{ maxWidth: 820, mx: "auto" }}>
      <PageHeading
        titulo={tramite ? `Editar trámite ${tramite.folio}` : "Acuerdo de accionistas"}
        bajada="Los accionistas de la sociedad acuerdan modificar sus estatutos. Firman todos los accionistas; Easy Office no es parte del acuerdo."
      />

      <FormProvider {...form}>
        <Paper component="form" noValidate onSubmit={handleSubmit((datos) => enviar.mutate(datos))} sx={{ p: 4 }}>
          <SectionHeading texto="Sociedad" primera />
          <Typography sx={{ fontSize: 13.5 }}>
            {empresa.razon_social}{" "}
            <Box component="span" sx={{ color: "text.secondary" }}>
              · RUT {empresa.rut}
            </Box>
          </Typography>
          <Typography sx={{ fontSize: 12.5, color: "text.secondary", mb: 1 }}>
            La razón social actual viene de la ficha del cliente y encabeza el acuerdo.
          </Typography>

          <SectionHeading texto="Accionistas" />
          {accionistas.fields.map((accionista, indice) => (
            <Paper key={accionista.id} variant="outlined" sx={{ p: 2.5, mb: 2 }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1.5 }}>
                <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>Accionista {indice + 1}</Typography>
                {accionistas.fields.length > 1 && (
                  <Button size="small" color="error" onClick={() => accionistas.remove(indice)}>
                    Quitar accionista {indice + 1}
                  </Button>
                )}
              </Box>
              <BloquePersona<AcuerdoEntrada> nombre={`accionistas.${indice}`} etiqueta={`Accionista ${indice + 1}`} civil />
              <Grilla>
                <Campo
                  nombre={`accionistas.${indice}.acciones`}
                  etiqueta="Acciones"
                  inputMode="numeric"
                  helperText="Ordinarias, de la serie única."
                />
                <Campo
                  nombre={`accionistas.${indice}.capital`}
                  etiqueta="Capital que representan"
                  inputMode="numeric"
                  helperText="En pesos, sin puntos."
                  slotProps={{ input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }}
                />
              </Grilla>
            </Paper>
          ))}
          <Button variant="outlined" size="small" onClick={() => accionistas.append({ ...ACCIONISTA_VACIO })}>
            Agregar accionista
          </Button>
          {errors.accionistas?.root?.message && <FormHelperText error>{errors.accionistas.root.message}</FormHelperText>}
          {errors.accionistas?.message && <FormHelperText error>{errors.accionistas.message}</FormHelperText>}

          <SectionHeading texto="Materias que se modifican" />
          <Typography sx={{ fontSize: 12.5, color: "text.secondary", mb: 1.5 }}>
            Elige una o más. Se escriben en el acuerdo en este orden, numeradas desde el 1.
          </Typography>
          {articulos.fields.map((articulo, indice) => (
            <Paper key={articulo.id} variant="outlined" sx={{ p: 2.5, mb: 2 }} role="group" aria-label={`Artículo ${indice + 1}`}>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1, mb: 1.5 }}>
                <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
                  {indice + 1}. {ARTICULOS.find(([tipo]) => tipo === articulo.tipo)?.[1]}
                </Typography>
                <Box sx={{ display: "flex", gap: 0.5 }}>
                  <Button size="small" disabled={indice === 0} onClick={() => articulos.move(indice, indice - 1)}>
                    Subir
                  </Button>
                  <Button
                    size="small"
                    disabled={indice === articulos.fields.length - 1}
                    onClick={() => articulos.move(indice, indice + 1)}
                  >
                    Bajar
                  </Button>
                  <Button size="small" color="error" onClick={() => articulos.remove(indice)}>
                    Quitar
                  </Button>
                </Box>
              </Box>
              {articulo.tipo === "representante" && (
                <Grilla>
                  <Campo
                    nombre={`articulos.${indice}.saliente`}
                    etiqueta="Representante que sale"
                    helperText="Nombre completo de quien deja de ser representante legal y gerente."
                    sx={{ gridColumn: { sm: "1 / -1" } }}
                  />
                  <Campo nombre={`articulos.${indice}.entrante_nombre`} etiqueta="Representante que asume" />
                  <Campo nombre={`articulos.${indice}.entrante_rut`} etiqueta="RUT de quien asume" placeholder="12345678-5" />
                </Grilla>
              )}
              {articulo.tipo === "razon_social" && (
                <Grilla>
                  <Campo
                    nombre={`articulos.${indice}.nueva`}
                    etiqueta="Nueva razón social"
                    helperText={`Reemplaza a «${empresa.razon_social}».`}
                    sx={{ gridColumn: { sm: "1 / -1" } }}
                  />
                </Grilla>
              )}
              {articulo.tipo === "nombre_fantasia" && (
                <Grilla>
                  <Campo nombre={`articulos.${indice}.actual`} etiqueta="Nombre de fantasía actual" />
                  <Campo nombre={`articulos.${indice}.nuevo`} etiqueta="Nuevo nombre de fantasía" />
                </Grilla>
              )}
            </Paper>
          ))}
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {ARTICULOS.filter(([tipo]) => !elegidos.has(tipo)).map(([tipo, texto]) => (
              <Button
                key={tipo}
                variant="outlined"
                size="small"
                onClick={() => articulos.append(articuloVacio(tipo, empresa.nombre_fantasia))}
              >
                Agregar: {texto}
              </Button>
            ))}
          </Box>
          {errors.articulos?.root?.message && <FormHelperText error>{errors.articulos.root.message}</FormHelperText>}
          {errors.articulos?.message && <FormHelperText error>{errors.articulos.message}</FormHelperText>}

          <SectionHeading texto="Mandatario" />
          <Typography sx={{ fontSize: 12.5, color: "text.secondary", mb: 1.5 }}>
            A quien los accionistas facultan para inscribir las modificaciones en el Registro de Empresas y Sociedades.
          </Typography>
          <Grilla>
            <Campo nombre="mandatario.nombre" etiqueta="Nombre del mandatario" />
            <Campo nombre="mandatario.rut" etiqueta="RUT del mandatario" placeholder="12345678-5" />
          </Grilla>

          <SectionHeading texto="Lugar y fecha del acuerdo" />
          <Grilla>
            <Campo nombre="ciudad" etiqueta="Ciudad" />
            <Campo
              nombre="fecha"
              etiqueta="Fecha del documento"
              type="date"
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: formulario.fecha_min } }}
            />
          </Grilla>

          {formulario.precio && (
            <>
              <SectionHeading texto="Valor del servicio" />
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                {formulario.precio.servicio}. Al confirmar el borrador se crea el cobro, que el cliente paga en su
                portal.{formulario.precio.precio_confirmado ? "" : " Valor referencial, por confirmar."}
              </Typography>
              <Box sx={{ maxWidth: 320 }}>
                <DesgloseVenta {...formulario.precio} />
              </Box>
            </>
          )}

          {conflicto && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              {conflicto === "no_disponible"
                ? "Este trámite no se puede iniciar todavía: faltan datos en el panel de administración."
                : "Este trámite ya no se puede cambiar."}
            </Alert>
          )}
          {enviar.isError && !conflicto && !conErrores && (
            <Alert severity="error" sx={{ mt: 2 }}>
              No pudimos guardar el trámite. Intenta nuevamente.
            </Alert>
          )}
          {conErrores && (
            <Alert severity="error" sx={{ mt: 2 }}>
              Revisa los campos marcados.
            </Alert>
          )}

          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mt: 3, gap: 2 }}>
            <Button
              variant="outlined"
              onClick={() => (tramite ? navigate(`/backoffice/tramites/${tramite.id}`) : onCambiarCliente?.())}
            >
              {tramite ? "← Volver al trámite" : "← Elegir otra empresa"}
            </Button>
            <Button type="submit" variant="contained" disabled={enviar.isPending}>
              {enviar.isPending ? "Enviando…" : "Generar el borrador del acuerdo"}
            </Button>
          </Box>
        </Paper>
      </FormProvider>
    </Box>
  );
}
