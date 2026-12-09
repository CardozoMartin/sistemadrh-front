import { describe, expect, it } from 'vitest'
import { filtrosActivos, paginaSiguiente } from './useBusquedaPerezosa'

describe('paginaSiguiente (carga perezosa del buscador)', () => {
  it('pide la siguiente mientras falten resultados', () => {
    expect(paginaSiguiente({ pagina: 1, porPagina: 25, total: 60 })).toBe(2)
    expect(paginaSiguiente({ pagina: 2, porPagina: 25, total: 60 })).toBe(3)
  })

  it('no pide más cuando ya se trajeron todos (o cuando vino todo junto)', () => {
    expect(paginaSiguiente({ pagina: 3, porPagina: 25, total: 60 })).toBeUndefined()
    expect(paginaSiguiente({ pagina: 2, porPagina: 25, total: 50 })).toBeUndefined()
    expect(paginaSiguiente({ pagina: 1, porPagina: 25, total: 0 })).toBeUndefined()
    expect(paginaSiguiente({ pagina: 1, porPagina: 12, total: 12 })).toBeUndefined()
  })
})

describe('filtrosActivos (si hay algo buscado)', () => {
  it('sin nada escrito ni elegido no hay búsqueda', () => {
    expect(filtrosActivos({}, {})).toEqual([])
    expect(filtrosActivos({ texto: '   ', estado: '' }, {})).toEqual([])
  })

  it('cuenta lo que difiere de como arranca, sin el orden', () => {
    expect(filtrosActivos({ texto: '155905' }, {})).toEqual(['texto'])
    expect(filtrosActivos({ estado: 'activos' }, { estado: 'activos' })).toEqual([])
    expect(filtrosActivos({ estado: 'baja' }, { estado: 'activos' })).toEqual(['estado'])
    expect(filtrosActivos({ orden: 'TITULAR' }, { orden: 'NUMERO' }, 'orden')).toEqual([])
  })
})
