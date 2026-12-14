import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Buscador } from '@/components/buscador/Buscador'
import type { DefAccion, DefColumna, DefFiltro } from '@/components/buscador/tipos'
import { Alert, ErrorState, LoadingState } from '@/components/feedback/States'
import { Select } from '@/components/form'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { CLASE_COLOR_ESTADO, formatearFecha } from '@/config/expedientes'
import { ROUTES } from '@/config/routes'
import { HistorialPoligono } from '@/features/concesiones/components/HistorialPoligono'
import { descargarInformeOtorgamiento } from '@/features/concesiones/informeOtorgamiento'
import { historialPoligonoConcesion, poligonoConcesionKeys } from '@/features/concesiones/poligonos'
import { admiteCorreccionEn } from '@/features/tramites/AltaDeConcesion/correccion'
import { cn } from '@/lib/cn'
import type { ColorEstado } from '@/types/domain'
import {
  buscarConcesiones,
  CLAVE_CONCESIONES,
  useFichaConcesion,
  useOpcionesFiltros,
  type ConcesionEncontrada,
  type FichaConcesion,
  type FiltrosConcesiones,
  type OpcionesFiltros,
} from '../consultaConcesiones'
import { ExportarConcesionesDialog } from '../components/ExportarConcesionesDialog'

function EtiquetaEstado({ nombre, color }: { nombre: string; color: string }) {
  const clase = CLASE_COLOR_ESTADO[color as ColorEstado] ?? CLASE_COLOR_ESTADO.gris
  return <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', clase)}>{nombre}</span>
}

const Vacio = () => <span className="text-slate-400">—</span>
const sub = 'block text-xs text-slate-500 dark:text-slate-400'
const SI_NO = [
  { value: 'SI', label: 'Sí' },
  { value: 'NO', label: 'No' },
]
const ORDENES = [
  { value: 'NUMERO', label: 'N° de concesión' },
  { value: 'RECIENTES', label: 'Más recientes' },
  { value: 'TITULAR', label: 'Titular (A-Z)' },
]

/** Consulta de la ficha de un expediente según su trámite (los que ya tienen pantalla). */
const RUTA_EXPEDIENTE: Record<string, (id: string) => string> = {
  ALTA_CONCESION: ROUTES.consulta.alta,
}
const rutaExpediente = (c: ConcesionEncontrada) => (c.expediente && RUTA_EXPEDIENTE[c.expediente.tipoTramite]?.(c.expediente.id)) || null

const COLUMNAS: DefColumna<ConcesionEncontrada>[] = [
  {
    titulo: 'Concesión',
    celda: (c) => (
      <>
        <span className="block font-semibold tabular-nums">{c.numero ?? <span className="font-normal text-slate-400">Sin número</span>}</span>
        <span className="mt-1 flex flex-wrap gap-1">
          <EtiquetaEstado nombre={c.estadoNombre} color={c.estadoColor} />
          {c.conDeuda && <EtiquetaEstado nombre="Con deuda" color="rojo" />}
        </span>
        {c.resolucion && <span className={sub}>Res. {c.resolucion}</span>}
      </>
    ),
  },
  {
    titulo: 'Titular',
    celda: (c) => (
      <>
        {c.titular ?? <Vacio />}
        {c.cantidadTitulares > 1 && <span className={sub}>y {c.cantidadTitulares - 1} más</span>}
        {c.documento && <span className={cn(sub, 'tabular-nums')}>{c.documento}</span>}
      </>
    ),
  },
  {
    titulo: 'Ubicación',
    celda: (c) =>
      c.departamento ? (
        <>
          {c.localidad}
          <span className={sub}>
            {c.departamento} · Distrito {c.distrito}
          </span>
        </>
      ) : (
        <Vacio />
      ),
  },
  {
    titulo: 'Inmueble',
    className: 'tabular-nums',
    celda: (c) =>
      c.padron || c.matricula ? (
        <>
          {c.padron ? `Padrón ${c.padron}` : <Vacio />}
          {c.matricula && <span className={sub}>Matrícula {c.matricula}</span>}
          {c.superficieHa !== null && <span className={sub}>{c.superficieHa.toLocaleString('es-AR')} ha (polígono)</span>}
        </>
      ) : (
        <Vacio />
      ),
  },
  {
    titulo: 'Usos y caudal',
    celda: (c) => (
      <>
        {c.usos ?? <Vacio />}
        {c.caudalAsignado !== null && <span className={cn(sub, 'tabular-nums')}>{c.caudalAsignado.toLocaleString('es-AR')} l/s</span>}
      </>
    ),
  },
  {
    titulo: 'Expediente',
    className: 'whitespace-nowrap tabular-nums',
    celda: (c) => c.expediente?.numero ?? <span className="text-slate-400" title="Concesión migrada del padrón anterior">Migrada</span>,
  },
]

