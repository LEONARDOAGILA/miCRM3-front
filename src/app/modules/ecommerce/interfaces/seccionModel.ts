/**
 * LAS SECCIONES DE UNA PÁGINA, SEGÚN EL MOTOR DE PLANTILLAS.
 *
 * Una página —un «cuerpo»— es una pila de secciones, y cada sección es una
 * PLANTILLA del catálogo con sus valores. La plantilla dice qué ajustes tiene
 * ese tipo de sección, de qué tipo es cada uno, entre qué límites se mueve y
 * qué vale cuando nadie lo ha tocado.
 *
 * ESTA PANTALLA NO SABE QUÉ AJUSTES EXISTEN, y es el cambio de fondo frente a
 * lo de antes: los campos se dibujan recorriendo `plantilla.campos`, así que
 * añadir un ajuste —o un tipo de sección entero— es una fila en la base y no
 * una línea de código aquí.
 *
 * SE GUARDA SÓLO LO CAMBIADO. Un campo vacío no se manda: lo que falta lo pone
 * el `defecto` de la plantilla. Por eso `valores` suele tener dos o tres claves
 * y no las veinte del catálogo.
 *
 * LAS LISTAS DE OPCIONES SIGUEN SIENDO DE AQUÍ. La base guarda la clave
 * (`normal`, `circulo`, `amplia`); lo que se lee —«Amplia», su pista, su CSS,
 * su escala en píxeles— es cosa de la pantalla y de la tienda, y vive en
 * `inicioModel`. El diccionario de abajo las une: la base manda los valores, la
 * pantalla cómo se leen.
 */
import {
  TAMANOS_ROTULO, ALTOS_SECCION, ALTOS_IMAGEN_BANNER, VISTAS_BANNER,
  DISPOSICIONES, FORMAS_FICHA, SOMBRAS_TARJETA,
} from './inicioModel';

// ---------------------------------------------------------------------------
// EL CATÁLOGO
// ---------------------------------------------------------------------------

/** En qué pestaña del panel se contesta ese campo. */
export type PestanaCampo = 'contenido' | 'texto' | 'diseno' | 'cuando' | 'tarjeta';

/** De qué tipo es un ajuste, que es lo que decide con qué se edita. */
export type TipoCampo = 'texto' | 'texto_formato' | 'entero' | 'color' | 'booleano'
                      | 'fuente' | 'enlace' | 'opcion' | 'fecha_hora' | 'iconos'
                      | 'imagen' | 'galeria' | 'grupo';

/** Un ajuste de una plantilla, tal como lo describe `ecommerce.plantilla_campos`. */
export interface CampoPlantilla {
  id: number;
  clave: string;
  etiqueta: string;
  ayuda: string | null;
  tipo: TipoCampo;
  minimo: number | null;
  maximo: number | null;
  largo_maximo: number | null;
  /** Vacío = el tipo manda (la lista de la pantalla, o texto libre). */
  opciones: string[];
  /** Lo que vale si nadie lo toca. Siempre texto: lo convierte quien lo usa. */
  defecto: string | null;
  obligatorio: boolean;
  pestana: PestanaCampo;
  fondo_seccion: boolean;
  contenido_id: number | null;
  pieza: string | null;
  orden: number;
}

/** De dónde saca una plantilla lo que enseña. */
export type FuentePlantilla = 'galeria' | 'grupo' | 'categorias' | 'marcas' | 'catalogo'
                            | 'producto360' | 'propio';

/** De qué está hecha una lista de contenido. */
export type TipoContenido = 'imagen' | 'grupo' | 'producto' | 'pieza';

/**
 * UNA LISTA QUE LLEVA LA SECCIÓN POR DENTRO.
 *
 * Las imágenes de un banner, las tarjetas de una vitrina, los logos de una
 * cinta, las frases de una cinta promocional. Cada una dice cuántas admite,
 * cuánto pueden pesar y de qué tamaño se recomiendan; y `campos` son los
 * ajustes que lleva CADA elemento (su texto alternativo, su enlace…).
 *
 * NO ES UNA GALERÍA NI UN GRUPO DE PRODUCTOS: aquéllos son pantallas con vida
 * propia que la sección APUNTA, y aquí la sección es dueña de lo que hay.
 */
