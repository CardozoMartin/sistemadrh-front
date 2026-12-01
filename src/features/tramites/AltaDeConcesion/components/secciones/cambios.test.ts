import { describe, expect, it } from 'vitest'
import { algunoModificado, seccionModificada } from './cambios'

describe('cambios sin guardar de una sección', () => {
  it('detecta un campo modificado en objetos y arrays anidados', () => {
    expect(algunoModificado(undefined)).toBe(false)
    expect(algunoModificado({ calle: false })).toBe(false)
    expect(algunoModificado([undefined, { apellido: true }])).toBe(true)
  })

  it('mira solo los campos de la sección', () => {
    const dirty = { titulares: [{ apellido: true }], catastral: {} }
    expect(seccionModificada(dirty, ['titulares', 'domicilios'])).toBe(true)
    expect(seccionModificada(dirty, ['catastral'])).toBe(false)
    expect(seccionModificada(dirty, ['ubicacion'])).toBe(false)
  })
})
