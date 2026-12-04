import { useEffect, useState } from 'react'
import { Alert, EmptyState, ErrorState, LoadingState } from '@/components/feedback/States'
import { Input, Select } from '@/components/form'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { useSesion } from '@/features/auth/context'
import { cn } from '@/lib/cn'
import { fechaHora } from '@/lib/fechas'
import { mensajeDeError } from '@/services/api/errors'
import {
  permisosDeOficina,
  plantillaDe,
  useAccionUsuario,
  useMatrizPermisos,
  useUsuario,
  useUsuarios,
  usuariosApi,
  type ConClaveTemporal,
  type FiltrosUsuarios,
  type MatrizPermisos,
  type UsuarioListado,
} from '../api'
import { ListaDoblePermisos } from '../components/ListaDoblePermisos'
import { UsuarioDialog } from '../components/UsuarioDialog'
import { datosDelUsuario, mismosPermisos } from '../usuarios'

/** Valor del filtro de oficina para los usuarios sin oficina (administradores). */
const SIN_OFICINA = '-'

function Etiqueta({ tono, children }: { tono: 'verde' | 'gris' | 'ambar' | 'rojo' | 'azul'; children: string }) {
  const clases = {
    verde: 'bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-300',
    gris: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
    ambar: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    rojo: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
    azul: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  }
  return <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', clases[tono])}>{children}</span>
}

function Estado({ u }: { u: UsuarioListado }) {
  if (u.esSistema) return <Etiqueta tono="gris">No ingresa</Etiqueta>
  if (!u.activo) return <Etiqueta tono="gris">De baja</Etiqueta>
  if (u.bloqueadoHasta) return <Etiqueta tono="rojo">Bloqueado</Etiqueta>
  if (u.debeCambiarClave) return <Etiqueta tono="ambar">Clave temporal</Etiqueta>
  return <Etiqueta tono="verde">Activo</Etiqueta>
}