export interface ContenidoPlantilla {
  id: number;
  clave: string;
  etiqueta: string;
  ayuda: string | null;
  tipo: TipoContenido;
  minimo: number;
  maximo: number | null;
  /** Si además de la de PC admite una de celular que la reemplaza. */
  acepta_movil: boolean;
  peso_maximo_kb: number | null;
  /** Medidas EXACTAS que exige (la cinta de marcas: 125 × 70). */
  imagen_ancho: number | null;
  imagen_alto: number | null;
  /** O las recomendadas, que es lo normal. */
  recomendado_ancho: number | null;
  recomendado_alto: number | null;
  recomendado_movil_ancho: number | null;
  recomendado_movil_alto: number | null;
  en_tarjetas: boolean;
  orden: number;
  campos: CampoPlantilla[];
}

/** Un elemento de una de esas listas, ya en una sección. */
export interface ElementoSeccion {
  id: number;
  contenido_id: number;
  /** La clave de su lista («logos», «tarjetas», «piezas»). */
  contenido: string;
  orden: number;
  imagen: string | null;
  imagen_url?: string | null;
  imagen_movil: string | null;
  imagen_movil_url?: string | null;
  grupo_id: number | null;
  producto_id: number | null;
  /** Sólo lo cambiado, igual que en la sección: lo demás lo pone el defecto. */
  valores: Record<string, any>;
}

export interface PlantillaModel {
  id: number;
  /** ES LA CLAVE QUE RECIBE LA TIENDA: su `@switch` va por esto. */
  codigo: string;
  nombre: string;
  descripcion: string | null;
  alcance: 'seccion' | 'tarjeta';
  fuente: FuentePlantilla;
  icono: string | null;
  orden: number;
  activo: boolean;
  /** La plantilla de su tarjeta de producto, si pinta tarjetas. */
  tarjeta: PlantillaModel | null;
  campos: CampoPlantilla[];
  /** Las listas que lleva por dentro: los logos de una cinta, las tarjetas de una vitrina. */
  contenidos: ContenidoPlantilla[];
  /**
   * Si esta sección viaja a la tienda con TODOS sus ajustes resueltos de una
   * vez. Los trece tipos de la etapa 5 sí; las ocho clásicas, no (las arma
   * `fn_cuerpo_publico` campo por campo). Aquí sirve para saber si la vista
   * previa tiene que leer `ajustes` o los campos sueltos.
   */
  ajustes_resueltos?: boolean;
}

/** Una entrada del catálogo, para el botón de añadir sección. */
export interface PlantillaDelCatalogo {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  fuente: FuentePlantilla;
  icono: string | null;
}

// ---------------------------------------------------------------------------
// LAS SECCIONES
// ---------------------------------------------------------------------------

/** Una fila del árbol: lo justo para pintarla, sin sus valores. */
export interface SeccionModel {
  id: number;
  cuerpo_id: number;
  plantilla_id: number;
  /** El código de su plantilla: es la clave que recibe la tienda. */
  codigo: string;
  /** El nombre de la plantilla («Banner», «Marcas»). */
  plantilla: string;
  icono: string | null;
  fuente: FuentePlantilla;
  con_tarjeta: boolean;
  /** Su nombre AQUÍ DENTRO, para reconocerla en el árbol. */
  nombre: string;
  /**
   * Y cómo se llama EN LA TIENDA: lo que lee el cliente encima de ella.
   *
   * Llega ya resuelto con el defecto de su plantilla, y null cuando ni se
   * escribió ni la plantilla pone ninguno.
   */
  titulo: string | null;
  /** El aire que deja, también resuelto. Lo dibuja el modelado a escala. */
  alto: string | null;
  orden: number;
  visible: boolean;
  /** Si hoy está dentro de sus fechas. */
  vigente: boolean;
  desde: string | null;
  hasta: string | null;
  galeria_id: number | null;
  galeria_clave: string | null;
  grupo_id: number | null;
  grupo: string | null;
  /** Lo que hay dentro de su fuente; null = su fuente no es una lista contable. */
  cuantas: number | null;
}

