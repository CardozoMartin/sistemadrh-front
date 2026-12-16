import { useEffect, useRef } from 'react'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/cn'
import { usePestanas } from './contexto'
import { textoDePestana } from './pestanas'

/**
 * Barra de pestañas de trabajo (debajo de la ruta de navegación): un expediente por pestaña.
 * Clic: vuelve a la última pantalla de ese expediente. ✕ o clic con la rueda: la cierra.
 */
export function BarraPestanas() {
  const ctx = usePestanas()
  const barra = useRef<HTMLDivElement>(null)
  const activa = ctx?.activa

  // La pestaña activa siempre a la vista (cuando hay más de las que entran).
  useEffect(() => {
    if (!activa) return
    barra.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activa])

  if (!ctx || ctx.pestanas.length === 0) return null
  const { pestanas, ir, cerrar, cerrarTodas } = ctx

  return (
    <div className="flex h-10 shrink-0 items-end gap-2 border-b border-slate-200 bg-slate-50 px-2 md:px-6 dark:border-slate-800 dark:bg-slate-900/60">
      <div ref={barra} role="tablist" aria-label="Expedientes abiertos" className="flex min-w-0 flex-1 items-end gap-1 overflow-x-auto">
        {pestanas.map((p) => {
          const seleccionada = p.clave === activa
          const texto = textoDePestana(p)
          return (
            <div
              key={p.clave}
              role="tab"
              aria-selected={seleccionada}
              tabIndex={0}
              title={p.titulo ? `${p.titulo} · ${p.etiqueta}` : p.etiqueta}
              onClick={() => ir(p.clave)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  ir(p.clave)
                } else if (e.key === 'Delete') cerrar(p.clave)
              }}
              // Clic con la rueda: cerrar, como en el navegador.
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault()
                  cerrar(p.clave)
                }
              }}
              onMouseDown={(e) => e.button === 1 && e.preventDefault()}
              className={cn(
                'group flex h-8 max-w-56 shrink-0 cursor-pointer items-center gap-1.5 rounded-t-lg border border-b-0 pr-1 pl-2.5 text-sm transition-colors select-none',
                seleccionada
                  ? 'border-slate-200 bg-white font-semibold text-slate-800 shadow-[0_1px_0_white] dark:border-slate-700 dark:bg-surface-dark dark:text-white dark:shadow-none'
                  : 'border-transparent text-slate-500 hover:bg-white/70 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white',
              )}
            >
              <Icon name="folder_open" className={cn('text-base!', seleccionada ? 'text-primary' : 'text-slate-400')} />
              <span className="truncate">{texto}</span>
              <button
                type="button"
                tabIndex={-1}
                aria-label={`Cerrar ${texto}`}
                title="Cerrar"
                onClick={(e) => {
                  e.stopPropagation()
                  cerrar(p.clave)
                }}
                className="ml-0.5 inline-flex rounded p-0.5 text-slate-400 opacity-60 group-hover:opacity-100 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <Icon name="close" className="text-sm!" />
              </button>
            </div>
          )
        })}
      </div>
      {pestanas.length > 1 && (
        <button
          type="button"
          onClick={cerrarTodas}
          className="mb-1.5 shrink-0 rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-200 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
        >
          Cerrar todas
        </button>
      )}
    </div>
  )
}