/** Exportar a Excel todas las concesiones de la búsqueda (no solo las traídas), con los filtros aplicados. */
function Exportar({ filtros, total }: { filtros: FiltrosConcesiones; total: number }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <Button size="sm" variant="secondary" iconLeft="download" disabled={!total} title="Todas las concesiones de la búsqueda, con las columnas que elija" onClick={() => setAbierto(true)}>
        Exportar a Excel
      </Button>
      <ExportarConcesionesDialog open={abierto} onClose={() => setAbierto(false)} filtros={filtros} total={total} />
    </>
  )
}

/** Localidades del departamento y/o del distrito elegidos (o todas). */
function SelectorLocalidad({ opciones, filtros, valor, onChange }: { opciones: OpcionesFiltros; filtros: FiltrosConcesiones; valor: string; onChange: (v: string) => void }) {
  const items = useMemo(() => {
    const nombreDepto = new Map(opciones.departamentos.map((d) => [d.id, d.nombre]))
    return opciones.localidades
      .filter((l) => (!filtros.departamento || String(l.departamentoId) === filtros.departamento) && (!filtros.distrito || String(l.distritoId) === filtros.distrito))
      .map((l) => ({ value: String(l.id), label: filtros.departamento ? l.nombre : `${l.nombre} (${nombreDepto.get(l.departamentoId) ?? ''})` }))
  }, [opciones, filtros.departamento, filtros.distrito])
  const placeholder = filtros.distrito || filtros.departamento ? `Todas (${items.length})` : 'Todas'
  return <Select options={items} placeholder={placeholder} value={valor} onChange={(e) => onChange(e.target.value)} />
}