/** El cuerpo tal como lo devuelve el árbol. */
export interface CuerpoDelArbol {
  id: number;
  nombre: string;
  ruta: string;
  principal: boolean;
  activo: boolean;
  fijo: boolean;
  categoria_id: number | null;
  marca_id: number | null;
  catalogo: boolean;
}

/** Lo que devuelve `allSecciones`. */
export interface ArbolDeSecciones {
  cuerpo: CuerpoDelArbol;
  secciones: SeccionModel[];
  plantillas: PlantillaDelCatalogo[];
}

/** La sección entera, para el editor. */
export interface SeccionGuardada {
  id: number;
  cuerpo_id: number;
  cuerpo: string;
  plantilla_id: number;
  nombre: string;
  orden: number;
  visible: boolean;
  vigente: boolean;
  galeria_id: number | null;
  galeria_clave: string | null;
  grupo_id: number | null;
  grupo: string | null;
  /** El producto de un «Producto en 360°», con su nombre para enseñarlo. */
  producto_id: number | null;
  producto: string | null;
  valores: Record<string, any>;
  valores_tarjeta: Record<string, any>;
  desde: string | null;
  hasta: string | null;
  created_at: string | null;
  created_by: string | null;
  updated_at: string | null;
  updated_by: string | null;
}

/** Lo que devuelve `getSeccion`: la sección, SU PLANTILLA y lo que lleva dentro. */
export interface FichaDeSeccion {
  seccion: SeccionGuardada;
  plantilla: PlantillaModel;
  /**
   * Los elementos de sus listas, todos juntos y en orden.
   *
   * VIENEN EN EL MISMO VIAJE porque la pantalla no puede pintar la sección sin
   * ellos: pedirlos aparte sería enseñarla a medias durante un parpadeo y dos
   * sitios donde puede fallar la carga en vez de uno.
   */
  elementos: ElementoSeccion[];
}

/** Una fila de la papelera de secciones. */
export interface SeccionEnPapelera {
  id: number;
  cuerpo_id: number;
  cuerpo: string;
  cuerpo_en_papelera: boolean;
  plantilla: string;
  icono: string | null;
  codigo: string;
  nombre: string;
  galeria_id: number | null;
  grupo: string | null;
  deleted_at: string | null;
  deleted_by: string | null;
}

// ---------------------------------------------------------------------------
// CÓMO SE LEE CADA OPCIÓN
// ---------------------------------------------------------------------------
/**
 * Las claves que guarda la base, con el texto y la pista de la pantalla.
 *
 * LA BASE MANDA QUÉ VALORES SE ADMITEN (está en `plantilla_campos.opciones`) y
 * esto sólo dice cómo se leen. Si la base trae una opción que no está aquí, se
 * enseña su clave tal cual: fea pero funcionando, que es mejor que un hueco.
 *
 * VA POR LA CLAVE DEL CAMPO Y NO POR SU TIPO: dos campos de tipo `opcion`
 * —el alto de la sección y la forma de las categorías— no comparten lista.
 */
export interface OpcionDeCampo {
  valor: string;
  texto: string;
  pista?: string;
}

export const OPCIONES_DE_CAMPO: Record<string, OpcionDeCampo[]> = {
  rotulo_tamano: TAMANOS_ROTULO.map(t => ({ valor: t.valor, texto: t.texto })),
  alto:          ALTOS_SECCION.map(a => ({ valor: a.valor, texto: a.texto })),
  alto_imagen:   ALTOS_IMAGEN_BANNER.map(a => ({
                   valor: a.valor,
                   texto: a.px ? a.texto + ' — ' + a.px + ' px' : a.texto,
                   pista: a.pista,
                 })),
  vista:         VISTAS_BANNER.map(v => ({ valor: v.valor, texto: v.texto, pista: v.ayuda })),
  disposicion:   DISPOSICIONES.map(d => ({ valor: d.valor, texto: d.texto, pista: d.ayuda })),
  forma:         FORMAS_FICHA.map(f => ({ valor: f.valor, texto: f.texto, pista: f.ayuda })),
  tarjeta_sombra: SOMBRAS_TARJETA.map(s => ({ valor: s.valor, texto: s.texto, pista: s.pista })),
  alcance: [
    { valor: 'tienda', texto: 'Lo de toda la tienda' },
    { valor: 'cuerpo', texto: 'Lo de esta página' },
  ],
};

