import { describe, expect, it } from 'vitest'
import { diferenciaSuperficie, NOMBRE_ORIGEN_POLIGONO, textoUsuario, textoVigencia, tituloVersion, versionEnTramite } from './poligonos'

describe('historial del polígono', () => {
  it('la vigencia: la vigente dice desde cuándo; las históricas, el período; la propuesta, cuándo rige', () => {
    expect(textoVigencia({ vigente: true, desde: '2024-03-01', hasta: null })).toBe('Vigente desde 01/03/2024')
    expect(textoVigencia({ vigente: false, desde: '2020-05-10', hasta: '2024-03-01' })).toBe('10/05/2020 → 01/03/2024')
    expect(textoVigencia({ vigente: false, desde: null, hasta: '2024-03-01' })).toBe('sin fecha → 01/03/2024')
    expect(textoVigencia({ vigente: false, desde: null, hasta: null, enTramite: true, avisoEnTramite: 'En trámite: rige al cerrar la ampliación' })).toBe('En trámite: rige al cerrar la ampliación')
  })

  it('el propuesto del trámite en curso va primero, con su título; las correcciones se marcan', () => {
    const geojson = { type: 'MultiPolygon' as const, coordinates: [] }
    const fila = versionEnTramite({ geojson, superficieHa: 6.15, perimetroM: 1007, archivo: 'plano.kml' }, { origen: 'AMPLIACION', expediente: '96/332-2026', titulo: 'Esta ampliación', aviso: 'En trámite' })
    expect(fila).toMatchObject({ enTramite: true, vigente: false, origen: 'AMPLIACION', superficieHa: 6.15, archivo: 'plano.kml', expediente: '96/332-2026', resolucion: null })
    expect(tituloVersion(fila)).toBe('Esta ampliación')
    expect(tituloVersion({ ...fila, enTramite: false, origen: 'ALTA' })).toBe('Alta de la concesión')
    expect(tituloVersion({ ...fila, enTramite: false, origen: 'ALTA', esCorreccion: true })).toBe('Corrección · Alta de la concesión')
  })

  it('cada origen tiene nombre; la diferencia de superficie y el usuario con su legajo', () => {
    expect(NOMBRE_ORIGEN_POLIGONO.MIGRACION).toBe('Sistema anterior')
    expect(diferenciaSuperficie(90, 90)).toBe('sin cambio')
    expect(diferenciaSuperficie(90, 92.5)).toBe('+2,5 ha')
    expect(diferenciaSuperficie(90, 88)).toBe('−2 ha')
    expect(textoUsuario({ nombre: 'Rodríguez, María', legajo: '1021' })).toBe('Rodríguez, María (1021)')
    expect(textoUsuario(null)).toBeNull()
  })
})
