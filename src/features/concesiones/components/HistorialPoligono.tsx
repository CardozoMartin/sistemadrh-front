import { useState } from 'react'
import { useQuery, type QueryKey } from '@tanstack/react-query'
import { Alert, EmptyState, LoadingState } from '@/components/feedback/States'
import { MapasComparados } from '@/components/map/MapasComparados'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { formatearFecha } from '@/config/expedientes'
import { cn } from '@/lib/cn'
import { mensajeDeError } from '@/services/api/errors'
import { diferenciaSuperficie, hectareas, textoUsuario, textoVigencia, tituloVersion, type FilaHistorialPoligono, type VersionPoligono } from '../poligonos'

interface Props {
  /** Clave de caché del historial (de la concesión o del trámite en curso, para que se refresque con él). */
  clave: QueryKey
  /** Pide el historial al backend (GET …/poligono/historial). */
  cargar: () => Promise<VersionPoligono[]>
  /** El polígono propuesto en el trámite en curso (todavía no rige): va primero, comparado con el vigente. */
  enTramite?: FilaHistorialPoligono | null
}

/** Cuándo cambió el polígono: la resolución que lo aprobó o, en una corrección, cuándo se cargó. */
function fechaDelCambio(v: FilaHistorialPoligono): string {
  if (v.enTramite) return 'Todavía no (el trámite está en curso)'
  if (v.esCorreccion) return v.cargadoEn ? formatearFecha(v.cargadoEn) : 'sin fecha'
  return v.desde ? formatearFecha(v.desde) : 'sin fecha'
}

const fechaHora = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/**
 * «Ver historial del polígono»: todos los cambios que tuvo el polígono de la concesión a lo largo de
 * su vida (alta, correcciones, ampliaciones, reducciones, reubicaciones…), del más nuevo al más viejo.
 * De cada uno: cuándo, quién lo cargó en Catastro, la resolución que lo aprobó (y quién la registró
 * en Secretaría General), y los mapas de cómo estaba antes y cómo quedó.
 */
export function HistorialPoligono(props: Props) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <div className="flex justify-end">
        <Button type="button" variant="secondary" size="sm" iconLeft="history" onClick={() => setAbierto(true)}>
          Ver historial del polígono
        </Button>
      </div>
      <Modal
        open={abierto}
        onClose={() => setAbierto(false)}
        title="Historial del polígono"
        description="Cada cambio que tuvo el polígono de la concesión: cuándo, quién lo hizo y cómo estaba antes y cómo quedó."
        icon="history"
        size="xl"
      >
        {/* Se monta recién al abrir: los mapas necesitan el tamaño real de la ventana. */}
        {abierto && <ContenidoHistorial {...props} />}
      </Modal>
    </>
  )
}

function ContenidoHistorial({ clave, cargar, enTramite }: Props) {
  const historial = useQuery({ queryKey: clave, queryFn: cargar })
  const [elegida, setElegida] = useState(0)

  if (historial.isPending) return <LoadingState mensaje="Cargando el historial…" />
  if (historial.error) return <Alert>{mensajeDeError(historial.error)}</Alert>
  const versiones: FilaHistorialPoligono[] = enTramite ? [enTramite, ...historial.data] : historial.data
  if (versiones.length === 0) return <EmptyState icon="map" titulo="La concesión no tiene polígono cargado" />

  const version = versiones[Math.min(elegida, versiones.length - 1)]
  const anterior: FilaHistorialPoligono | undefined = versiones[versiones.indexOf(version) + 1]

  return (
    <div className="flex flex-col gap-5">
      <ol className="flex max-h-56 flex-col gap-2 overflow-y-auto pr-1">
        {versiones.map((v, i) => (
          <li key={v.id}>
            <button
              type="button"
              onClick={() => setElegida(i)}
              aria-pressed={v === version}
              className={cn(
                'flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border px-4 py-2.5 text-left text-sm transition-colors',
                v === version ? 'border-primary bg-primary/5' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800',
              )}
            >
              <span className="flex flex-col">
                <span className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                  {tituloVersion(v)}
                  {v.enTramite && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">Propuesta</span>}
                  {v.vigente && <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800 dark:bg-green-500/20 dark:text-green-300">Vigente</span>}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {v.esCorreccion ? `Corregido el ${fechaDelCambio(v)}` : textoVigencia(v)}
                  {v.expediente && ` · Expte. ${v.expediente}`}
                  {v.cargadoPor && ` · ${v.cargadoPor.nombre}`}
                </span>
              </span>
              <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">{hectareas(v.superficieHa)}</span>
            </button>
          </li>
        ))}
      </ol>

      <MapasComparados
        antes={anterior?.geojson ?? null}
        despues={version.geojson}
        etiquetaAntes={anterior ? 'Antes de este cambio' : 'Antes'}
        etiquetaDespues={version.enTramite ? 'Propuesto (en trámite)' : 'Cómo quedó'}
        sinAntes="Es el primer polígono de la concesión: no hay uno anterior."
        pieAntes={anterior && `${tituloVersion(anterior)} · ${hectareas(anterior.superficieHa)}`}
        pieDespues={`${tituloVersion(version)} · ${hectareas(version.superficieHa)}`}
        className="h-72"
      />

      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <Dato titulo="Cambio" valor={tituloVersion(version)} />
        <Dato titulo="Fecha del cambio" valor={fechaDelCambio(version)} />
        <Dato titulo="Vigencia" valor={textoVigencia(version)} />
        <Dato titulo="Expediente" valor={version.expediente ? `${version.expediente}${version.tramite ? ` · ${version.tramite}` : ''}` : 'Sin expediente (cargado del sistema anterior)'} />
        <Dato titulo="Lo cargó (Catastro)" valor={version.cargadoPor ? `${textoUsuario(version.cargadoPor)} · ${fechaHora(version.cargadoEn)}` : version.enTramite ? 'Se registra al cerrar el trámite' : 'Sin registro'} />
        <Dato titulo="Resolución" valor={textoResolucion(version)} />
        <Dato
          titulo="Superficie"
          valor={anterior ? `${hectareas(anterior.superficieHa)} → ${hectareas(version.superficieHa)} (${diferenciaSuperficie(anterior.superficieHa, version.superficieHa)})` : hectareas(version.superficieHa)}
        />
        <Dato titulo="Perímetro" valor={`${Math.round(version.perimetroM).toLocaleString('es-AR')} m`} />
        <Dato titulo="Archivo" valor={version.archivo ?? 'Sin archivo'} />
      </dl>
    </div>
  )
}

/** «N° 145/2024 del 01/03/2024 · registrada por Paz, Julio (5003)», o por qué no tiene. */
function textoResolucion(v: FilaHistorialPoligono): string {
  if (v.resolucion) {
    const quien = textoUsuario(v.resolucion.cargadaPor)
    return `N° ${v.resolucion.numero} del ${formatearFecha(v.resolucion.fecha)}${quien ? ` · registrada por ${quien}` : ''}`
  }
  if (v.enTramite) return 'Todavía no tiene (el trámite está en curso)'
  if (v.esCorreccion) return 'No corresponde: corrección de un error material'
  if (!v.expediente) return 'Sin registro (sistema anterior)'
  return 'Sin resolución registrada'
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">{titulo}</dt>
      <dd className="text-slate-800 dark:text-slate-100">{valor}</dd>
    </div>
  )
}
