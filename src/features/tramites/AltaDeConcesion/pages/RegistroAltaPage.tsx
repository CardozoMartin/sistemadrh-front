import { useLocation, useNavigate, useParams } from 'react-router'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback/States'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { ROUTES } from '@/config/routes'
import { RutaDeOficina } from '@/features/auth/components/RutaDeOficina'
import { esNoEncontrado } from '@/services/api/errors'
import { HistorialExpediente } from '../../shared/circuito/HistorialExpediente'
import { AuditoriaExpediente } from '../components/circuito/AuditoriaExpediente'
import { ModificacionesExpediente } from '../components/circuito/ModificacionesExpediente'
import { useAlta } from '../hooks'

export type VistaRegistro = 'historial' | 'auditoria' | 'modificaciones'

const TITULO: Record<VistaRegistro, string> = {
  historial: 'Historial',
  auditoria: 'Auditoría',
  modificaciones: 'Modificaciones',
}

/**
 * Historial, auditoría o modificaciones del alta, cada uno en su pantalla (para no cargar el
 * expediente). Las modificaciones, solo Catastro y los administradores.
 */
export default function RegistroAltaPage() {
  const { expedienteId = '', vista } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const alta = useAlta(expedienteId)

  // Vuelve a donde estaba (el expediente desde la búsqueda o desde la bandeja); entrando directo, al circuito.
  const volver = () => (location.key === 'default' ? navigate(ROUTES.tramites.altaConcesion.circuito(expedienteId)) : navigate(-1))
  const botonVolver = (
    <Button size="sm" variant="secondary" iconLeft="arrow_back" onClick={volver}>
      Volver al expediente
    </Button>
  )

  if (vista !== 'historial' && vista !== 'auditoria' && vista !== 'modificaciones') {
    return <EmptyState icon="search_off" titulo="No existe esta pantalla" />
  }
  const titulo = TITULO[vista]
  if (alta.isPending) return <LoadingState mensaje="Cargando…" />
  if (alta.isError) {
    return (
      <>
        <PageHeader title={titulo} actions={botonVolver} />
        {esNoEncontrado(alta.error) ? <EmptyState icon="search_off" titulo="No se encontró el expediente" /> : <ErrorState error={alta.error} onRetry={() => void alta.refetch()} reintentando={alta.isFetching} />}
      </>
    )
  }

  const numero = alta.data.numeroExpediente
  const contenido =
    vista === 'historial' ? (
      <HistorialExpediente expedienteId={expedienteId} />
    ) : vista === 'auditoria' ? (
      <AuditoriaExpediente expedienteId={expedienteId} />
    ) : (
      <RutaDeOficina oficina="catastro">
        <ModificacionesExpediente expedienteId={expedienteId} numeroExpediente={numero} />
      </RutaDeOficina>
    )

  return (
    <>
      <PageHeader title={`${titulo} · Exp. ${numero}`} actions={botonVolver} />
      <Card className="p-6">{contenido}</Card>
    </>
  )
}
