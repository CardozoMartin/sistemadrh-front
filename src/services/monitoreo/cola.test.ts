import { describe, expect, it } from 'vitest'
import { agregar, esRepetido, MAXIMO_EN_COLA, paraEnviar, seDescarta, type ErrorPendiente } from './cola'

const error = (d: Partial<ErrorPendiente> = {}): ErrorPendiente => ({
  id: '1',
  clase: 'CONEXION',
  fecha: '2026-12-15T11:00:00.000Z',
  mensaje: 'No se pudo conectar con el servidor.',
  pantalla: '/visor',
  sesion: 'abc',
  ...d,
})

describe('cola de errores del navegador', () => {
  it('no repite el mismo error de la misma pantalla dentro del minuto', () => {
    const cola = [error()]
    expect(esRepetido(cola, error({ fecha: '2026-12-15T11:00:59.000Z' }))).toBe(true)
    expect(esRepetido(cola, error({ fecha: '2026-12-15T11:01:01.000Z' }))).toBe(false)
    expect(esRepetido(cola, error({ pantalla: '/busqueda' }))).toBe(false)
  })

  it('llena, pierde los más viejos', () => {
    let cola: ErrorPendiente[] = []
    for (let i = 0; i < MAXIMO_EN_COLA + 5; i++) cola = agregar(cola, error({ id: String(i) }))
    expect(cola).toHaveLength(MAXIMO_EN_COLA)
    expect(cola[0].id).toBe('5')
  })

  it('marca los de otra sesión y no manda datos internos', () => {
    const [propio, ajeno, sinSesion] = paraEnviar([error(), error({ sesion: 'otra' }), error({ sesion: null })], 'abc')
    expect(propio).not.toHaveProperty('otraSesion')
    expect(propio).not.toHaveProperty('sesion')
    expect(propio).not.toHaveProperty('id')
    expect(ajeno.otraSesion).toBe(true)
    expect(sinSesion.otraSesion).toBe(true)
  })

  it('guarda para después si el servidor no está o la sesión venció', () => {
    expect([204, 400, 403].map(seDescarta)).toEqual([true, true, true])
    expect([401, 500, 502].map(seDescarta)).toEqual([false, false, false])
  })
})
