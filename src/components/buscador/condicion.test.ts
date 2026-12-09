import { describe, expect, it } from 'vitest'
import { cumple, type SesionVisible } from './condicion'

const sesion = (oficina: string | null, permisos: string[], esAdministrador = false): SesionVisible => ({
  usuario: { esAdministrador, oficina: oficina ? { codigo: oficina, nombre: oficina } : null },
  puede: (p) => esAdministrador || permisos.includes(p),
})

describe('cumple (quién ve un filtro, columna o acción del buscador)', () => {
  it('sin condición lo ve cualquiera', () => {
    expect(cumple(undefined, sesion('recaudacion', []))).toBe(true)
  })

  it('pide el permiso', () => {
    expect(cumple({ permiso: 'ALTA_CORREGIR' }, sesion('catastro', ['ALTA_CORREGIR']))).toBe(true)
    expect(cumple({ permiso: 'ALTA_CORREGIR' }, sesion('catastro', []))).toBe(false)
  })

  it('pide la oficina y el permiso juntos', () => {
    const c = { oficinas: ['catastro'], permiso: 'ALTA_CERRAR' }
    expect(cumple(c, sesion('catastro', ['ALTA_CERRAR']))).toBe(true)
    expect(cumple(c, sesion('recaudacion', ['ALTA_CERRAR']))).toBe(false)
    expect(cumple(c, sesion('catastro', []))).toBe(false)
  })

  it('el administrador pasa oficina y permiso, y es el único con soloAdministrador', () => {
    expect(cumple({ oficinas: ['catastro'], permiso: 'ALTA_CERRAR' }, sesion(null, [], true))).toBe(true)
    expect(cumple({ soloAdministrador: true }, sesion(null, [], true))).toBe(true)
    expect(cumple({ soloAdministrador: true }, sesion('catastro', ['ALTA_CERRAR']))).toBe(false)
  })

  it('sin sesión no ve nada que tenga condición', () => {
    expect(cumple({ permiso: 'X' }, { usuario: null, puede: () => false })).toBe(false)
  })
})
