// Informe detallado de otorgamiento (PDF): el formulario en papel del Departamento de Catastro,
// con los datos de la ficha de la concesión. Se arma en el navegador y se descarga.
//
// El diseño copia la planilla que usa la oficina: encabezado con el logo, un recuadro con las
// secciones en barras azules (Otorgamiento, Usuario, Inmueble, Catastrales, Registro
// inmobiliario, Usos y magnitudes, Suministro, Observación), rótulos en mayúscula y valores en negrita.
import type { jsPDF } from 'jspdf'
import type { FichaConcesion } from '@/features/catastro/consultaConcesiones'

// Medidas en mm (A4: 210 × 297).
const X0 = 14
const X1 = 196
const ANCHO = X1 - X0
const ARRIBA_RECUADRO = 37
const ABAJO_RECUADRO = 287
const ALTO_BARRA = 5.5
const RENGLON = 5

const AZUL: [number, number, number] = [91, 141, 214]
const TINTA: [number, number, number] = [25, 25, 25]
const ROTULO: [number, number, number] = [55, 55, 55]

type Texto = string | number | null | undefined

/** Siempre en mayúscula, como en la planilla. Vacío si no hay dato. */
const txt = (v: Texto) => (v === null || v === undefined ? '' : String(v).trim().toUpperCase())

/** «2318» → «2.318» (como en la planilla). Los números con letras quedan como están. */
export const numeroConcesion = (n: string | null) => (n && /^\d+$/.test(n) ? Number(n).toLocaleString('es-AR') : txt(n))

/** 40 → «40,00». */
export const cantidad = (n: number) => n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const fecha = (iso: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '')

export const nombreArchivoInforme = (c: FichaConcesion) => `informe-otorgamiento-concesion-${(c.numero ?? c.id).replace(/[^\w-]/g, '_')}.pdf`

/** Recorta un texto para que entre en `ancho` (con «…»). */
function recortar(doc: jsPDF, texto: string, ancho: number): string {
  if (doc.getTextWidth(texto) <= ancho) return texto
  let t = texto
  while (t.length > 1 && doc.getTextWidth(`${t}…`) > ancho) t = t.slice(0, -1)
  return `${t}…`
}

/** Rótulo en letra normal y, a `separacion` mm del comienzo, el valor en negrita. */
function campo(doc: jsPDF, rotulo: string, valor: Texto, x: number, y: number, separacion: number, anchoValor: number) {
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...ROTULO)
  doc.text(rotulo, x, y)
  doc.setFont('helvetica', 'bold').setTextColor(...TINTA)
  const v = txt(valor)
  if (v) doc.text(recortar(doc, v, anchoValor), x + Math.max(separacion, doc.getTextWidth(rotulo) + 2), y)
}

/** Barra azul con el título de la sección. Devuelve dónde empieza el contenido. */
function barra(doc: jsPDF, titulo: string, y: number): number {
  doc.setFillColor(...AZUL).rect(X0, y, ANCHO, ALTO_BARRA, 'F')
  doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(255, 255, 255)
  doc.text(titulo, X0 + 1.5, y + 4.1)
  return y + ALTO_BARRA
}

const linea = (doc: jsPDF, xa: number, ya: number, xb: number, yb: number) => doc.setDrawColor(...TINTA).setLineWidth(0.3).line(xa, ya, xb, yb)

function encabezado(doc: jsPDF, logo: string | null) {
  // El logo institucional (800 × 150 px): 66 × 12,4 mm.
  if (logo) doc.addImage(logo, 'PNG', X0, 9, 66, 12.4)
  doc.setTextColor(...TINTA)
  doc.setFont('helvetica', 'bold').setFontSize(13)
  doc.text('DIRECCION DE RECURSOS HIDRICOS', 142, 15, { align: 'center' })
  doc.setFontSize(10.5)
  doc.text('Departamento de Catastro', 142, 21, { align: 'center' })
  doc.setFontSize(12)
  doc.text('INFORME DETALLADO DE OTORGAMIENTO', X0 + 1, 33)
}

