import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useSesion } from '@/features/auth/context'
import { ModificacionesExpediente } from './ModificacionesExpediente'
import { puedeVerModificaciones, type OficinaQueCorrige } from './modificaciones'

/**
 * La tabla de modificaciones en la pantalla del trámite, a pedido (arranca cerrada para no ocupar
 * lugar ni pedirla al backend). Común a todos los trámites: registra lo que se cambió al corregir
 * lo observado. Solo la ve la oficina que corrige (y los administradores).
 */
export function SeccionModificaciones({ expedienteId, numeroExpediente, oficina = 'catastro' }: { expedienteId: string; numeroExpediente: string; oficina?: OficinaQueCorrige }) {
  const { usuario } = useSesion()
  const [abierta, setAbierta] = useState(false)
  if (!puedeVerModificaciones(usuario, oficina)) return null

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Modificaciones</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Cada dato que se cambió al corregir lo observado: quién, cuándo, el valor anterior y el nuevo, y el motivo.</p>
        </div>
        <Button size="sm" variant="secondary" iconLeft="table_view" onClick={() => setAbierta((a) => !a)} aria-expanded={abierta}>
          {abierta ? 'Ocultar modificaciones' : 'Ver modificaciones'}
        </Button>
      </div>
      {abierta && (
        <div className="border-t border-slate-200 p-6 dark:border-slate-700">
          <ModificacionesExpediente expedienteId={expedienteId} numeroExpediente={numeroExpediente} />
        </div>
      )}
    </Card>
  )
}
