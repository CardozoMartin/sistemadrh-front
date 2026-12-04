import { useState } from 'react'
import { Alert, ErrorState, LoadingState } from '@/components/feedback/States'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/cn'
import { mensajeDeError } from '@/services/api/errors'
import { modificacionesApi, useModificaciones, type ArchivoModificado, type Modificacion } from './modificaciones'

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })

/** Las mismas columnas que el Excel descargado. */
const COLUMNAS = ['Fecha', 'Hora', 'Usuario', 'Campo', 'Anterior', 'Nuevo', 'Motivo']
/** A, B, C… como en Excel. */
const LETRAS = COLUMNAS.map((_, i) => String.fromCharCode(65 + i))

const celda = 'border border-slate-300 px-2 py-1.5 align-top dark:border-slate-600'
const Vacio = () => <span className="text-slate-400">—</span>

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

      <div className="max-h-[32rem] overflow-auto rounded-md border border-slate-300 dark:border-slate-600">
        <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10">
            {/* Letras de columna y encabezados, como en una planilla. */}
            <tr className="bg-slate-100 text-center text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <th className={cn(celda, 'w-10 py-0.5')} />
              {LETRAS.map((l) => (
                <th key={l} className={cn(celda, 'py-0.5 font-medium')}>
                  {l}
                </th>
              ))}
            </tr>
            <tr className="bg-[#1F4E79] text-xs font-semibold text-white">
              <th className={cn(celda, 'bg-slate-100 text-center text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400')}>1</th>
              {COLUMNAS.map((c) => (
                <th key={c} className={cn(celda, 'whitespace-nowrap')}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((m, i) => (
              <tr key={`${m.correccion}-${m.campo}-${i}`} className="hover:bg-sky-50 dark:hover:bg-sky-500/10">
                <td className={cn(celda, 'bg-slate-100 text-center text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400')}>{i + 2}</td>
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
          </tbody>
        </table>
      </div>
    </div>
  )
}