function otorgamiento(doc: jsPDF, c: FichaConcesion, y0: number): number {
  const y = barra(doc, 'DATOS DE OTORGAMIENTO', y0)
  const exp = c.expediente?.numero
  const res = c.resolucion ? `${c.resolucion.numero}/${c.resolucion.anio}` : null
  // El padrón del inmueble es el de Rentas: con él finaliza el alta.
  campo(doc, 'Nº CONCESION:', numeroConcesion(c.numero), X0 + 4, y + 5, 40, 22)
  campo(doc, 'Nº SUBCONCESION:', null, X0 + 68, y + 5, 33, 24)
  campo(doc, 'EXPEDIENTE:', exp, X0 + 128, y + 5, 22, 32)
  campo(doc, 'Nº PADRON DE RENTA:', c.inmueble?.padron, X0 + 4, y + 10, 40, 22)
  campo(doc, 'TIPO:', c.tipoDerecho, X0 + 68, y + 10, 12, 45)
  campo(doc, 'RESOLUCION:', res, X0 + 128, y + 10, 22, 32)
  return y + 13
}

function usuarios(doc: jsPDF, c: FichaConcesion, y0: number): number {
  const y = barra(doc, 'DATOS DE USUARIO', y0)
  const alto = 62 // Lugar de la planilla para los titulares (queda en blanco lo que sobra).
  const cols = [X0, X0 + 40, X0 + 95, X0 + 124, X1]
  const altoEncabezado = 10
  const disponibles = alto - altoEncabezado - 2
  const visibles = c.titulares.slice(0, 8)
  const altoFila = Math.min(9, disponibles / Math.max(1, visibles.length))

  // Encabezado de la tabla.
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...ROTULO)
  doc.text('TIPO', cols[0] + 1, y + 6)
  doc.text('NOMBRE COMPLETO', cols[1] + 2, y + 5)
  doc.text('DOCUMENTO/', cols[3] - 1, y + 4, { align: 'right' })
  doc.text('CUIT/CUIL', cols[3] - 1, y + 8, { align: 'right' })
  doc.text('DOMICILIO LEGAL / FISCAL', cols[3] + 1.5, y + 6)
  const finTabla = y + altoEncabezado + altoFila * Math.max(1, visibles.length)
  linea(doc, X0, y + altoEncabezado, X1, y + altoEncabezado)
  for (const x of cols.slice(1, -1)) linea(doc, x, y, x, finTabla)

  visibles.forEach((t, i) => {
    const yf = y + altoEncabezado + altoFila * i
    const domicilio = c.domicilios[i] ?? c.domicilios[0]
    const textoDomicilio = domicilio ? [[domicilio.calle, domicilio.numero].filter(Boolean).join(' '), domicilio.localidad, domicilio.departamento].filter(Boolean).join(', ') : ''
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...TINTA)
    doc.text('TITULAR', cols[0] + 1, yf + 5)
    doc.text(doc.splitTextToSize(txt(t.nombre), cols[2] - cols[1] - 4).slice(0, 2), cols[1] + 2, yf + 4.5)
    doc.setFontSize(8.5)
    doc.text(recortar(doc, txt([t.tipoDocumento, t.documento].filter(Boolean).join(' ')), cols[3] - cols[2] - 3), cols[2] + 1.5, yf + 4.5)
    doc.setFontSize(8)
    doc.text(doc.splitTextToSize(txt(textoDomicilio), cols[4] - cols[3] - 3).slice(0, 2), cols[3] + 1.5, yf + 4)
    linea(doc, X0, yf + altoFila, X1, yf + altoFila)
  })
  if (c.titulares.length > visibles.length) {
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...ROTULO)
    doc.text(`Y ${c.titulares.length - visibles.length} TITULARES MÁS`, cols[1] + 2, finTabla + 4)
  }
  return y + alto
}

