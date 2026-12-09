// La configuración de un buscador: qué filtros, columnas y acciones tiene, y quién ve cada cosa.
import type { ComponentProps, ReactNode } from 'react'
import type { Option } from '@/components/form/Select'
import type { Button } from '@/components/ui/Button'
import type { Condicion } from './condicion'

/** Los filtros son siempre texto (lo que va a la URL de la API); vacío o undefined: sin filtrar. */
export type Filtros = Record<string, string | undefined>

/** Una página de resultados, como la devuelven las búsquedas del backend. */
export interface Pagina<T> {
  total: number
  pagina: number
  porPagina: number
  items: T[]
  /** El backend ocultó datos sensibles porque el usuario no tiene permiso: se avisa arriba de la lista. */
  datosSensiblesOcultos?: boolean
}

/** Pide una página. Sin paginación en el backend, devolver todo en la página 1 (porPagina = total). */
export type Consulta<F extends Filtros, T> = (filtros: F, pagina: number) => Promise<Pagina<T>>

interface FiltroBase<F extends Filtros> {
  campo: keyof F & string
  etiqueta: string
  /** Quién ve el filtro. */
  visible?: Condicion
  /** Título del grupo dentro de «Más filtros». Sin grupo: está siempre a la vista. */
  grupo?: string
}

export type DefFiltro<F extends Filtros> = FiltroBase<F> &
  (
    | { tipo: 'texto' | 'numero' | 'fecha'; placeholder?: string; props?: Omit<ComponentProps<'input'>, 'value' | 'onChange'>; sugerencias?: readonly string[] }
    | {
        tipo: 'lista'
        opciones: readonly Option[]
        /** Texto de la opción vacía («Todos»). null: sin opción vacía (siempre hay algo elegido). */
        placeholder?: string | null
      }
    | {
        /** Para lo que no es un input ni una lista común (ej: localidades que dependen del departamento). */
        tipo: 'propio'
        render: (valor: string, cambiar: (v: string) => void, filtros: F) => ReactNode
      }
  )

export interface DefColumna<T> {
  titulo: string
  celda: (item: T) => ReactNode
  /** Quién ve la columna. */
  visible?: Condicion
  className?: string
}

export interface DefAccion<T> {
  etiqueta: string
  icono: string
  variante?: ComponentProps<typeof Button>['variant']
  title?: string
  alHacer: (item: T) => void
  /** Quién puede usarla (según su oficina y permisos). */
  visible?: Condicion
  /** Si corresponde para esta fila (ej: «Cargar padrón» solo si le falta el padrón). */
  mostrar?: (item: T) => boolean
  /** Lo que se ve en su lugar cuando la fila no la admite (ej: «Sin vista aún»). */
  enSuLugar?: ReactNode
}
