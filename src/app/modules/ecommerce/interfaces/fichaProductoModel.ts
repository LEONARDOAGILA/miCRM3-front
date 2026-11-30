/**
 * EL DISEÑO DE LA FICHA DEL PRODUCTO
 * (ecommerce.detalle_producto + _bloques + _cintas).
 *
 * Hasta el 29/11/2026 la ficha era fija: el orden de la columna de compra,
 * los colores y los botones estaban escritos en el código de la tienda.
 *
 * HAY VARIOS DISEÑOS, como los encabezados y los pies: con fechas, con uno
 * predeterminado, y la tienda pinta el que toque hoy.
 *
 * UN DISEÑO SON SEIS BLOQUES Y SUS CINTAS. Los seis bloques son SIEMPRE los
 * mismos —no se crean ni se borran—: lo que se edita es su orden, si se ven y
 * su pinta. Las cintas sí se crean y se borran.
 */

import { EstadoPie, FuenteTienda, FUENTES_TIENDA } from './pieModel';

// Las comparte con el pie a propósito: «oculto / programado / terminado /
// visible» significan lo mismo en las dos pantallas, y las letras que la
// tienda carga son las mismas.
export { FUENTES_TIENDA };
export type { EstadoPie, FuenteTienda };

// ============================================================================
// EL DISEÑO
// ============================================================================

export interface DisenoDeLaLista {
  id: number;
  nombre: string;
  desde?: string | null;
  hasta?: string | null;
  activo: boolean;
  principal: boolean;
  estado: EstadoPie;
  /** Si es el que la tienda está pintando AHORA MISMO. */
  manda: boolean;
  /** Cuántos bloques están escondidos. */
  ocultos: number;
  cintas: number;
  updated_at?: string | null;
  updated_by?: string | null;
}

// ============================================================================
// LOS BLOQUES
// ============================================================================

export type TipoBloque = 'referencia' | 'titulo' | 'forma_pago' | 'precio' | 'cintas' | 'botones';

export interface BloqueFicha {
  id: number;
  tipo: TipoBloque;
  orden: number;
  visible: boolean;

  color?: string | null;
  color_secundario?: string | null;
  tamano?: number | null;
  mayusculas?: boolean | null;
  tachado_visible?: boolean | null;

  redondeo?: number | null;
  disposicion?: 'lado' | 'debajo' | null;
  principal_texto?: string | null;
  principal_borde?: string | null;
  principal_hover_fondo?: string | null;
  principal_hover_texto?: string | null;
  principal_hover_borde?: string | null;
  secundario_fondo?: string | null;
  secundario_borde?: string | null;
  secundario_hover_fondo?: string | null;
  secundario_hover_texto?: string | null;
  secundario_hover_borde?: string | null;
}

/** Un campo de color de un bloque, con su rótulo. */
export interface CampoDeColor {
  campo: keyof BloqueFicha;
  etiqueta: string;
  /** El subtítulo que lo agrupa con los de al lado. */
  grupo?: string;
}

/**
 * QUÉ SE EDITA DE CADA BLOQUE.
 *
 * Es lo mismo que valida `fn_detalle_bloques_guardar`, escrito aquí para la
 * pantalla: los topes de los números son los suyos, y un campo que no esté en
 * esta lista no se le enseña a nadie.
 */
export interface DefinicionBloque {
  nombre: string;
  icono: string;
  ayuda: string;
  colores: CampoDeColor[];
  /** Los números, con sus topes. */
  numeros?: { campo: keyof BloqueFicha; etiqueta: string; minimo: number; maximo: number }[];
  /** Las casillas de Sí/No. */
  casillas?: { campo: keyof BloqueFicha; etiqueta: string; ayuda?: string }[];
  /** Si se puede esconder. El precio y los botones, no. */
  seEsconde: boolean;
}

