import { jsPDF } from 'jspdf'
import { describe, expect, it } from 'vitest'
import type { FichaConcesion } from '@/features/catastro/consultaConcesiones'
import { cantidad, dibujarInformeOtorgamiento, nombreArchivoInforme, numeroConcesion } from './informeOtorgamiento'

const ficha = {
  id: '3',
  numero: '2318',
  estado: 'VIGENTE',
  estadoNombre: 'Vigente',
  estadoColor: 'verde',
  origen: 'MIGRACION',
  tipoDerecho: 'CONCESION',
  fechaOtorgamiento: null,
  anioOtorgamiento: null,
  observaciones: null,
  situacionLegal: null,
  resolucion: null,
  expediente: null,
  titulares: [{ personaId: '1', nombre: 'Cipriano Rueda', tipoPersona: 'FISICA', tipoDocumento: 'DNI', documento: '12345678', email: null, telefono: null }],
  domicilios: [],
  ubicacion: { departamento: 'TRANCAS', localidad: null, distrito: 'I', cuenca: null },
  inmueble: null,
  condicion: { caracter: 'PERMANENTE', codigoServicio: 4, periodoInicio: null, periodoFin: null, caudalAsignado: null },
  usos: [{ nombre: 'Riego', unidad: 'ha', magnitud: 40, dotacion: 0.75, caudal: 30 }],
  desague: null,
  puntoEntrega: null,
  suministro: {
    fuentes: ['RIO SALI'],
    sistemaDistribucion: 'CASAS VIEJAS - TOMA',
    canales: ['CASAS VIEJAS', 'COMUNERO', 'PROPIO'],
    canalesPorNivel: { principal: 'CASAS VIEJAS', secundario: 'COMUNERO', terciario: 'PROPIO', cuarto: null, quinto: null },
    desague: 'AL ARR. TRANCAS',
    observacion: 'S/T:R.TALA-CPRINC:TALA-DESA:ARR.TRANCAS',
  },
  poligono: null,
  deudas: [],
} as unknown as FichaConcesion

/** El texto del PDF (jsPDF no comprime por defecto: el contenido queda legible). */
function textoDe(c: FichaConcesion) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  dibujarInformeOtorgamiento(doc, c, null)
  return { paginas: doc.getNumberOfPages(), texto: doc.output() }
}

describe('informe detallado de otorgamiento', () => {
  it('trae las secciones de la planilla y los datos de la ficha, en una hoja', () => {
    const { paginas, texto } = textoDe(ficha)
    expect(paginas).toBe(1)
    for (const t of ['INFORME DETALLADO DE OTORGAMIENTO', 'DATOS DE OTORGAMIENTO', 'DATOS DE USUARIO', 'DATOS DEL INMUEBLE', 'DATOS CATASTRALES', 'DATOS REGISTRO INMOBILIARIO', 'DATOS USOS Y MAGNITUDES', 'DATOS DEL SUMINISTRO', 'OBSERVACION'])
      expect(texto).toContain(t)
    for (const t of ['2.318', 'CIPRIANO RUEDA', 'TRANCAS', 'DISTRITO I', 'SIN LOCALIDAD', 'PERMANENTE', 'RIEGO', '40,00', 'COMUNERO', 'AL ARR. TRANCAS']) expect(texto).toContain(t)
  })

  it('no se rompe con la ficha casi vacía ni con muchos titulares y usos', () => {
    const vacia = { ...ficha, numero: null, titulares: [], usos: [], condicion: null, suministro: null, inmueble: null }
    expect(textoDe(vacia).paginas).toBe(1)
    const muchos = { ...ficha, titulares: Array.from({ length: 12 }, (_, i) => ({ ...ficha.titulares[0], personaId: String(i) })), usos: Array.from({ length: 9 }, () => ficha.usos[0]) }
    const { paginas, texto } = textoDe(muchos)
    expect(paginas).toBe(1)
    expect(texto).toContain('Y 4 TITULARES M')
  })

  it('formatea como la planilla', () => {
    expect(numeroConcesion('3008')).toBe('3.008')
    expect(numeroConcesion('D-0006-S')).toBe('D-0006-S')
    expect(cantidad(5)).toBe('5,00')
    expect(nombreArchivoInforme(ficha)).toBe('informe-otorgamiento-concesion-2318.pdf')
  })
})
