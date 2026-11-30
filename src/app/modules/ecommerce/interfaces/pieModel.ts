/**
 * EL PIE DE LA TIENDA
 * (ecommerce.pie + pie_columnas + pie_elementos + pie_iconos).
 *
 * HAY VARIOS PIES desde el 29/11/2026, igual que encabezados: cada uno con su
 * nombre y sus fechas, uno marcado como predeterminado, y la tienda pinta el
 * que toque hoy. El predeterminado no se apaga, no se borra y no lleva fechas:
 * es el de reserva del día que no haya ninguna campaña.
 *
 * Y LA COLUMNA YA NO ES «UN TÍTULO Y UNA LISTA DE ENLACES»: lleva ELEMENTOS de
 * cuatro tipos —enlace (con sub-enlaces), párrafo, imagen y franja de iconos—.
 * De ahí que la tabla se llame `pie_elementos` y no `pie_enlaces`.
 *
 * LOS ELEMENTOS LLEGAN PLANOS, con su `padre_id` y su `nivel`, como el menú
 * del encabezado: la pantalla los arma en árbol de una pasada. Que el servidor
 * los mandara anidados obligaría a recorrer tres niveles para encontrar uno.
 */

// ============================================================================
// EL PIE
// ============================================================================

/**
 * En qué estado está algo del pie, decidido POR EL SERVIDOR.
 *
 * No se calcula aquí a propósito: comparar fechas con el reloj del navegador
 * es la manera de que la pantalla diga «se ve» cuando el servidor cree que no.
 */
export type EstadoPie = 'visible' | 'oculto' | 'programado' | 'terminado';

export const TEXTOS_ESTADO: Record<EstadoPie, string> = {
  visible:    'Se ve',
  oculto:     'Oculto',
  programado: 'Programado',
  terminado:  'Terminado',
};

export const CLASES_ESTADO: Record<EstadoPie, string> = {
  visible:    'bg-success',
  oculto:     'bg-secondary',
  programado: 'bg-info text-dark',
  terminado:  'bg-warning text-dark',
};

/** Una fila de la lista de pies. */
export interface PieDeLaLista {
  id: number;
  nombre: string;
  /** '2026-12-01T00:00' o null. Vacías: vale siempre. */
  desde?: string | null;
  hasta?: string | null;
  activo: boolean;
  /** El de reserva. Ni se apaga, ni se borra, ni lleva fechas. */
  principal: boolean;
  estado: EstadoPie;
  /** Si es el que la tienda está pintando AHORA MISMO. */
  manda: boolean;
  columnas: number;
  elementos: number;
  updated_at?: string | null;
  updated_by?: string | null;
}

// ============================================================================
// LA CONFIGURACIÓN
// ============================================================================

/**
 * Un enlace de la sección de redes (la caja de marca del pie).
 *
 * NO ES «UNA RED DE UNA LISTA CERRADA»: el dibujo se elige aparte del nombre,
 * así que caben las que haga falta —Threads, Telegram, un teléfono—.
 */
export interface RedSocial {
  /** El nombre del dibujo en la tienda: 'facebook', 'telefono', 'ubicacion'. */
  icono?: string | null;
  /** Lo que se lee en voz alta sobre un enlace que por pantalla es un dibujo. */
  nombre?: string | null;
  enlace?: string | null;
  activo: boolean;
}

export type FuenteTienda = 'titulos' | 'texto' | 'deportiva'
                         | 'impacto' | 'manuscrita' | 'elegante' | 'gruesa';

/**
 * Cómo se pinta el título de las redes.
 *
 * LOS TRES PUEDEN IR EN NULO, y eso no es «sin estilo»: es «el que la tienda
 * le dé». Lo que no se toca sigue acompañando al diseño cuando el diseño
 * cambie, en vez de quedarse clavado en el valor de hoy.
 */
export interface EstiloTituloRedes {
  /** En píxeles, entre 10 y 60. */
  tamano?: number | null;
  color?: string | null;
  fuente?: FuenteTienda | null;
}

/**
 * LOS COLORES DEL PIE. Todos pueden ir en nulo, que es lo normal: entonces
 * manda el diseño de la tienda. `efecto` es el color del enlace al pasar el
 * ratón por encima.
 */
export interface ColoresPie {
  fondo?: string | null;
  titulo?: string | null;
  texto?: string | null;
  enlace?: string | null;
  efecto?: string | null;
  derechos_fondo?: string | null;
  derechos_texto?: string | null;
}

