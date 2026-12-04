import { describe, expect, it } from 'vitest'
import type { UsuarioListado } from './api'
import { agregarPermisos, datosDelUsuario, mismosPermisos, quitarPermisos, repartirPermisos, type PermisoMatriz } from './usuarios'

const permiso = (codigo: string, grupo = 'Alta de concesión'): PermisoMatriz => ({ codigo, nombre: codigo, descripcion: null, grupo, oficina: 'catastro' })
const deLaOficina = [permiso('ALTA_INICIAR'), permiso('ALTA_CARGAR'), permiso('ALTA_CERRAR'), permiso('VISOR_EDITAR', 'Visor')]

describe('repartirPermisos', () => {
  it('separa los que no tiene de los que tiene, en el orden de la matriz', () => {
    const r = repartirPermisos(deLaOficina, ['ALTA_CERRAR', 'ALTA_INICIAR'])
    expect(r.sinAsignar.map((p) => p.codigo)).toEqual(['ALTA_CARGAR', 'VISOR_EDITAR'])
    expect(r.asignados.map((p) => p.codigo)).toEqual(['ALTA_INICIAR', 'ALTA_CERRAR'])
  })

  it('lo asignado que no es de su oficina no aparece en ninguna lista', () => {
    const r = repartirPermisos(deLaOficina, ['ALTA_INICIAR', 'POZO_REGISTRAR'])
    expect(r.asignados.map((p) => p.codigo)).toEqual(['ALTA_INICIAR'])
    expect(r.sinAsignar.map((p) => p.codigo)).not.toContain('POZO_REGISTRAR')
  })
})

describe('pasar permisos de una lista a la otra', () => {
  it('agregar suma sin repetir', () => {
    expect(agregarPermisos(['ALTA_INICIAR'], ['ALTA_INICIAR', 'ALTA_CARGAR'])).toEqual(['ALTA_INICIAR', 'ALTA_CARGAR'])
  })

  it('quitar saca solo los elegidos', () => {
    expect(quitarPermisos(['ALTA_INICIAR', 'ALTA_CARGAR', 'ALTA_CERRAR'], ['ALTA_CARGAR'])).toEqual(['ALTA_INICIAR', 'ALTA_CERRAR'])
  })

  it('mismosPermisos no mira el orden', () => {
    expect(mismosPermisos(['A', 'B'], ['B', 'A'])).toBe(true)
    expect(mismosPermisos(['A'], ['A', 'B'])).toBe(false)
    expect(mismosPermisos([], [])).toBe(true)
  })
})

describe('datosDelUsuario', () => {
  it('arma el cuerpo del PUT con los códigos de oficina, rol y distrito', () => {
    const u = {
      legajo: 'L-1',
      apellido: 'Pérez',
      nombre: 'Ana',
      email: 'ana@drh.local',
      esAdministrador: false,
      oficina: { codigo: 'distrito', nombre: 'Distrito' },
      rol: { codigo: 'JEFE', nombre: 'Jefe' },
      distrito: { codigo: 'III', nombre: 'Distrito III' },
    } as UsuarioListado
    expect(datosDelUsuario(u)).toEqual({ legajo: 'L-1', apellido: 'Pérez', nombre: 'Ana', email: 'ana@drh.local', esAdministrador: false, oficina: 'distrito', rol: 'JEFE', distrito: 'III' })
  })
})
