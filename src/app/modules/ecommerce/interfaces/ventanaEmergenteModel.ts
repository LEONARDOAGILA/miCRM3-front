// Las VENTANAS EMERGENTES de la tienda (ecommerce.ventanas_emergentes): la
// publicidad que salta al entrar.
//
// SE TRAJO de «Publicidad de inicio» del CRM de la oficina el 29/11/2026, y
// aquí hace tres cosas que allá no se pueden hacer:
//
//   1. Además de imágenes, acepta VÍDEOS (`tipo`).
//   2. SALEN VARIAS, una detrás de otra, en el orden de la lista. Allá sale
//      una sola, y por eso allá dos activas no pueden cruzar fechas; aquí
//      cruzarse es lo normal.
//   3. Cada una elige CÓMO SE ENSEÑA: ventana centrada o toda la pantalla
//      (`presentacion`).
//
// `sale_hoy` viene ya resuelto del servidor: es la única manera de enseñar en
// la lista cuáles está viendo el cliente ahora mismo, porque una
// predeterminada sale sólo los días en que ninguna otra está en fecha.

/** Las claves van en minúscula, como las guarda la base. */
export type TipoVentana = 'imagen' | 'video';

/** `modal` es la cajita centrada; `completa` ocupa toda la pantalla. */
export type PresentacionVentana = 'modal' | 'completa';

/** Dónde sale: sólo la portada, o cualquier página de la tienda. */
export type AlcanceVentana = 'inicio' | 'tienda';

/**
 * En qué estado está, calculado por la base:
 *
 *   hoy             le tocan las fechas y está encendida
 *   predeterminada  es el respaldo: sale los días sin campaña en fecha
 *   programada      le llegará su fecha
 *   vencida         su fecha ya pasó
 *   sin_fechas      encendida sin fechas y sin ser el respaldo (no debería pasar)
 *   apagada         está apagada, le toquen o no las fechas
 */
export type VigenciaVentana =
  | 'hoy' | 'predeterminada' | 'programada' | 'vencida' | 'sin_fechas' | 'apagada';

export interface VentanaEmergenteModel {
  id: number;
  nombre: string;
  tipo: TipoVentana;
  /** El NOMBRE del fichero, no la dirección (eso es `imagen_url`). */
  imagen: string | null;
  video: string | null;
  imagen_url: string | null;
  video_url: string | null;
  presentacion: PresentacionVentana;
  alcance: AlcanceVentana;
  enlace: string | null;
  enlace_nueva: boolean;
  /** Sólo vídeo: al acabar vuelve a empezar (y entonces hay que cerrarla). */
  repetir: boolean;
  /**
   * Sólo vídeo: si TIENE sonido.
   *
   * NO ENCIENDE NADA. El vídeo empieza mudo siempre —ningún navegador deja que
   * uno con sonido arranque solo— y esto sólo decide si la tienda le pone el
   * botón del altavoz para que lo encienda el visitante. Marcarlo en un vídeo
   * sin pista de audio sería un botón que no hace nada.
   */
  sonido: boolean;
  /** null = se queda hasta que la cierren; N = se va sola a los N segundos. */
  segundos: number | null;
  /** El respaldo de los días sin campaña. Pueden ser varias. */
  predeterminada: boolean;
  /** 'AAAA-MM-DD', o null en la predeterminada. */
  desde: string | null;
  hasta: string | null;
  activo: boolean;
  orden: number;
  vigencia: VigenciaVentana;
  /** Si le tocan las fechas, APAGADA O NO. Es otra pregunta que `vigencia`. */
  toca_hoy: boolean;
  /**
   * Si está saliendo AHORA MISMO en la tienda.
   *
   * NO ES LO MISMO QUE `vigencia`: una predeterminada dice siempre
   * «predeterminada», pero sale_hoy sólo los días en que ninguna campaña está
   * en fecha. Lo resuelve la base, que es la que sabe la regla.
   */
  sale_hoy: boolean;
  created_at: string | null;
  updated_at: string | null;
  created_by: string | null;
  updated_by: string | null;
}

export interface FilaPapeleraVentana {
  id: number;
  nombre: string;
  tipo: TipoVentana;
  imagen_url: string | null;
  video_url: string | null;
  deleted_at: string | null;
  deleted_by: string | null;
}

/** Lo que se manda al guardar. El fichero va por NOMBRE: ya se subió aparte. */
export interface VentanaGuardar {
  nombre: string;
  tipo: TipoVentana;
  imagen?: string | null;
  video?: string | null;
  presentacion: PresentacionVentana;
  alcance: AlcanceVentana;
  enlace?: string | null;
  enlace_nueva: boolean;
  repetir: boolean;
  sonido: boolean;
  segundos?: number;
  predeterminada: boolean;
  desde?: string | null;
  hasta?: string | null;
  activo: boolean;
}