/** Los filtros de la consulta: los principales a la vista y el resto en «Más filtros», por grupo. */
function definirFiltros(o: OpcionesFiltros): DefFiltro<FiltrosConcesiones>[] {
  const deCatalogo = (items: { codigo: string; nombre: string }[]) => items.map((i) => ({ value: i.codigo, label: i.nombre }))
  const porId = (items: { id: number | string; nombre: string }[]) => items.map((i) => ({ value: String(i.id), label: i.nombre }))
  const numero = { min: 0 }
  return [
    { campo: 'titular', etiqueta: 'Titular', tipo: 'texto', placeholder: 'Apellido, nombre o razón social' },
    { campo: 'documento', etiqueta: 'DNI / CUIT', tipo: 'texto', placeholder: 'Con o sin guiones', props: { inputMode: 'numeric' } },
    { campo: 'expediente', etiqueta: 'N° de expediente', tipo: 'texto', placeholder: 'Ej: 155905/332-2026' },
    { campo: 'padron', etiqueta: 'Padrón', tipo: 'texto', props: { inputMode: 'numeric' } },
    { campo: 'estado', etiqueta: 'Estado', tipo: 'lista', opciones: deCatalogo(o.estados) },
    { campo: 'departamento', etiqueta: 'Departamento', tipo: 'lista', opciones: porId(o.departamentos) },
    { campo: 'distrito', etiqueta: 'Distrito', tipo: 'lista', opciones: porId(o.distritos) },
    { campo: 'localidad', etiqueta: 'Localidad', tipo: 'propio', render: (valor, cambiar, f) => <SelectorLocalidad opciones={o} filtros={f} valor={valor} onChange={cambiar} /> },

    { grupo: 'Concesión', campo: 'numeroConcesion', etiqueta: 'N° de concesión', tipo: 'texto' },
    { grupo: 'Concesión', campo: 'numeroDesde', etiqueta: 'N° desde', tipo: 'numero', props: numero },
    { grupo: 'Concesión', campo: 'numeroHasta', etiqueta: 'N° hasta', tipo: 'numero', props: numero },
    { grupo: 'Concesión', campo: 'situacionLegal', etiqueta: 'Situación legal', tipo: 'lista', placeholder: 'Todas', opciones: deCatalogo(o.situacionesLegales) },
    { grupo: 'Concesión', campo: 'resolucion', etiqueta: 'Resolución', tipo: 'texto', placeholder: 'Ej: 125/2026' },
    { grupo: 'Concesión', campo: 'otorgadaDesde', etiqueta: 'Otorgada desde', tipo: 'fecha' },
    { grupo: 'Concesión', campo: 'otorgadaHasta', etiqueta: 'Otorgada hasta', tipo: 'fecha' },
    { grupo: 'Concesión', campo: 'cuenca', etiqueta: 'Cuenca', tipo: 'lista', placeholder: 'Todas', opciones: porId(o.cuencas) },

    { grupo: 'Inmueble', campo: 'matricula', etiqueta: 'Matrícula catastral', tipo: 'texto' },
    { grupo: 'Inmueble', campo: 'circunscripcion', etiqueta: 'Circunscripción', tipo: 'lista', placeholder: 'Todas', opciones: deCatalogo(o.circunscripciones) },
    { grupo: 'Inmueble', campo: 'seccion', etiqueta: 'Sección', tipo: 'lista', placeholder: 'Todas', opciones: deCatalogo(o.secciones) },
    { grupo: 'Inmueble', campo: 'parcela', etiqueta: 'Parcela', tipo: 'texto' },
    { grupo: 'Inmueble', campo: 'matriculaDominio', etiqueta: 'Matrícula de dominio', tipo: 'texto' },

    { grupo: 'Usos y caudal', campo: 'tipoUso', etiqueta: 'Tipo de uso', tipo: 'lista', opciones: deCatalogo(o.tiposUso) },
    { grupo: 'Usos y caudal', campo: 'caracter', etiqueta: 'Carácter', tipo: 'lista', opciones: deCatalogo(o.caracteres) },
    { grupo: 'Usos y caudal', campo: 'codigoServicio', etiqueta: 'Código de servicio', tipo: 'lista', opciones: deCatalogo(o.codigosServicio) },
    { grupo: 'Usos y caudal', campo: 'caudalDesde', etiqueta: 'Caudal desde (l/s)', tipo: 'numero', props: { min: 0, step: 'any' } },
    { grupo: 'Usos y caudal', campo: 'caudalHasta', etiqueta: 'Caudal hasta (l/s)', tipo: 'numero', props: { min: 0, step: 'any' } },

    { grupo: 'Suministro', campo: 'fuente', etiqueta: 'Fuente', tipo: 'texto', placeholder: 'Ej: Río Salí', sugerencias: o.fuentes },
    { grupo: 'Suministro', campo: 'sistemaDistribucion', etiqueta: 'Sistema de distribución', tipo: 'texto', sugerencias: o.sistemas },
    { grupo: 'Suministro', campo: 'canal', etiqueta: 'Canal (cualquier nivel)', tipo: 'texto' },

    { grupo: 'Situación', campo: 'conPoligono', etiqueta: 'Con polígono', tipo: 'lista', placeholder: 'Indistinto', opciones: SI_NO },
    { grupo: 'Situación', campo: 'conDeuda', etiqueta: 'Con deuda pendiente', tipo: 'lista', placeholder: 'Indistinto', opciones: SI_NO },
  ]
}

/**
 * Consulta de concesiones de Catastro (backend real): combina filtros por concesión, expediente,
 * titular, ubicación (departamento → localidad, distrito → localidades del distrito), inmueble,
 * usos, caudal, suministro, polígono y deuda. Las opciones salen de los catálogos de la base.
 * Usa el buscador común: no trae nada hasta que se busque (texto o algún filtro; el orden no
 * cuenta) y después trae de a 25 y sigue al bajar.
 */
