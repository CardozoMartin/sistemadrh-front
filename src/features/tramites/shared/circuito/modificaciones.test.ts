import { describe, expect, it } from 'vitest'
import { puedeVerModificaciones } from './modificaciones'

describe('tabla de modificaciones: quién la ve', () => {
  const de = (codigo: string | null, esAdministrador = false) => ({ esAdministrador, oficina: codigo ? { codigo, nombre: codigo } : null })

  it('la oficina que corrige el trámite y los administradores', () => {
    expect(puedeVerModificaciones(de('catastro'), 'catastro')).toBe(true)
    expect(puedeVerModificaciones(de('pozos'), 'pozos')).toBe(true)
    expect(puedeVerModificaciones(de(null, true), 'pozos')).toBe(true)
  })

  it('las demás oficinas no, ni sin sesión', () => {
    expect(puedeVerModificaciones(de('juridico'), 'catastro')).toBe(false)
    expect(puedeVerModificaciones(de('catastro'), 'pozos')).toBe(false)
    expect(puedeVerModificaciones(null, 'catastro')).toBe(false)
  })
})