export interface OpcionCatalogo {
  id: string;
  nombre: string;
}

/** Los límites de un fichero, que los pone PHP (es quien los comprueba). */
export interface LimiteFichero {
  extensiones: string[];
  mb: number;
}

/**
 * Los combos del formulario y los límites de los ficheros.
 *
 * LAS LISTAS VIENEN DE LA BASE a propósito: si vivieran aquí se podrían
 * desincronizar del CHECK de la tabla y el combo ofrecería algo que al guardar
 * da error. LOS LÍMITES vienen de PHP, que es quien de verdad pesa el fichero.
 */
export interface CatalogosVentana {
  tipos: OpcionCatalogo[];
  presentaciones: OpcionCatalogo[];
  alcances: OpcionCatalogo[];
  segundos_min: number;
  segundos_max: number;
  imagen: LimiteFichero;
  video: LimiteFichero;
}

/** Por si el servidor no contesta: el formulario se abre igual, sin combos vacíos. */
export const CATALOGOS_VENTANA_VACIOS: CatalogosVentana = {
  tipos: [], presentaciones: [], alcances: [],
  segundos_min: 3, segundos_max: 300,
  imagen: { extensiones: ['jpg', 'png', 'webp', 'gif'], mb: 4 },
  video: { extensiones: ['mp4', 'webm'], mb: 25 },
};

/** El icono de cada tipo (Font Awesome). */
export const ICONOS_TIPO_VENTANA: Record<string, string> = {
  imagen: 'fa-image',
  video: 'fa-film',
};

export const NOMBRES_TIPO_VENTANA: Record<string, string> = {
  imagen: 'Imagen',
  video: 'Vídeo',
};

export const ICONOS_PRESENTACION: Record<string, string> = {
  modal: 'fa-window-restore',
  completa: 'fa-expand',
};

export const NOMBRES_PRESENTACION: Record<string, string> = {
  modal: 'Ventana centrada',
  completa: 'Toda la pantalla',
};

/** El color de la etiqueta de estado. Lo decide la base, aquí sólo se pinta. */
export const CLASES_VIGENCIA_VENTANA: Record<string, string> = {
  hoy: 'bg-success',
  predeterminada: 'bg-warning text-dark',
  programada: 'bg-info text-dark',
  vencida: 'bg-secondary',
  sin_fechas: 'bg-danger',
  apagada: 'bg-dark',
};

export const TEXTOS_VIGENCIA_VENTANA: Record<string, string> = {
  hoy: 'En fecha',
  predeterminada: 'Respaldo',
  programada: 'Programada',
  vencida: 'Terminada',
  sin_fechas: 'Sin fechas',
  apagada: 'Apagada',
};

// ---------------------------------------------------------------------------
// Formatos para mostrar
// ---------------------------------------------------------------------------

/**
 * 'AAAA-MM-DD' → 'DD/MM/AAAA'.
 *
 * SIN PASAR POR `Date`: `new Date('2026-12-01')` es medianoche UTC, y en
 * Ecuador eso es el 30 de noviembre. La fecha se parte a mano.
 */
export function fechaVentana(valor: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor ?? ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** «01/12/2026 al 26/12/2026», o lo que sea la predeterminada. */
export function rangoVentana(
  v: Pick<VentanaEmergenteModel, 'desde' | 'hasta' | 'predeterminada'> | null | undefined,
): string {
  if (!v) {
    return '';
  }
  if (v.predeterminada) {
    return 'Cuando ninguna está en fecha';
  }
  if (!v.desde || !v.hasta) {
    return 'Sin fechas';
  }
  return `${fechaVentana(v.desde)} al ${fechaVentana(v.hasta)}`;
}

export function comoApareceVentana(segundos: number | null | undefined): string {
  return segundos ? `Se cierra a los ${segundos} s` : 'Hasta que la cierren';
}

export function dondeSaleVentana(alcance: AlcanceVentana | null | undefined): string {
  return alcance === 'tienda' ? 'Toda la tienda' : 'Sólo el inicio';
}

/** La dirección del fichero que le toque, o null. */
export function ficheroDeVentana(
  v: Pick<VentanaEmergenteModel, 'tipo' | 'imagen_url' | 'video_url'> | null | undefined,
): string | null {
  if (!v) {
    return null;
  }
  return v.tipo === 'video' ? (v.video_url ?? null) : (v.imagen_url ?? null);
}