export default function ConsultaConcesionesPage() {
  const navigate = useNavigate()
  const opciones = useOpcionesFiltros()
  const [fichaId, setFichaId] = useState<string | null>(null)

  if (opciones.isPending) return <LoadingState mensaje="Cargando los filtros…" className="py-16" />
  if (opciones.isError) return <ErrorState error={opciones.error} onRetry={() => void opciones.refetch()} reintentando={opciones.isFetching} className="m-6" />
  const o = opciones.data

  // La localidad tiene que ser del departamento y del distrito elegidos.
  const alCambiar = (nuevo: FiltrosConcesiones, campo: string) => {
    if ((campo === 'departamento' || campo === 'distrito') && nuevo.localidad) {
      const loc = o.localidades.find((l) => String(l.id) === nuevo.localidad)
      if (loc && ((nuevo.departamento && String(loc.departamentoId) !== nuevo.departamento) || (nuevo.distrito && String(loc.distritoId) !== nuevo.distrito))) {
        return { ...nuevo, localidad: undefined }
      }
    }
    return nuevo
  }

  const acciones: DefAccion<ConcesionEncontrada>[] = [
    { etiqueta: 'Ficha', icono: 'info', alHacer: (c) => setFichaId(c.id) },
    // Editar: corregir los datos del alta, con «Corregir datos de altas» (queda en la tabla de modificaciones).
    {
      etiqueta: 'Editar',
      icono: 'edit_note',
      title: 'Corregir los datos del alta (queda en la tabla de modificaciones)',
      visible: { permiso: 'ALTA_CORREGIR' },
      mostrar: (c) => !!c.expediente && c.expediente.tipoTramite === 'ALTA_CONCESION' && admiteCorreccionEn(c.expediente.etapa, c.expediente.estado),
      alHacer: (c) => navigate(ROUTES.tramites.altaConcesion.correccion(c.expediente!.id)),
    },
    { etiqueta: 'Expediente', icono: 'folder_open', variante: 'ghost', mostrar: (c) => !!rutaExpediente(c), alHacer: (c) => navigate(rutaExpediente(c)!) },
  ]

  return (
    <>
      <PageHeader
        title="Consulta de concesiones"
        description="Busque concesiones combinando datos del titular, el expediente, la ubicación, el inmueble, los usos y el suministro."
      />

      <Buscador
        clave={CLAVE_CONCESIONES}
        consulta={buscarConcesiones}
        idDe={(c) => c.id}
        esperarBusqueda
        filtrosIniciales={{ orden: 'NUMERO' }}
        textoPrincipal={{ campo: 'texto', placeholder: 'N° de concesión, de expediente, padrón, matrícula, nombre o documento del titular…' }}
        filtros={definirFiltros(o)}
        orden={{ campo: 'orden', opciones: ORDENES }}
        alCambiar={alCambiar}
        columnas={COLUMNAS}
        acciones={acciones}
        anchoMinimo="min-w-275"
        claseFila="align-top"
        unidad={['concesión', 'concesiones']}
        vacio={{ conFiltros: 'No hay concesiones con esos datos', sinFiltros: 'Todavía no hay concesiones', descripcionSinFiltros: 'Las concesiones aparecen acá desde que se inicia el alta o se migra el padrón.' }}
        accionesEncabezado={({ filtros, total }) => <Exportar filtros={filtros} total={total} />}
      />

      <ModalFicha id={fichaId} onClose={() => setFichaId(null)} />
    </>
  )
}

// ---------------------------------------------------------------------------
// Ficha
// ---------------------------------------------------------------------------

function Dato({ label, valor }: { label: string; valor: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="text-sm text-slate-900 dark:text-slate-100">{valor === null || valor === undefined || valor === '' ? <Vacio /> : valor}</dd>
    </div>
  )
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{titulo}</h3>
      {children}
    </section>
  )
}

const grilla = 'grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3'
const num = (n: number | null | undefined, unidad = '') => (n === null || n === undefined ? null : `${n.toLocaleString('es-AR')}${unidad}`)

