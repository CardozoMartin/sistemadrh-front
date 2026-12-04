import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { agregarPermisos, quitarPermisos, repartirPermisos, type PermisoMatriz } from '../usuarios'

interface Props {
  /** Los permisos que se pueden asignar en la oficina del usuario (los suyos y los generales). */
  disponibles: PermisoMatriz[]
  asignados: string[]
  onCambiar: (asignados: string[]) => void
  /** Nombre de la oficina, para el título de la lista de la izquierda. */
  oficina: string
  deshabilitado?: boolean
}

/**
 * Los permisos de la oficina en dos listas: los que el usuario no tiene y los que tiene. Se
 * eligen con un clic (varios a la vez) y se pasan con las flechas; doble clic pasa uno solo.
 */
export function ListaDoblePermisos({ disponibles, asignados, onCambiar, oficina, deshabilitado }: Props) {
  const { sinAsignar, asignados: tiene } = repartirPermisos(disponibles, asignados)
  const [elegidosIzq, setElegidosIzq] = useState<string[]>([])
  const [elegidosDer, setElegidosDer] = useState<string[]>([])

  // Solo cuentan los elegidos que siguen en su lista (después de pasar, quedan del otro lado).
  const izq = elegidosIzq.filter((c) => sinAsignar.some((p) => p.codigo === c))
  const der = elegidosDer.filter((c) => tiene.some((p) => p.codigo === c))

  const asignar = (codigos: string[]) => {
    onCambiar(agregarPermisos(asignados, codigos))
    setElegidosIzq([])
  }
  const quitar = (codigos: string[]) => {
    onCambiar(quitarPermisos(asignados, codigos))
    setElegidosDer([])
  }

  return (
    <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr]">
      <Lista
        titulo={`Permisos de ${oficina}`}
        vacio="Tiene todos los permisos de la oficina."
        permisos={sinAsignar}
        elegidos={izq}
        onElegir={setElegidosIzq}
        onDobleClic={(c) => asignar([c])}
        deshabilitado={deshabilitado}
      />

      <div className="flex flex-row items-center justify-center gap-2 md:flex-col">
        <Flecha icono="chevron_right" titulo="Asignar los elegidos" disabled={deshabilitado || !izq.length} onClick={() => asignar(izq)} />
        <Flecha icono="keyboard_double_arrow_right" titulo="Asignar todos" disabled={deshabilitado || !sinAsignar.length} onClick={() => asignar(sinAsignar.map((p) => p.codigo))} />
        <Flecha icono="chevron_left" titulo="Quitar los elegidos" disabled={deshabilitado || !der.length} onClick={() => quitar(der)} />
        <Flecha icono="keyboard_double_arrow_left" titulo="Quitar todos" disabled={deshabilitado || !tiene.length} onClick={() => quitar(tiene.map((p) => p.codigo))} />
      </div>

      <Lista
        titulo="Permisos asignados"
        vacio="No tiene permisos: solo puede consultar."
        permisos={tiene}
        elegidos={der}
        onElegir={setElegidosDer}
        onDobleClic={(c) => quitar([c])}
        deshabilitado={deshabilitado}
        destacada
      />
    </div>
  )
}

function Flecha({ icono, titulo, disabled, onClick }: { icono: string; titulo: string; disabled?: boolean; onClick: () => void }) {
  return <Button size="sm" variant="secondary" iconLeft={icono} title={titulo} aria-label={titulo} disabled={disabled} onClick={onClick} />
}

interface ListaProps {
  titulo: string
  vacio: string
  permisos: PermisoMatriz[]
  elegidos: string[]
  onElegir: (codigos: string[]) => void
  onDobleClic: (codigo: string) => void
  deshabilitado?: boolean
  destacada?: boolean
}

/** Una de las dos listas, agrupada como la matriz (Alta de concesión, Visor, Pozos…). */
function Lista({ titulo, vacio, permisos, elegidos, onElegir, onDobleClic, deshabilitado, destacada }: ListaProps) {
  const grupos = [...new Set(permisos.map((p) => p.grupo))]
  const alternar = (codigo: string) => onElegir(elegidos.includes(codigo) ? elegidos.filter((c) => c !== codigo) : [...elegidos, codigo])

  return (
    <section className={cn('flex min-w-0 flex-col rounded-lg border', destacada ? 'border-primary/40' : 'border-slate-200 dark:border-slate-700')}>
      <header
        className={cn(
          'flex items-center justify-between gap-2 border-b px-3 py-2 text-sm font-bold',
          destacada ? 'border-primary/40 bg-primary/5' : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60',
        )}
      >
        <span>{titulo}</span>
        <span className="text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
          {elegidos.length ? `${elegidos.length} de ${permisos.length}` : permisos.length}
        </span>
      </header>
      <div className="h-96 overflow-y-auto p-2">
        {!permisos.length && <p className="p-3 text-sm text-slate-500 dark:text-slate-400">{vacio}</p>}
        {grupos.map((grupo) => (
          <div key={grupo} className="mb-2">
            <p className="px-2 pt-1 pb-1 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">{grupo}</p>
            <ul className="flex flex-col gap-0.5">
              {permisos
                .filter((p) => p.grupo === grupo)
                .map((p) => {
                  const elegido = elegidos.includes(p.codigo)
                  return (
                    <li key={p.codigo}>
                      <button
                        type="button"
                        disabled={deshabilitado}
                        aria-pressed={elegido}
                        title={p.descripcion ?? undefined}
                        onClick={() => alternar(p.codigo)}
                        onDoubleClick={() => onDobleClic(p.codigo)}
                        className={cn(
                          'w-full rounded-md px-2 py-1.5 text-left text-sm select-none disabled:cursor-not-allowed disabled:opacity-60',
                          elegido ? 'bg-primary text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800',
                        )}
                      >
                        <span className="font-medium">{p.nombre}</span>
                        {p.descripcion && <span className={cn('block text-xs', elegido ? 'text-white/80' : 'text-slate-500 dark:text-slate-400')}>{p.descripcion}</span>}
                      </button>
                    </li>
                  )
                })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
