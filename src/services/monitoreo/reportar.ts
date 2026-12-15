// Reporta al backend lo que solo se ve desde el navegador: pantallas que se rompen y pedidos que no
// llegan al servidor. Lo que responde la API (rechazos y fallas) ya lo registra el backend.
//
// Cada error se anota en localStorage y se envía cuando hay sesión y conexión: si el servidor está
// caído, sale con el primer pedido que vuelva a funcionar. Reportar nunca muestra ni lanza errores.
import { isAxiosError, isCancel } from 'axios'
import { MODO_DEMO } from '../demo/modo'
import { ApiError } from '../api/errors'
import { tokenActual } from '../sesion'
import { agregar, esRepetido, paraEnviar, POR_ENVIO, seDescarta, type ErrorPendiente } from './cola'

const CLAVE = 'drh_errores_pendientes'
const URL_ENVIO = `${import.meta.env.VITE_BACKEND_URL ?? '/backend'}/monitoreo/errores-front`

let recientes: ErrorPendiente[] = []
let enviando = false
/** Al recargar o cerrar la página el navegador corta los pedidos en curso: no son errores. */
let saliendo = false

function leerCola(): ErrorPendiente[] {
  try {
    const cola: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? '[]')
    return Array.isArray(cola) ? cola : []
  } catch {
    return []
  }
}

function escribirCola(cola: ErrorPendiente[]) {
  try {
    if (cola.length) localStorage.setItem(CLAVE, JSON.stringify(cola))
    else localStorage.removeItem(CLAVE)
  } catch {
    /* sin almacenamiento: se pierde */
  }
}

/** Alcanza para saber si es la misma sesión, sin repetir el token. */
const marcaDeSesion = () => tokenActual()?.slice(-8) ?? null

function anotar(clase: ErrorPendiente['clase'], mensaje: string, detalle?: string) {
  if (MODO_DEMO || saliendo) return
  const nuevo: ErrorPendiente = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    clase,
    fecha: new Date().toISOString(),
    mensaje: mensaje.slice(0, 1000) || 'Error sin mensaje.',
    detalle: detalle?.slice(0, 5000),
    pantalla: window.location.pathname.slice(0, 300),
    sesion: marcaDeSesion(),
  }
  if (esRepetido(recientes, nuevo)) return
  recientes = agregar(recientes, nuevo)
  escribirCola(agregar(leerCola(), nuevo))
}

/** Envía lo anotado, si hay sesión. Se llama al arrancar, al romperse una pantalla y con cada respuesta de la API. */
export async function enviarErroresPendientes(): Promise<void> {
  const token = tokenActual()
  if (MODO_DEMO || enviando || !token) return
  const lote = leerCola().slice(0, POR_ENVIO)
  if (!lote.length) return
  enviando = true
  let salio = false
  try {
    // Con fetch y no con el cliente de la API: un fallo acá no se tiene que reportar a su vez.
    const respuesta = await fetch(URL_ENVIO, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ errores: paraEnviar(lote, marcaDeSesion()) }),
    })
    if (seDescarta(respuesta.status)) {
      const enviados = new Set(lote.map((e) => e.id))
      escribirCola(leerCola().filter((e) => !enviados.has(e.id)))
      salio = true
    }
  } catch {
    /* sigue sin conexión: queda para después */
  } finally {
    enviando = false
  }
  // Lo que se anotó mientras tanto, o no entró en este envío.
  if (salio) await enviarErroresPendientes()
}

/** Una pantalla que no se pudo cargar o mostrar. */
export function reportarPantalla(error: unknown) {
  anotar('PANTALLA', error instanceof Error ? `${error.name}: ${error.message}` : String(error), error instanceof Error ? error.stack : undefined)
  void enviarErroresPendientes()
}

/** Un pedido que no llegó al servidor (lo llaman los clientes de la API con cada error). */
export function reportarSiEsDeConexion(original: unknown, normalizado: ApiError) {
  if (normalizado.code !== 'NETWORK' || isCancel(original) || !isAxiosError(original)) return
  const tardo = original.code === 'ECONNABORTED' || original.code === 'ETIMEDOUT'
  const pedido = `${original.config?.method?.toUpperCase() ?? ''} ${original.config?.url?.split('?')[0] ?? ''}`.trim()
  const causa = original.response ? `HTTP ${original.response.status}` : (original.code ?? original.message)
  anotar('CONEXION', tardo ? 'El servidor tardó demasiado en responder.' : 'No se pudo conectar con el servidor.', `${pedido} (${causa})`)
}

/** Errores de JavaScript fuera de una pantalla (un botón, una tarea de fondo). Se llama una vez, al arrancar. */
export function iniciarReporteDeErrores() {
  window.addEventListener('pagehide', () => (saliendo = true))
  window.addEventListener('pageshow', () => (saliendo = false))
  window.addEventListener('error', (e) => {
    // Sin `error`: avisos del navegador (ResizeObserver) o scripts de otro sitio.
    if (e.error) reportarPantalla(e.error)
  })
  window.addEventListener('unhandledrejection', (e) => {
    // Los de la API ya quedaron registrados.
    if (!(e.reason instanceof ApiError) && !isAxiosError(e.reason)) reportarPantalla(e.reason)
  })
  void enviarErroresPendientes()
}