/** Ficha de una concesión (backend real), con «Obtener informe» (PDF) y el acceso al expediente. */
export function ModalFicha({ id, onClose }: { id: string | null; onClose: () => void }) {
  const ficha = useFichaConcesion(id)
  const navigate = useNavigate()
  const [generando, setGenerando] = useState(false)
  const [errorInforme, setErrorInforme] = useState<string | null>(null)
  const c = ficha.data
  const obtenerInforme = async () => {
    if (!c) return
    setGenerando(true)
    setErrorInforme(null)
    try {
      await descargarInformeOtorgamiento(c)
    } catch {
      setErrorInforme('No se pudo generar el informe. Vuelva a intentarlo.')
    } finally {
      setGenerando(false)
    }
  }
  const rutaExpediente = c?.expediente && RUTA_EXPEDIENTE[c.expediente.tipoTramite]?.(c.expediente.id)
  return (
    <Modal
      open={id !== null}
      onClose={onClose}
      size="xl"
      icon="water_drop"
      title={c ? `Concesión ${c.numero ?? 'sin número'}` : 'Ficha de la concesión'}
      description={c?.expediente ? `Expediente ${c.expediente.numero}` : c ? 'Migrada del padrón anterior' : undefined}
      footer={
        <>
          {c && (
            <Button variant="secondary" iconLeft="picture_as_pdf" loading={generando} title="Informe detallado de otorgamiento, en PDF" onClick={() => void obtenerInforme()}>
              Obtener informe
            </Button>
          )}
          {rutaExpediente && (
            <Button variant="secondary" iconLeft="folder_open" onClick={() => navigate(rutaExpediente)}>
              Ver expediente
            </Button>
          )}
          <Button onClick={onClose}>Cerrar</Button>
        </>
      }
    >
      {errorInforme && <Alert className="mb-4">{errorInforme}</Alert>}
      {ficha.isPending && id !== null && <LoadingState className="py-10" />}
      {ficha.isError && <ErrorState error={ficha.error} onRetry={() => void ficha.refetch()} reintentando={ficha.isFetching} />}
      {c && <ContenidoFicha c={c} />}
    </Modal>
  )
}

