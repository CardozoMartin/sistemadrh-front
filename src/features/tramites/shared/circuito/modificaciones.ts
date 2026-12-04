// Tabla de modificaciones de un expediente, común a todos los trámites (backend real): cada campo
// que se cambió, con quién, cuándo, el valor anterior y el nuevo, el motivo y los archivos
// KML/GeoJSON si fue el polígono del alta. En el alta, las correcciones con Editar; en los demás
// trámites, lo que se cambia al volver devuelto para corregir (el motivo es la observación).
// Solo la oficina que corrige (Catastro; Pozos en la baja de pozo) y los administradores: el
// backend responde 403 a las demás.
import { useQuery } from '@tanstack/react-query'
import type { UsuarioSesion } from '@/features/auth/api'
import { backend } from '@/services/api/backend'
import { expedienteKeys } from './expediente'

/** La oficina que corrige los datos del trámite y ve la tabla. */
export type OficinaQueCorrige = 'catastro' | 'pozos'

/** ¿Puede ver la tabla? La oficina que corrige y los administradores. */
export const puedeVerModificaciones = (usuario: Pick<UsuarioSesion, 'esAdministrador' | 'oficina'> | null, oficina: OficinaQueCorrige) =>
  !!usuario && (usuario.esAdministrador || usuario.oficina?.codigo === oficina)

/** Un archivo del polígono: se descarga por el id del polígono. */
export interface ArchivoModificado {
  poligonoId: string
  nombre: string
}

export interface Modificacion {
  /** Número de la corrección: las filas de un mismo guardado comparten el número. */
  correccion: number
  fecha: string
  usuario: { nombre: string; legajo: string }
  seccion: string
  campo: string
  /** null: estaba vacío (o es un dato sensible y no hay permiso para verlo). */
  antes: string | null
  despues: string | null
  sensible?: true
  archivoAntes: ArchivoModificado | null
  archivoDespues: ArchivoModificado | null
  motivo: string | null
}

const EXPEDIENTES = '/expedientes'

/** Guarda un archivo recibido de la API con su nombre. */
function guardar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}

export const modificacionesApi = {
  listar: async (id: string) => (await backend.get<Modificacion[]>(`${EXPEDIENTES}/${id}/modificaciones`)).data,
  /** La planilla Excel (.xlsx) con todas las modificaciones. */
  descargarExcel: async (id: string, numeroExpediente: string) => {
    const r = await backend.get<Blob>(`${EXPEDIENTES}/${id}/modificaciones/excel`, { responseType: 'blob' })
    guardar(r.data, `modificaciones-expediente-${numeroExpediente.replace(/[^\w-]+/g, '-')}.xlsx`)
  },
  /** El archivo KML/GeoJSON original, tal como se subió. */
  descargarArchivo: async (archivo: ArchivoModificado) => {
    const r = await backend.get<Blob>(`/sig/poligonos/${archivo.poligonoId}/archivo`, { responseType: 'blob' })
    guardar(r.data, archivo.nombre)
  },
}

/** Bajo la clave del historial (como la auditoría): se refresca con cada acción y cada corrección. */
export function useModificaciones(id: string) {
  return useQuery({ queryKey: [...expedienteKeys.historial(id), 'modificaciones'], queryFn: () => modificacionesApi.listar(id) })
}