/** La franja de abajo del todo: «Todos los derechos reservados…». */
export interface BarraInferiorPie {
  /** {anio} lo cambia la tienda por el año que sea. */
  texto?: string | null;
  activo?: boolean;
}

export interface ConfigPie {
  /** El título de la caja de marca, encima de los iconos de las redes. */
  titulo_redes?: string | null;
  titulo_redes_estilo?: EstiloTituloRedes | null;
  /** El texto corto debajo del título, en la caja de marca. */
  descripcion?: string | null;
  redes: RedSocial[];
  barra_inferior?: BarraInferiorPie | null;
  colores?: ColoresPie | null;
  fuente?: FuenteTienda | null;
}

/**
 * Las letras entre las que se puede elegir.
 *
 * SON LAS QUE LA TIENDA CARGA (ver su index.html) y no una lista de nombres:
 * poner aquí «Georgia» sería pedirle al navegador del cliente una letra que
 * nadie le ha mandado, y saldría la que tuviera a mano.
 */
export const FUENTES_TIENDA: { id: FuenteTienda; nombre: string; css: string }[] = [
  { id: 'titulos',    nombre: 'Títulos',         css: "'Poppins', sans-serif" },
  { id: 'texto',      nombre: 'Texto',           css: "'Inter', sans-serif" },
  { id: 'deportiva',  nombre: 'Deportiva',       css: "'Barlow Condensed', sans-serif" },
  { id: 'impacto',    nombre: 'De impacto',      css: "'Bebas Neue', sans-serif" },
  { id: 'manuscrita', nombre: 'Manuscrita',      css: "'Pacifico', cursive" },
  { id: 'elegante',   nombre: 'Serifa elegante', css: "'Playfair Display', Georgia, serif" },
  { id: 'gruesa',     nombre: 'Gruesa',          css: "'Montserrat', sans-serif" },
];

/** Los colores del pie, con su etiqueta. El orden es el de la pantalla. */
export const CAMPOS_COLOR: { campo: keyof ColoresPie; etiqueta: string; ayuda: string }[] = [
  { campo: 'fondo',          etiqueta: 'Fondo del pie',        ayuda: 'Detrás de todas las columnas' },
  { campo: 'titulo',         etiqueta: 'Títulos de columna',   ayuda: 'El encabezado de cada columna' },
  { campo: 'texto',          etiqueta: 'Párrafos',             ayuda: 'Los textos que no son enlaces' },
  { campo: 'enlace',         etiqueta: 'Enlaces',              ayuda: 'Las líneas pinchables' },
  { campo: 'efecto',         etiqueta: 'Enlace al pasar',      ayuda: 'Al pasar el ratón por encima' },
  { campo: 'derechos_fondo', etiqueta: 'Fondo de los derechos', ayuda: 'La franja de abajo del todo' },
  { campo: 'derechos_texto', etiqueta: 'Texto de los derechos', ayuda: 'La línea de «derechos reservados»' },
];

/** El de la tienda, para que el cuentagotas no arranque en negro. */
export const COLORES_SUGERIDOS = ['#e31b23', '#b3141b', '#ffffff', '#1d1d1f', '#f8f9fa', '#ffd23f'];

// ============================================================================
// LAS COLUMNAS
// ============================================================================

/**
 * En qué franja del pie sale una columna.
 *
 * «arriba» son las de siempre; «abajo» las de la franja de debajo, donde hasta
 * el 08/11/2026 había dos galerías de medios de pago escritas en el código de
 * la tienda. Es la misma columna: lo único que cambia es dónde sale.
 */
export type ZonaPie = 'arriba' | 'abajo';

/** Cuánto ocupa en la fila. Lo reparte la tienda con `grid`. */
export type AnchoColumna = 'angosta' | 'normal' | 'ancha';

export const ANCHOS_COLUMNA: { id: AnchoColumna; nombre: string; fr: number }[] = [
  { id: 'angosta', nombre: 'Angosta', fr: 0.75 },
  { id: 'normal',  nombre: 'Normal',  fr: 1 },
  { id: 'ancha',   nombre: 'Ancha',   fr: 1.5 },
];

/**
 * LA IMAGEN DE UNA COLUMNA, la que se pone en vez de la lista de elementos.
 *
 * Con fichero, la tienda enseña la imagen y NO los elementos; sin él, la lista
 * de siempre. Los elementos no se borran: quitar la imagen los devuelve, así
 * que probar no cuesta nada.
 */