/** Cómo se lee esa opción de ese campo; su clave tal cual si no está en el diccionario. */
export function textoDeOpcion(clave: string, valor: string | null | undefined): string {
  const v = (valor ?? '').toString();
  return OPCIONES_DE_CAMPO[clave]?.find(o => o.valor === v)?.texto || v;
}

/**
 * Las opciones de un campo, en el orden en que se enseñan.
 *
 * LAS DE LA BASE MANDAN, y el diccionario sólo las viste: así una opción que se
 * quite del catálogo desaparece de la pantalla sin tocar nada, y una que se
 * añada sale enseguida (con su clave por texto hasta que se le ponga nombre
 * aquí).
 */
export function opcionesDe(campo: CampoPlantilla): OpcionDeCampo[] {
  const diccionario = OPCIONES_DE_CAMPO[campo.clave] ?? [];
  const admitidas = campo.opciones ?? [];
  if (!admitidas.length) { return diccionario; }
  return admitidas.map(v => diccionario.find(o => o.valor === v) ?? { valor: v, texto: v });
}

// ---------------------------------------------------------------------------
// LOS VALORES
// ---------------------------------------------------------------------------

/**
 * Lo que vale un campo: lo guardado o, si no se tocó, el de fábrica.
 *
 * Es la misma regla que `ecommerce.fn_campo_valor` en la base, y tiene que
 * seguir siendo la misma: si la pantalla y la tienda resolvieran el vacío de
 * distinta manera, la vista previa mentiría.
 */
export function valorDe(plantilla: PlantillaModel | null,
                        valores: Record<string, any> | null | undefined,
                        clave: string): any {
  const v = valores?.[clave];
  if (v !== null && v !== undefined && v !== '') { return v; }
  return campoDe(plantilla, clave)?.defecto ?? null;
}

/** El campo de la plantilla con esa clave, o null si este tipo no lo tiene. */
export function campoDe(plantilla: PlantillaModel | null, clave: string): CampoPlantilla | null {
  return plantilla?.campos?.find(c => c.clave === clave && c.contenido_id === null) ?? null;
}

/** Si este tipo de sección tiene ese ajuste. */
export function tieneCampo(plantilla: PlantillaModel | null, clave: string): boolean {
  return campoDe(plantilla, clave) !== null;
}

/** Los campos de una pestaña, en su orden. */
export function camposDe(plantilla: PlantillaModel | null,
                         pestana: PestanaCampo): CampoPlantilla[] {
  return (plantilla?.campos ?? [])
    .filter(c => c.contenido_id === null && c.pestana === pestana)
    .sort((a, b) => a.orden - b.orden || a.id - b.id);
}

/** Y los de la tarjeta, que son de OTRA plantilla. */
export function camposDeLaTarjeta(plantilla: PlantillaModel | null): CampoPlantilla[] {
  return (plantilla?.tarjeta?.campos ?? [])
    .filter(c => c.contenido_id === null)
    .sort((a, b) => a.orden - b.orden || a.id - b.id);
}

/**
 * Sólo lo que tiene valor.
 *
 * Lo vacío no se guarda: así la sección sigue al `defecto` de la plantilla y
 * cambiarlo en el catálogo se nota en todas las que no lo tocaron, que es lo
 * que se quería ganar con el motor.
 *
 * EL BOOLEANO ES LA EXCEPCIÓN: un `false` es una decisión, no una ausencia.
 */
/**
 * Lo que se manda a guardar: sólo lo que NO es el valor de fábrica.
 *
 * Los desplegables de la pantalla siempre tienen algo elegido —un `<select>`
 * vacío no enseña nada—, así que el valor de fábrica llega aquí como si lo
 * hubiera elegido alguien. Si se guardara tal cual, la sección quedaría atada a
 * ese valor para siempre y cambiarlo en el catálogo no la movería: justo lo que
 * se quería ganar con el motor.
 *
 * SE COMPARA COMO TEXTO porque `defecto` es texto en la base: un `5` y un
 * `'5'` son el mismo valor de fábrica.
 */
