import { useMemo, useState } from 'react'
import { FormProvider, useForm, useFormState, type FieldErrors } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { ROUTES } from '@/config/routes'
import { Alert, EmptyState, ErrorState, LoadingState } from '@/components/feedback/States'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { AvisoObligatorios, EncabezadoTarjeta } from '@/components/ui/EncabezadoTarjeta'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { Stepper } from '@/components/ui/Stepper'
import { useDominio } from '@/hooks/useDominio'
import { useNotificaciones } from '@/features/notificaciones/context'
import { esNoEncontrado, mensajeDeError } from '@/services/api/errors'
import { altaAFormulario, inmuebleADto, seccionAlcanzada, suministroADto, titularesADto, ubicacionAFormData, usosADto } from '../adaptadores'
import { altaConcesionApi } from '../api'
import type { AltaBackend } from '../backend.types'
import { DatosOtorgamiento } from '../components/DatosOtorgamiento'
import { SECCIONES_CON_COMPONENTE as SECCIONES, seccionDeCampo } from '../components/secciones'
import type { InfoSeccion } from '../components/secciones/config'
import { seccionModificada } from '../components/secciones/cambios'
import { SeccionUbicacion } from '../components/secciones/SeccionUbicacion'
import { useAccionAlta, useAlta, useDerivarCarga } from '../hooks'
import { useHistorial } from '../../shared/circuito/expediente'
import { crearPreCargaSchema, type PreCargaForm } from '../schemas'

type Dialogo = 'enviar' | null
/** Adónde se quería ir cuando la sección tenía cambios sin guardar. */
type Salida = { tipo: 'seccion'; indice: number } | { tipo: 'expediente' }

const TITULO = 'Alta de Concesión — Carga de datos'
/** Etapas en las que Catastro puede editar (las mismas que valida el backend). */
const EDITABLES = ['CARGA', 'CORRECCION', 'CIERRE']
/**
 * Pre carga (carga y corrección de observaciones): solo el titular y la ubicación son obligatorios
 * (la ubicación, para que el expediente le llegue al Distrito que corresponde). Estas secciones se
 * pueden dejar para el cierre, donde son obligatorias: hay datos que recién se obtienen al final.
 */
const OPCIONALES_EN_PRECARGA: InfoSeccion['key'][] = ['catastral', 'registral', 'usos', 'suministro']
const AVISO_OPCIONAL =
  'Esta sección es optativa en la pre carga: puede completarla ahora o dejarla para el cierre, donde es obligatoria para la verificación final.'

/** Qué se puede cambiar en el cierre, sección por sección (las mismas reglas que el backend). */
const AVISO_CIERRE: Record<InfoSeccion['key'], string> = {
  titular:
    'En el cierre los titulares y sus domicilios legales no cambian: los aprobó la resolución. De cada persona solo se completan los datos que falten y se pueden actualizar el correo y el teléfono.',
  ubicacion: 'La ubicación quedó aprobada en la resolución y no cambia. Falta el polígono: súbalo para poder hacer la verificación final.',
  catastral: 'En el cierre solo se completan los datos catastrales vacíos: los que ya tienen valor quedaron aprobados en la resolución. Si faltan, son obligatorios para la verificación final.',
  registral: 'Los datos registrales (libro, folio, año, matrícula de dominio y serie) se pueden cargar o corregir en el cierre.',
  usos: 'Los usos no venían de la pre carga: se cargan en el cierre y son obligatorios para la verificación final. Hasta la verificación final se pueden corregir.',
  suministro: 'Del camino de suministro solo se completan los datos vacíos (si falta, es obligatorio para la verificación final). El caudal asignado sí se puede cargar o ajustar.',
}
const AVISO_USOS_FIJOS =
  'Los usos y los puntos de desagüe y entrega vienen de la pre carga y quedaron aprobados en la resolución: en el cierre se muestran solo para consultar y no se modifican. El caudal asignado se carga en la sección Suministro.'
const AVISO_UBICACION_FIJA =
  'La ubicación y el polígono quedaron aprobados en la resolución: en el cierre se muestran solo para consultar y no se modifican. Un error en el polígono se arregla con «Corregir datos».'

