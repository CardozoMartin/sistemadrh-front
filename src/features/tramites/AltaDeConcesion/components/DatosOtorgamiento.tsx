import { controlClass } from '@/components/form/styles'
import type { AltaBackend } from '../backend.types'

function CampoFijo({ etiqueta, valor, id, ayuda }: { etiqueta: string; valor: string | null; id: string; ayuda: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-700 dark:text-slate-200">
        {etiqueta}
      </label>
      <input id={id} readOnly value={valor ?? 'Sin asignar'} className={controlClass({ className: 'cursor-default bg-slate-100 font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-200' })} />
      <p className="text-xs text-slate-500 dark:text-slate-400">{ayuda}</p>
    </div>
  )
}

/**
 * N° de expediente y N° de concesión como campos de solo lectura, al principio de la sección
 * Catastral. El número de concesión lo asigna Catastro de su libro: acá solo se muestra.
 */
export function DatosOtorgamiento({ alta }: { alta: AltaBackend }) {
  return (
    <div className="mb-6 grid grid-cols-1 gap-6 border-b border-slate-200 pb-6 md:grid-cols-2 dark:border-slate-700">
      <CampoFijo id="dato-expediente" etiqueta="N° de expediente" valor={alta.numeroExpediente} ayuda="No editable." />
      <CampoFijo
        id="dato-concesion"
        etiqueta="N° de concesión"
        valor={alta.concesion.numero}
        ayuda={alta.concesion.numero ? 'Asignado por Catastro. No editable.' : 'Lo asigna Catastro cuando Secretaría General lo pide.'}
      />
    </div>
  )
}
