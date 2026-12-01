import type { AltaBackend } from './backend.types'

type Resolucion = NonNullable<AltaBackend['concesion']['resolucion']>

/** Fecha de la resolución como «02/10/2026» (sin correrse de día por la zona horaria). */
export const fechaResolucion = (r: Resolucion) => (r.fecha ? new Date(`${r.fecha.slice(0, 10)}T00:00:00`).toLocaleDateString('es-AR') : null)

/** «125/2026 del 02/10/2026». */
export function textoResolucion(r: Resolucion): string {
  const fecha = fechaResolucion(r)
  return `${r.numero}/${r.anio}${fecha ? ` del ${fecha}` : ''}`
}
