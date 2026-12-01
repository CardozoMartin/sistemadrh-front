import { ErrorState, LoadingState } from '@/components/feedback/States'
import { cn } from '@/lib/cn'
import type { EntradaHistorial } from './historial.types'
import { useHistorial } from './expediente'

const formatear = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

type Pase = Extract<EntradaHistorial, { tipo: 'PASE' }>

const celda = 'border border-slate-200 px-2.5 py-1.5 align-top dark:border-slate-700'

/**
 * Historial del expediente en una tabla (tipo planilla): por dónde pasó, con lo básico de cada
 * pase: cuándo, de qué oficina venía, a cuál fue, quién lo envió y quién lo recibió.
 */
export function HistorialExpediente({ expedienteId }: { expedienteId: string }) {
  const historial = useHistorial(expedienteId)
  if (historial.isPending) return <LoadingState mensaje="Cargando historial…" className="py-6" />
  if (historial.isError) return <ErrorState error={historial.error} onRetry={() => void historial.refetch()} className="py-6" />

  const pases = historial.data.filter((e): e is Pase => e.tipo === 'PASE')
  if (!pases.length) return <p className="text-sm text-slate-500 dark:text-slate-400">Todavía no hay movimientos.</p>

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-slate-100 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <tr>
            <th className={celda}>Fecha</th>
            <th className={celda}>Trámite</th>
            <th className={celda}>Oficina de origen</th>
            <th className={celda}>Oficina de destino</th>
            <th className={celda}>Envió</th>
            <th className={celda}>Recibió</th>
          </tr>
        </thead>
        <tbody className="text-slate-700 dark:text-slate-200">
          {pases.map((p, i) => (
            <tr key={i} className="odd:bg-white even:bg-slate-50 dark:odd:bg-slate-900 dark:even:bg-slate-800/40">
              <td className={cn(celda, 'whitespace-nowrap tabular-nums')}>{formatear(p.fecha)}</td>
              <td className={cn(celda, 'whitespace-nowrap')}>{p.tramite}</td>
              <td className={cn(celda, 'whitespace-nowrap')}>{p.oficinaOrigen ?? 'Ingreso'}</td>
              <td className={cn(celda, 'whitespace-nowrap')}>
                {p.oficinaDestino}
                {p.esDevolucion && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">devuelto</span>}
              </td>
              <td className={cn(celda, 'whitespace-nowrap')}>{p.enviadoPor}</td>
              <td className={cn(celda, 'whitespace-nowrap')}>{p.recibidoPor ?? <span className="text-slate-400 italic">Sin recibir</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
