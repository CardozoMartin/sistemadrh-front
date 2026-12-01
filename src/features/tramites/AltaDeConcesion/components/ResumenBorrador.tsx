import { Card } from '@/components/ui/Card'
import { EncabezadoTarjeta } from '@/components/ui/EncabezadoTarjeta'
import { cn } from '@/lib/cn'
import type { AltaBackend } from '../backend.types'
import { textoResolucion } from '../resolucion'

/**
 * Datos del paso 1 y dónde está el trámite, como ficha fija arriba del formulario. Cuando vuelve a
 * Catastro para el cierre, también el número de concesión que asignó Catastro y la resolución.
 */
export function ResumenBorrador({ alta }: { alta: AltaBackend }) {
  const { numero, resolucion } = alta.concesion
  const items: [string, string][] = [
    ['Expediente', alta.numeroExpediente],
    ...(numero ? ([['Concesión', `N° ${numero}`]] as [string, string][]) : []),
    ...(resolucion ? ([['Resolución', textoResolucion(resolucion)]] as [string, string][]) : []),
    ['Situación legal', alta.situacionLegal?.nombre ?? '—'],
    ['Documentación presentada', `${alta.documentacionPresentada.length} documento(s)`],
    ['Etapa', alta.circuito.etapaNombre],
    ['Lo tiene', alta.circuito.tomadoPor?.nombre ?? 'Nadie (hay que tomarlo)'],
  ]

  return (
    <Card>
      <EncabezadoTarjeta titulo="Datos del expediente" icono="folder_open" className="py-3" />
      <dl className={cn('grid grid-cols-2 gap-x-6 gap-y-4 px-6 py-4 md:px-8', items.length > 5 ? 'lg:grid-cols-4' : 'lg:grid-cols-5')}>
        {items.map(([label, valor]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">{label}</dt>
            <dd
              className={cn(
                'mt-1 truncate text-base font-semibold text-slate-900 dark:text-white',
                (label === 'Concesión' || label === 'Resolución') && 'text-green-700 dark:text-green-300',
              )}
              title={valor}
            >
              {valor}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
