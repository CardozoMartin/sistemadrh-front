// Historial del polígono de una concesión (backend real): cada versión que tuvo (alta, correcciones,
// ampliaciones, reducciones, reubicaciones, subdivisión), quién la cargó en Catastro y la resolución
// que la aprobó. Lo usan la consulta de concesiones y los trámites que cambian el polígono.
import type { MultiPolygon } from 'geojson'
import { formatearFecha } from '@/config/expedientes'
import { backend } from '@/services/api/backend'
import { hectareas } from '@/features/tramites/shared/formato'

/** Qué trámite generó una versión del polígono de la concesión. */
export type OrigenPoligono = 'ALTA' | 'AMPLIACION' | 'REDUCCION' | 'REUBICACION' | 'SUBDIVISION' | 'MIGRACION'

/** Un usuario en el historial: «Apellido, Nombre» y su legajo. */
export interface UsuarioHistorial {
  nombre: string
  legajo: string
}

/** GET …/poligono/historial: una versión del polígono de la concesión (la vigente primero). */
export interface VersionPoligono {
  id: string
  vigente: boolean
  /** AAAA-MM-DD: desde cuándo rige (la fecha de la resolución, o la de carga si no tiene). */
  desde: string | null
  /** AAAA-MM-DD; null en la vigente. */
  hasta: string | null
  origen: OrigenPoligono
  /** Corrección de un error material del mismo trámite (no la aprobó una resolución). */
  esCorreccion: boolean
  publicacion: string
  superficieHa: number
  perimetroM: number
  /** Nombre del KML con que se cargó (null si no vino de un archivo). */
  archivo: string | null
  /** «123/332-2024»; null en los polígonos migrados. */
  expediente: string | null
  /** Nombre del trámite del expediente; null en los migrados. */
  tramite: string | null
  /** Quién de Catastro cargó esta versión, y cuándo (ISO). */
  cargadoPor: UsuarioHistorial | null
  cargadoEn: string
  /** La resolución que la aprobó y quién la registró en Secretaría General; null en las correcciones, los migrados o si todavía no hay. */
  resolucion: { numero: string; fecha: string; cargadaPor: UsuarioHistorial | null } | null
  geojson: MultiPolygon
}

/** Una fila del historial: una versión, o el polígono propuesto en el trámite en curso (todavía no rige). */
export type FilaHistorialPoligono = VersionPoligono & {
  enTramite?: boolean
  /** Solo en la fila en trámite: «Esta reubicación», «Esta ampliación»… */
  tituloEnTramite?: string
  /** Solo en la fila en trámite: cuándo empieza a regir. */
  avisoEnTramite?: string
}

/** Qué trámite generó cada versión del polígono. */
export const NOMBRE_ORIGEN_POLIGONO: Record<OrigenPoligono, string> = {
  ALTA: 'Alta de la concesión',
  AMPLIACION: 'Ampliación',
  REDUCCION: 'Reducción',
  REUBICACION: 'Reubicación',
  SUBDIVISION: 'Subdivisión',
  MIGRACION: 'Sistema anterior',
}

// La superficie se muestra igual en todos los trámites (una sola definición, en shared/formato).
export { hectareas }

/** «+1,2 ha» / «−0,5 ha» / «sin cambio». */
export function diferenciaSuperficie(anteriorHa: number, nuevaHa: number): string {
  const d = Math.round((nuevaHa - anteriorHa) * 100) / 100
  if (d === 0) return 'sin cambio'
  return `${d > 0 ? '+' : '−'}${hectareas(Math.abs(d))}`
}

/** «Rodríguez, María (1021)». */
export const textoUsuario = (u: UsuarioHistorial | null) => (u ? `${u.nombre}${u.legajo ? ` (${u.legajo})` : ''}` : null)

/** Título de una fila del historial. */
export function tituloVersion(v: FilaHistorialPoligono): string {
  if (v.enTramite) return v.tituloEnTramite ?? 'Este trámite'
  const origen = NOMBRE_ORIGEN_POLIGONO[v.origen] ?? v.origen
  return v.esCorreccion ? `Corrección · ${origen}` : origen
}

/** «Vigente desde 01/03/2024», «01/03/2024 → 20/11/2026» o, la propuesta, cuándo empieza a regir. */
export function textoVigencia(v: Pick<FilaHistorialPoligono, 'vigente' | 'desde' | 'hasta' | 'enTramite' | 'avisoEnTramite'>): string {
  if (v.enTramite) return v.avisoEnTramite ?? 'En trámite: rige al cerrar el trámite'
  const desde = v.desde ? formatearFecha(v.desde) : 'sin fecha'
  if (v.vigente) return v.desde ? `Vigente desde ${desde}` : 'Vigente'
  return `${desde} → ${v.hasta ? formatearFecha(v.hasta) : 'sin fecha'}`
}

/** El polígono propuesto en el trámite en curso, como primera fila del historial (todavía no rige). */
export function versionEnTramite(
  p: { geojson: MultiPolygon; superficieHa: number; perimetroM: number; archivo: string | null },
  tramite: { origen: OrigenPoligono; expediente: string; titulo: string; aviso: string },
): FilaHistorialPoligono {
  return {
    id: 'propuesta',
    enTramite: true,
    tituloEnTramite: tramite.titulo,
    avisoEnTramite: tramite.aviso,
    vigente: false,
    desde: null,
    hasta: null,
    origen: tramite.origen,
    esCorreccion: false,
    publicacion: 'PENDIENTE',
    superficieHa: p.superficieHa,
    perimetroM: p.perimetroM,
    archivo: p.archivo,
    expediente: tramite.expediente,
    tramite: null,
    cargadoPor: null,
    cargadoEn: '',
    resolucion: null,
    geojson: p.geojson,
  }
}

/** Claves de caché del historial del polígono de una concesión (consulta de Catastro). */
export const poligonoConcesionKeys = {
  historial: (concesionId: string) => ['backend', 'concesiones', concesionId, 'historial-poligono'] as const,
}

/** GET /concesiones/:id/poligono/historial (Catastro y administradores). */
export const historialPoligonoConcesion = (concesionId: string) => backend.get<VersionPoligono[]>(`/concesiones/${concesionId}/poligono/historial`).then((r) => r.data)
