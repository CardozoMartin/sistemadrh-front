import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import type { MultiPolygon } from 'geojson'
import 'leaflet/dist/leaflet.css'
import { ARGENMAP, FONDOS, SATELITE } from './fondos'
import { ruedaConCtrl } from './ruedaConCtrl'
import { CENTRO_TUCUMAN, type LatLng } from '@/lib/geo'
import { Icon } from '@/components/ui/Icon'

/** Zona de referencia dibujada debajo del polígono (ej: distritos de riego), en WGS84 ([lng, lat]). */
export interface ZonaMapa {
  geojson: MultiPolygon
  color: string
  etiqueta: string
}

interface Props {
  coordenadas: LatLng[]
  /** Texto del tooltip del polígono. */
  etiqueta?: string
  className?: string
  /** Zonas de referencia. Con zonas, el mapa encuadra todo y marca el polígono con un punto (se ve aunque sea chico). */
  zonas?: ZonaMapa[]
}

/** Mapa de solo lectura que muestra un polígono, con alternancia satélite (Esri) / Argenmap (IGN). */
export function PolygonPreviewMap({ coordenadas, etiqueta, className = 'h-72', zonas }: Props) {
  const contenedor = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const capaBase = useRef<L.Layer | null>(null)
  const poligono = useRef<L.Polygon | null>(null)
  const extras = useRef<L.Layer[]>([])
  const [satelite, setSatelite] = useState(true)
  const [avisoRueda, setAvisoRueda] = useState(false)

  // Crear / destruir el mapa. La rueda solo hace zoom con Ctrl: así, al bajar la página sobre el
  // mapa, no se aleja sin querer del polígono.
  useEffect(() => {
    if (!contenedor.current) return
    const m = L.map(contenedor.current, { attributionControl: false, scrollWheelZoom: false }).setView(CENTRO_TUCUMAN, 13)
    mapa.current = m
    let ocultar: ReturnType<typeof setTimeout> | undefined
    const sacarRueda = ruedaConCtrl(m, () => {
      setAvisoRueda(true)
      clearTimeout(ocultar)
      ocultar = setTimeout(() => setAvisoRueda(false), 1500)
    })
    return () => {
      clearTimeout(ocultar)
      sacarRueda()
      m.remove()
      mapa.current = null
      capaBase.current = null
      poligono.current = null
      extras.current = []
    }
  }, [])

  // Capa base
  useEffect(() => {
    const m = mapa.current
    if (!m) return
    capaBase.current?.remove()
    capaBase.current = FONDOS[satelite ? SATELITE : ARGENMAP]().addTo(m)
    for (const capa of extras.current) if (capa instanceof L.Path || capa instanceof L.FeatureGroup) capa.bringToFront()
    poligono.current?.bringToFront()
  }, [satelite])

  // Polígono
  useEffect(() => {
    const m = mapa.current
    if (!m) return
    poligono.current?.remove()
    for (const capa of extras.current) capa.remove()
    extras.current = []
    if (coordenadas.length < 3) return

    // Zonas de referencia debajo del polígono.
    const encuadre = L.latLngBounds(coordenadas)
    for (const z of zonas ?? []) {
      const capa = L.geoJSON(z.geojson, { style: { color: z.color, weight: 2, fillColor: z.color, fillOpacity: 0.25 } }).bindTooltip(z.etiqueta, { sticky: true }).addTo(m)
      extras.current.push(capa)
      if (capa.getBounds().isValid()) encuadre.extend(capa.getBounds())
    }

    const p = L.polygon(coordenadas, { color: '#137fec', weight: 2, fillColor: '#137fec', fillOpacity: 0.18 }).addTo(m)
    if (etiqueta) p.bindTooltip(etiqueta, { sticky: true })
    poligono.current = p
    // Con zonas el encuadre es grande y el polígono puede quedar del tamaño de un punto: se marca.
    if (zonas?.length) {
      const marca = L.circleMarker(p.getBounds().getCenter(), { radius: 7, color: '#ffffff', weight: 2, fillColor: '#137fec', fillOpacity: 1 }).addTo(m)
      if (etiqueta) marca.bindTooltip(etiqueta)
      extras.current.push(marca)
    }
    // Esperar al layout para que fitBounds use el tamaño real del contenedor. Se cancela
    // si el mapa se destruye antes (ej: doble montaje de StrictMode), porque ajustar un
    // mapa ya removido tira "Cannot read properties of undefined (reading '_leaflet_pos')".
    const frame = requestAnimationFrame(() => {
      if (mapa.current !== m) return
      m.invalidateSize()
      m.fitBounds(zonas?.length ? encuadre : p.getBounds(), { padding: [30, 30], animate: false })
    })
    return () => cancelAnimationFrame(frame)
  }, [coordenadas, etiqueta, zonas])

  return (
    <div className={`relative isolate overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 ${className}`}>
      <div ref={contenedor} className="h-full w-full" />
      {avisoRueda && (
        <div className="pointer-events-none absolute inset-0 z-1000 grid place-items-center bg-slate-900/40 p-4">
          <span className="rounded-lg bg-slate-900/85 px-4 py-2 text-sm font-semibold text-white shadow">Mantenga Ctrl y use la rueda para acercar o alejar el mapa</span>
        </div>
      )}
      <div className="absolute top-3 right-3 z-1000 flex gap-2">
        {coordenadas.length >= 3 && (
          <button
            type="button"
            title="Volver a encuadrar el polígono"
            onClick={() => poligono.current && mapa.current?.fitBounds(poligono.current.getBounds(), { padding: [30, 30] })}
            className="flex items-center gap-1.5 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow hover:bg-white dark:bg-slate-800/95 dark:text-slate-200"
          >
            <Icon name="center_focus_strong" className="text-base!" />
            Centrar
          </button>
        )}
        <button
          type="button"
          onClick={() => setSatelite((s) => !s)}
          className="flex items-center gap-1.5 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow hover:bg-white dark:bg-slate-800/95 dark:text-slate-200"
        >
          <Icon name={satelite ? 'map' : 'satellite_alt'} className="text-base!" />
          {satelite ? 'Argenmap' : 'Satélite'}
        </button>
      </div>
    </div>
  )
}