export const BLOQUES: Record<TipoBloque, DefinicionBloque> = {
  referencia: {
    nombre: 'Referencia y marca',
    icono: 'fa-solid fa-barcode',
    ayuda: 'El código del producto y su marca (si la marca tiene logo, sale el logo).',
    colores: [
      { campo: 'color', etiqueta: 'Color del código' },
      { campo: 'color_secundario', etiqueta: 'Color de la marca' },
    ],
    seEsconde: true,
  },
  titulo: {
    nombre: 'Nombre del producto',
    icono: 'fa-solid fa-heading',
    ayuda: 'En tablet y celular se achica en la misma proporción.',
    colores: [{ campo: 'color', etiqueta: 'Color' }],
    numeros: [{ campo: 'tamano', etiqueta: 'Tamaño (px)', minimo: 18, maximo: 48 }],
    casillas: [{ campo: 'mayusculas', etiqueta: 'Todo en mayúsculas' }],
    seEsconde: true,
  },
  forma_pago: {
    nombre: 'Forma de pago',
    icono: 'fa-solid fa-credit-card',
    ayuda: 'La cuota del crédito directo. Sólo sale en los productos que la tienen guardada.',
    colores: [
      { campo: 'color', etiqueta: 'Color del texto' },
      { campo: 'color_secundario', etiqueta: 'Color del importe' },
    ],
    seEsconde: true,
  },
  precio: {
    nombre: 'Precio',
    icono: 'fa-solid fa-dollar-sign',
    ayuda: 'El importe que se enseña, y debajo el de antes tachado.',
    colores: [
      { campo: 'color', etiqueta: 'Color' },
      { campo: 'color_secundario', etiqueta: 'Color del tachado' },
    ],
    numeros: [{ campo: 'tamano', etiqueta: 'Tamaño (px)', minimo: 24, maximo: 60 }],
    casillas: [{
      campo: 'tachado_visible', etiqueta: 'Enseñar el precio de antes',
      ayuda: 'Sólo sale cuando el producto está en oferta.',
    }],
    seEsconde: false,
  },
  cintas: {
    nombre: 'Cintas',
    icono: 'fa-solid fa-ribbon',
    ayuda: 'Aquí van las cintas de este diseño, una debajo de otra. Se editan en la pestaña Cintas.',
    colores: [],
    seEsconde: true,
  },
  botones: {
    nombre: 'Botones de compra',
    icono: 'fa-solid fa-cart-shopping',
    ayuda: '«Añadir al carrito» y «Comprar ahora». También en la barra fija del celular.',
    colores: [
      { grupo: 'Añadir al carrito', campo: 'color', etiqueta: 'Fondo' },
      { grupo: 'Añadir al carrito', campo: 'principal_texto', etiqueta: 'Texto' },
      { grupo: 'Añadir al carrito', campo: 'principal_borde', etiqueta: 'Borde' },
      { grupo: 'Añadir al carrito · al pasar el ratón', campo: 'principal_hover_fondo', etiqueta: 'Fondo' },
      { grupo: 'Añadir al carrito · al pasar el ratón', campo: 'principal_hover_texto', etiqueta: 'Texto' },
      { grupo: 'Añadir al carrito · al pasar el ratón', campo: 'principal_hover_borde', etiqueta: 'Borde' },
      { grupo: 'Comprar ahora', campo: 'secundario_fondo', etiqueta: 'Fondo' },
      { grupo: 'Comprar ahora', campo: 'color_secundario', etiqueta: 'Texto' },
      { grupo: 'Comprar ahora', campo: 'secundario_borde', etiqueta: 'Borde' },
      { grupo: 'Comprar ahora · al pasar el ratón', campo: 'secundario_hover_fondo', etiqueta: 'Fondo' },
      { grupo: 'Comprar ahora · al pasar el ratón', campo: 'secundario_hover_texto', etiqueta: 'Texto' },
      { grupo: 'Comprar ahora · al pasar el ratón', campo: 'secundario_hover_borde', etiqueta: 'Borde' },
    ],
    numeros: [{ campo: 'redondeo', etiqueta: 'Esquinas (px)', minimo: 0, maximo: 24 }],
    seEsconde: false,
  },
};

export function definicionDe(tipo: TipoBloque | string): DefinicionBloque {
  return BLOQUES[tipo as TipoBloque] ?? BLOQUES.referencia;
}

/** Dónde van los botones. */
export const DISPOSICIONES: { id: 'lado' | 'debajo'; nombre: string }[] = [
  { id: 'lado',   nombre: 'Uno al lado del otro' },
  { id: 'debajo', nombre: 'Uno debajo del otro' },
];

// ============================================================================
// LAS CINTAS
// ============================================================================

export interface TrozoFrase {
  texto: string;
  negrita: boolean;
}

export interface IconoDeCinta {
  /** Un dibujo que la tienda ya trae. */
  icono?: string | null;
  color?: string | null;
  /** O un logo subido: el nombre del fichero. */
  imagen?: string | null;
  /** La dirección para verlo, armada por el servidor. */
  imagen_url?: string | null;
}

export type PiezaCinta =
  | { tipo: 'frase'; trozos: TrozoFrase[]; tamano: number; color?: string | null }
  | { tipo: 'iconos'; iconos: IconoDeCinta[]; alto: number };

export interface CintaFicha {
  id: number;
  orden: number;
  visible: boolean;
  movimiento: boolean;
  velocidad?: number | null;
  fondo?: string | null;
  borde_color?: string | null;
  borde_grosor?: number | null;
  relleno?: number | null;
  fuente?: FuenteTienda | null;
  /** Una o dos filas de piezas. */
  filas: PiezaCinta[][];
}

/** Lo que la base deja hacer. Se dice aquí para avisar antes de intentarlo. */
export const TOPES_FICHA = {
  cintas: 10,
  filas: 2,
  piezas: 10,
  iconos: 8,
};

/** El resumen de una cinta, para su fila en la lista. */
export function resumenCinta(c: CintaFicha): string {
  const piezas = (c.filas ?? []).flat();
  const frases = piezas.filter(p => p.tipo === 'frase').length;
  const grupos = piezas.filter(p => p.tipo === 'iconos').length;

  const partes: string[] = [];
  if (frases) { partes.push(frases === 1 ? '1 frase' : `${frases} frases`); }
  if (grupos) { partes.push(grupos === 1 ? '1 grupo de iconos' : `${grupos} grupos de iconos`); }
  if (!partes.length) { return 'Vacía: no se pinta'; }

  return partes.join(' · ') + (c.movimiento ? ' · desfila' : '');
}

/** Lo que se lee de una cinta, para reconocerla de un vistazo. */
export function textoDeCinta(c: CintaFicha): string {
  const texto = (c.filas ?? []).flat()
    .filter((p): p is Extract<PiezaCinta, { tipo: 'frase' }> => p.tipo === 'frase')
    .flatMap(p => p.trozos.map(t => t.texto))
    .join(' ')
    .trim();

  return texto || 'Cinta sin texto';
}

// ============================================================================
// EL DISEÑO ENTERO
// ============================================================================

export interface DisenoFicha {
  id: number;
  nombre: string;
  desde?: string | null;
  hasta?: string | null;
  activo: boolean;
  principal: boolean;
  estado: EstadoPie;
  manda: boolean;
  bloques: BloqueFicha[];
  cintas: CintaFicha[];
  updated_at?: string | null;
  updated_by?: string | null;
}

/** Una fila de la papelera de cintas. */
export interface FilaPapeleraCinta {
  id: number;
  texto: string;
  deleted_at: string;
  deleted_by?: string | null;
}
