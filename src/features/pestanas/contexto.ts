import { createContext, useContext, useEffect } from 'react'
import type { Pestana } from './pestanas'

/**
 * Interruptor de las pestañas de trabajo. Prendidas por defecto; con
 * VITE_PESTANAS_EXPEDIENTES=false en .env.local se ocultan (y no se registra nada).
 */
export const PESTANAS_ACTIVAS = import.meta.env.VITE_PESTANAS_EXPEDIENTES !== 'false'

export interface PestanasContextValue {
  pestanas: Pestana[]
  /** Clave de la pestaña de la pantalla actual (null: la pantalla no es un expediente). */
  activa: string | null
  /** Va a la última pantalla que se vio de esa pestaña. */
  ir: (clave: string) => void
  cerrar: (clave: string) => void
  cerrarTodas: () => void
  /** La pantalla actual publica su título (lo hace PageHeader solo). */
  ponerTitulo: (titulo: string) => void
  /** Scroll del contenido de la pestaña activa (para volver al mismo lugar). */
  guardarScroll: (scroll: number) => void
}

export const PestanasContext = createContext<PestanasContextValue | null>(null)

/** Las pestañas, o null fuera del AppLayout (login) o con el interruptor apagado. */
export function usePestanas(): PestanasContextValue | null {
  return useContext(PestanasContext)
}

/** Publica el título de la pantalla en su pestaña (si la pantalla es un expediente). */
export function useTituloDePestana(titulo: string) {
  const ponerTitulo = useContext(PestanasContext)?.ponerTitulo
  useEffect(() => {
    ponerTitulo?.(titulo)
  }, [titulo, ponerTitulo])
}
