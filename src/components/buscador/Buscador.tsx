import { useEffect, useState, type ReactNode } from 'react'
import { Alert, EmptyState, ErrorState, LoadingState } from '@/components/feedback/States'
import { Input, Select } from '@/components/form'
import type { Option } from '@/components/form/Select'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useSesion } from '@/features/auth/context'
import { useAlLlegarAlFinal } from '@/hooks/useAlLlegarAlFinal'
import { cn } from '@/lib/cn'
import { cumple } from './condicion'
import type { Consulta, DefAccion, DefColumna, DefFiltro, Filtros } from './tipos'
import { filtrosActivos, useBusquedaPerezosa } from './useBusquedaPerezosa'

export interface PropsBuscador<F extends Filtros, T> {
  /** Raíz de la query (invalidarla refresca los resultados). */
  clave: readonly unknown[]
  consulta: Consulta<F, T>
  idDe: (item: T) => string
  filtrosIniciales?: F

  /** El buscador de texto libre, arriba de todo. */
  textoPrincipal?: { campo: keyof F & string; placeholder: string }
  /** Los filtros: sin `grupo` a la vista; con `grupo`, dentro de «Más filtros». */
  filtros?: DefFiltro<F>[]
  /** Columnas de la grilla de filtros en pantallas grandes. */
  columnasFiltros?: 2 | 4 | 5
  /** Lista «Ordenar por» (no cuenta como filtro). El valor inicial sale de filtrosIniciales. */
  orden?: { campo: keyof F & string; opciones: readonly Option[] }
  /** Para filtros que dependen de otros (ej: la localidad tiene que ser del departamento elegido). */
  alCambiar?: (nuevos: F, campo: keyof F & string) => F
  /** Lo que va debajo de los filtros (ej: «Nuevo usuario»). */
  pieFiltros?: ReactNode

  /** Como tabla: columnas y acciones por fila. */
  columnas?: DefColumna<T>[]
  acciones?: DefAccion<T>[]
  /** Ancho mínimo de la tabla (clase de Tailwind), para que no se apriete en pantallas chicas. */
  anchoMinimo?: string
  claseFila?: string

  /** Como lista para elegir (en vez de tabla): cómo se ve cada uno y qué pasa al elegirlo. */
  item?: (item: T) => ReactNode
  elegido?: string | null
  alElegir?: (item: T) => void

  /** «expediente» / «expedientes». */
  unidad: readonly [string, string]
  /** Al lado de la cantidad (ej: cómo está ordenado). */
  nota?: string
  vacio: { icono?: string; conFiltros: string; sinFiltros: string; descripcionSinFiltros?: string }
  /** Botones al lado de «Resultados» (ej: Exportar), con los filtros aplicados. */
  accionesEncabezado?: (ctx: { filtros: F; total: number }) => ReactNode
  /** Filtros y lista en una sola tarjeta, sin encabezado de resultados (ej: usuarios, al costado de la ficha). */
  compacto?: boolean
  /**
   * No trae nada hasta que se busque (texto o algún filtro): no pide datos al backend ni muestra
   * resultados de entrada. Al limpiar los filtros vuelve a quedar sin resultados.
   */
  esperarBusqueda?: boolean
}

/** Espera a que se deje de escribir para no consultar con cada tecla. */
function useDemorado<T>(valor: T, ms = 350): T {
  const [demorado, setDemorado] = useState(valor)
  useEffect(() => {
    const t = setTimeout(() => setDemorado(valor), ms)
    return () => clearTimeout(t)
  }, [valor, ms])
  return demorado
}

const GRILLA = { 2: 'grid-cols-2', 4: 'sm:grid-cols-2 lg:grid-cols-4', 5: 'sm:grid-cols-2 lg:grid-cols-5' } as const

function Etiqueta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
      {label}
      {children}
    </label>
  )
}

/**
 * Buscador común: filtros, resultados con carga perezosa (trae más al llegar al final) y, según la
 * oficina y los permisos del usuario, qué filtros, columnas y acciones ve cada uno. Cada pantalla
 * (búsqueda general, consulta de concesiones, usuarios…) le pasa su configuración.
 */
