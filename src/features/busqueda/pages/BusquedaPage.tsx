import { useCallback, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Buscador } from '@/components/buscador/Buscador'
import { cumple } from '@/components/buscador/condicion'
import type { DefAccion, DefColumna, DefFiltro } from '@/components/buscador/tipos'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { CLASE_COLOR_ESTADO, formatearFecha } from '@/config/expedientes'
import { ROUTES } from '@/config/routes'
import { useSesion } from '@/features/auth/context'
import { admiteCorreccionEn } from '@/features/tramites/AltaDeConcesion/correccion'
import { useDominio } from '@/hooks/useDominio'
import { cn } from '@/lib/cn'
import type { ColorEstado } from '@/types/domain'
import { buscarExpedientes, CLAVE_BUSQUEDA, rutaVerExpediente, type ExpedienteEncontrado, type FiltrosExpedientes } from '../api'
import { CargarPadronModal } from '../components/CargarPadronModal'
import { TodasLasConcesiones } from '../components/TodasLasConcesiones'

function EtiquetaEstado({ e }: { e: ExpedienteEncontrado }) {
  const clase = CLASE_COLOR_ESTADO[e.estadoColor as ColorEstado] ?? CLASE_COLOR_ESTADO.gris
  return <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', clase)}>{e.estadoNombre}</span>
}

/** Alta que pasó por todas las oficinas y solo espera el padrón de Rentas (el backend se lo muestra así solo a Catastro). */
const faltaPadron = (e: ExpedienteEncontrado) => e.tipoTramite === 'ALTA_CONCESION' && e.etapa === 'ESPERA_PADRON'

const sub = 'block text-xs text-slate-500 dark:text-slate-400'
const Vacio = ({ title }: { title?: string }) => (
  <span className="text-slate-400" title={title}>
    —
  </span>
)

const COLUMNAS: DefColumna<ExpedienteEncontrado>[] = [
  { titulo: 'Fecha', className: 'whitespace-nowrap tabular-nums', celda: (e) => <span title="Fecha de ingreso del expediente">{formatearFecha(e.fechaIngreso)}</span> },
  { titulo: 'Expediente', className: 'font-semibold whitespace-nowrap tabular-nums', celda: (e) => e.numero },
  {
    titulo: 'Titular',
    celda: (e) => (
      <>
        {e.titular ?? <Vacio />}
        {e.documento && <span className={sub}>{e.documento}</span>}
      </>
    ),
  },
  { titulo: 'Trámite', celda: (e) => e.tramiteNombre },
  {
    titulo: 'Estado',
    celda: (e) => (
      <>
        <EtiquetaEstado e={e} />
        {faltaPadron(e) ? (
          <span className="mt-1 flex w-fit items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            <Icon name="hourglass_top" className="text-[14px]!" />
            Falta cargar el padrón de Rentas
          </span>
        ) : (
          <span className={cn(sub, 'mt-1')}>{e.etapaNombre}</span>
        )}
      </>
    ),
  },
  { titulo: 'Oficina anterior', celda: (e) => e.oficinaAnteriorNombre ?? <Vacio title="No salió todavía de la oficina que lo inició" /> },
  {
    titulo: 'Oficina actual',
    celda: (e) => (
      <>
        <span className="font-medium">{e.oficinaActualNombre}</span>
        {e.ultimoPase && <span className={sub}>desde {formatearFecha(e.ultimoPase)}</span>}
      </>
    ),
  },
]

/**
 * Búsqueda general (backend real): expedientes de cualquier trámite, en curso o terminados, con
 * la oficina de la que vino y la que lo tiene. Para todas las oficinas. Sin filtros muestra los más recientes.
 * Catastro ve además las altas a las que les falta el padrón de Rentas y lo carga desde acá.
 * No trae nada hasta que se busque (texto o algún filtro): no se piden expedientes de entrada.
 */
