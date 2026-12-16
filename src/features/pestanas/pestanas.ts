// Pestañas de trabajo (estilo consola de Salesforce): cada expediente que se abre queda como
// una pestaña arriba del contenido. Se cambia de una a otra sin perder dónde estaba cada una
// (la última pantalla y el scroll), y se guardan por usuario para que sobrevivan a recargas.
//
// Acá va solo la lógica pura (sin React), para poder probarla.

export interface Pestana {
  /** Identifica la pestaña: familia de rutas + id del expediente (ver claveDeRuta). */
  clave: string
  /** Última pantalla visitada del expediente (pathname + search): al volver, se abre esa. */
  ruta: string
  /** Título que publicó la pantalla (ej: «Expediente 1234-2026»). Null hasta que carga. */
  titulo: string | null
  /** Texto de respaldo mientras no hay título: el crumb de la ruta (ej: «Alta de concesión»). */
  etiqueta: string
  /** Scroll vertical del contenido al salir de la pestaña. */
  scroll: number
  /** Última vez que se usó (ms): para descartar la más vieja al pasar el máximo. */
  usadaEn: number
}

/** Pestañas abiertas como máximo: al abrir una más se cierra la que hace más que no se usa. */
export const MAX_PESTANAS = 10

/**
 * Clave de la pestaña para una ruta con :expedienteId. Los ids son numéricos por tabla (un alta
 * y una baja de pozo pueden tener el mismo id), así que se agrega la familia de la ruta: los
 * dos primeros segmentos. Las distintas pantallas de un mismo expediente comparten pestaña:
 *   /tramites/alta-concesion/circuito/5     → tramites/alta-concesion#5
 *   /tramites/alta-concesion/5/correccion   → tramites/alta-concesion#5
 *   /pozo/bajas/5                           → pozo/bajas#5
 */
export function claveDeRuta(pathname: string, expedienteId: string | undefined): string | null {
  if (!expedienteId) return null
  const familia = pathname.split('/').filter(Boolean).slice(0, 2).join('/')
  return `${familia}#${expedienteId}`
}

/** Abre la pestaña (o la actualiza si ya estaba) y respeta el máximo. */
export function abrirPestana(
  lista: Pestana[],
  datos: { clave: string; ruta: string; etiqueta: string },
  ahora: number = Date.now(),
  max: number = MAX_PESTANAS,
): Pestana[] {
  const existente = lista.find((p) => p.clave === datos.clave)
  if (existente) {
    if (existente.ruta === datos.ruta && existente.etiqueta === datos.etiqueta && existente.usadaEn === ahora) return lista
    return lista.map((p) => (p.clave === datos.clave ? { ...p, ruta: datos.ruta, etiqueta: datos.etiqueta, usadaEn: ahora } : p))
  }
  let nueva = [...lista, { ...datos, titulo: null, scroll: 0, usadaEn: ahora }]
  while (nueva.length > max) {
    // Se descarta la menos usada que no sea la recién abierta.
    const vieja = nueva.filter((p) => p.clave !== datos.clave).reduce((a, b) => (a.usadaEn <= b.usadaEn ? a : b))
    nueva = nueva.filter((p) => p.clave !== vieja.clave)
  }
  return nueva
}

/**
 * Título que publica la pantalla. Se prefiere uno con números (el número del expediente):
 * una subpantalla como «Corrección de datos» no pisa «Expediente 1234-2026».
 */
export function titularPestana(lista: Pestana[], clave: string, titulo: string): Pestana[] {
  const tieneNumero = (t: string) => /\d/.test(t)
  const p = lista.find((x) => x.clave === clave)
  // Sin cambios se devuelve la MISMA lista: si no, cada llamada re-renderiza y puede entrar en bucle.
  if (!p || p.titulo === titulo) return lista
  if (p.titulo !== null && !(tieneNumero(titulo) && !tieneNumero(p.titulo))) return lista
  return lista.map((x) => (x.clave === clave ? { ...x, titulo } : x))
}

/**
 * Texto corto para la pestaña: «Expediente 743386/332-2026» → «Exp. 743386» (sin repartición ni
 * año). Sin número de expediente en el título queda el título, o la etiqueta si no cargó.
 */
export function textoDePestana({ titulo, etiqueta }: Pick<Pestana, 'titulo' | 'etiqueta'>): string {
  const numero = titulo?.match(/(\d+)\/\d/)?.[1]
  return numero ? `Exp. ${numero}` : (titulo ?? etiqueta)
}

export function guardarScroll(lista: Pestana[], clave: string, scroll: number): Pestana[] {
  const p = lista.find((x) => x.clave === clave)
  if (!p || p.scroll === scroll) return lista
  return lista.map((x) => (x.clave === clave ? { ...x, scroll } : x))
}

/**
 * Cierra una pestaña. Devuelve la lista nueva y, si era la activa, a cuál ir: la de la
 * derecha, o la de la izquierda si era la última (null: no queda ninguna).
 */
export function cerrarPestana(lista: Pestana[], clave: string): { lista: Pestana[]; siguiente: Pestana | null } {
  const i = lista.findIndex((p) => p.clave === clave)
  if (i === -1) return { lista, siguiente: null }
  const nueva = lista.filter((p) => p.clave !== clave)
  return { lista: nueva, siguiente: nueva[i] ?? nueva[i - 1] ?? null }
}

/** Valida lo leído del almacenamiento (puede venir de una versión vieja o estar roto). */
export function pestanasValidas(valor: unknown): Pestana[] {
  if (!Array.isArray(valor)) return []
  return valor
    .filter(
      (p): p is Pestana =>
        !!p && typeof p === 'object' && typeof p.clave === 'string' && typeof p.ruta === 'string' && typeof p.etiqueta === 'string',
    )
    .map((p) => ({
      clave: p.clave,
      ruta: p.ruta,
      etiqueta: p.etiqueta,
      titulo: typeof p.titulo === 'string' ? p.titulo : null,
      scroll: typeof p.scroll === 'number' ? p.scroll : 0,
      usadaEn: typeof p.usadaEn === 'number' ? p.usadaEn : 0,
    }))
    .slice(0, MAX_PESTANAS)
}