export function soloLoCambiado(plantilla: PlantillaModel | null,
                               valores: Record<string, any>,
                               deLaTarjeta = false): Record<string, any> {
  const puesto = soloLoPuesto(valores);
  const campos = deLaTarjeta ? camposDeLaTarjeta(plantilla) : (plantilla?.campos ?? []);
  const r: Record<string, any> = {};
  for (const clave of Object.keys(puesto)) {
    const campo = campos.find(c => c.clave === clave && c.contenido_id === null);
    const defecto = campo?.defecto;
    if (defecto !== null && defecto !== undefined
        && String(puesto[clave]) === String(defecto)) {
      continue;
    }
    r[clave] = puesto[clave];
  }
  return r;
}

// ---------------------------------------------------------------------------
// LOS ELEMENTOS
// ---------------------------------------------------------------------------

/** Los elementos de una lista concreta, en su orden. */
export function elementosDe(elementos: ElementoSeccion[] | null | undefined,
                            contenidoId: number): ElementoSeccion[] {
  return (elementos ?? [])
    .filter(e => e.contenido_id === contenidoId)
    .sort((a, b) => a.orden - b.orden || a.id - b.id);
}

/**
 * Lo que vale un campo de un elemento: lo guardado o el de fábrica.
 *
 * La hermana de `valorDe`, pero el defecto se busca en el CONTENIDO y no en
 * la plantilla: dos listas de la misma sección pueden tener un campo con el
 * mismo nombre (`alt`) y defectos distintos.
 */
export function valorDeElemento(contenido: ContenidoPlantilla | null,
                                valores: Record<string, any> | null | undefined,
                                clave: string): any {
  const v = valores?.[clave];
  if (v !== null && v !== undefined && v !== '') { return v; }
  return contenido?.campos?.find(c => c.clave === clave)?.defecto ?? null;
}

/** Sólo lo cambiado de un elemento, con la misma regla que la sección. */
export function soloLoCambiadoDelElemento(contenido: ContenidoPlantilla | null,
                                          valores: Record<string, any>): Record<string, any> {
  const puesto = soloLoPuesto(valores);
  const r: Record<string, any> = {};
  for (const clave of Object.keys(puesto)) {
    const defecto = contenido?.campos?.find(c => c.clave === clave)?.defecto;
    if (defecto !== null && defecto !== undefined
        && String(puesto[clave]) === String(defecto)) {
      continue;
    }
    r[clave] = puesto[clave];
  }
  return r;
}

/**
 * Qué le falta a una lista para que la sección se pueda enseñar.
 *
 * Es la misma cuenta que hace `ecommerce.fn_seccion_completa` antes de
 * mandarla a la tienda. Aquí se usa para avisar ANTES, en el panel, en vez de
 * dejar que la sección se encienda y luego no salga sin decir por qué.
 */
export function faltanEnLista(contenido: ContenidoPlantilla,
                              cuantos: number): string | null {
  if (contenido.minimo > 0 && cuantos < contenido.minimo) {
    const faltan = contenido.minimo - cuantos;
    return faltan === 1
      ? 'Falta ' + (contenido.minimo === 1 ? 'el primero' : 'uno')
      : 'Faltan ' + faltan;
  }
  return null;
}

/** El tamaño que se recomienda para las imágenes de una lista, ya en texto. */
export function medidaRecomendada(contenido: ContenidoPlantilla): string | null {
  if (contenido.imagen_ancho && contenido.imagen_alto) {
    return contenido.imagen_ancho + ' × ' + contenido.imagen_alto + ' px exactos';
  }
  if (contenido.recomendado_ancho && contenido.recomendado_alto) {
    return contenido.recomendado_ancho + ' × ' + contenido.recomendado_alto + ' px';
  }
  return null;
}

export function soloLoPuesto(valores: Record<string, any>): Record<string, any> {
  const r: Record<string, any> = {};
  for (const clave of Object.keys(valores ?? {})) {
    const v = valores[clave];
    if (v === null || v === undefined) { continue; }
    if (typeof v === 'string' && v.trim() === '') { continue; }
    r[clave] = typeof v === 'string' ? v.trim() : v;
  }
  return r;
}
