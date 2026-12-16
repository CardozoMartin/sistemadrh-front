// Cola de errores del navegador que esperan ser enviados al backend. Reglas puras: sin red ni almacenamiento.

/** Un error que detectó el navegador: una pantalla que se rompió o un pedido que no llegó al servidor. */
export interface ErrorPendiente {
  id: string
  clase: 'PANTALLA' | 'CONEXION'
  /** ISO: cuándo pasó (puede enviarse bastante después). */
  fecha: string
  mensaje: string
  detalle?: string
  /** La ruta de la pantalla, sin la consulta. */
  pantalla: string
  /** Marca de la sesión en que pasó (null: antes de ingresar). No sale del navegador. */
  sesion: string | null
}

/** Como lo recibe POST /monitoreo/errores-front. */
export type ErrorParaEnviar = Omit<ErrorPendiente, 'id' | 'sesion'> & { otraSesion?: true }

export const MAXIMO_EN_COLA = 50
/** El backend acepta hasta 20 por envío. */
export const POR_ENVIO = 20
/** El mismo error, en la misma pantalla, no se repite dentro de este tiempo (reintentos, varios pedidos juntos). */
const REPETIDO_MS = 60_000

const mismo = (a: ErrorPendiente, b: ErrorPendiente) => a.clase === b.clase && a.mensaje === b.mensaje && a.pantalla === b.pantalla

/** Si ya se anotó hace menos de un minuto. `recientes`: lo último anotado, se haya enviado o no. */
export const esRepetido = (recientes: ErrorPendiente[], nuevo: ErrorPendiente) =>
  recientes.some((e) => mismo(e, nuevo) && Math.abs(new Date(nuevo.fecha).getTime() - new Date(e.fecha).getTime()) < REPETIDO_MS)

/** Suma al final; si la cola está llena se pierden los más viejos. */
export const agregar = (cola: ErrorPendiente[], nuevo: ErrorPendiente) => [...cola, nuevo].slice(-MAXIMO_EN_COLA)

/** Los que pasaron en otra sesión se avisan, para no asignárselos a quien los está enviando. */
export const paraEnviar = (lote: ErrorPendiente[], sesion: string | null): ErrorParaEnviar[] =>
  lote.map(({ id: _id, sesion: deLaSesion, ...e }) => (deLaSesion === sesion ? e : { ...e, otraSesion: true }))

/**
 * Qué hacer con el lote según la respuesta: con la sesión vencida o el servidor caído se guarda
 * para después; si el backend lo rechaza, se descarta (volvería a rechazarlo siempre).
 */
export const seDescarta = (status: number) => status < 500 && status !== 401