export interface ImagenColumnaPie {
  /** El nombre del fichero en la base; null si no hay ninguna. */
  archivo: string | null;
  /** La dirección para verla, armada por el servidor. */
  url?: string | null;
  alt: string | null;
  enlace: string | null;
  /** No se escribe a mano: lo decide el servidor por la dirección. */
  nueva_pestana: boolean;
}

export interface ColumnaPieModel {
  id: number;
  titulo: string;
  orden: number;
  activo: boolean;
  zona: ZonaPie;
  ancho: AnchoColumna;
  imagen: ImagenColumnaPie;
  /** Planos, con su padre_id. El árbol lo arma la pantalla. */
  elementos: ElementoPieModel[];
}

// ============================================================================
// LOS ELEMENTOS
// ============================================================================

export type TipoElemento = 'enlace' | 'parrafo' | 'imagen' | 'iconos';

export const TIPOS_ELEMENTO: {
  id: TipoElemento; nombre: string; icono: string; ayuda: string;
}[] = [
  { id: 'enlace',  nombre: 'Enlace',  icono: 'fa-solid fa-link',
    ayuda: 'Una línea que lleva a una página, un documento, un correo o un teléfono. Puede tener sub-enlaces.' },
  { id: 'parrafo', nombre: 'Párrafo', icono: 'fa-solid fa-paragraph',
    ayuda: 'Un texto corto, como la descripción de la marca. Hasta 500 caracteres.' },
  { id: 'imagen',  nombre: 'Imagen',  icono: 'fa-solid fa-image',
    ayuda: 'Una imagen suelta, como un sello o un logo. Puede llevar a un enlace.' },
  { id: 'iconos',  nombre: 'Franja de iconos', icono: 'fa-solid fa-icons',
    ayuda: 'Una fila de redes sociales, o de logos de bancos y tarjetas.' },
];

export function tipoElemento(id: TipoElemento | string | null | undefined) {
  return TIPOS_ELEMENTO.find(t => t.id === id) ?? TIPOS_ELEMENTO[0];
}

/** De qué es la franja: dibujos que la tienda ya tiene, o ficheros subidos. */
export type TipoIconos = 'redes' | 'logos';

export const TIPOS_ICONOS: { id: TipoIconos; nombre: string; ayuda: string }[] = [
  { id: 'redes', nombre: 'Redes sociales',
    ayuda: 'Dibujos que la tienda ya trae: se elige el nombre («facebook») y no hace falta subir nada.' },
  { id: 'logos', nombre: 'Logos',
    ayuda: 'Imágenes subidas: bancos, tarjetas, sellos de garantía.' },
];

export type FormaIcono = 'circulo' | 'cuadrado' | 'sin_fondo';

export const FORMAS_ICONO: { id: FormaIcono; nombre: string }[] = [
  { id: 'circulo',   nombre: 'Círculo con borde' },
  { id: 'cuadrado',  nombre: 'Cuadrado con borde' },
  { id: 'sin_fondo', nombre: 'Sin fondo' },
];

/** Un icono de una franja. */
export interface IconoPieModel {
  id: number;
  /** De redes: el nombre del dibujo. */
  red?: string | null;
  /** De logos: el fichero. */
  imagen?: string | null;
  imagen_url?: string | null;
  imagen_alt?: string | null;
  enlace?: string | null;
  nueva_pestana: boolean;
  orden: number;
  activo: boolean;
}

export interface ElementoPieModel {
  id: number;
  tipo: TipoElemento;
  /** Nulo en los de la franja de derechos. */
  columna_id: number | null;
  padre_id: number | null;
  orden: number;
  activo: boolean;
  /** 0 es primer nivel. */
  nivel: number;
  estado: EstadoPie;

  texto: string;
  enlace?: string | null;
  icono?: string | null;
  nueva_pestana: boolean;
  /**
   * Lleva a una página informativa que no se puede ver: apagada, en la
   * papelera o que ya no existe. Lo calcula el servidor al leer.
   */
  pagina_oculta?: boolean;

  desde?: string | null;
  hasta?: string | null;

  negrita: boolean;
  cursiva: boolean;
  mayusculas: boolean;
  tamano?: number | null;
  color?: string | null;
  color_icono?: string | null;

  imagen?: string | null;
  imagen_url?: string | null;
  imagen_alt?: string | null;
  ancho?: number | null;

