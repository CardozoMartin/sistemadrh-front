import { useEffect, useRef } from 'react'

/**
 * Carga perezosa: devuelve una ref para poner en un elemento al final de la lista; cuando ese
 * elemento entra en pantalla (o está a `margen` de entrar) llama a `alLlegar`. Con `activo` en
 * false no observa (no hay más páginas o ya se está pidiendo la siguiente).
 */
export function useAlLlegarAlFinal<T extends Element>(alLlegar: () => void, activo: boolean, margen = '200px') {
  const ref = useRef<T>(null)
  const alLlegarRef = useRef(alLlegar)
  useEffect(() => {
    alLlegarRef.current = alLlegar
  })

  useEffect(() => {
    const el = ref.current
    if (!el || !activo) return
    const observador = new IntersectionObserver(([entrada]) => entrada?.isIntersecting && alLlegarRef.current(), { rootMargin: margen })
    observador.observe(el)
    return () => observador.disconnect()
  }, [activo, margen])

  return ref
}