export default function PreCargaDatosPage() {
  const navigate = useNavigate()
  const { borradorId: id } = useParams()
  const alta = useAlta(id)

  if (alta.isPending) {
    return (
      <>
        <PageHeader title={TITULO} />
        <LoadingState mensaje="Cargando el alta…" />
      </>
    )
  }
  if (alta.isError) {
    return (
      <>
        <PageHeader title={TITULO} />
        {esNoEncontrado(alta.error) ? (
          <EmptyState icon="search_off" titulo="No se encontró el alta" descripcion="Verifique el número de expediente.">
            <Button size="sm" onClick={() => navigate(ROUTES.tramites.altaConcesion.inicio)}>
              Ir al inicio del alta
            </Button>
          </EmptyState>
        ) : (
          <ErrorState error={alta.error} onRetry={() => void alta.refetch()} reintentando={alta.isFetching} />
        )}
      </>
    )
  }
  if (!EDITABLES.includes(alta.data.circuito.etapa)) {
    return (
      <>
        <PageHeader title={TITULO} />
        <EmptyState
          icon="lock"
          titulo={`El expediente está en ${alta.data.circuito.oficinaNombre}`}
          descripcion={`Etapa: ${alta.data.circuito.etapaNombre}. Catastro solo puede modificar los datos durante la carga, la corrección de observaciones o el cierre.`}
        >
          <Button size="sm" onClick={() => navigate(ROUTES.tramites.altaConcesion.circuito(alta.data.id))}>
            Ver el expediente
          </Button>
        </EmptyState>
      </>
    )
  }

  // Con los datos sensibles ocultos, guardar borraría lo cargado: no se edita.
  if (alta.data.datosSensiblesOcultos) {
    return (
      <>
        <PageHeader title={TITULO} />
        <EmptyState
          icon="visibility_off"
          titulo="Para editar el alta hace falta ver los datos sensibles"
          descripcion="Los documentos, domicilios y datos de contacto se le muestran ocultos. Pídale a Informática el permiso «Ver datos sensibles»."
        >
          <Button size="sm" onClick={() => navigate(ROUTES.tramites.altaConcesion.circuito(alta.data.id))}>
            Ver el expediente
          </Button>
        </EmptyState>
      </>
    )
  }

  // key: si cambia el expediente se crea un formulario nuevo con sus datos.
  return <CargaDatos key={alta.data.id} alta={alta.data} />
}

/** Primer path con error dentro de un objeto de errores de react-hook-form. */
function primerError(errors: FieldErrors, base = ''): string | null {
  for (const [key, value] of Object.entries(errors)) {
    if (!value || typeof value !== 'object') continue
    const path = base ? `${base}.${key}` : key
    if ('message' in value && typeof value.message === 'string') return path
    const hijo = primerError(value as FieldErrors, path)
    if (hijo) return hijo
  }
  return null
}

/** Guarda en el backend la sección indicada, con el PUT que le corresponde. */
function guardarSeccion(id: string, clave: InfoSeccion['key'], v: PreCargaForm): Promise<AltaBackend & { avisos?: string[] }> {
  switch (clave) {
    case 'titular':
      return altaConcesionApi.guardarTitulares(id, titularesADto(v.titulares, v.domicilios))
    case 'ubicacion':
      return altaConcesionApi.guardarUbicacion(id, ubicacionAFormData(v.ubicacion))
    case 'catastral':
    case 'registral':
      return altaConcesionApi.guardarInmueble(id, inmuebleADto(v.catastral, v.registral))
    case 'usos':
      return altaConcesionApi.guardarUsos(id, usosADto(v.usos))
    case 'suministro':
      return altaConcesionApi.guardarSuministro(id, suministroADto(v.suministro))
  }
}