function inmueble(doc: jsPDF, c: FichaConcesion, y0: number): number {
  const y = barra(doc, 'DATOS DEL INMUEBLE', y0)
  const u = c.ubicacion
  campo(doc, 'DEPARTAMENTO:', u.departamento, X0 + 4, y + 5, 30, 55)
  campo(doc, 'LOCALIDAD:', u.localidad ?? '(SIN LOCALIDAD)', X0 + 100, y + 5, 22, 58)
  campo(doc, 'DISTRITO:', u.distrito ? `DISTRITO ${u.distrito}` : null, X0 + 4, y + 10, 30, 55)
  campo(doc, 'ZONA:', null, X0 + 100, y + 10, 22, 58)
  return y + 13
}

function catastrales(doc: jsPDF, c: FichaConcesion, y0: number): number {
  const y = barra(doc, 'DATOS CATASTRALES', y0)
  const i = c.inmueble
  campo(doc, 'PADRON:', i?.padron, X0 + 4, y + 5, 19, 26)
  campo(doc, 'CIRCUNSCR:', i?.circunscripcion, X0 + 52, y + 5, 24, 22)
  campo(doc, 'SECCION:', i?.seccion, X0 + 102, y + 5, 19, 18)
  campo(doc, 'LAMINA:', i?.lamina, X0 + 142, y + 5, 18, 20)
  campo(doc, 'PARCELA:', i?.parcela, X0 + 4, y + 10, 19, 26)
  campo(doc, 'MATRICULA:', i?.matricula, X0 + 52, y + 10, 24, 24)
  campo(doc, 'ORDEN:', i?.orden, X0 + 102, y + 10, 19, 18)
  return y + 13
}

function registroInmobiliario(doc: jsPDF, c: FichaConcesion, y0: number): number {
  const y = barra(doc, 'DATOS REGISTRO INMOBILIARIO', y0)
  const i = c.inmueble
  campo(doc, 'LIBRO:', i?.libro, X0 + 4, y + 5, 14, 40)
  campo(doc, 'FOLIO:', i?.folio, X0 + 62, y + 5, 22, 40)
  campo(doc, 'SERIE:', i?.serie, X0 + 132, y + 5, 14, 34)
  campo(doc, 'AÑO:', i?.anioDominio, X0 + 4, y + 10, 14, 40)
  campo(doc, 'MATRICULA:', i?.matriculaDominio, X0 + 62, y + 10, 22, 40)
  return y + 13
}

function usosYMagnitudes(doc: jsPDF, c: FichaConcesion, y0: number): number {
  let y = barra(doc, 'DATOS USOS Y MAGNITUDES', y0)
  const k = c.condicion
  campo(doc, 'CARACTER:', k?.caracter, X0 + 4, y + 5, 22, 50)
  campo(doc, 'CODIGO DE SERVICIO:', k?.codigoServicio, X0 + 86, y + 5, 52, 30)
  campo(doc, 'INICIO DEL PERIODO:', fecha(k?.periodoInicio ?? null), X0 + 4, y + 10, 36, 40)
  campo(doc, 'FIN DEL PERIODO:', fecha(k?.periodoFin ?? null), X0 + 86, y + 10, 52, 30)
  y += 14

  // Tabla de usos: lugar para 3 renglones (más, se achican).
  const alto = 27
  const corte = X0 + 82
  const visibles = c.usos.slice(0, 5)
  const altoFila = Math.min(6, (alto - 7) / Math.max(1, visibles.length))
  linea(doc, X0, y, X1, y)
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...ROTULO)
  doc.text('USO', X0 + 1, y + 5)
  doc.text('CANTIDAD', corte + 20, y + 4)
  linea(doc, X0, y + 6, X1, y + 6)
  linea(doc, corte, y, corte, y + 6 + altoFila * Math.max(1, visibles.length))
  visibles.forEach((u, i) => {
    const yf = y + 6 + altoFila * i
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...TINTA)
    doc.text(recortar(doc, txt(u.nombre), corte - X0 - 4), X0 + 2, yf + altoFila - 1.5)
    doc.text(`${cantidad(u.magnitud)}${u.unidad ? ` ${txt(u.unidad)}` : ''}`, corte + 25, yf + altoFila - 1.5, { align: 'center' })
    linea(doc, X0, yf + altoFila, X1, yf + altoFila)
  })
  return y + alto
}

