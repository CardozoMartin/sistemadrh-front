// Reglas de la pantalla de usuarios: repartir los permisos entre «sin asignar» y «asignados»,
// pasarlos de una lista a la otra y armar los datos del usuario para guardar.
import type { MatrizPermisos, UsuarioDatos, UsuarioListado } from './api'

export type PermisoMatriz = MatrizPermisos['permisos'][number]

/**
 * Los permisos de la oficina repartidos en los que el usuario no tiene y los que tiene, en el orden
 * de la matriz. Lo asignado que no es de su oficina no aparece (el backend tampoco lo aplica).
 */
export function repartirPermisos(disponibles: PermisoMatriz[], asignados: string[]) {
  const tiene = new Set(asignados)
  return {
    sinAsignar: disponibles.filter((p) => !tiene.has(p.codigo)),
    asignados: disponibles.filter((p) => tiene.has(p.codigo)),
  }
}

/** Suma los permisos elegidos a los asignados (sin repetir). */
export const agregarPermisos = (asignados: string[], codigos: string[]) => [...new Set([...asignados, ...codigos])]

/** Saca los permisos elegidos de los asignados. */
export const quitarPermisos = (asignados: string[], codigos: string[]) => asignados.filter((c) => !codigos.includes(c))

/** Mismos permisos, sin importar el orden. */
export function mismosPermisos(a: string[], b: string[]): boolean {
  const x = new Set(a)
  const y = new Set(b)
  return x.size === y.size && [...x].every((c) => y.has(c))
}

/** Los datos del usuario como los pide el PUT (para guardar solo sus permisos sin tocar lo demás). */
export const datosDelUsuario = (u: UsuarioListado): UsuarioDatos => ({
  legajo: u.legajo,
  apellido: u.apellido,
  nombre: u.nombre,
  email: u.email,
  esAdministrador: u.esAdministrador,
  oficina: u.oficina?.codigo,
  rol: u.rol?.codigo,
  distrito: u.distrito?.codigo ?? null,
})
