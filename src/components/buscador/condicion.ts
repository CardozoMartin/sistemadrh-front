// Quién ve un filtro, una columna o una acción del buscador. El backend controla igual: esto solo
// evita mostrar lo que el usuario no puede usar.
import type { UsuarioSesion } from '@/features/auth/api'

/** Lo de la sesión que hace falta para decidir. */
export interface SesionVisible {
  usuario: Pick<UsuarioSesion, 'esAdministrador' | 'oficina'> | null
  puede: (permiso: string) => boolean
}

/**
 * Sin condición: lo ve cualquiera. Con objeto, tiene que cumplir todo lo que se indique:
 *   permiso      tener ese permiso (el administrador tiene todos).
 *   oficinas     ser de alguna de esas oficinas (el administrador, de todas).
 *   soloAdministrador
 * Para casos raros, una función con la sesión.
 */
export type Condicion =
  | { permiso?: string; oficinas?: readonly string[]; soloAdministrador?: boolean }
  | ((sesion: SesionVisible) => boolean)

export function cumple(condicion: Condicion | undefined, sesion: SesionVisible): boolean {
  if (!condicion) return true
  if (typeof condicion === 'function') return condicion(sesion)
  const { usuario, puede } = sesion
  if (!usuario) return false
  if (condicion.soloAdministrador && !usuario.esAdministrador) return false
  if (condicion.oficinas && !usuario.esAdministrador && !condicion.oficinas.includes(usuario.oficina?.codigo ?? '')) return false
  if (condicion.permiso && !puede(condicion.permiso)) return false
  return true
}
