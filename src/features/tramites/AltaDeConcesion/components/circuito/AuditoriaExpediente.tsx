import { ErrorState, LoadingState } from '@/components/feedback/States'
import { cn } from '@/lib/cn'
import { NumeroFila, Planilla, celda, filaPlanilla } from '../../../shared/circuito/Planilla'
import { useAuditoria } from '../../hooks'

const COLUMNAS = ['Fecha y hora', 'Usuario', 'Oficina que lo envió', 'Oficina que lo recepciona', 'Quién lo tomó', 'Tipo de trámite']

const fechaHora = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

const apagado = 'text-slate-400 italic'

/**
 * Auditoría del expediente como planilla: una fila por cada vez que llegó a una oficina. Quién lo
 * envió y cuándo, de qué oficina a cuál, y quién lo tomó en la que lo recibió. La primera fila es
 * el inicio (lo registró y lo tiene quien lo inició).
 */
export function AuditoriaExpediente({ expedienteId }: { expedienteId: string }) {
  const auditoria = useAuditoria(expedienteId)
  if (auditoria.isPending) return <LoadingState mensaje="Cargando auditoría…" className="py-6" />
  if (auditoria.isError) return <ErrorState error={auditoria.error} onRetry={() => void auditoria.refetch()} className="py-6" />

  const { recorrido, tipoTramite } = auditoria.data
  if (!recorrido.length) return <p className="text-sm text-slate-500 dark:text-slate-400">Sin registros de auditoría.</p>

  return (
    <Planilla columnas={COLUMNAS} minWidth="min-w-[52rem]">
      {recorrido.map((p, i) => {
        // El que lo envió; en el inicio, quien lo registró (que lo tiene tomado desde el principio).
        const usuario = p.enviadoPor ?? p.tomadoPor
        return (
          <tr key={i} className={filaPlanilla}>
            <NumeroFila indice={i} />
            <td className={cn(celda, 'whitespace-nowrap tabular-nums')}>{fechaHora(p.llego)}</td>
            <td className={cn(celda, 'whitespace-nowrap')}>{usuario ? usuario.nombre : <span className={apagado}>—</span>}</td>
            <td className={cn(celda, 'whitespace-nowrap')}>{i > 0 ? recorrido[i - 1].oficina : <span className={apagado}>Inicio del trámite</span>}</td>
            <td className={cn(celda, 'whitespace-nowrap')}>{p.oficina}</td>
            <td className={cn(celda, 'whitespace-nowrap')}>{p.tomadoPor ? p.tomadoPor.nombre : <span className={apagado}>Todavía nadie lo tomó</span>}</td>
            <td className={cn(celda, 'whitespace-nowrap')}>{tipoTramite}</td>
          </tr>
        )
      })}
    </Planilla>
  )
}
