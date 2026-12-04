import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ROUTES } from '@/config/routes'
import { useSesion } from '@/features/auth/context'
import { MODO_DEMO } from '@/services/demo/modo'
import { puedeVerModificaciones } from '../../../shared/circuito/modificaciones'

/** Historial, auditoría y modificaciones: cada uno se abre en su pantalla. Las modificaciones, solo Catastro. */
export function AccesosRegistro({ expedienteId }: { expedienteId: string }) {
  const navigate = useNavigate()
  const { usuario } = useSesion()
  const esCatastro = puedeVerModificaciones(usuario, 'catastro')
  const ir = (vista: 'historial' | 'auditoria' | 'modificaciones') => navigate(ROUTES.tramites.altaConcesion.registro(expedienteId, vista))

  return (
    <Card className="flex flex-wrap gap-2 px-6 py-4">
      <Button size="sm" variant="secondary" iconLeft="history" onClick={() => ir('historial')}>
        Historial
      </Button>
      {/* El backend emulado del modo demo no lleva auditoría ni modificaciones. */}
      {!MODO_DEMO && (
        <Button size="sm" variant="secondary" iconLeft="policy" onClick={() => ir('auditoria')}>
          Auditoría
        </Button>
      )}
      {!MODO_DEMO && esCatastro && (
        <Button size="sm" variant="secondary" iconLeft="table_view" onClick={() => ir('modificaciones')}>
          Modificaciones
        </Button>
      )}
    </Card>
  )
}
