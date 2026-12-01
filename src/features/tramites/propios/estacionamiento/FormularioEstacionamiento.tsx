import { useMemo } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, FormProvider, useForm } from "react-hook-form";

import { DesgloseVenta } from "../../../../components/DesgloseVenta";
import { PageHeading } from "../../../../components/PageHeading";
import { SectionHeading } from "../../../../components/SectionHeading";
import { REGIONES } from "../../../../lib/regiones";
import { BloquePersona } from "../../../tramites/formulario/BloquePersona";
import { CampoTexto, Grilla } from "../../../tramites/formulario/campos";
import type { SolicitudEstacionamiento } from "../../../../types/tramites";
import type { FormularioPropioProps } from "../formularios";
import { useGuardarPropio } from "../useGuardarPropio";
import {
  arrendatarioDe,
  aSolicitudEstacionamiento,
  crearEstacionamientoSchema,
  type EstacionamientoEntrada,
  type EstacionamientoForm,
  TIPOS_CUENTA,
  valoresIniciales,
} from "./schema";

const Campo = CampoTexto<EstacionamientoEntrada>;

/**
 * The parking-space lease (PLT-04): the client, a natural person, leases a
 * parking space from its owner. Both parties sign; Easy Office is not a
 * party. The lessor's account number is printed in the lease but kept apart:
 * the case screens show only its last four digits.
 */
