import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Borde y relleno de cada celda, como en Excel. */
export const celda = 'border border-slate-300 px-2 py-1.5 align-top dark:border-slate-600'
const numeroFila = 'bg-slate-100 text-center text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400'

export const Vacio = () => <span className="text-slate-400">—</span>

export const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
export const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })

/**
 * Tabla con aspecto de planilla: letras de columna (A, B, C…), encabezado en la fila 1 y el número
 * de fila a la izquierda. Cada fila de `children` empieza con <NumeroFila n={…} />.
 */
export function Planilla({ columnas, minWidth = 'min-w-[56rem]', children }: { columnas: string[]; minWidth?: string; children: ReactNode }) {
  return (
    <div className="max-h-[32rem] overflow-auto rounded-md border border-slate-300 dark:border-slate-600">
      <table className={cn('w-full border-collapse text-left text-sm', minWidth)}>
        <thead className="sticky top-0 z-10">
          <tr className="bg-slate-100 text-center text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <th className={cn(celda, 'w-10 py-0.5')} />
            {columnas.map((_, i) => (
              <th key={i} className={cn(celda, 'py-0.5 font-medium')}>
                {String.fromCharCode(65 + i)}
              </th>
            ))}
          </tr>
          <tr className="bg-[#1F4E79] text-xs font-semibold text-white">
            <th className={cn(celda, numeroFila, 'font-medium')}>1</th>
            {columnas.map((c) => (
              <th key={c} className={cn(celda, 'whitespace-nowrap')}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

/** Número de fila de datos (la primera es la 2, debajo del encabezado). */
export const NumeroFila = ({ indice }: { indice: number }) => <td className={cn(celda, numeroFila)}>{indice + 2}</td>

export const filaPlanilla = 'hover:bg-sky-50 dark:hover:bg-sky-500/10'
