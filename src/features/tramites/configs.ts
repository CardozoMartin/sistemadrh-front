// Configuración de cada trámite para las vistas de consulta de json-server (detalle de un
// expediente): qué personas y qué datos propios muestra cada uno. Los trámites de Catastro que ya
// van con la base de datos (alta, cambio de titularidad, anulación, ampliación / reducción y
// reubicación) tienen sus propias pantallas: acá usan la configuración base.
import type { TipoTramite } from '@/types/domain'
import { CONFIG_TRAMITE_BASE, type ConfigTramite } from './shared/etapas/config'

export const configDeTramite = (_tramiteId: TipoTramite): ConfigTramite => CONFIG_TRAMITE_BASE
