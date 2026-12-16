// Monitoreo de errores (backend real; solo administradores).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Pagina } from '@/components/buscador/tipos'
import { backend } from '@/services/api/backend'

export type TipoError = 'FALLA' | 'RECHAZO' | 'ACCESO' | 'CONEXION'

/** Un error con todas las veces que pasó. */
export interface GrupoErrores {
  /** Identifica al error: las repeticiones comparten la huella. */
  huella: string
  origen: 'BACKEND' | 'FRONT'
  tipo: TipoError
  modulo: string
  metodo: string | null
  ruta: string | null
  estadoHttp: number | null
  mensaje: string
  veces: number
  pendientes: number
  usuarios: number
  primera: string
  ultima: string
}

/** Una de las veces que pasó. */
export interface Ocurrencia {
  id: string
  fecha: string
  mensaje: string
  detalle: string | null
  pantalla: string | null
  oficina: string | null
  expediente: string | null
  usuario: { legajo: string; nombre: string } | null
  resueltoEn: string | null
  resueltoNota: string | null
  resueltoPor: string | null
}

export type DetalleError = GrupoErrores & { ocurrencias: Ocurrencia[] }

export interface ResumenErrores {
  /** Últimas 24 horas. */
  fallas: number
  rechazos: number
  conexion: number
  /** Errores distintos sin resolver (de cualquier fecha). */
  sinResolver: number
  modulos: string[]
}

export type FiltrosErrores = {
  texto?: string
  tipo?: string
  modulo?: string
  estado?: string
  dias?: string
}

export const TIPOS_ERROR: Record<TipoError, { label: string; explicacion: string }> = {
  FALLA: { label: 'Falla', explicacion: 'El sistema se rompió: hay que corregirlo.' },
  RECHAZO: { label: 'Rechazo', explicacion: 'Una regla no dejó seguir. Suele estar bien; si se repite mucho, puede que la pantalla no se entienda o que la regla esté mal.' },
  ACCESO: { label: 'Acceso', explicacion: 'Un ingreso incorrecto o algo que el usuario no tiene permiso para hacer.' },
  CONEXION: { label: 'Conexión', explicacion: 'El navegador no pudo llegar al servidor.' },
}

const raiz = ['backend', 'monitoreo'] as const
export const CLAVE_BUSCADOR_ERRORES = [...raiz, 'buscador'] as const

export async function buscarErrores(f: FiltrosErrores, pagina: number): Promise<Pagina<GrupoErrores>> {
  const params = Object.fromEntries(Object.entries({ ...f, texto: f.texto?.trim() }).filter(([, v]) => v))
  return (await backend.get<Pagina<GrupoErrores>>('/monitoreo/errores', { params: { ...params, pagina } })).data
}

export function useResumenErrores() {
  return useQuery({ queryKey: [...raiz, 'resumen'], queryFn: async () => (await backend.get<ResumenErrores>('/monitoreo/resumen')).data, refetchInterval: 60_000 })
}

export function useDetalleError(huella: string | null) {
  return useQuery({
    queryKey: [...raiz, 'uno', huella],
    queryFn: async () => (await backend.get<DetalleError>(`/monitoreo/errores/${huella}`)).data,
    enabled: !!huella,
  })
}

/** Vuelve a pedir el listado, el resumen y el error abierto. */
export function useActualizarErrores() {
  const qc = useQueryClient()
  return () => void qc.invalidateQueries({ queryKey: raiz })
}

export function useResolverError() {
  const actualizar = useActualizarErrores()
  return useMutation({
    mutationFn: async ({ huella, nota }: { huella: string; nota: string }) => (await backend.post<DetalleError>(`/monitoreo/errores/${huella}/resolver`, { nota })).data,
    onSuccess: actualizar,
  })
}

export function useReabrirError() {
  const actualizar = useActualizarErrores()
  return useMutation({ mutationFn: async (huella: string) => (await backend.post<DetalleError>(`/monitoreo/errores/${huella}/reabrir`)).data, onSuccess: actualizar })
}