export function Buscador<F extends Filtros, T>(p: PropsBuscador<F, T>) {
  const sesion = useSesion()
  const inicial = p.filtrosIniciales ?? ({} as F)
  const [f, setF] = useState<F>(inicial)
  const [masFiltros, setMasFiltros] = useState(false)
  const aplicados = useDemorado(f)

  // Con esperarBusqueda, se consulta recién cuando hay algo buscado (con los filtros ya aplicados).
  const buscando = !p.esperarBusqueda || filtrosActivos(aplicados, inicial, p.orden?.campo).length > 0
  const busqueda = useBusquedaPerezosa(p.clave, p.consulta, aplicados, buscando)
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = busqueda
  const finDeLista = useAlLlegarAlFinal<HTMLDivElement>(() => void fetchNextPage(), buscando && hasNextPage && !isFetchingNextPage && !busqueda.isFetchNextPageError)

  const visibles = <X extends { visible?: Parameters<typeof cumple>[0] }>(xs: X[] = []) => xs.filter((x) => cumple(x.visible, sesion))
  const filtros = visibles(p.filtros)
  const columnas = visibles(p.columnas)
  const acciones = visibles(p.acciones)

  const cambiar = (campo: keyof F & string, valor: string) =>
    setF((x) => {
      const nuevos = { ...x, [campo]: valor || undefined }
      return p.alCambiar ? p.alCambiar(nuevos, campo) : nuevos
    })

  // Activo: distinto de como arranca (el orden no cuenta).
  const activos = filtrosActivos(f, inicial, p.orden?.campo)
  const principales = filtros.filter((d) => !d.grupo)
  const avanzados = filtros.filter((d) => d.grupo)
  const grupos = [...new Set(avanzados.map((d) => d.grupo!))]
  const avanzadosActivos = avanzados.filter((d) => activos.includes(d.campo)).length

  // Sin búsqueda no se muestra nada (ni lo que quedó de la búsqueda anterior).
  const datos = buscando ? busqueda.data : undefined
  const primera = datos?.pages[0]
  const total = primera?.total
  const items = datos?.pages.flatMap((pg) => pg.items) ?? []

  function control(d: DefFiltro<F>) {
    const valor = f[d.campo] ?? ''
    if (d.tipo === 'propio') return d.render(valor, (v) => cambiar(d.campo, v), f)
    if (d.tipo === 'lista') {
      return <Select options={d.opciones} placeholder={d.placeholder === null ? undefined : (d.placeholder ?? 'Todos')} value={valor} onChange={(e) => cambiar(d.campo, e.target.value)} aria-label={d.etiqueta} />
    }
    const lista = d.sugerencias ? `buscador-${d.campo}` : undefined
    return (
      <>
        <Input
          type={d.tipo === 'texto' ? 'text' : d.tipo === 'numero' ? 'number' : 'date'}
          placeholder={d.placeholder}
          list={lista}
          {...d.props}
          value={valor}
          onChange={(e) => cambiar(d.campo, e.target.value)}
        />
        {d.sugerencias && (
          <datalist id={lista}>
            {d.sugerencias.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        )}
      </>
    )
  }

  const campo = (d: DefFiltro<F>) => (p.compacto ? <div key={d.campo}>{control(d)}</div> : <Etiqueta key={d.campo} label={d.etiqueta}>{control(d)}</Etiqueta>)

  const panelFiltros = (
    <div className={cn('flex flex-col', p.compacto ? 'gap-3 border-b border-slate-200 p-4 dark:border-slate-700' : 'gap-5 p-6')}>
      {p.textoPrincipal && (
        <Input
          icon="search"
          placeholder={p.textoPrincipal.placeholder}
          aria-label={p.textoPrincipal.placeholder}
          value={f[p.textoPrincipal.campo] ?? ''}
          onChange={(e) => cambiar(p.textoPrincipal!.campo, e.target.value)}
        />
      )}
      {principales.length > 0 && <div className={cn('grid gap-4', p.compacto && 'gap-3', GRILLA[p.columnasFiltros ?? (p.compacto ? 2 : 4)])}>{principales.map(campo)}</div>}

      {masFiltros && grupos.length > 0 && (
        <div className="flex flex-col gap-5 border-t border-slate-200 pt-5 dark:border-slate-700">
          {grupos.map((g) => (
            <fieldset key={g} className="flex flex-col gap-3">
              <legend className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">{g}</legend>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{avanzados.filter((d) => d.grupo === g).map(campo)}</div>
            </fieldset>
          ))}
        </div>
      )}

      {!p.compacto && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {grupos.length > 0 && (
              <Button size="sm" variant="ghost" iconLeft={masFiltros ? 'expand_less' : 'tune'} onClick={() => setMasFiltros((v) => !v)}>
                {masFiltros ? 'Menos filtros' : `Más filtros${avanzadosActivos ? ` (${avanzadosActivos} activo${avanzadosActivos === 1 ? '' : 's'})` : ''}`}
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {p.orden && (
              <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                Ordenar por
                <Select options={p.orden.opciones} value={f[p.orden.campo] ?? ''} onChange={(e) => cambiar(p.orden!.campo, e.target.value)} />
              </label>
            )}
            <Button size="sm" variant="ghost" iconLeft="close" disabled={!activos.length} onClick={() => setF((x) => ({ ...inicial, ...(p.orden ? { [p.orden.campo]: x[p.orden.campo] } : {}) }))}>
              Limpiar filtros
            </Button>
          </div>
        </div>
      )}
      {p.pieFiltros}
    </div>
  )

  function fila(item: T) {
    return (
      <tr key={p.idDe(item)} className={cn('hover:bg-slate-50 dark:hover:bg-slate-800/40', p.claseFila)}>
        {columnas.map((c) => (
          <td key={c.titulo} className={cn('px-4 py-3', c.className)}>
            {c.celda(item)}
          </td>
        ))}
        {acciones.length > 0 && (
          <td className="px-4 py-3 text-right">
            <div className="flex justify-end gap-2">
              {acciones.map((a) =>
                a.mostrar && !a.mostrar(item) ? (
                  a.enSuLugar && <span key={a.etiqueta}>{a.enSuLugar}</span>
                ) : (
                  <Button key={a.etiqueta} size="sm" variant={a.variante ?? 'secondary'} iconLeft={a.icono} title={a.title} onClick={() => a.alHacer(item)}>
                    {a.etiqueta}
                  </Button>
                ),
              )}
            </div>
          </td>
        )}
      </tr>
    )
  }

  function resultados() {
    if (!buscando) {
      return (
        <EmptyState
          icon="manage_search"
          titulo="Busque para ver resultados"
          descripcion="Escriba en el buscador o elija un filtro: los resultados se traen recién entonces."
          className={p.compacto ? 'm-4' : 'm-6'}
        />
      )
    }
    if (busqueda.isPending) return <LoadingState mensaje="Buscando…" className="py-10" />
    // Si falla una página siguiente, lo ya traído queda a la vista (el reintento va al pie).
    if (busqueda.isError && !busqueda.data) return <ErrorState error={busqueda.error} onRetry={() => void busqueda.refetch()} reintentando={busqueda.isFetching} className="m-6" />
    if (!items.length) {
      return (
        <EmptyState
          icon={p.vacio.icono ?? 'search_off'}
          titulo={activos.length ? p.vacio.conFiltros : p.vacio.sinFiltros}
          descripcion={activos.length ? 'Pruebe con otros datos o limpie los filtros.' : p.vacio.descripcionSinFiltros}
          className={p.compacto ? 'm-4' : 'm-6'}
        />
      )
    }
    if (p.item) {
      return (
        <ul className="divide-y divide-slate-200 dark:divide-slate-700">
          {items.map((item) => {
            const id = p.idDe(item)
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => p.alElegir?.(item)}
                  aria-current={id === p.elegido}
                  className={cn('w-full px-4 py-3 text-left text-sm', id === p.elegido ? 'bg-primary/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40')}
                >
                  {p.item!(item)}
                </button>
              </li>
            )
          })}
        </ul>
      )
    }
    return (
      <div className="overflow-x-auto">
        <table className={cn('w-full text-left text-sm', p.anchoMinimo ?? 'min-w-250')}>
          <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              {columnas.map((c) => (
                <th key={c.titulo} className="px-4 py-3">
                  {c.titulo}
                </th>
              ))}
              {acciones.length > 0 && <th className="px-4 py-3 text-right">Acciones</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">{items.map(fila)}</tbody>
        </table>
      </div>
    )
  }

  const pie = (
    <>
      {/* Al llegar acá (o casi) se pide la página siguiente. */}
      <div ref={finDeLista} />
      {isFetchingNextPage && <LoadingState mensaje="Cargando más…" className="border-t border-slate-200 py-4 dark:border-slate-700" />}
      {busqueda.isFetchNextPageError && (
        <div className="flex justify-center border-t border-slate-200 py-4 dark:border-slate-700">
          <Button size="sm" variant="secondary" iconLeft="refresh" onClick={() => void fetchNextPage()}>
            No se pudieron traer más: reintentar
          </Button>
        </div>
      )}
    </>
  )

  const aviso = primera?.datosSensiblesOcultos && (
    <Alert tone="info" className={p.compacto ? 'mx-4 mt-3' : 'mx-6 mt-4'}>
      Algunos datos se muestran parcialmente: su usuario no tiene permiso para ver datos sensibles.
    </Alert>
  )

  if (p.compacto) {
    return (
      <Card>
        {panelFiltros}
        {aviso}
        <div className="max-h-[38rem] overflow-y-auto">
          {resultados()}
          {pie}
        </div>
      </Card>
    )
  }

  const [singular, plural] = p.unidad
  return (
    <div className="flex flex-col gap-6">
      <Card>{panelFiltros}</Card>
      <Card>
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-700">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">Resultados</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {!buscando ? 'Sin búsqueda' : total === undefined ? '…' : `${total} ${total === 1 ? singular : plural}`}
              {total !== undefined && items.length < total && ` · mostrando ${items.length}`}
              {p.nota && ` · ${p.nota}`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {busqueda.isFetching && !busqueda.isPending && !isFetchingNextPage && <Spinner className="size-4 text-primary" />}
            {p.accionesEncabezado?.({ filtros: aplicados, total: total ?? 0 })}
          </div>
        </div>
        {aviso}
        {resultados()}
        {pie}
      </Card>
    </div>
  )
}