function ContenidoFicha({ c }: { c: FichaConcesion }) {
  // Nombres de las listas, del mismo catálogo que los filtros (ya está en caché).
  const { data: o } = useOpcionesFiltros()
  const nombreDe = (items: { codigo: string; nombre: string }[] | undefined, codigo: string | number | null | undefined) =>
    codigo === null || codigo === undefined ? null : (items?.find((i) => i.codigo === String(codigo))?.nombre ?? String(codigo))
  return (
    <div className="flex flex-col gap-6">
      {c.datosSensiblesOcultos && <Alert tone="info">Documentos, contactos, domicilios y montos están ocultos: su usuario no tiene permiso para ver datos sensibles.</Alert>}

      <Seccion titulo="Concesión">
        <dl className={grilla}>
          <Dato label="Estado" valor={<EtiquetaEstado nombre={c.estadoNombre} color={c.estadoColor} />} />
          <Dato label="Situación legal" valor={c.situacionLegal} />          <Dato label="Resolución" valor={c.resolucion && `${c.resolucion.numero}/${c.resolucion.anio}${c.resolucion.fecha ? ` del ${formatearFecha(c.resolucion.fecha)}` : ''}`} />
          <Dato label="Fecha de otorgamiento" valor={c.fechaOtorgamiento ? formatearFecha(c.fechaOtorgamiento) : c.anioOtorgamiento} />
          <Dato label="Observaciones" valor={c.observaciones} />
        </dl>
      </Seccion>

      <Seccion titulo={`Titulares (${c.titulares.length})`}>
        {c.titulares.length ? (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
            {c.titulares.map((t) => (
              <li key={t.personaId} className="grid gap-2 px-4 py-3 sm:grid-cols-3">
                <span className="font-medium">{t.nombre}</span>
                <span className="text-sm tabular-nums">
                  {t.tipoDocumento} {t.documento}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400">{[t.email, t.telefono].filter(Boolean).join(' · ') || '—'}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Vacio />
        )}
        {c.domicilios.map((d, i) => (
          <p key={i} className="text-sm text-slate-600 dark:text-slate-300">
            Domicilio legal: {[d.calle, d.numero].filter(Boolean).join(' ')} — {d.localidad}, {d.departamento} (Distrito {d.distrito})
          </p>
        ))}
      </Seccion>

      <Seccion titulo="Ubicación e inmueble">
        <dl className={grilla}>
          <Dato label="Departamento" valor={c.ubicacion.departamento} />
          <Dato label="Localidad" valor={c.ubicacion.localidad} />
          <Dato label="Distrito" valor={c.ubicacion.distrito} />
          <Dato label="Cuenca" valor={c.ubicacion.cuenca} />
          <Dato label="Padrón" valor={c.inmueble?.padron} />
          <Dato label="Matrícula catastral" valor={c.inmueble?.matricula} />
          <Dato label="Circunscripción / Sección / Parcela" valor={c.inmueble && [c.inmueble.circunscripcion, c.inmueble.seccion, c.inmueble.parcela].filter(Boolean).join(' / ')} />
          <Dato label="Lámina / Orden" valor={c.inmueble && [c.inmueble.lamina, c.inmueble.orden].filter(Boolean).join(' / ')} />
          <Dato
            label="Dominio (libro / folio / año / matrícula / serie)"
            valor={c.inmueble && [c.inmueble.libro, c.inmueble.folio, c.inmueble.anioDominio, c.inmueble.matriculaDominio, c.inmueble.serie].filter(Boolean).join(' / ')}
          />
          <Dato label="Polígono" valor={c.poligono ? `${num(c.poligono.superficieHa, ' ha')} · perímetro ${num(c.poligono.perimetroM, ' m')}` : 'Sin polígono cargado'} />
        </dl>
        {c.poligono && <HistorialPoligono clave={poligonoConcesionKeys.historial(c.id)} cargar={() => historialPoligonoConcesion(c.id)} />}
      </Seccion>

      <Seccion titulo="Usos y caudal">
        {c.usos.length ? (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-1 pr-3">Uso</th>
                <th className="py-1 pr-3">Magnitud</th>
                <th className="py-1 pr-3">Módulo</th>
                <th className="py-1 text-right">Caudal</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {c.usos.map((u) => (
                <tr key={u.nombre}>
                  <td className="py-1 pr-3">{u.nombre}</td>
                  <td className="py-1 pr-3">
                    {num(u.magnitud)} {u.unidad}
                  </td>
                  <td className="py-1 pr-3">
                    {num(u.dotacion)} l/s por {u.unidad}
                  </td>
                  <td className="py-1 text-right">{num(u.caudal, ' l/s')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Vacio />
        )}
        <dl className={grilla}>
          <Dato label="Caudal asignado" valor={num(c.condicion?.caudalAsignado, ' l/s')} />
          <Dato label="Carácter" valor={nombreDe(o?.caracteres, c.condicion?.caracter)} />
          <Dato label="Código de servicio" valor={nombreDe(o?.codigosServicio, c.condicion?.codigoServicio)} />
          <Dato label="Desagüe (X / Y POSGAR)" valor={c.desague && c.desague.x !== null ? `${c.desague.x} / ${c.desague.y}` : null} />
          <Dato label="Punto de entrega" valor={c.puntoEntrega && `${c.puntoEntrega.latitud}, ${c.puntoEntrega.longitud}${c.puntoEntrega.referencia ? ` (${c.puntoEntrega.referencia})` : ''}`} />
        </dl>
      </Seccion>

      <Seccion titulo="Suministro">
        <dl className={grilla}>
          <Dato label="Fuentes" valor={c.suministro?.fuentes.join(', ')} />
          <Dato label="Sistema de distribución" valor={c.suministro?.sistemaDistribucion} />
          <Dato label="Canales" valor={c.suministro?.canales.join(' → ')} />
          <Dato label="Desagüe" valor={c.suministro?.desague} />
          <Dato label="Observación" valor={c.suministro?.observacion} />
        </dl>
      </Seccion>

      <Seccion titulo="Deuda pendiente">
        {c.deudas.length ? (
          <ul className="flex flex-col gap-1 text-sm">
            {c.deudas.map((d) => (
              <li key={d.id}>
                <span className="font-medium">{d.titular}</span>: {d.detalle ?? 'Deuda registrada por Recaudación'}
                {d.monto !== null && ` — $ ${num(d.monto)}`} <span className="text-slate-500">({formatearFecha(d.registradaEn)})</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">No tiene deuda pendiente registrada.</p>
        )}
      </Seccion>
    </div>
  )
}