function suministro(doc: jsPDF, c: FichaConcesion, y0: number): number {
  const y = barra(doc, 'DATOS DEL SUMINISTRO', y0)
  const s = c.suministro
  // Los canales por nivel; con un backend anterior, los que vengan, en orden.
  const n = s?.canalesPorNivel ?? {
    principal: s?.canales[0] ?? null,
    secundario: s?.canales[1] ?? null,
    terciario: s?.canales[2] ?? null,
    cuarto: s?.canales[3] ?? null,
    quinto: s?.canales[4] ?? null,
  }
  const izq = X0 + 4
  const der = X0 + 92
  campo(doc, 'FUENTE:', s?.fuentes.join(' / '), izq, y + 5, 36, 48)
  campo(doc, 'SISTEMA:', s?.sistemaDistribucion, der, y + 5, 40, 48)
  campo(doc, 'CANAL PRINCIPAL:', n.principal, izq, y + 10, 36, 48)
  campo(doc, 'CANAL SECUNDARIO:', n.secundario, der, y + 10, 40, 48)
  campo(doc, 'CANAL TERCIARIO:', n.terciario, izq, y + 15, 36, 48)
  campo(doc, 'CANAL CUARTO:', n.cuarto, der, y + 15, 40, 48)
  campo(doc, 'CANAL QUINTO:', n.quinto, izq, y + 20, 36, 48)
  campo(doc, 'DESAGUE:', s?.desague, der, y + 20, 40, 48)
  return y + 23
}

function observacion(doc: jsPDF, c: FichaConcesion, y0: number) {
  const y = barra(doc, 'OBSERVACION', y0)
  const textos = [c.suministro?.observacion, c.observaciones].filter((t): t is string => !!t?.trim())
  if (!textos.length) return
  doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(...TINTA)
  const lineas = textos.flatMap((t) => doc.splitTextToSize(`* ${txt(t)}`, ANCHO - 8) as string[])
  const entran = Math.floor((ABAJO_RECUADRO - y - 4) / (RENGLON - 0.5))
  doc.text(lineas.slice(0, entran), X0 + 4, y + 6, { lineHeightFactor: 1.35 })
}

/** Dibuja el informe en `doc` (una hoja A4). Separado de la descarga para poder probarlo. */
export function dibujarInformeOtorgamiento(doc: jsPDF, c: FichaConcesion, logo: string | null) {
  doc.setProperties({ title: `Informe detallado de otorgamiento - Concesión ${c.numero ?? ''}`, author: 'Dirección de Recursos Hídricos - Departamento de Catastro' })
  encabezado(doc, logo)
  let y = ARRIBA_RECUADRO
  y = otorgamiento(doc, c, y)
  y = usuarios(doc, c, y)
  y = inmueble(doc, c, y)
  y = catastrales(doc, c, y)
  y = registroInmobiliario(doc, c, y)
  y = usosYMagnitudes(doc, c, y)
  y = suministro(doc, c, y)
  observacion(doc, c, y)
  // El recuadro, encima de todo (las barras llegan a los bordes).
  doc.setDrawColor(...TINTA).setLineWidth(0.5).rect(X0, ARRIBA_RECUADRO, ANCHO, ABAJO_RECUADRO - ARRIBA_RECUADRO)
}

async function cargarLogo(): Promise<string | null> {
  try {
    const r = await fetch('/logo1.png')
    if (!r.ok) return null
    const blob = await r.blob()
    return await new Promise((ok, mal) => {
      const lector = new FileReader()
      lector.onload = () => ok(String(lector.result))
      lector.onerror = () => mal(lector.error)
      lector.readAsDataURL(blob)
    })
  } catch {
    return null // Sin logo, el informe sale igual.
  }
}

/** Arma el informe y lo descarga como PDF. */
export async function descargarInformeOtorgamiento(c: FichaConcesion): Promise<void> {
  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), cargarLogo()])
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  dibujarInformeOtorgamiento(doc, c, logo)
  doc.save(nombreArchivoInforme(c))
}