  iconos_tipo?: TipoIconos | null;
  forma?: FormaIcono | null;
  alto?: number | null;
  color_fondo_icono?: string | null;
  color_contorno?: string | null;

  iconos: IconoPieModel[];

  /** Cuántos cuelgan de él. Lo cuenta el servidor. */
  hijos: number;
}

/** Un elemento con los suyos dentro, para pintar y para la vista previa. */
export interface ElementoEnArbol extends ElementoPieModel {
  arbol: ElementoEnArbol[];
}

// ============================================================================
// EL PIE ENTERO
// ============================================================================

export interface PieModel {
  id: number;
  nombre: string;
  desde?: string | null;
  hasta?: string | null;
  activo: boolean;
  principal: boolean;
  estado: EstadoPie;
  manda: boolean;
  config: ConfigPie;
  columnas: ColumnaPieModel[];
  /** Los enlaces de la franja de abajo del todo. */
  derechos: ElementoPieModel[];
  updated_at?: string | null;
  updated_by?: string | null;
}

/** Una fila de la papelera: columnas, elementos e iconos en el mismo cesto. */
export interface FilaPapeleraPie {
  tipo: 'columna' | 'elemento' | 'icono';
  id: number;
  texto: string;
  detalle?: string | null;
  /** En los elementos: de qué tipo era. */
  elemento_tipo?: TipoElemento | null;
  columna_id?: number | null;
  elemento_id?: number | null;
  deleted_at: string;
  deleted_by?: string | null;
}

// ============================================================================
// AYUDANTES
// ============================================================================

/**
 * Los elementos planos a árbol, en su orden.
 *
 * El servidor los manda ya ordenados por su camino (padre antes que hijo), así
 * que basta con una pasada por nivel.
 */
export function arbolDeElementos(
  elementos: ElementoPieModel[] | null | undefined,
  padre: number | null = null,
): ElementoEnArbol[] {
  return (elementos ?? [])
    .filter(e => (e.padre_id ?? null) === padre)
    .sort((a, b) => a.orden - b.orden || a.id - b.id)
    .map(e => ({ ...e, arbol: arbolDeElementos(elementos, e.id) }));
}

/** Lo que se lee en la fila de un elemento, debajo de su nombre. */
export function detalleElemento(e: ElementoPieModel): string {
  switch (e.tipo) {
    case 'enlace':
      if (e.pagina_oculta) { return 'Lleva a una página que no se ve'; }
      return e.enlace || (e.hijos ? 'Sólo abre sus sub-enlaces' : 'Sin dirección: no se pinta');
    case 'parrafo':
      return `${(e.texto ?? '').length} caracteres`;
    case 'imagen':
      return e.imagen ? (e.imagen_alt || 'Sin texto alternativo') : 'Sin imagen: no se pinta';
    case 'iconos': {
      const n = (e.iconos ?? []).filter(i => i.activo).length;
      const que = e.iconos_tipo === 'logos' ? 'logo' : 'red';
      return n === 0 ? 'Sin iconos: no se pinta' : `${n} ${que}${n === 1 ? '' : 's'}`;
    }
    default:
      return '';
  }
}

/**
 * Entre qué fechas se ve, en una línea.
 *
 * SE PARTE EL TEXTO, no se hace `new Date`: lo que llega es '2026-12-01T00:00'
 * en la hora de Ecuador, y pasarlo por Date lo movería al huso del navegador
 * —la fecha de una campaña puede cambiar de día por eso—.
 */
export function rangoDeFechas(desde?: string | null, hasta?: string | null): string {
  const bonita = (f: string): string => {
    const [fecha, hora] = f.split('T');
    const [a, m, d] = (fecha ?? '').split('-');
    if (!a || !m || !d) { return f; }
    return `${d}/${m}/${a}` + (hora ? ` ${hora.slice(0, 5)}` : '');
  };

  if (!desde && !hasta) { return 'Siempre'; }
  if (desde && hasta)   { return `${bonita(desde)} — ${bonita(hasta)}`; }
  return desde ? `Desde ${bonita(desde)}` : `Hasta ${bonita(hasta!)}`;
}

/** Los topes que comprueba el servidor, para avisar antes de intentarlo. */
export const TOPES = {
  columnas: 6,
  elementos: 15,
  subenlaces: 10,
  niveles: 3,
  derechos: 5,
  iconos: 12,
};
