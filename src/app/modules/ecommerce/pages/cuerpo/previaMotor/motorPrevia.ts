/**
 * ESTE FICHERO ES UNA COPIA del modelo del motor de la tienda
 * (miEcommerce/.../interfaces/seccionMotorModel.ts), portado por
 * scratchpad/portar-previa2.js. Si cambia allá, hay que volver a pasarlo.
 *
 * Lo único propio es `ProductoPrevia`: la tarjeta de la tienda trae treinta
 * campos y la previa sólo pinta el nombre, el precio y la foto.
 */

/** Lo poco que la previa necesita de un producto. */
export interface ProductoPrevia {
  pro_id: number;
  nombre: string | null;
  precio?: number | null;
  precio_anterior?: number | null;
  imagenes?: string[];
  marca?: string | null;
  [clave: string]: any;
}

type TarjetaProductoApi = ProductoPrevia;

/**
 * LAS SECCIONES DEL MOTOR DE PLANTILLAS (los trece tipos de la etapa 5).
 *
 * Las ocho secciones clásicas llegan con sus campos escritos uno a uno en el
 * json (`segundos`, `forma`, `alto_imagen`…), cada una con su forma. Éstas no:
 * llegan TODAS IGUAL, con un `ajustes` que trae sus campos ya resueltos —lo
 * que se guardó o, si no se tocó, lo de fábrica— y un `elementos` con sus
 * listas.
 *
 * POR QUÉ ASÍ. Entre los trece suman trescientos cinco ajustes. Escribirlos en
 * el json uno a uno serían trescientas líneas en la función pública de la base
 * y otras tantas aquí, y añadir un ajuste tocaría los dos sitios. Con esto, un
 * ajuste nuevo es una fila en el catálogo y una línea en la plantilla HTML del
 * tipo que lo use.
 *
 * LOS VALORES LLEGAN CON SU TIPO: un entero es un número y un sí/no es un
 * booleano, no el texto «28» ni «true». Lo hace `fn_valor_tipado` en la base,
 * porque al otro lado hay un `[style.width.px]` y un `@if`.
 *
 * LO QUE ESTÉ VACÍO LLEGA COMO `null`, y eso quiere decir «el de la tienda»:
 * los colores y las letras de estos tipos nacen sin valor a propósito, para
 * que el tema mande. Por eso aquí todo se pinta con un respaldo
 * (`color || null` en un `[style.color]` deja la variable CSS de siempre).
 */

/** Los ajustes de una sección, ya resueltos y con su tipo. */
export type AjustesSeccion = Record<string, string | number | boolean | null>;

/** Un elemento de una de sus listas (un logo, una tarjeta-imagen, una frase). */
export interface ElementoPublico {
  id: number;
  /** El fichero, ya como dirección completa (la arma el back). */
  imagen: string | null;
  /** Y la de celular, que REEMPLAZA a la de PC cuando la hay. */
  imagen_movil: string | null;
  producto_id: number | null;
  grupo_id: number | null;
  /** Y sus campos, también resueltos: `alt`, `enlace`, `visible`, `frase`… */
  [clave: string]: any;
}

/** Las listas, agrupadas por la clave de su contenido. */
export type ElementosPublicos = Record<string, ElementoPublico[]>;

/** El producto de un «Producto en 360°». */
export interface ProductoDelGiro {
  nombre: string | null;
  precio: number | null;
  marca: string | null;
}

/**
 * LAS TRECE CLAVES, ESCRITAS UNA A UNA.
 *
 * Tentaba poner `clave: string` —total, la base manda—, y eso rompe el
 * `@switch` de la página: con una clave ancha, TypeScript entiende que esta
 * sección podría ser también la de categorías o la de marcas, y dentro de
 * esos `@case` deja de saber qué campos tiene. La página acaba sin poder leer
 * `seccion.categorias` en el caso de las categorías.
 *
 * Así que la lista se repite aquí. Es la misma del `codigo` de
 * `ecommerce.plantillas`, y una clave sembrada en la base que no esté aquí
 * sencillamente no se pinta: la quita el `@if (esDelMotor(...))` del `@default`
 * en vez de reventar.
 */
export type ClaveMotor =
  | 'banner_ancho' | 'banner_texto' | 'banner_productos'
  | 'productos_carrusel' | 'productos_horizontal' | 'afiches_oferta' | 'ofertas_flash'
  | 'cuenta_regresiva' | 'franja_llamado' | 'vitrina_imagenes' | 'producto_360'
  | 'cinta_promocional' | 'cinta_marcas';

export interface SeccionMotor {
  /** El `codigo` de su plantilla: es lo que decide qué se pinta. */
  clave: ClaveMotor;
  ajustes: AjustesSeccion;
  elementos: ElementosPublicos;
  /** Los ajustes de su tarjeta de producto, si pinta tarjetas. */
  tarjeta: AjustesSeccion | null;
  /** Los productos de su grupo, si come de un grupo. */
  grupo_id?: number | null;
  productos?: TarjetaProductoApi[];
  /** Las 36 fotos del giro, si es un 360. */
  producto_id?: number | null;
  giro?: string[];
  producto?: ProductoDelGiro | null;
}

