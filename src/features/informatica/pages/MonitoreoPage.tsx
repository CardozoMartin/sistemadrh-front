import { useState } from 'react'
import { Buscador } from '@/components/buscador/Buscador'
import type { DefFiltro } from '@/components/buscador/tipos'
import { Alert, EmptyState, ErrorState, LoadingState } from '@/components/feedback/States'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { cn } from '@/lib/cn'
import { fechaHora, haceCuanto } from '@/lib/fechas'
import { mensajeDeError } from '@/services/api/errors'
import { Indicador } from '../components/Indicador'
import {
  buscarErrores,
  CLAVE_BUSCADOR_ERRORES,
  TIPOS_ERROR,
  useActualizarErrores,
  useDetalleError,
  useReabrirError,
  useResolverError,
  useResumenErrores,
  type DetalleError,
  type FiltrosErrores,
  type Ocurrencia,
  type TipoError,
} from '../monitoreo'

const TONOS: Record<TipoError, string> = {
  FALLA: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  RECHAZO: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  ACCESO: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  CONEXION: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
}

const FILTROS_INICIALES: FiltrosErrores = { estado: 'pendientes' }

const ETIQUETA = 'inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap'
const Tipo = ({ tipo }: { tipo: TipoError }) => <span className={cn(ETIQUETA, TONOS[tipo])}>{TIPOS_ERROR[tipo].label}</span>

const cantidad = (n: number, singular: string, plural: string) => `${n} ${n === 1 ? singular : plural}`

/**
 * Monitoreo de errores (solo administradores). A la izquierda los errores agrupados (el mismo error
 * aparece una vez, con cuántas veces pasó); a la derecha el elegido: dónde, cuándo y a quién le pasó.
 * Al resolverlo sale de la lista; si vuelve a pasar, aparece de nuevo.
 */
