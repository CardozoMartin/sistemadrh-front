// Cambios sin guardar de una sección de la carga (para no perderlos al ir a otra sección).
import type { FieldPath } from 'react-hook-form'
import type { PreCargaForm } from '../../schemas'

/** ¿Hay algún `true` en el árbol de `dirtyFields` de react-hook-form (objetos y arrays anidados)? */
export function algunoModificado(nodo: unknown): boolean {
  if (nodo === true) return true
  if (Array.isArray(nodo)) return nodo.some(algunoModificado)
  if (nodo && typeof nodo === 'object') return Object.values(nodo).some(algunoModificado)
  return false
}

/** ¿La sección (sus campos) tiene cambios que todavía no se guardaron? */
export function seccionModificada(dirtyFields: Partial<Record<string, unknown>>, campos: FieldPath<PreCargaForm>[]): boolean {
  return campos.some((campo) => algunoModificado(campo.split('.').reduce<unknown>((n, parte) => (n as Record<string, unknown> | undefined)?.[parte], dirtyFields)))
}