/** Muestra la contraseña temporal una sola vez (alta o restablecimiento). */
function ClaveTemporalDialog({ dato, onCerrar }: { dato: ConClaveTemporal; onCerrar: () => void }) {
  const [copiada, setCopiada] = useState(false)
  return (
    <Modal
      open
      size="md"
      icon="key"
      title="Contraseña temporal"
      description={`Désela a ${dato.usuario.nombre} ${dato.usuario.apellido}. No se vuelve a mostrar: al entrar la cambia por una propia.`}
      onClose={onCerrar}
      footer={<Button onClick={onCerrar}>Listo</Button>}
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Usuario: <span className="font-semibold">{dato.usuario.legajo}</span> (o {dato.usuario.email})
        </p>
        <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-100 px-4 py-3 dark:bg-slate-800">
          <code className="font-mono text-xl font-bold tracking-wider select-all">{dato.claveTemporal}</code>
          <Button
            size="sm"
            variant="secondary"
            iconLeft={copiada ? 'check' : 'content_copy'}
            onClick={() => void navigator.clipboard?.writeText(dato.claveTemporal).then(() => setCopiada(true))}
          >
            {copiada ? 'Copiada' : 'Copiar'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

/**
 * Usuarios (solo administradores). A la izquierda el listado; a la derecha el usuario elegido con
 * sus datos y sus permisos en dos listas: los de su oficina que no tiene y los que tiene. Se pasan
 * de una a la otra con las flechas y se guardan juntos.
 */
export default function UsuariosPage() {
  const { usuario: yo } = useSesion()
  const [f, setF] = useState<FiltrosUsuarios>({ estado: 'activos' })
  const [texto, setTexto] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setF((x) => ({ ...x, texto: texto.trim() || undefined })), 300)
    return () => clearTimeout(t)
  }, [texto])
  // «Sin oficina» se filtra acá: el backend filtra por una oficina concreta.
  const [oficina, setOficina] = useState('')
  const usuarios = useUsuarios({ ...f, oficina: oficina && oficina !== SIN_OFICINA ? oficina : undefined })
  const lista = (usuarios.data ?? []).filter((u) => oficina !== SIN_OFICINA || !u.oficina)
  const matriz = useMatrizPermisos()

  const [elegidoId, setElegidoId] = useState<string | null>(null)
  /** Los permisos que se están armando para el elegido (null: sin cambios). */
  const [borrador, setBorrador] = useState<string[] | null>(null)
  const [editando, setEditando] = useState<UsuarioListado | 'nuevo' | null>(null)
  const [clave, setClave] = useState<ConClaveTemporal | null>(null)
  const [paraBaja, setParaBaja] = useState<UsuarioListado | null>(null)
  const [motivo, setMotivo] = useState('')
  const [paraRestablecer, setParaRestablecer] = useState<UsuarioListado | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const crear = useAccionUsuario(usuariosApi.crear)
  const actualizar = useAccionUsuario(usuariosApi.actualizar)
  const guardarPermisos = useAccionUsuario(usuariosApi.actualizar)
  const baja = useAccionUsuario(usuariosApi.baja)
  const reactivar = useAccionUsuario(usuariosApi.reactivar)
  const restablecer = useAccionUsuario(usuariosApi.restablecerClave)

  // El elegido se pide aparte: sigue a la vista aunque el filtro lo saque del listado (ej: después de darlo de baja).
  const consultaElegido = useUsuario(elegidoId)
  const elegido = consultaElegido.data ?? null
  const hayCambios = !!elegido && borrador !== null && !mismosPermisos(borrador, elegido.permisos)

  // Cerrar la pestaña con permisos sin guardar pide confirmación.
  useEffect(() => {
    if (!hayCambios) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [hayCambios])

  /** Pasar a otro usuario (o editar sus datos) descarta los permisos sin guardar: se pregunta antes. */
  const descartarCambios = () => !hayCambios || window.confirm('Hay permisos sin guardar. ¿Descartarlos?')

  function elegir(u: UsuarioListado) {
    if (u.id === elegidoId || !descartarCambios()) return
    setElegidoId(u.id)
    setBorrador(null)
    guardarPermisos.reset()
    reactivar.reset()
  }

  function guardar(u: UsuarioListado, permisos: string[]) {
    guardarPermisos.mutate(
      { ...datosDelUsuario(u), permisos, id: u.id },
      {
        onSuccess: (r) => {
          setBorrador(null)
          setAviso(`Se guardaron los permisos de ${r.apellido}, ${r.nombre}.`)
        },
      },
    )
  }

  function listado() {
    if (usuarios.isPending) return <LoadingState mensaje="Cargando usuarios…" className="py-10" />
    if (usuarios.isError) return <ErrorState error={usuarios.error} onRetry={() => void usuarios.refetch()} reintentando={usuarios.isFetching} className="m-4" />
    if (!lista.length) return <EmptyState icon="person_search" titulo="No hay usuarios con esos filtros" className="m-4" />
    return (
      <ul className="max-h-[38rem] divide-y divide-slate-200 overflow-y-auto dark:divide-slate-700">
        {lista.map((u) => (
          <li key={u.id}>
            <button
              type="button"
              onClick={() => elegir(u)}
              aria-current={u.id === elegidoId}
              className={cn(
                'flex w-full items-start justify-between gap-3 px-4 py-3 text-left text-sm',
                u.id === elegidoId ? 'bg-primary/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40',
                !u.activo && 'text-slate-400',
              )}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">
                  {u.apellido}, {u.nombre}
                </span>
                <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono">{u.legajo}</span> · {u.esAdministrador ? 'Administrador' : (u.oficina?.nombre ?? 'Sin oficina')}
                  {u.rol && !u.esAdministrador ? ` · ${u.rol.nombre}` : ''}
                </span>
              </span>
              <Estado u={u} />
            </button>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <>
      <PageHeader
        title="Usuarios"
        description="Elija un usuario para ver sus datos y sus permisos. Cada usuario entra solo a su oficina y hace lo que tiene asignado; el rol carga una plantilla de permisos."
      />

      {aviso && (
        <Alert tone="info" className="mb-4">
          <span className="flex items-center justify-between gap-3">
            {aviso}
            <button type="button" onClick={() => setAviso(null)} aria-label="Cerrar aviso">
              <Icon name="close" className="text-lg!" />
            </button>
          </span>
        </Alert>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[22rem_1fr]">
        <Card>
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-700">
            <Input icon="search" placeholder="Legajo, apellido, nombre o email…" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar usuario" />
            <div className="grid grid-cols-2 gap-3">
              <Select
                aria-label="Oficina"
                placeholder="Todas las oficinas"
                options={[...(matriz.data?.oficinas ?? []).map((o) => ({ value: o.codigo, label: o.nombre })), { value: SIN_OFICINA, label: 'Sin oficina' }]}
                value={oficina}
                onChange={(e) => setOficina(e.target.value)}
              />
              <Select
                aria-label="Estado"
                options={[
                  { value: 'activos', label: 'Activos' },
                  { value: 'baja', label: 'De baja' },
                  { value: 'todos', label: 'Todos' },
                ]}
                value={f.estado ?? 'activos'}
                onChange={(e) => setF((x) => ({ ...x, estado: e.target.value as FiltrosUsuarios['estado'] }))}
              />
            </div>
            <Button iconLeft="person_add" onClick={() => descartarCambios() && setEditando('nuevo')} disabled={!matriz.data}>
              Nuevo usuario
            </Button>
          </div>
          {listado()}
        </Card>

        {elegidoId && consultaElegido.isPending ? (
          <LoadingState mensaje="Cargando el usuario…" />
        ) : elegidoId && consultaElegido.isError ? (
          <ErrorState error={consultaElegido.error} onRetry={() => void consultaElegido.refetch()} reintentando={consultaElegido.isFetching} />
        ) : !elegido ? (
          <EmptyState icon="manage_accounts" titulo="Elija un usuario" descripcion="A la izquierda está el listado: al elegir uno se ven sus datos y sus permisos para asignarlos o quitarlos." />
        ) : (
          <div className="flex flex-col gap-6">
            <FichaUsuario
              u={elegido}
              esYo={elegido.id === yo?.id}
              reactivando={reactivar.isPending}
              errorReactivar={reactivar.error}
              onEditar={() => descartarCambios() && (setBorrador(null), setEditando(elegido))}
              onClave={() => (restablecer.reset(), setParaRestablecer(elegido))}
              onBaja={() => (baja.reset(), setMotivo(''), setParaBaja(elegido))}
              onReactivar={() => reactivar.mutate(elegido.id, { onSuccess: (u) => setAviso(`${u.apellido}, ${u.nombre} fue reactivado.`) })}
            />
            {matriz.isError ? (
              <ErrorState error={matriz.error} titulo="No se pudieron cargar los permisos" onRetry={() => void matriz.refetch()} reintentando={matriz.isFetching} />
            ) : !matriz.data ? (
              <LoadingState mensaje="Cargando permisos…" />
            ) : (
              <PermisosUsuario
                // Al cambiar de usuario, las listas arrancan sin nada elegido.
                key={elegido.id}
                u={elegido}
                matriz={matriz.data}
                asignados={borrador ?? elegido.permisos}
                hayCambios={hayCambios}
                guardando={guardarPermisos.isPending}
                error={guardarPermisos.error}
                onCambiar={setBorrador}
                onDescartar={() => (setBorrador(null), guardarPermisos.reset())}
                onGuardar={(permisos) => guardar(elegido, permisos)}
              />
            )}
          </div>
        )}
      </div>

      {editando && matriz.data && (
        <UsuarioDialog
          usuario={editando === 'nuevo' ? null : editando}
          matriz={matriz.data}
          guardando={crear.isPending || actualizar.isPending}
          onCerrar={() => setEditando(null)}
          onGuardar={async (datos) => {
            if (editando === 'nuevo') {
              const r = await crear.mutateAsync(datos)
              setClave(r)
              setElegidoId(r.usuario.id)
              setBorrador(null)
            } else {
              const u = await actualizar.mutateAsync({ ...datos, id: editando.id })
              setAviso(`Se guardaron los datos de ${u.apellido}, ${u.nombre}.`)
            }
            setEditando(null)
          }}
        />
      )}

      {clave && <ClaveTemporalDialog dato={clave} onCerrar={() => setClave(null)} />}

      <ConfirmDialog
        open={!!paraRestablecer}
        title="¿Restablecer la contraseña?"
        message={`Se genera una contraseña temporal para ${paraRestablecer?.apellido}, ${paraRestablecer?.nombre}. La actual deja de funcionar, se desbloquea si estaba bloqueado y se cierran sus sesiones abiertas.`}
        confirmLabel="Sí, restablecer"
        cancelLabel="Cancelar"
        loading={restablecer.isPending}
        onCancel={() => setParaRestablecer(null)}
        onConfirm={() =>
          paraRestablecer &&
          restablecer.mutate(paraRestablecer.id, {
            onSuccess: (r) => {
              setParaRestablecer(null)
              setClave(r)
            },
          })
        }
      >
        {restablecer.error && <Alert className="mt-3">{mensajeDeError(restablecer.error)}</Alert>}
      </ConfirmDialog>

      <ConfirmDialog
        open={!!paraBaja}
        tone="danger"
        title="¿Dar de baja al usuario?"
        message={`${paraBaja?.apellido}, ${paraBaja?.nombre} no va a poder entrar más y se cierran sus sesiones. No se borra: queda en el historial y se puede reactivar.`}
        confirmLabel="Dar de baja"
        cancelLabel="Cancelar"
        loading={baja.isPending}
        confirmDisabled={motivo.trim().length < 3}
        onCancel={() => setParaBaja(null)}
        onConfirm={() => {
          if (!paraBaja || motivo.trim().length < 3) return
          baja.mutate(
            { id: paraBaja.id, motivo: motivo.trim() },
            {
              onSuccess: (u) => {
                setParaBaja(null)
                setAviso(`${u.apellido}, ${u.nombre} fue dado de baja.`)
              },
            },
          )
        }}
      >
        <label className="mt-3 flex flex-col gap-1.5 text-sm font-semibold">
          Motivo de la baja
          <textarea
            className="min-h-20 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal dark:border-slate-600 dark:bg-slate-800"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej: dejó de trabajar en la DRH"
          />
          {motivo.trim().length < 3 && <span className="text-xs font-normal text-slate-500">Obligatorio (al menos 3 letras).</span>}
        </label>
        {baja.error && <Alert className="mt-3">{mensajeDeError(baja.error)}</Alert>}
      </ConfirmDialog>
    </>
  )
}

interface FichaProps {
  u: UsuarioListado
  esYo: boolean
  reactivando: boolean
  errorReactivar: Error | null
  onEditar: () => void
  onClave: () => void
  onBaja: () => void
  onReactivar: () => void
}

/** Los datos del usuario elegido y sus acciones (editar datos, contraseña, baja o reactivar). */
function FichaUsuario({ u, esYo, reactivando, errorReactivar, onEditar, onClave, onBaja, onReactivar }: FichaProps) {
  const dato = (titulo: string, valor: string) => (
    <div>
      <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">{titulo}</dt>
      <dd className="mt-0.5 text-sm">{valor}</dd>
    </div>
  )
  return (
    <Card>
      <div className="flex flex-col gap-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex flex-wrap items-center gap-2 text-lg font-bold">
              {u.apellido}, {u.nombre} <Estado u={u} />
              {u.esAdministrador && !u.esSistema && <Etiqueta tono="azul">Administrador</Etiqueta>}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              <span className="font-mono">{u.legajo}</span> · {u.email}
            </p>
          </div>
          {u.esSistema ? (
            <span className="text-xs text-slate-400">Usuario del sistema: firma los procesos automáticos.</span>
          ) : u.activo ? (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" iconLeft="edit" onClick={onEditar}>
                Editar datos
              </Button>
              <Button size="sm" variant="ghost" iconLeft="key" onClick={onClave}>
                Restablecer contraseña
              </Button>
              {!esYo && (
                <Button size="sm" variant="ghost" iconLeft="person_off" onClick={onBaja}>
                  Dar de baja
                </Button>
              )}
            </div>
          ) : (
            <Button size="sm" variant="secondary" iconLeft="restart_alt" loading={reactivando} onClick={onReactivar}>
              Reactivar
            </Button>
          )}
        </div>

        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {dato('Oficina', u.oficina?.nombre ?? 'Sin oficina')}
          {dato('Rol', u.rol?.nombre ?? '—')}
          {u.distrito && dato('Distrito que atiende', u.distrito.nombre)}
          {dato('Último acceso', u.ultimoAcceso ? fechaHora(u.ultimoAcceso) : 'Nunca')}
          {u.bloqueadoHasta && dato('Bloqueado hasta', fechaHora(u.bloqueadoHasta))}
          {!u.activo && u.bajaEn && dato('Dado de baja', `${fechaHora(u.bajaEn)}${u.bajaMotivo ? ` · ${u.bajaMotivo}` : ''}`)}
        </dl>

        {errorReactivar && <Alert>{mensajeDeError(errorReactivar)}</Alert>}
      </div>
    </Card>
  )
}

interface PermisosProps {
  u: UsuarioListado
  matriz: MatrizPermisos
  asignados: string[]
  hayCambios: boolean
  guardando: boolean
  error: Error | null
  onCambiar: (permisos: string[]) => void
  onDescartar: () => void
  onGuardar: (permisos: string[]) => void
}

/** Los permisos del elegido: las dos listas, cargar la plantilla del rol y guardar. */
function PermisosUsuario({ u, matriz, asignados, hayCambios, guardando, error, onCambiar, onDescartar, onGuardar }: PermisosProps) {
  if (u.esSistema) return null
  if (u.esAdministrador) {
    return <EmptyState icon="admin_panel_settings" titulo="Administrador" descripcion="Puede todo en todas las oficinas: no lleva permisos uno por uno." />
  }
  if (!u.oficina) {
    return <EmptyState icon="domain_disabled" titulo="Sin oficina" descripcion="Asígnele una oficina y un rol con «Editar datos» para poder darle permisos." />
  }

  const disponibles = permisosDeOficina(matriz, u.oficina.codigo)
  // Solo se guardan los de su oficina (y los generales): el backend rechaza los de otra.
  const validos = asignados.filter((c) => disponibles.some((p) => p.codigo === c))
  const plantilla = plantillaDe(matriz, u.oficina.codigo, u.rol?.codigo)
  const igualAPlantilla = mismosPermisos(validos, plantilla)

  return (
    <Card>
      <div className="flex flex-col gap-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">Permisos</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {u.activo
                ? 'Elija uno o varios y páselos con las flechas (doble clic pasa uno). Consultar expedientes no requiere permisos.'
                : 'Usuario de baja: reactívelo para cambiar sus permisos.'}
            </p>
          </div>
          {u.activo && u.rol && (
            <Button size="sm" variant="ghost" iconLeft="restart_alt" disabled={igualAPlantilla || guardando} onClick={() => onCambiar(plantilla)}>
              {igualAPlantilla ? `Igual a la plantilla de ${u.rol.nombre}` : `Cargar la plantilla de ${u.rol.nombre}`}
            </Button>
          )}
        </div>

        <ListaDoblePermisos disponibles={disponibles} asignados={validos} onCambiar={onCambiar} oficina={u.oficina.nombre} deshabilitado={!u.activo || guardando} />

        {error && <Alert>{mensajeDeError(error)}</Alert>}

        {u.activo && (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
            {hayCambios && <span className="mr-auto text-sm font-semibold text-amber-700 dark:text-amber-300">Hay cambios sin guardar.</span>}
            <Button variant="ghost" disabled={!hayCambios || guardando} onClick={onDescartar}>
              Descartar
            </Button>
            <Button iconRight="check" loading={guardando} disabled={!hayCambios || guardando} onClick={() => onGuardar(validos)}>
              Guardar permisos
            </Button>
          </div>
        )}
      </div>
    </Card>
  )
}
