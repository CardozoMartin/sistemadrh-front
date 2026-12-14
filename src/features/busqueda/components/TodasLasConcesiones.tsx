import { useEffect, useState } from 'react'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback/States'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CLASE_COLOR_ESTADO } from '@/config/expedientes'
import { useBuscarConcesiones, type ConcesionEncontrada } from '@/features/catastro/consultaConcesiones'
import { ModalFicha } from '@/features/catastro/pages/ConsultaConcesionesPage'
import { cn } from '@/lib/cn'
import type { ColorEstado } from '@/types/domain'

/** Siempre de a 30: nunca se traen todas juntas (son miles en el padrón). */
export const CONCESIONES_POR_PAGINA_LISTADO = 30

const SIN_FILTROS = {}
const sub = 'block text-xs text-slate-500 dark:text-slate-400'
const Vacio = () => <span className="text-slate-400">—</span>

function Etiqueta({ nombre, color }: { nombre: string; color: string }) {
  const clase = CLASE_COLOR_ESTADO[color as ColorEstado] ?? CLASE_COLOR_ESTADO.gris
  return <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', clase)}>{nombre}</span>
}

const lugar = (c: ConcesionEncontrada) => [c.localidad, c.departamento].filter(Boolean).join(', ')

interface Props {
  /** Página actual (desde 1). La maneja la página (va en la URL). */
  pagina: number
  onPagina: (pagina: number) => void
}

/**
 * Todas las concesiones, sin filtros, ordenadas por número y paginadas de a 30.
 * Clic en una fila: la ficha de la concesión (con «Obtener informe» en PDF).
 */
export function TodasLasConcesiones({ pagina, onPagina }: Props) {
  const [fichaId, setFichaId] = useState<string | null>(null)
  const consulta = useBuscarConcesiones(SIN_FILTROS, pagina, CONCESIONES_POR_PAGINA_LISTADO)
  const total = consulta.data?.total
  const paginas = Math.max(1, Math.ceil((total ?? 0) / CONCESIONES_POR_PAGINA_LISTADO))

  // Página que ya no existe (ej: desde la URL): el backend responde total 0, así que se vuelve
  // a la primera (o a la última, si se sabe el total).
  const fueraDeRango = total !== undefined && pagina > 1 && (total === 0 || pagina > paginas)
  useEffect(() => {
    if (fueraDeRango) onPagina(total === 0 ? 1 : paginas)
  }, [fueraDeRango, total, paginas, onPagina])

  if (consulta.isPending || fueraDeRango) return <LoadingState mensaje="Cargando concesiones…" />
  if (consulta.isError) return <ErrorState error={consulta.error} onRetry={() => void consulta.refetch()} reintentando={consulta.isFetching} />

  const r = consulta.data
  if (r.total === 0) return <EmptyState icon="water_drop" titulo="Todavía no hay concesiones" descripcion="Aparecen acá cuando se cargan en el sistema." />

  const desde = (r.pagina - 1) * r.porPagina + 1
  const hasta = Math.min(r.pagina * r.porPagina, r.total)
  const ocupado = consulta.isFetching

  const paginador = (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-slate-500 md:px-6 dark:text-slate-400">
      <span>
        Mostrando <strong className="text-slate-700 dark:text-slate-200">{desde}–{hasta}</strong> de <strong className="text-slate-700 dark:text-slate-200">{r.total}</strong> concesiones
      </span>
      <div className="flex items-center gap-1.5">
        <Button size="sm" variant="secondary" iconLeft="first_page" className="px-2.5" title="Primera página" aria-label="Primera página" disabled={r.pagina <= 1 || ocupado} onClick={() => onPagina(1)} />
        <Button size="sm" variant="secondary" iconLeft="chevron_left" disabled={r.pagina <= 1 || ocupado} onClick={() => onPagina(r.pagina - 1)}>
          Anterior
        </Button>
        <span className="px-2 whitespace-nowrap tabular-nums">
          Página {r.pagina} de {paginas}
        </span>
        <Button size="sm" variant="secondary" iconRight="chevron_right" disabled={r.pagina >= paginas || ocupado} onClick={() => onPagina(r.pagina + 1)}>
          Siguiente
        </Button>
        <Button size="sm" variant="secondary" iconLeft="last_page" className="px-2.5" title="Última página" aria-label="Última página" disabled={r.pagina >= paginas || ocupado} onClick={() => onPagina(paginas)} />
      </div>
    </div>
  )

  return (
    <Card>
      <div className="border-b border-slate-200 dark:border-slate-700">{paginador}</div>
      <div className={cn('overflow-x-auto transition-opacity', ocupado && 'opacity-60')}>
        <table className="w-full min-w-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Concesión</th>
              <th className="px-4 py-3">Titular</th>
              <th className="px-4 py-3">Ubicación</th>
              <th className="px-4 py-3">Usos y caudal</th>
              <th className="px-4 py-3">Expediente</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
            {r.concesiones.map((c) => (
              <tr
                key={c.id}
                tabIndex={0}
                title="Ver la ficha de la concesión"
                onClick={() => setFichaId(c.id)}
                onKeyDown={(e) => e.key === 'Enter' && setFichaId(c.id)}
                className="cursor-pointer hover:bg-slate-50 focus:bg-slate-50 focus:outline-none dark:hover:bg-slate-800/40 dark:focus:bg-slate-800/40"
              >
                <td className="px-4 py-3">
                  <span className="block font-semibold tabular-nums">{c.numero ?? <span className="font-normal text-slate-400">Sin número</span>}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    <Etiqueta nombre={c.estadoNombre} color={c.estadoColor} />
                    {c.conDeuda && <Etiqueta nombre="Con deuda" color="rojo" />}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {c.titular ?? <Vacio />}
                  {c.cantidadTitulares > 1 && <span className={sub}>y {c.cantidadTitulares - 1} más</span>}
                  {c.documento && <span className={sub}>{c.documento}</span>}
                </td>
                <td className="px-4 py-3">
                  {lugar(c) || <Vacio />}
                  {c.distrito && <span className={sub}>Distrito {c.distrito}</span>}
                </td>
                <td className="px-4 py-3">
                  {c.usos ?? <Vacio />}
                  {c.caudalAsignado != null && <span className={sub}>{c.caudalAsignado} l/s</span>}
                </td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums">{c.expediente?.numero ?? <Vacio />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="border-t border-slate-200 dark:border-slate-700">{paginador}</div>
      <ModalFicha id={fichaId} onClose={() => setFichaId(null)} />
    </Card>
  )
}
