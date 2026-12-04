import { useState } from 'react'
import { Alert, EmptyState, LoadingState } from '@/components/feedback/States'
import { MapasComparados } from '@/components/map/MapasComparados'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/lib/cn'
import { mensajeDeError } from '@/services/api/errors'
import type { PoligonoReubicacion } from '../backend.types'
import { anilloExterior, diferenciaSuperficie, hectareas, textoVigencia, tituloVersion, versionDePropuesta, type FilaHistorialPoligono } from '../formato'
import { useHistorialPoligonoReubicacion } from '../hooks'

interface Props {
  expedienteId: string
  numeroExpediente: string
  /** El polígono propuesto en esta reubicación (todavía no rige): va primero, comparado con el vigente. */
  propuesta: PoligonoReubicacion | null
}

/**
 * «Ver historial del polígono»: el propuesto en esta reubicación y todas las versiones que tuvo el
 * polígono de la concesión (alta, ampliaciones, reducciones, reubicaciones…), de la más nueva a la más
 * vieja. Al elegir una, los mapas muestran cómo era antes de ese cambio y cómo quedó; la primera
 * versión se muestra sola, como polígono original.
 */
export function HistorialPoligono({ expedienteId, numeroExpediente, propuesta }: Props) {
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
        description="Todas las versiones que tuvo el polígono de la concesión, de la vigente a la más vieja."
        icon="history"
        size="xl"
      >
        {/* Se monta recién al abrir: los mapas necesitan el tamaño real de la ventana. */}
        {abierto && <ContenidoHistorial expedienteId={expedienteId} numeroExpediente={numeroExpediente} propuesta={propuesta} />}
      </Modal>
    </>
  )
}

function ContenidoHistorial({ expedienteId, numeroExpediente, propuesta }: Props) {
  const historial = useHistorialPoligonoReubicacion(expedienteId, true)
  const [elegida, setElegida] = useState(0)

  if (historial.isPending) return <LoadingState mensaje="Cargando el historial…" />
  if (historial.error) return <Alert>{mensajeDeError(historial.error)}</Alert>
  const versiones: FilaHistorialPoligono[] = propuesta ? [versionDePropuesta(propuesta, numeroExpediente), ...historial.data] : historial.data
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
                  {textoVigencia(v)}
                  {v.expediente && ` · Expte. ${v.expediente}`}
                </span>
              </span>
              <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">{hectareas(v.superficieHa)}</span>
            </button>
          </li>
        ))}
      </ol>

      {/* Sin versión anterior (la primera): a la izquierda, el mismo polígono como original. */}
      <MapasComparados
        antes={anilloExterior(anterior ?? version)}
        despues={anilloExterior(version)}
        etiquetaAntes={anterior ? (anterior.vigente ? 'Vigente hoy' : 'Antes de este cambio') : 'Polígono original'}
        etiquetaDespues={version.enTramite ? 'Propuesto (en trámite)' : version.vigente ? 'Vigente' : 'Esta versión'}
        className="h-72"
      />

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <Dato titulo="Origen" valor={tituloVersion(version)} />
        <Dato titulo="Vigencia" valor={textoVigencia(version)} />
        <Dato titulo="Superficie" valor={`${hectareas(version.superficieHa)}${anterior ? ` (${diferenciaSuperficie(anterior.superficieHa, version.superficieHa)} respecto de la anterior)` : ''}`} />
        <Dato titulo="Perímetro" valor={`${Math.round(version.perimetroM).toLocaleString('es-AR')} m`} />
        <Dato titulo="Expediente" valor={version.expediente ?? 'Sin expediente (cargado del sistema anterior)'} />
        <Dato titulo="Archivo" valor={version.archivo ?? 'Sin archivo'} />
      </dl>
      {version.geojson.coordinates.length > 1 && (
        <p className="text-xs text-slate-500 dark:text-slate-400">Este polígono tiene {version.geojson.coordinates.length} partes: el mapa muestra la primera.</p>
      )}
    </div>
  )
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">{titulo}</dt>
      <dd className="text-slate-800 dark:text-slate-100">{valor}</dd>
    </div>
  )
}
