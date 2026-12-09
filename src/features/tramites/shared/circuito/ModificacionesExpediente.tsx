import { useState } from 'react'
import { Alert, ErrorState, LoadingState } from '@/components/feedback/States'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/cn'
import { mensajeDeError } from '@/services/api/errors'
import { Planilla, NumeroFila, Vacio, celda, fecha, filaPlanilla, hora } from './Planilla'
import { modificacionesApi, useModificaciones, type ArchivoModificado, type Modificacion } from './modificaciones'

/** Las mismas columnas que el Excel descargado. */
const COLUMNAS = ['Fecha', 'Hora', 'Usuario', 'Campo', 'Anterior', 'Nuevo', 'Motivo']

/** El archivo KML/GeoJSON: su nombre, y se descarga al tocarlo. */
function Archivo({ archivo, onError }: { archivo: ArchivoModificado; onError: (e: unknown) => void }) {
  const [bajando, setBajando] = useState(false)
  return (
    <button
      type="button"
      disabled={bajando}
      onClick={() => {
        setBajando(true)
        modificacionesApi
          .descargarArchivo(archivo)
          .catch(onError)
          .finally(() => setBajando(false))
      }}
      className="inline-flex cursor-pointer items-center gap-1 text-left text-primary hover:underline disabled:opacity-50"
    >
      <Icon name={bajando ? 'hourglass_top' : 'download'} className="text-[16px]!" />
      <span className="break-all">{archivo.nombre}</span>
    </button>
  )
}

/** Anterior o nuevo: el archivo si fue el polígono; si no, el valor (oculto si es sensible y no hay permiso). */
function Valor({ m, cual, onError }: { m: Modificacion; cual: 'antes' | 'despues'; onError: (e: unknown) => void }) {
  const archivo = cual === 'antes' ? m.archivoAntes : m.archivoDespues
  if (archivo) return <Archivo archivo={archivo} onError={onError} />
  if (m.sensible && m.antes === null && m.despues === null) return <span className="text-slate-400 italic">oculto</span>
  return m[cual] === null ? <Vacio /> : <>{m[cual]}</>
}

/** Modificaciones del expediente como planilla (solo la oficina que corrige y los administradores), y en Excel. */
export function ModificacionesExpediente({ expedienteId, numeroExpediente }: { expedienteId: string; numeroExpediente: string }) {
  const modificaciones = useModificaciones(expedienteId)
  const [exportando, setExportando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const alFallar = (e: unknown) => setError(mensajeDeError(e))

  if (modificaciones.isPending) return <LoadingState mensaje="Cargando…" className="py-6" />
  if (modificaciones.isError) return <ErrorState error={modificaciones.error} onRetry={() => void modificaciones.refetch()} reintentando={modificaciones.isFetching} />

  const filas = modificaciones.data
  if (!filas.length) return <p className="text-sm text-slate-500 dark:text-slate-400">Sin modificaciones.</p>

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button
          size="sm"
          variant="secondary"
          iconLeft="table_view"
          loading={exportando}
          onClick={() => {
            setExportando(true)
            setError(null)
            modificacionesApi
              .descargarExcel(expedienteId, numeroExpediente)
              .catch(alFallar)
              .finally(() => setExportando(false))
          }}
        >
          Descargar Excel
        </Button>
      </div>
      {error && <Alert>{error}</Alert>}

      <Planilla columnas={COLUMNAS}>
        {filas.map((m, i) => (
          <tr key={`${m.correccion}-${m.campo}-${i}`} className={filaPlanilla}>
            <NumeroFila indice={i} />
            <td className={cn(celda, 'whitespace-nowrap tabular-nums')}>{fecha(m.fecha)}</td>
            <td className={cn(celda, 'whitespace-nowrap tabular-nums')}>{hora(m.fecha)}</td>
            <td className={cn(celda, 'whitespace-nowrap')}>{m.usuario.nombre}</td>
            <td className={celda}>{m.campo}</td>
            <td className={cn(celda, 'text-red-700 dark:text-red-300')}>
              <Valor m={m} cual="antes" onError={alFallar} />
            </td>
            <td className={cn(celda, 'text-green-700 dark:text-green-300')}>
              <Valor m={m} cual="despues" onError={alFallar} />
            </td>
            <td className={celda}>{m.motivo ?? <Vacio />}</td>
          </tr>
        ))}
      </Planilla>
    </div>
  )
}
