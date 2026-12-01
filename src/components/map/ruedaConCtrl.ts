import type L from 'leaflet'

/**
 * La rueda del mouse solo acerca / aleja el mapa con Ctrl (o Cmd) apretado, como Google Maps.
 * Sin Ctrl la rueda baja la página y no mueve el mapa: así el usuario no se aleja sin querer de
 * lo que está mirando mientras recorre la pantalla. `onAviso` se llama cuando se usó la rueda
 * sin Ctrl, para mostrar la indicación. Devuelve la función para sacar el comportamiento.
 * El mapa tiene que crearse con `scrollWheelZoom: false`.
 */
export function ruedaConCtrl(mapa: L.Map, onAviso: () => void): () => void {
  const contenedor = mapa.getContainer()
  const alGirar = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) {
      onAviso()
      return
    }
    // Ctrl + rueda: zoom del mapa (no de la página), centrado donde está el puntero.
    e.preventDefault()
    const paso = e.deltaY < 0 ? 1 : -1
    mapa.setZoomAround(mapa.mouseEventToContainerPoint(e as unknown as MouseEvent), mapa.getZoom() + paso)
  }
  contenedor.addEventListener('wheel', alGirar, { passive: false })
  return () => contenedor.removeEventListener('wheel', alGirar)
}
