import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useLocation, useMatches, useNavigate } from 'react-router'
import { useSesion } from '@/features/auth/context'
import { storage } from '@/lib/storage'
import type { RouteHandle } from '@/types/navigation'
import { PESTANAS_ACTIVAS, PestanasContext, usePestanas, type PestanasContextValue } from './contexto'
import { abrirPestana, cerrarPestana, claveDeRuta, guardarScroll, pestanasValidas, titularPestana, type Pestana } from './pestanas'

/** Las pestañas se guardan por usuario: cada uno encuentra las suyas al volver a entrar. */
const claveDeAlmacenamiento = (usuarioId: string) => `drh_pestanas_${usuarioId}`

/**
 * Registra como pestaña cada pantalla con :expedienteId y guarda las abiertas en el navegador
 * (localStorage, por usuario): sobreviven a recargas, a cerrar el navegador y a reiniciar.
 * Va dentro del router (usa la ruta actual).
 */
export function PestanasProvider({ children }: { children: ReactNode }) {
  if (!PESTANAS_ACTIVAS) return <>{children}</>
  return <PestanasActivas>{children}</PestanasActivas>
}

function PestanasActivas({ children }: { children: ReactNode }) {
  const { usuario } = useSesion()
  const navigate = useNavigate()
  const almacen = usuario ? claveDeAlmacenamiento(usuario.id) : null

  const leer = (clave: string | null) => (clave ? pestanasValidas(storage.get<unknown>(clave, [])) : [])
  const [estado, setEstado] = useState(() => ({ almacen, lista: leer(almacen) }))
  // Cambió el usuario (salir y entrar con otro): se cargan las suyas.
  if (estado.almacen !== almacen) setEstado({ almacen, lista: leer(almacen) })
  const lista = estado.lista

  const cambiar = useCallback((f: (l: Pestana[]) => Pestana[]) => setEstado((e) => ({ ...e, lista: f(e.lista) })), [])

  useEffect(() => {
    if (almacen) storage.set(almacen, lista)
  }, [almacen, lista])

  // ¿La pantalla actual es un expediente? La ruta más profunda con :expedienteId.
  const matches = useMatches()
  const { pathname, search } = useLocation()
  const expedienteId = matches.at(-1)?.params.expedienteId
  const etiqueta = [...matches].reverse().map((m) => (m.handle as RouteHandle | undefined)?.crumb).find(Boolean) ?? 'Expediente'
  const activa = claveDeRuta(pathname, expedienteId)
  const ruta = pathname + search

  useEffect(() => {
    if (activa) cambiar((l) => abrirPestana(l, { clave: activa, ruta, etiqueta }))
  }, [activa, ruta, etiqueta, cambiar])

  // Lo último de la lista y de la ruta, leído desde las acciones. Las acciones NO se rearman
  // cuando cambia la lista: si se rearmaran, PageHeader volvería a publicar el título en cada
  // cambio y la app entraría en un bucle de renders (que además bloquea la navegación).
  const actual = useRef({ lista, activa, ruta, etiqueta })
  useEffect(() => {
    actual.current = { lista, activa, ruta, etiqueta }
  })

  const acciones = useMemo(
    () => ({
      ir: (clave: string) => {
        const p = actual.current.lista.find((x) => x.clave === clave)
        if (p && clave !== actual.current.activa) navigate(p.ruta)
      },
      cerrar: (clave: string) => {
        const { lista: nueva, siguiente } = cerrarPestana(actual.current.lista, clave)
        cambiar(() => nueva)
        if (clave === actual.current.activa) navigate(siguiente?.ruta ?? '/')
      },
      cerrarTodas: () => {
        cambiar(() => [])
        if (actual.current.activa) navigate('/')
      },
      guardarScroll: (scroll: number) => {
        const { activa: a } = actual.current
        if (a) cambiar((l) => guardarScroll(l, a, scroll))
      },
    }),
    [navigate, cambiar],
  )

  // Este sí depende de la pantalla actual (no de la lista): el título va a SU pestaña.
  const ponerTitulo = useCallback(
    (titulo: string) => {
      // El efecto de la pantalla corre antes que el que abre la pestaña: si todavía no
      // existe, se abre acá mismo.
      if (!activa) return
      cambiar((l) => titularPestana(l.some((p) => p.clave === activa) ? l : abrirPestana(l, { clave: activa, ruta, etiqueta }), activa, titulo))
    },
    [activa, ruta, etiqueta, cambiar],
  )

  const value = useMemo<PestanasContextValue>(() => ({ pestanas: lista, activa, ponerTitulo, ...acciones }), [lista, activa, ponerTitulo, acciones])

  return <PestanasContext.Provider value={value}>{children}</PestanasContext.Provider>
}

/**
 * Recuerda el scroll del contenedor en cada pestaña y lo devuelve al volver. El contenido
 * carga de a poco (pantallas perezosas, consultas), así que se reintenta hasta que la página
 * alcanza el alto necesario (o pasa un segundo y medio).
 */
export function useScrollDePestana(contenedor: RefObject<HTMLElement | null>) {
  const ctx = usePestanas()
  const activa = ctx?.activa ?? null
  const guardar = ctx?.guardarScroll
  const pestanasRef = useRef(ctx?.pestanas ?? [])
  pestanasRef.current = ctx?.pestanas ?? []

  // Restaurar al entrar en una pestaña.
  useEffect(() => {
    const el = contenedor.current
    if (!el || !activa) return
    const objetivo = pestanasRef.current.find((p) => p.clave === activa)?.scroll ?? 0
    const limite = performance.now() + 1500
    let frame = 0
    const intentar = () => {
      if (el.scrollHeight - el.clientHeight >= objetivo || performance.now() > limite) {
        el.scrollTop = objetivo
        return
      }
      frame = requestAnimationFrame(intentar)
    }
    intentar()
    return () => cancelAnimationFrame(frame)
  }, [activa, contenedor])

  // Guardar mientras se desplaza (con una pausa, para no guardar en cada píxel).
  useEffect(() => {
    const el = contenedor.current
    if (!el || !activa || !guardar) return
    let espera: ReturnType<typeof setTimeout> | undefined
    const alDesplazar = () => {
      clearTimeout(espera)
      espera = setTimeout(() => guardar(el.scrollTop), 250)
    }
    el.addEventListener('scroll', alDesplazar, { passive: true })
    return () => {
      clearTimeout(espera)
      el.removeEventListener('scroll', alDesplazar)
    }
  }, [activa, guardar, contenedor])
}
