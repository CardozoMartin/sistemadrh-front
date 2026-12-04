// Cuándo se pueden corregir los datos de un alta (lo mismo que valida el backend). Va aparte de la
// página de corrección para que los buscadores lo usen sin cargarla.

/** Mientras está en carga o en corrección se edita desde la carga de datos. */
export const ETAPAS_SIN_CORRECCION = ['CARGA', 'CORRECCION']
/** Anulado, rechazado o archivado no se corrige. */
const ESTADOS_SIN_CORRECCION = ['ANULADO', 'RECHAZADO', 'ARCHIVADO']

export const admiteCorreccionEn = (etapa: string, estado: string) => !ETAPAS_SIN_CORRECCION.includes(etapa) && !ESTADOS_SIN_CORRECCION.includes(estado)