/** Si una sección que llegó es de las del motor. */
export function esDelMotor(seccion: any): seccion is SeccionMotor {
  return !!seccion
      && typeof seccion === 'object'
      && !!seccion.ajustes
      && typeof seccion.ajustes === 'object';
}

/**
 * Un ajuste, con respaldo si llegó vacío.
 *
 * SE USA PARA LOS NÚMEROS Y LOS TEXTOS, no para los colores: un color vacío
 * tiene que llegar como `null` al `[style.color]` para que mande la variable
 * CSS del tema, y poner aquí un hexadecimal de respaldo sería volver a clavar
 * el color de otra empresa.
 */
export function ajuste<T>(s: SeccionMotor, clave: string, respaldo: T): T {
  const v = s?.ajustes?.[clave];
  return (v === null || v === undefined || v === '') ? respaldo : (v as unknown as T);
}

/**
 * Una opción, SIEMPRE COMO TEXTO LLANO.
 *
 * `ajuste()` es genérica y saca el tipo del respaldo, así que con un literal
 * acaba devolviendo el tipo 'izquierda' y compararla con 'derecha' es un error
 * de compilación («no se solapan»). Esta devuelve string y se puede comparar
 * con lo que haga falta.
 */
export function opcion(s: SeccionMotor, clave: string, respaldo: string): string {
  const v = s?.ajustes?.[clave];
  return (typeof v === 'string' && v.trim() !== '') ? v : respaldo;
}

/** Un color: lo que haya, o `null` para que lo ponga el tema. */
export function color(s: SeccionMotor, clave: string): string | null {
  const v = s?.ajustes?.[clave];
  return (typeof v === 'string' && v.trim() !== '') ? v : null;
}

/** Un sí/no. Lo que no sea exactamente `true` es `false`. */
export function bandera(s: SeccionMotor, clave: string): boolean {
  return s?.ajustes?.[clave] === true;
}

/** Los elementos de una de sus listas; vacío si no la tiene. */
export function lista(s: SeccionMotor, clave: string): ElementoPublico[] {
  const l = s?.elementos?.[clave];
  return Array.isArray(l) ? l : [];
}

/**
 * Los de una lista QUE SE VEN.
 *
 * Algunos elementos tienen su propia palanca (`visible`): un logo de la cinta
 * de marcas se puede apagar sin borrarlo, que es lo que hace falta cuando una
 * marca deja de trabajarse un mes y vuelve. Los que no tienen el campo se ven
 * siempre.
 */
export function visibles(s: SeccionMotor, clave: string): ElementoPublico[] {
  return lista(s, clave).filter(e => e['visible'] !== false);
}

/** El primero de una lista (los banners llevan una sola imagen). */
export function uno(s: SeccionMotor, clave: string): ElementoPublico | null {
  return lista(s, clave)[0] ?? null;
}

/**
 * LA LETRA, de la clave que guarda el CRM a la variable CSS de la tienda.
 *
 * Es el mismo juego de letras que usan el encabezado, el pie y el rótulo de
 * las secciones clásicas, y tiene que seguir siéndolo: el CRM ofrece estas
 * ocho y ninguna más.
 */
const LETRAS: Record<string, string> = {
  titulos:    'var(--ae-fuente-titulos)',
  texto:      'var(--ae-fuente-texto)',
  deportiva:  'var(--ae-fuente-deportiva)',
  serif:      'var(--ae-fuente-serif)',
  impacto:    'var(--ae-fuente-impacto)',
  manuscrita: 'var(--ae-fuente-manuscrita)',
  elegante:   'var(--ae-fuente-elegante)',
  gruesa:     'var(--ae-fuente-gruesa)',
};

/** La letra elegida, o `null` para que mande la de la tienda. */
export function letra(s: SeccionMotor, clave: string): string | null {
  const v = s?.ajustes?.[clave];
  return (typeof v === 'string' && LETRAS[v]) ? LETRAS[v] : null;
}

/**
 * EL TEXTO CON FORMATO, de momento llano.
 *
 * El CRM todavía guarda estos campos como una cadena. Cuando tenga su editor
 * de pedazos, lo que llegue será `{texto, marcas}` y esto devolverá el texto;
 * así la tienda ya funciona hoy y no habrá que tocarla entonces.
 */
export function frase(valor: any): string {
  if (valor === null || valor === undefined) { return ''; }
  if (typeof valor === 'string') { return valor.trim(); }
  if (typeof valor === 'object' && typeof valor.texto === 'string') { return valor.texto.trim(); }
  return '';
}

/** Un texto con formato de la propia sección. */
export function texto(s: SeccionMotor, clave: string): string {
  return frase(s?.ajustes?.[clave]);
}
