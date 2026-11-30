// Las DECORACIONES DE TEMPORADA de la tienda (ecommerce.decoraciones): nieve en
// diciembre, corazones en febrero, calabazas en octubre.
//
// SÓLO SE DIBUJA UNA, y quién gana lo decide la base: la puntual tapa a la que
// se repite cada año y, entre iguales, la de orden más bajo. Esta pantalla sólo
// mantiene la lista; `es_la_de_hoy` viene ya resuelto del servidor para poder
// enseñar cuál está saliendo ahora mismo.

/** Las claves van en minúscula, como las guarda la base. */
export type EfectoDecoracion =
  | 'nieve' | 'confeti' | 'corazones' | 'flores' | 'corbatas'
  | 'halloween' | 'serpentinas' | 'destellos' | 'black_friday';

export type IntensidadDecoracion = 'poca' | 'normal' | 'mucha';

/** Dónde cae: sólo la portada, o cualquier página de la tienda. */
export type AlcanceDecoracion = 'inicio' | 'tienda';

/**
 * En qué estado está, calculado por la base:
 *
 *   hoy         le tocan las fechas y está encendida
 *   programada  le llegará su fecha (las anuales nunca pasan de aquí)
 *   vencida     su fecha ya pasó y no se repite
 *   apagada     está apagada, le toquen o no las fechas
 */
export type VigenciaDecoracion = 'hoy' | 'programada' | 'vencida' | 'apagada';

export interface DecoracionModel {
  id: number;
  nombre: string;
  efecto: EfectoDecoracion;
  intensidad: IntensidadDecoracion;
  /** null = todo el tiempo; N = se quita a los N segundos de entrar */
  segundos: number | null;
  alcance: AlcanceDecoracion;
  /** 'AAAA-MM-DD' */
  desde: string;
  hasta: string;
  anual: boolean;
  activo: boolean;
  orden: number;
  vigencia: VigenciaDecoracion;
  /** Si le tocan las fechas, APAGADA O NO. Es otra pregunta que `vigencia`. */
  toca_hoy: boolean;
  /** Si es LA que está saliendo en la tienda ahora mismo. Sólo una la tiene. */
  es_la_de_hoy: boolean;
  created_at: string | null;
  updated_at: string | null;
  created_by: string | null;
  updated_by: string | null;
}

export interface FilaPapeleraDecoracion {
  id: number;
  nombre: string;
  efecto: EfectoDecoracion;
  deleted_at: string | null;
  deleted_by: string | null;
}

/** Lo que se manda al guardar. `segundos` fuera o null = todo el tiempo. */
export interface DecoracionGuardar {
  nombre: string;
  efecto: EfectoDecoracion | '';
  intensidad: IntensidadDecoracion;
  segundos: number | null;
  alcance: AlcanceDecoracion;
  desde: string;
  hasta: string;
  anual: boolean;
  activo: boolean;
}

export interface OpcionCatalogo {
  id: string;
  nombre: string;
}

/**
 * Los combos del formulario. VIENEN DE LA BASE a propósito: si la lista de
 * efectos viviera aquí, se podría desincronizar del CHECK de la tabla y el
 * combo ofrecería algo que al guardar da error.
 */
export interface CatalogosDecoracion {
  efectos: OpcionCatalogo[];
  intensidades: OpcionCatalogo[];
  alcances: OpcionCatalogo[];
  segundos_min: number;
  segundos_max: number;
}

/** Por si el servidor no contesta: el formulario se abre igual, sin combos vacíos. */
export const CATALOGOS_VACIOS: CatalogosDecoracion = {
  efectos: [], intensidades: [], alcances: [], segundos_min: 5, segundos_max: 60,
};

/** El icono de cada efecto (Font Awesome), para la lista y los botones del formulario. */
export const ICONOS_EFECTO: Record<string, string> = {
  nieve: 'fa-snowflake',
  confeti: 'fa-wand-magic-sparkles',
  corazones: 'fa-heart',
  flores: 'fa-spa',
  corbatas: 'fa-user-tie',
  halloween: 'fa-ghost',
  serpentinas: 'fa-masks-theater',
  destellos: 'fa-dove',
  black_friday: 'fa-tags',
};

/**
 * Cómo se lee cada efecto en pantalla.
 *
 * LOS IDS LOS MANDA LA BASE (`fn_decoracion_catalogos`, que es la única verdad
 * sobre qué efectos existen); esto es sólo para poder escribir «Black Friday»
 * en una celda sin pedir los catálogos otra vez. Si alguna vez se añade un
 * efecto y no se añade aquí, la lista enseña su id tal cual y no se rompe nada.
 */
export const NOMBRES_EFECTO: Record<string, string> = {
  nieve: 'Nieve',
  confeti: 'Confeti',
  corazones: 'Corazones',
  flores: 'Flores',
  corbatas: 'Corbatas',
  halloween: 'Halloween',
  serpentinas: 'Serpentinas',
  destellos: 'Destellos',
  black_friday: 'Black Friday',
};

/** El color de la etiqueta de estado. Lo decide la base, aquí sólo se pinta. */
export const CLASES_VIGENCIA: Record<string, string> = {
  hoy: 'bg-success',
  programada: 'bg-info text-dark',
  vencida: 'bg-secondary',
  apagada: 'bg-dark',
};

export const TEXTOS_VIGENCIA: Record<string, string> = {
  hoy: 'Sale hoy',
  programada: 'Programada',
  vencida: 'Terminada',
  apagada: 'Apagada',
};

// ---------------------------------------------------------------------------
// Formatos para mostrar
// ---------------------------------------------------------------------------

/** 'AAAA-MM-DD' → 'DD/MM' si se repite cada año (el año no significa nada), o 'DD/MM/AAAA'. */
export function fechaDecoracion(valor: string | null | undefined, anual: boolean): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor ?? ''));
  if (!m) {
    return '';
  }
  return anual ? `${m[3]}/${m[2]}` : `${m[3]}/${m[2]}/${m[1]}`;
}

/** «01/12 al 26/12 · cada año» o «20/12/2026 al 22/12/2026». */
export function rangoDecoracion(d: Pick<DecoracionModel, 'desde' | 'hasta' | 'anual'> | null | undefined): string {
  if (!d) {
    return '';
  }
  const rango = `${fechaDecoracion(d.desde, d.anual)} al ${fechaDecoracion(d.hasta, d.anual)}`;
  return d.anual ? `${rango} · cada año` : rango;
}

export function comoApareceDecoracion(segundos: number | null | undefined): string {
  return segundos ? `${segundos} segundos al entrar` : 'Todo el tiempo';
}

export function dondeSaleDecoracion(alcance: AlcanceDecoracion | null | undefined): string {
  return alcance === 'tienda' ? 'Toda la tienda' : 'Sólo el inicio';
}