function CargaDatos({ alta }: { alta: AltaBackend }) {
  const navigate = useNavigate()
  const dominio = useDominio()
  const historial = useHistorial(alta.id)
  // Algunas reglas dependen de los catálogos (ej: qué usos exigen punto de entrega).
  const schema = useMemo(() => crearPreCargaSchema(dominio), [dominio])
  const guardar = useAccionAlta(alta.id, (id, { clave, valores }: { clave: InfoSeccion['key']; valores: PreCargaForm }) => guardarSeccion(id, clave, valores))
  const { mostrarAviso } = useNotificaciones()
  const etapa = alta.circuito.etapa
  // Al derivar, Catastro ya no puede actuar sobre el expediente (salvo que vuelva observado):
  // se avisa y se va al buscador de expedientes, sin pasar por la pantalla del expediente.
  const derivar = useDerivarCarga(alta.id, (derivada) => {
    mostrarAviso({
      tono: 'exito',
      icono: 'send',
      titulo: `Expediente ${alta.numeroExpediente} enviado a ${derivada.circuito.oficinaNombre}`,
      detalle: 'Queda registrado en su historial. Catastro vuelve a tenerlo si lo observan o para el cierre.',
    })
    navigate(ROUTES.busqueda, { replace: true })
  })

  const ultima = SECCIONES.length - 1
  // ?seccion=ubicacion: se abre en esa sección (ej: desde el cierre, a cargar el polígono que falta).
  // En la carga solo si ya se llegó hasta ahí (no se saltean pasos).
  const [params] = useSearchParams()
  const pedida = SECCIONES.findIndex((s) => s.key === params.get('seccion'))
  // En la carga, con el titular y la ubicación guardados (lo obligatorio), se puede ir a cualquier
  // sección: las demás son optativas. En corrección y cierre, a cualquiera.
  const obligatoriasListas = alta.pasos.titulares && alta.pasos.ubicacion
  const alcanzable = etapa !== 'CARGA' || obligatoriasListas ? ultima : seccionAlcanzada(alta)
  const inicial = pedida >= 0 && pedida <= alcanzable ? pedida : etapa === 'CARGA' ? seccionAlcanzada(alta) : 0
  const [actual, setActual] = useState(inicial)
  const [alcanzada, setAlcanzada] = useState(alcanzable)
  const [dialogo, setDialogo] = useState<Dialogo>(null)
  const [avisos, setAvisos] = useState<string[]>([])
  const [salida, setSalida] = useState<Salida | null>(null)

  const form = useForm<PreCargaForm>({ resolver: zodResolver(schema), defaultValues: altaAFormulario(alta), mode: 'onTouched' })
  const { dirtyFields } = useFormState({ control: form.control })

  const seccion = SECCIONES[actual]
  const esUltima = actual === ultima
  const cierre = etapa === 'CIERRE'
  const tienePoligono = !!alta.ubicacion?.poligono
  // En el cierre, sin cambios: la ubicación con polígono y los usos que venían de la pre carga.
  const usosFijos = !!alta.usos?.fijosEnCierre
  const seccionFija = cierre && ((seccion.key === 'usos' && usosFijos) || (seccion.key === 'ubicacion' && tienePoligono))
  const seccionOpcional = !cierre && OPCIONALES_EN_PRECARGA.includes(seccion.key)
  const ocupado = guardar.isPending || derivar.isPending
  const errorMutacion = guardar.error ?? derivar.error
  const conCambios = !seccionFija && seccionModificada(dirtyFields, seccion.campos)

  // Si volvió observado: lo que pidió corregir la oficina (la última devolución del historial; las
  // actuaciones de otras oficinas vienen reservadas, la devolución la ve Catastro porque la recibe).
  const devolucion = etapa === 'CORRECCION' ? historial.data?.filter((h) => h.tipo === 'PASE' && h.esDevolucion).at(-1) : undefined
  const observacion = devolucion?.tipo === 'PASE' ? devolucion : undefined

  /** Va a otra sección. Los errores y avisos de la sección anterior no se arrastran. */
  function mover(indice: number) {
    setActual(indice)
    setAvisos([])
    guardar.reset()
    window.scrollTo({ top: 0 })
  }

  function irAlExpediente() {
    navigate(ROUTES.tramites.altaConcesion.circuito(alta.id))
  }

  /** Salir de la sección: si tiene cambios sin guardar, primero se pregunta qué hacer con ellos. */
  function salir(destino: Salida) {
    if (conCambios) return setSalida(destino)
    if (destino.tipo === 'seccion') mover(destino.indice)
    else irAlExpediente()
  }
  const irA = (indice: number) => indice !== actual && salir({ tipo: 'seccion', indice })

  /**
   * Valida y guarda la sección actual. Devuelve los avisos del backend (ej: el caudal asignado
   * corregido a mano que se mantuvo) o false si no se pudo guardar.
   */
  async function guardarActual(): Promise<string[] | false> {
    // En el cierre, lo que aprobó la resolución no se guarda (no cambió: solo se consultó).
    if (seccionFija) {
      guardar.reset()
      return []
    }
    const valida = await form.trigger(seccion.campos, { shouldFocus: true })
    if (!valida) return false
    try {
      const respuesta = await guardar.mutateAsync({ clave: seccion.key, valores: form.getValues() })
      // El polígono ya quedó guardado en PostGIS: se deja de mandar el archivo en cada guardado.
      if (seccion.key === 'ubicacion') form.setValue('ubicacion.poligono', altaAFormulario(respuesta).ubicacion.poligono)
      // Al cambiar los usos la pantalla propone la suma nueva como caudal asignado, pero el backend
      // mantiene el que Catastro corrigió a mano (y avisa): Suministro muestra el que quedó guardado.
      if (seccion.key === 'usos') form.setValue('suministro.caudalAsignado', altaAFormulario(respuesta).suministro.caudalAsignado)
      // Lo guardado pasa a ser el punto de partida: la sección deja de tener cambios sin guardar.
      form.reset(form.getValues())
      const avisosGuardado = respuesta.avisos ?? []
      setAvisos(avisosGuardado)
      return avisosGuardado
    } catch {
      return false // el error se muestra con guardar.error
    }
  }

  /** Va a otra sección mostrando ahí los avisos de lo que se acaba de guardar. */
  function moverConAvisos(indice: number, avisosGuardado: string[]) {
    mover(indice)
    setAvisos(avisosGuardado)
  }

  async function siguiente() {
    const avisosGuardado = await guardarActual()
    if (avisosGuardado === false) return
    const proxima = actual + 1
    // Guardada la ubicación (con el titular, lo obligatorio), las demás secciones quedan a mano.
    setAlcanzada((a) => Math.max(a, seccion.key === 'ubicacion' ? ultima : proxima))
    moverConAvisos(proxima, avisosGuardado)
  }

  /** Sección optativa en la pre carga: se deja para el cierre y se pasa a la siguiente. */
  function completarEnElCierre() {
    const proxima = actual + 1
    setAlcanzada((a) => Math.max(a, proxima))
    salir({ tipo: 'seccion', indice: proxima })
  }

  /** Cambios sin guardar → guardarlos y seguir adonde se iba. Si no se pudo, se queda en la sección. */
  async function guardarYSalir() {
    const destino = salida
    setSalida(null)
    if (!destino) return
    const avisosGuardado = await guardarActual()
    if (avisosGuardado === false) return
    if (destino.tipo === 'seccion') moverConAvisos(destino.indice, avisosGuardado)
    else irAlExpediente()
  }

  /** Cambios sin guardar → descartarlos (vuelve lo guardado) y seguir adonde se iba. */
  function descartarYSalir() {
    const destino = salida
    setSalida(null)
    if (!destino) return
    for (const campo of seccion.campos) form.resetField(campo)
    if (destino.tipo === 'seccion') mover(destino.indice)
    else irAlExpediente()
  }

  // Cierre: validación completa (todo es obligatorio). Si falla, se lleva al usuario a la sección con el primer error.
  const terminarCierre = form.handleSubmit(
    async () => {
      if ((await guardarActual()) === false) return
      irAlExpediente()
    },
    (errors) => {
      const path = primerError(errors)
      const indice = path ? seccionDeCampo(path) : -1
      if (indice >= 0 && indice !== actual) irA(indice)
    },
  )

  // Pre carga: para enviar solo hacen falta el titular y la ubicación. La sección actual se guarda si
  // tiene cambios; las optativas que quedaron vacías se completan en el cierre.
  async function terminarPrecarga() {
    if (conCambios && (await guardarActual()) === false) return
    for (const [indice, s] of SECCIONES.entries()) {
      if (OPCIONALES_EN_PRECARGA.includes(s.key)) continue
      if (!(await form.trigger(s.campos, { shouldFocus: true }))) {
        if (indice !== actual) irA(indice)
        return
      }
    }
    setDialogo('enviar')
  }

  const terminar = () => void (cierre ? terminarCierre() : terminarPrecarga())

  function confirmarEnvio() {
    setDialogo(null)
    derivar.mutate({ corregido: etapa === 'CORRECCION' })
  }

  const textoTerminar = etapa === 'CARGA' ? 'Enviar a Recaudación' : etapa === 'CORRECCION' ? 'Reenviar' : 'Guardar y volver al expediente'
  const destino = etapa === 'CORRECCION' ? (observacion?.oficinaOrigen ?? 'la oficina que lo observó') : 'Recaudación'

  return (
    <FormProvider {...form}>
      <PageHeader title={etapa === 'CARGA' ? TITULO : etapa === 'CORRECCION' ? 'Alta de Concesión — Corrección de observaciones' : 'Alta de Concesión — Cierre: datos que faltan'} />

      <div className="flex flex-col gap-6">
        {observacion && (
          <Alert>
            <p className="font-semibold">
              {observacion.oficinaOrigen} observó el expediente ({observacion.enviadoPor}):
            </p>
            <p>{observacion.observaciones}</p>
          </Alert>
        )}

        <Stepper steps={SECCIONES} current={actual} maxReached={alcanzada} onSelect={irA} />

        <Card>
          <EncabezadoTarjeta
            antetitulo={`Paso ${actual + 1} de ${SECCIONES.length}`}
            titulo={seccion.titulo}
            descripcion={seccion.descripcion}
            icono={seccion.icono}
            extra={<AvisoObligatorios />}
          />
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              terminar()
            }}
            className="p-6 md:p-8"
          >
            {seccion.key === 'catastral' && <DatosOtorgamiento alta={alta} />}
            {/* En el cierre: qué se puede cambiar en esta sección (las mismas reglas que el backend). */}
            {cierre && (
              <Alert tone="info" className="mb-6">
                {seccion.key === 'ubicacion' && tienePoligono ? AVISO_UBICACION_FIJA : seccion.key === 'usos' && usosFijos ? AVISO_USOS_FIJOS : AVISO_CIERRE[seccion.key]}
              </Alert>
            )}
            {seccionOpcional && (
              <Alert tone="info" className="mb-6">
                {AVISO_OPCIONAL}
              </Alert>
            )}
            {seccionFija ? (
              // fieldset disabled: todos los campos y botones de la sección quedan de solo lectura.
              <fieldset disabled className="min-w-0">
                <seccion.Component />
              </fieldset>
            ) : cierre && seccion.key === 'ubicacion' ? (
              <SeccionUbicacion soloPoligono />
            ) : (
              <seccion.Component />
            )}
          </form>

          {avisos.map((a) => (
            <div key={a} className="px-6 pb-3 md:px-8">
              <Alert tone="info">{a}</Alert>
            </div>
          ))}
          {errorMutacion && (
            <div className="px-6 pb-4 md:px-8">
              <Alert>{mensajeDeError(errorMutacion)}</Alert>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 md:px-8 dark:border-slate-700 dark:bg-slate-800/40">
            <Button variant="ghost" size="sm" iconLeft="history" disabled={ocupado} onClick={() => salir({ tipo: 'expediente' })}>
              Ver expediente
            </Button>
            <div className="flex gap-3">
              <Button variant="secondary" size="sm" iconLeft="arrow_back" disabled={actual === 0 || ocupado} onClick={() => irA(actual - 1)}>
                Anterior
              </Button>
              {seccionOpcional && !esUltima && (
                <Button variant="secondary" size="sm" iconRight="skip_next" disabled={ocupado} onClick={completarEnElCierre}>
                  Completar en el cierre
                </Button>
              )}
              {esUltima ? (
                <Button size="sm" iconRight={etapa === 'CIERRE' ? 'save' : 'send'} loading={ocupado} disabled={ocupado} onClick={terminar}>
                  {ocupado ? 'Guardando…' : textoTerminar}
                </Button>
              ) : (
                <Button size="sm" iconRight="arrow_forward" loading={guardar.isPending} disabled={ocupado} onClick={() => void siguiente()}>
                  {guardar.isPending ? 'Guardando…' : seccionFija ? 'Seguir' : 'Guardar y seguir'}
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={dialogo === 'enviar'}
        title={etapa === 'CORRECCION' ? '¿Reenviar el expediente?' : '¿Enviar a Recaudación?'}
        message={`El expediente ${alta.numeroExpediente} se derivará a ${destino}. Desde ese momento Catastro no podrá modificar los datos.`}
        confirmLabel={etapa === 'CORRECCION' ? 'Sí, reenviar' : 'Sí, enviar'}
        cancelLabel="Cancelar"
        onConfirm={confirmarEnvio}
        onCancel={() => setDialogo(null)}
      />

      {/* Cambios sin guardar al salir de la sección. Esc o «Seguir editando»: no se pierde nada. */}
      <ConfirmDialog
        open={!!salida}
        title="Hay cambios sin guardar"
        message={`Modificó datos de «${seccion.titulo}» que todavía no se guardaron.`}
        confirmLabel="Guardar cambios"
        cancelLabel="Seguir editando"
        onConfirm={() => void guardarYSalir()}
        onCancel={() => setSalida(null)}
      >
        <button type="button" onClick={descartarYSalir} className="mx-auto block text-sm font-semibold text-red-600 hover:underline dark:text-red-400">
          Descartar los cambios
        </button>
      </ConfirmDialog>
    </FormProvider>
  )
}
