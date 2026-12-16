import { describe, expect, it } from 'vitest'
import { abrirPestana, cerrarPestana, claveDeRuta, guardarScroll, pestanasValidas, textoDePestana, titularPestana, type Pestana } from './pestanas'

const p = (clave: string, usadaEn = 0, titulo: string | null = null): Pestana => ({ clave, ruta: `/${clave}`, etiqueta: 'Expediente', titulo, scroll: 0, usadaEn })

describe('claveDeRuta', () => {
  it('agrupa las pantallas de un mismo expediente y separa familias', () => {
    expect(claveDeRuta('/tramites/alta-concesion/circuito/5', '5')).toBe('tramites/alta-concesion#5')
    expect(claveDeRuta('/tramites/alta-concesion/5/correccion', '5')).toBe('tramites/alta-concesion#5')
    expect(claveDeRuta('/pozo/bajas/5', '5')).toBe('pozo/bajas#5')
    expect(claveDeRuta('/pozo/bajas', undefined)).toBeNull()
  })
})

describe('abrirPestana', () => {
  it('agrega una nueva y actualiza la ruta de una existente sin duplicarla', () => {
    let lista = abrirPestana([], { clave: 'a#1', ruta: '/a/1', etiqueta: 'X' }, 1)
    lista = abrirPestana(lista, { clave: 'a#1', ruta: '/a/1/correccion', etiqueta: 'Y' }, 2)
    expect(lista).toHaveLength(1)
    expect(lista[0]).toMatchObject({ ruta: '/a/1/correccion', usadaEn: 2 })
  })

  it('al pasar el máximo descarta la menos usada', () => {
    const lista = abrirPestana([p('a', 5), p('b', 1), p('c', 9)], { clave: 'd', ruta: '/d', etiqueta: 'D' }, 10, 3)
    expect(lista.map((x) => x.clave)).toEqual(['a', 'c', 'd'])
  })
})

describe('titularPestana', () => {
  it('no deja que una subpantalla sin número pise el número del expediente', () => {
    let lista = titularPestana([p('a')], 'a', 'Corrección de datos')
    lista = titularPestana(lista, 'a', 'Expediente 123-2026')
    lista = titularPestana(lista, 'a', 'Registro del expediente')
    expect(lista[0].titulo).toBe('Expediente 123-2026')
  })
})

describe('textoDePestana', () => {
  it('muestra solo el número del expediente, sin repartición ni año', () => {
    const texto = (titulo: string | null) => textoDePestana({ titulo, etiqueta: 'Alta de concesión' })
    expect(texto('Expediente 743386/332-2026')).toBe('Exp. 743386')
    expect(texto('Anulación de concesión 791001/332-2026')).toBe('Exp. 791001')
    expect(texto('Corrección de datos')).toBe('Corrección de datos')
    expect(texto(null)).toBe('Alta de concesión')
  })
})

describe('sin cambios, la misma lista (evita bucles de render)', () => {
  it('titularPestana y guardarScroll devuelven la misma referencia', () => {
    const lista = [p('a', 0, 'Expediente 1')]
    expect(titularPestana(lista, 'a', 'Expediente 1')).toBe(lista)
    expect(titularPestana(lista, 'a', 'Corrección de datos')).toBe(lista)
    expect(titularPestana(lista, 'zz', 'X')).toBe(lista)
    expect(guardarScroll(lista, 'a', 0)).toBe(lista)
  })
})

describe('cerrarPestana', () => {
  it('sugiere la de la derecha, o la de la izquierda si era la última', () => {
    expect(cerrarPestana([p('a'), p('b'), p('c')], 'b').siguiente?.clave).toBe('c')
    expect(cerrarPestana([p('a'), p('b')], 'b').siguiente?.clave).toBe('a')
    expect(cerrarPestana([p('a')], 'a').siguiente).toBeNull()
  })
})

describe('pestanasValidas', () => {
  it('descarta lo que no tiene forma de pestaña', () => {
    expect(pestanasValidas('roto')).toEqual([])
    expect(pestanasValidas([{ clave: 'a', ruta: '/a', etiqueta: 'A' }, { foo: 1 }, null])).toEqual([
      { clave: 'a', ruta: '/a', etiqueta: 'A', titulo: null, scroll: 0, usadaEn: 0 },
    ])
  })
})
