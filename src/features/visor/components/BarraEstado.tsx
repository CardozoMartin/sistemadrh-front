import type { RefObject } from 'react'
import { Icon } from '@/components/ui/Icon'
import { Spinner } from '@/components/ui/Spinner'

interface Props {
  /** Donde el mapa escribe la posición del cursor. */
  refCursor: RefObject<HTMLSpanElement | null>
  zoom: number
  escala: number
  /** Último cambio en las concesiones (ISO), según el backend. */
  modificadas?: string | null
  /** Cuándo leyó el visor las concesiones que muestra (milisegundos; 0 si todavía no las leyó). */
  leidas: number
  /** El visor está volviendo a leer las capas. */
  leyendo: boolean
}

/** Escala con dos cifras significativas (1:52.341 → 1:52.000). */
function redondearEscala(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '—'
  const potencia = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1)
  return `1:${(Math.round(n / potencia) * potencia).toLocaleString('es-AR')}`
}

const hora = (d: Date) => d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
const fechaCompleta = (d: Date) => d.toLocaleString('es-AR', { dateStyle: 'long', timeStyle: 'short' })

/** «hoy 15:40», «ayer 09:12» o «09/12/2026 15:40». */
export function fechaCorta(d: Date, ahora = new Date()): string {
  const dia = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const dias = Math.round((dia(ahora) - dia(d)) / 86_400_000)
  if (dias === 0) return `hoy ${hora(d)}`
  if (dias === 1) return `ayer ${hora(d)}`
  return `${d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${hora(d)}`
}

/**
 * Barra de estado al pie del mapa: sistema de referencia, posición del cursor, escala y zoom, y
 * cuán al día están las concesiones: cuándo se modificaron por última vez (en la base) y cuándo
 * las leyó este visor. Si alguien cambió algo después de la lectura, el botón de actualizar de la
 * barra de herramientas (o volver a la pestaña) las trae de nuevo.
 */
export function BarraEstado({ refCursor, zoom, escala, modificadas, leidas, leyendo }: Props) {
  const modificacion = modificadas ? new Date(modificadas) : null
  const lectura = leidas ? new Date(leidas) : null
  return (
    <div className="absolute inset-x-0 bottom-0 z-1000 flex h-7 items-center gap-3 border-t border-slate-200 bg-white/90 px-3 text-[11px] text-slate-600 backdrop-blur dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-300">
      <span className="hidden shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700 sm:inline dark:bg-slate-800 dark:text-slate-200" title="Sistema de referencia de la base de datos">
        EPSG:5345 · POSGAR 2007 faja 3
      </span>
      <span ref={refCursor} className="min-w-0 flex-1 truncate font-mono">
        Mueva el cursor sobre el mapa
      </span>
      {modificacion && (
        <span className="hidden shrink-0 items-center gap-1 md:flex" title={`Último cambio en las concesiones: ${fechaCompleta(modificacion)}`}>
          <Icon name="edit_calendar" className="text-[14px]! text-slate-400" />
          Concesiones modificadas {fechaCorta(modificacion)}
        </span>
      )}
      {(lectura || leyendo) && (
        <span className="hidden shrink-0 items-center gap-1 sm:flex" title={lectura ? `El visor muestra las concesiones leídas el ${fechaCompleta(lectura)}` : undefined}>
          {leyendo ? <Spinner className="size-3" /> : <Icon name="visibility" className="text-[14px]! text-slate-400" />}
          {leyendo || !lectura ? 'Leyendo concesiones…' : `Datos leídos ${fechaCorta(lectura)}`}
        </span>
      )}
      <span className="shrink-0 tabular-nums" title="Escala aproximada en el centro del mapa">
        Escala {redondearEscala(escala)}
      </span>
      <span className="hidden shrink-0 tabular-nums sm:inline">Zoom {zoom}</span>
    </div>
  )
}