export function FormularioEstacionamiento(props: FormularioPropioProps) {
  const { formulario, tramite, portal = false } = props;
  const rutCliente =
    arrendatarioDe(formulario).rut ||
    ((tramite?.formulario as SolicitudEstacionamiento | null | undefined)?.arrendatario.rut ?? "");
  const schema = useMemo(
    () => crearEstacionamientoSchema(formulario.fecha_min, rutCliente),
    [formulario.fecha_min, rutCliente],
  );
  const form = useForm<EstacionamientoEntrada, unknown, EstacionamientoForm>({
    resolver: zodResolver(schema),
    mode: "onBlur",
    defaultValues: valoresIniciales(formulario, tramite),
  });
  const { control, handleSubmit, setError } = form;

  const { enviar, volver, textoVolver, conflicto, conErrores } = useGuardarPropio<EstacionamientoEntrada>(props, setError);

  return (
    <Box sx={{ maxWidth: 820, mx: "auto" }}>
      <PageHeading
        titulo={tramite ? `Editar trámite ${tramite.folio}` : "Arriendo de estacionamiento"}
        bajada={
          portal
            ? "Arriendas un estacionamiento a su dueño. Firman el dueño y tú; Easy Office no es parte del contrato."
            : "El cliente arrienda un estacionamiento a su dueño. Firman el arrendador y el arrendatario; Easy Office no es parte del contrato."
        }
      />

      <FormProvider {...form}>
        <Paper component="form" noValidate onSubmit={handleSubmit((datos) => enviar.mutate(aSolicitudEstacionamiento(datos)))} sx={{ p: 4 }}>
          <SectionHeading texto="Arrendador (dueño del estacionamiento)" primera />
          <BloquePersona<EstacionamientoEntrada>
            buscar={!portal} nombre="arrendador" etiqueta="Arrendador" civil />

          <SectionHeading texto={portal ? "Arrendatario (tú)" : "Arrendatario (el cliente)"} />
          <Typography sx={{ fontSize: 12.5, color: "text.secondary", mb: 2 }}>
            {portal
              ? "Tus datos vienen de tu ficha; lo que corrijas aquí se guarda en ella."
              : "Sus datos vienen de la ficha del cliente; lo que corrijas aquí se guarda en ella."}
          </Typography>
          <BloquePersona<EstacionamientoEntrada>
            buscar={!portal} nombre="arrendatario" etiqueta="Arrendatario" civil />

          <SectionHeading texto="Inmueble" />
          <Typography sx={{ fontSize: 12.5, color: "text.secondary", mb: 2 }}>
            El departamento al que pertenece el estacionamiento y la inscripción de su título de dominio.
          </Typography>
          <Grilla>
            <Campo nombre="inmueble.numero_depto" etiqueta="Número del departamento" />
            <Campo nombre="inmueble.direccion" etiqueta="Dirección" />
            <Campo nombre="inmueble.comuna" etiqueta="Comuna" />
            <Controller
              control={control}
              name="inmueble.region"
              render={({ field, fieldState }) => (
                <TextField
                  select
                  label="Región"
                  size="small"
                  {...field}
                  error={Boolean(fieldState.error)}
                  helperText={fieldState.error?.message ?? " "}
                >
                  {[...new Set([...REGIONES, field.value].filter(Boolean))].map((region) => (
                    <MenuItem key={region} value={region}>
                      {region}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
            <Campo nombre="inmueble.fojas" etiqueta="Fojas" />
            <Campo nombre="inmueble.numero" etiqueta="Número de inscripción" />
            <Campo
              nombre="inmueble.conservador"
              etiqueta="Conservador de Bienes Raíces de"
              helperText="La ciudad del Conservador."
            />
            <Campo nombre="inmueble.anio" etiqueta="Año de la inscripción" inputMode="numeric" />
            <Campo
              nombre="inmueble.registro"
              etiqueta="Registro"
              helperText="Por confirmar con Easy Office: el dato que va antes de «del año»."
              sx={{ gridColumn: { sm: "1 / -1" } }}
            />
          </Grilla>

          <SectionHeading texto="Estacionamiento" />
          <Grilla>
            <Campo nombre="estacionamiento.numero" etiqueta="Número del estacionamiento" />
            <Campo nombre="estacionamiento.piso" etiqueta="Piso" />
          </Grilla>

          <SectionHeading texto="Renta y pago" />
          <Grilla>
            <Campo
              nombre="renta"
              etiqueta="Renta mensual"
              inputMode="numeric"
              helperText="En pesos, sin puntos. El contrato la escribe también en palabras."
              slotProps={{ input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }}
            />
            <Controller
              control={control}
              name="cuenta.tipo"
              render={({ field, fieldState }) => (
                <TextField
                  select
                  label="Tipo de cuenta del arrendador"
                  size="small"
                  {...field}
                  error={Boolean(fieldState.error)}
                  helperText={fieldState.error?.message ?? " "}
                >
                  {TIPOS_CUENTA.map(([valor, texto]) => (
                    <MenuItem key={valor} value={valor}>
                      {texto}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
            <Campo nombre="cuenta.banco" etiqueta="Banco" />
            <Campo
              nombre="cuenta.numero"
              etiqueta="Número de cuenta"
              inputMode="numeric"
              autoComplete="off"
              helperText={
                portal && tramite
                  ? "Escríbelo de nuevo: por seguridad no lo mostramos."
                  : "Se imprime en el contrato. En las pantallas del trámite solo se ven los últimos 4 dígitos."
              }
            />
            <Campo
              nombre="cuenta.correo_aviso"
              etiqueta="Correo para avisar el pago"
              type="email"
              sx={{ gridColumn: { sm: "1 / -1" } }}
            />
          </Grilla>

          <SectionHeading texto="Plazo" />
          <Grilla>
            <Campo nombre="plazo_meses" etiqueta="Vigencia (meses)" inputMode="numeric" />
            <Campo
              nombre="fecha_inicio"
              etiqueta="Rige desde"
              type="date"
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <Campo
              nombre="renovacion_meses"
              etiqueta="Se renueva por períodos de (meses)"
              inputMode="numeric"
              helperText="Renovación tácita; el aviso de término es de 45 días, como dice el contrato."
            />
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
              onClick={volver}
            >
              {textoVolver}
            </Button>
            <Button type="submit" variant="contained" disabled={enviar.isPending}>
              {enviar.isPending ? "Enviando…" : "Generar el borrador del contrato"}
            </Button>
          </Box>
        </Paper>
      </FormProvider>
    </Box>
  );
}