export default function BusquedaPage() {
  const navigate = useNavigate()
  const d = useDominio()
  const [padronDe, setPadronDe] = useState<ExpedienteEncontrado | null>(null)

  // «Ver todas las concesiones»: la vista y la página van en la URL (?vista=concesiones&pagina=3),
  // así Atrás, recargar o abrir el historial de una y volver respetan dónde estaba.
  // El backend deja listar concesiones solo a Catastro (y a los administradores).
  const puedeVerConcesiones = cumple({ oficinas: ['catastro'] }, useSesion())
  const [params, setParams] = useSearchParams()
  const verConcesiones = puedeVerConcesiones && params.get('vista') === 'concesiones'
  const pagina = Math.max(1, Number.parseInt(params.get('pagina') ?? '1', 10) || 1)
  const irAPagina = useCallback((n: number) => setParams({ vista: 'concesiones', pagina: String(n) }), [setParams])

  // Las opciones salen del dominio (catálogos de la base); al backend va el código de la base.
  const filtros: DefFiltro<FiltrosExpedientes>[] = [
    { campo: 'tipoTramite', etiqueta: 'Trámite', tipo: 'lista', opciones: d.tramites.filter((t) => t.codigo).map((t) => ({ value: t.codigo!, label: t.nombre })) },
    {
      campo: 'estado',
      etiqueta: 'Estado',
      tipo: 'lista',
      opciones: [{ value: 'PENDIENTES', label: 'Pendientes (siguen circulando)' }, ...d.estados.filter((e) => e.codigo).map((e) => ({ value: e.codigo!, label: e.nombre }))],
    },
    { campo: 'oficina', etiqueta: 'Oficina actual', tipo: 'lista', placeholder: 'Todas', opciones: d.oficinas.map((o) => ({ value: o.id, label: o.nombre })) },
    { campo: 'desde', etiqueta: 'Ingreso desde', tipo: 'fecha' },
    { campo: 'hasta', etiqueta: 'Ingreso hasta', tipo: 'fecha' },
  ]

  // Lo de Catastro (y los administradores) según sus permisos; el backend lo controla igual.
  const acciones: DefAccion<ExpedienteEncontrado>[] = [
    // Cargar el padrón de Rentas: «Cerrar altas».
    { etiqueta: 'Cargar padrón', icono: 'receipt_long', variante: 'primary', visible: { oficinas: ['catastro'], permiso: 'ALTA_CERRAR' }, mostrar: faltaPadron, alHacer: setPadronDe },
    // Editar (corregir datos, con historial de modificaciones): «Corregir datos de altas».
    {
      etiqueta: 'Editar',
      icono: 'edit_note',
      title: 'Corregir los datos del alta (queda en la tabla de modificaciones)',
      visible: { oficinas: ['catastro'], permiso: 'ALTA_CORREGIR' },
      mostrar: (e) => e.tipoTramite === 'ALTA_CONCESION' && admiteCorreccionEn(e.etapa, e.estado),
      alHacer: (e) => navigate(ROUTES.tramites.altaConcesion.correccion(e.id)),
    },
    {
      etiqueta: 'Ver',
      icono: 'visibility',
      mostrar: (e) => !!rutaVerExpediente(e),
      alHacer: (e) => navigate(rutaVerExpediente(e)!),
      enSuLugar: (
        <span className="text-xs text-slate-400" title="Este trámite todavía no tiene su pantalla en el backend">
          Sin vista aún
        </span>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title={verConcesiones ? 'Todas las concesiones' : 'Búsqueda general'}
        description={
          verConcesiones
            ? 'Todas las concesiones del sistema, ordenadas por número, de a 30 por página. Haga clic en una para ver su historial.'
            : 'Consulte cualquier expediente de todos los trámites, en curso o terminado, y en qué oficina está. Escriba o elija un filtro para buscar.'
        }
        actions={
          verConcesiones ? (
            <Button size="sm" variant="secondary" iconLeft="arrow_back" onClick={() => setParams({})}>
              Volver a buscar expedientes
            </Button>
          ) : (
            puedeVerConcesiones && (
              <Button size="sm" variant="secondary" iconLeft="water_drop" onClick={() => irAPagina(1)}>
                Ver todas las concesiones
              </Button>
            )
          )
        }
      />

      {verConcesiones ? (
        <TodasLasConcesiones pagina={pagina} onPagina={irAPagina} />
      ) : (
        <Buscador
          clave={CLAVE_BUSQUEDA}
          consulta={buscarExpedientes}
          idDe={(e) => e.id}
          esperarBusqueda
          textoPrincipal={{ campo: 'texto', placeholder: 'N° de expediente (ej: 155905 o 155905/332-2026), nombre o documento del titular…' }}
          filtros={filtros}
          columnasFiltros={5}
          columnas={COLUMNAS}
          acciones={acciones}
          unidad={['expediente', 'expedientes']}
          nota="Los más recientes primero (por el último pase)"
          vacio={{ conFiltros: 'No hay resultados', sinFiltros: 'Todavía no hay expedientes', descripcionSinFiltros: 'Los expedientes aparecen acá desde que se inicia el trámite.' }}
        />
      )}

      {padronDe && <CargarPadronModal key={padronDe.id} expediente={padronDe} onClose={() => setPadronDe(null)} />}
    </>
  )
}
