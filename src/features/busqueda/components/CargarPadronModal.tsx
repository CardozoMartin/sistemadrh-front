import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/feedback/States'
import { controlClass } from '@/components/form/styles'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useNotificaciones } from '@/features/notificaciones/context'
import { altaConcesionApi } from '@/features/tramites/AltaDeConcesion/api'
import { useAccionAlta } from '@/features/tramites/AltaDeConcesion/hooks'
import { Campo, Observaciones } from '@/features/tramites/shared/circuito/campos'
import { mensajeDeError } from '@/services/api/errors'
import type { ExpedienteEncontrado } from '../api'

/**
 * Catastro carga el padrón de Rentas desde la búsqueda general: el alta ya pasó por todas las
 * oficinas y solo falta el padrón. Con eso el trámite finaliza y la concesión queda vigente.
 * Lo valida el backend igual (oficina, permiso, quién lo tiene y padrón sin repetir).
 */
export function CargarPadronModal({ expediente, onClose }: { expediente: ExpedienteEncontrado; onClose: () => void }) {
  const [padron, setPadron] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const qc = useQueryClient()
  const { mostrarAviso } = useNotificaciones()
  const accion = useAccionAlta(expediente.id, altaConcesionApi.padron)

  const cargar = () =>
    accion.mutate(
      { padron: padron.trim(), observaciones: observaciones.trim() || undefined },
      {
        onSuccess: () => {
          void qc.invalidateQueries({ queryKey: ['backend', 'expedientes', 'buscar'] })
          mostrarAviso({ titulo: `Padrón ${padron.trim()} cargado`, detalle: `Expediente ${expediente.numero}: el trámite finalizó y la concesión quedó vigente.`, icono: 'verified', tono: 'exito' })
          onClose()
        },
      },
    )

  return (
    <Modal
      open
      size="md"
      icon="receipt_long"
      title="Cargar padrón de Rentas"
      description={`Expediente ${expediente.numero}${expediente.titular ? ` · ${expediente.titular}` : ''}`}
      onClose={onClose}
      bloqueado={accion.isPending}
      footer={
        <>
          <Button variant="secondary" disabled={accion.isPending} onClick={onClose}>
            Cancelar
          </Button>
          <Button iconRight="verified" disabled={!padron.trim()} loading={accion.isPending} onClick={cargar}>
            Cargar padrón y finalizar
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (padron.trim() && !accion.isPending) cargar()
        }}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          El alta pasó por todas las oficinas y solo falta el padrón. Al cargarlo, el trámite <strong>finaliza</strong> y la concesión queda <strong>vigente</strong>.
        </p>
        <Campo etiqueta="Número de padrón de Rentas">
          <input autoFocus value={padron} onChange={(e) => setPadron(e.target.value)} className={controlClass({ className: 'max-w-xs' })} />
        </Campo>
        <Observaciones valor={observaciones} onChange={setObservaciones} />
        {accion.error && <Alert>{mensajeDeError(accion.error)}</Alert>}
      </form>
    </Modal>
  )
}
