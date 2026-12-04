// Tabla de modificaciones de un alta (backend real): cada campo que Catastro corrigió, con quién,
// cuándo, el valor anterior y el nuevo, el motivo y los archivos KML/GeoJSON si fue el polígono.
// Solo Catastro y los administradores (el backend responde 403 a las demás oficinas).
import { useQuery } from '@tanstack/react-query'
import { backend } from '@/services/api/backend'
import { altaKeys } from './hooks'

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

const ALTA = '/tramites/alta-concesion'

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
  listar: async (id: string) => (await backend.get<Modificacion[]>(`${ALTA}/${id}/modificaciones`)).data,
  /** La planilla Excel (.xlsx) con todas las modificaciones. */
  descargarExcel: async (id: string, numeroExpediente: string) => {
    const r = await backend.get<Blob>(`${ALTA}/${id}/modificaciones/excel`, { responseType: 'blob' })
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
  return useQuery({ queryKey: [...altaKeys.historial(id), 'modificaciones'], queryFn: () => modificacionesApi.listar(id) })
}
