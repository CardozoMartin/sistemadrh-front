import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/cn'

/** Un número con su ícono (resúmenes de Informática). */
export function Indicador({ icono, valor, titulo, tono = 'neutro' }: { icono: string; valor: number; titulo: string; tono?: 'neutro' | 'aviso' | 'alerta' }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-surface-dark">
      <div
        className={cn(
          'flex size-11 items-center justify-center rounded-lg',
          tono === 'neutro' && 'bg-primary/10 text-primary',
          tono === 'aviso' && 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
          tono === 'alerta' && 'bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300',
        )}
      >
        <Icon name={icono} className="text-2xl!" />
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900 tabular-nums dark:text-white">{valor}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{titulo}</p>
      </div>
    </div>
  )
}
