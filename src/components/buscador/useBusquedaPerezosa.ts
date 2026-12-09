import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import type { Consulta, Filtros, Pagina } from './tipos'

/** La página que sigue a la última traída, o undefined si ya se trajeron todos. */
export const paginaSiguiente = (ultima: Pick<Pagina<unknown>, 'pagina' | 'porPagina' | 'total'>) =>
  ultima.pagina * ultima.porPagina < ultima.total ? ultima.pagina + 1 : undefined

/** Los filtros que difieren de como arranca el buscador (el orden no cuenta). */
export function filtrosActivos<F extends Filtros>(f: F, inicial: F, campoOrden?: string): string[] {
  return Object.keys({ ...inicial, ...f }).filter((k) => k !== campoOrden && (f[k]?.trim() || undefined) !== (inicial[k]?.trim() || undefined))
}

/**
 * Carga perezosa: trae la primera página y las siguientes a pedido (fetchNextPage, al llegar al
 * final de la lista). Al cambiar los filtros se sigue mostrando el resultado anterior hasta que
 * llega el nuevo (sin parpadeo). `clave` es la raíz de la query: invalidarla refresca la búsqueda.
 * Con `habilitada` en false no pide nada (ej: hasta que se busque algo).
 */
export function useBusquedaPerezosa<F extends Filtros, T>(clave: readonly unknown[], consulta: Consulta<F, T>, filtros: F, habilitada = true) {
  const sinVacios = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v !== undefined && v !== '')) as F
  return useInfiniteQuery({
    queryKey: [...clave, sinVacios],
    queryFn: ({ pageParam }) => consulta(sinVacios, pageParam),
    initialPageParam: 1,
    getNextPageParam: paginaSiguiente,
    placeholderData: keepPreviousData,
    enabled: habilitada,
  })
}