export default function MonitoreoPage() {
  const resumen = useResumenErrores()
  const actualizar = useActualizarErrores()
  const [elegido, setElegido] = useState<string | null>(null)
  const detalle = useDetalleError(elegido)

  const filtros: DefFiltro<FiltrosErrores>[] = [
    { campo: 'tipo', etiqueta: 'Tipo', tipo: 'lista', placeholder: 'Todos los tipos', opciones: Object.entries(TIPOS_ERROR).map(([value, t]) => ({ value, label: t.label })) },
    { campo: 'modulo', etiqueta: 'Módulo', tipo: 'lista', placeholder: 'Todos los módulos', opciones: (resumen.data?.modulos ?? []).map((m) => ({ value: m, label: m })) },
    {
      campo: 'estado',
      etiqueta: 'Estado',
      tipo: 'lista',
      placeholder: null,
      opciones: [
        { value: 'pendientes', label: 'Sin resolver' },
        { value: 'resueltos', label: 'Resueltos' },
        { value: 'todos', label: 'Todos' },
      ],
    },
    {
      campo: 'dias',
      etiqueta: 'Período',
      tipo: 'lista',
      placeholder: 'Cualquier fecha',
      opciones: [
        { value: '1', label: 'Últimas 24 horas' },
        { value: '7', label: 'Últimos 7 días' },
        { value: '30', label: 'Últimos 30 días' },
      ],
    },
  ]

  return (
    <>
      <PageHeader
        title="Monitoreo de errores"
        description="Lo que falló o se rechazó en todo el sistema: dónde, cuándo y a quién le pasó. Los repetidos se juntan en uno solo."
        actions={
          <Button size="sm" variant="secondary" iconLeft="refresh" onClick={actualizar}>
            Actualizar
          </Button>
        }
      />

      {resumen.isError && <Alert className="mb-6">No se pudo cargar el resumen: {mensajeDeError(resumen.error)}</Alert>}
      {resumen.data && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Indicador icono="pending_actions" valor={resumen.data.sinResolver} titulo="Errores sin resolver" />
          <Indicador icono="error" valor={resumen.data.fallas} titulo="Fallas en 24 horas" tono={resumen.data.fallas ? 'alerta' : 'neutro'} />
          <Indicador icono="block" valor={resumen.data.rechazos} titulo="Rechazos en 24 horas" />
          <Indicador icono="cloud_off" valor={resumen.data.conexion} titulo="Cortes de conexión en 24 horas" tono={resumen.data.conexion ? 'aviso' : 'neutro'} />
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[26rem_minmax(0,1fr)]">
        <Buscador
          compacto
          clave={CLAVE_BUSCADOR_ERRORES}
          consulta={buscarErrores}
          idDe={(e) => e.huella}
          filtrosIniciales={FILTROS_INICIALES}
          textoPrincipal={{ campo: 'texto', placeholder: 'Mensaje, expediente o usuario…' }}
          filtros={filtros}
          item={(e) => (
            <span className="flex flex-col gap-1.5">
              <span className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  <Tipo tipo={e.tipo} />
                  <span className="truncate text-xs text-slate-500 dark:text-slate-400">{e.modulo}</span>
                </span>
                <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400" title={fechaHora(e.ultima)}>
                  {haceCuanto(e.ultima)}
                </span>
              </span>
              <span className={cn('line-clamp-2 font-medium', !e.pendientes && 'text-slate-400')}>{e.mensaje}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {cantidad(e.veces, 'vez', 'veces')}
                {e.usuarios > 1 && ` · ${e.usuarios} usuarios`}
                {!e.pendientes && ' · resuelto'}
              </span>
            </span>
          )}
          elegido={elegido}
          alElegir={(e) => setElegido(e.huella)}
          unidad={['error', 'errores']}
          vacio={{ icono: 'task_alt', conFiltros: 'No hay errores con esos filtros', sinFiltros: 'No hay errores sin resolver' }}
        />

        {!elegido ? (
          <EmptyState icon="bug_report" titulo="Elija un error" descripcion="A la izquierda está el listado: al elegir uno se ve dónde, cuándo y a quién le pasó." />
        ) : detalle.isPending ? (
          <LoadingState mensaje="Cargando el error…" />
        ) : detalle.isError ? (
          <ErrorState error={detalle.error} onRetry={() => void detalle.refetch()} reintentando={detalle.isFetching} />
        ) : (
          // Al cambiar de error, la nota y los avisos arrancan vacíos.
          <Detalle key={detalle.data.huella} e={detalle.data} />
        )}
      </div>
    </>
  )
}

function Detalle({ e }: { e: DetalleError }) {
  const resolver = useResolverError()
  const reabrir = useReabrirError()
  const [resolviendo, setResolviendo] = useState(false)
  const [nota, setNota] = useState('')
  const notaCorta = nota.trim().length < 3

  const resuelta = e.ocurrencias.find((o) => o.resueltoEn)
  const volvioAPasar = e.pendientes > 0 && e.pendientes < e.veces
  // El detalle técnico de la última vez alcanza: en las demás es el mismo lugar del código.
  const tecnico = e.ocurrencias.find((o) => o.detalle)?.detalle

  const dato = (titulo: string, valor: string) => (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">{titulo}</dt>
      <dd className="mt-0.5 text-sm break-words">{valor}</dd>
    </div>
  )

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Card>
        <div className="flex flex-col gap-5 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Tipo tipo={e.tipo} />
              {!e.pendientes && <span className={cn(ETIQUETA, 'bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-300')}>Resuelto</span>}
            </div>
            {e.pendientes ? (
              <Button size="sm" iconLeft="check" onClick={() => (resolver.reset(), setNota(''), setResolviendo(true))}>
                Marcar como resuelto
              </Button>
            ) : (
              <Button size="sm" variant="secondary" iconLeft="undo" loading={reabrir.isPending} onClick={() => reabrir.mutate(e.huella)}>
                Reabrir
              </Button>
            )}
          </div>

          <div>
            <h2 className="text-lg font-bold break-words">{e.mensaje}</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{TIPOS_ERROR[e.tipo].explicacion}</p>
          </div>

          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {dato('Módulo', e.modulo)}
            {e.ruta && dato(e.origen === 'FRONT' ? 'Pantalla' : 'Dónde', e.metodo ? `${e.metodo} ${e.ruta}` : e.ruta)}
            {e.estadoHttp !== null && dato('Código HTTP', String(e.estadoHttp))}
            {dato('Veces', cantidad(e.veces, 'vez', 'veces'))}
            {dato('Primera vez', fechaHora(e.primera))}
            {dato('Última vez', fechaHora(e.ultima))}
          </dl>

          {resuelta && (
            <Alert tone={volvioAPasar ? 'error' : 'info'}>
              {volvioAPasar ? 'Se había resuelto y volvió a pasar. ' : 'Resuelto. '}
              {resuelta.resueltoPor ?? 'Un usuario'}, {fechaHora(resuelta.resueltoEn!)}: «{resuelta.resueltoNota}»
            </Alert>
          )}
          {reabrir.error && <Alert>{mensajeDeError(reabrir.error)}</Alert>}

          {tecnico && (
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold text-slate-600 dark:text-slate-300">Detalle técnico</summary>
              <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-slate-100 p-3 font-mono text-xs whitespace-pre-wrap dark:bg-slate-800">{tecnico}</pre>
            </details>
          )}
        </div>
      </Card>

      <Card>
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-700">
          <h3 className="font-bold text-slate-900 dark:text-white">Cuándo y a quién le pasó</h3>
          {e.veces > e.ocurrencias.length && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Las últimas {e.ocurrencias.length} de {e.veces}.
            </p>
          )}
        </div>
        <div className="max-h-[28rem] overflow-auto">
          <table className="w-full min-w-150 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Cuándo</th>
                <th className="px-4 py-3">Usuario</th>
                <th className="px-4 py-3">Expediente</th>
                <th className="px-4 py-3">Mensaje</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {e.ocurrencias.map((o) => (
                <FilaOcurrencia key={o.id} o={o} />
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmDialog
        open={resolviendo}
        title="¿Marcar como resuelto?"
        message="Sale de la lista de errores sin resolver. Si vuelve a pasar, aparece otra vez con esta nota."
        confirmLabel="Marcar como resuelto"
        cancelLabel="Cancelar"
        loading={resolver.isPending}
        confirmDisabled={notaCorta}
        onCancel={() => setResolviendo(false)}
        onConfirm={() => {
          if (!notaCorta) resolver.mutate({ huella: e.huella, nota: nota.trim() }, { onSuccess: () => setResolviendo(false) })
        }}
      >
        <label className="mt-3 flex flex-col gap-1.5 text-sm font-semibold">
          Qué se hizo
          <textarea
            className="min-h-20 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal dark:border-slate-600 dark:bg-slate-800"
            value={nota}
            onChange={(ev) => setNota(ev.target.value)}
            placeholder="Ej: se corrigió la validación del plano"
          />
          {notaCorta && <span className="text-xs font-normal text-slate-500">Obligatorio (al menos 3 letras).</span>}
        </label>
        {resolver.error && <Alert className="mt-3">{mensajeDeError(resolver.error)}</Alert>}
      </ConfirmDialog>
    </div>
  )
}

function FilaOcurrencia({ o }: { o: Ocurrencia }) {
  return (
    <tr className="align-top">
      <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">{fechaHora(o.fecha)}</td>
      <td className="px-4 py-2.5">
        {o.usuario ? (
          <>
            {o.usuario.nombre}
            <span className="block font-mono text-xs text-slate-500 dark:text-slate-400">{o.usuario.legajo}</span>
          </>
        ) : (
          <span className="text-slate-400">Sin identificar</span>
        )}
      </td>
      <td className="px-4 py-2.5 whitespace-nowrap">{o.expediente ?? '—'}</td>
      <td className="px-4 py-2.5 break-words">{o.mensaje}</td>
    </tr>
  )
}
