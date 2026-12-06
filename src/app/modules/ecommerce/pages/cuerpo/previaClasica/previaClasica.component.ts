// ESTE FICHERO ES UNA COPIA del dibujo de la tienda para las OCHO SECCIONES
// CLÁSICAS: el trozo de `miEcommerce/.../pages/home/home.component.html` que
// las pinta, más las piezas que usa (`banner-rotativo`, `promo-categorias`,
// `carrusel-marcas`, `flechas-carril`) y sus estilos.
//
// POR QUÉ COPIADO Y NO ESCRITO OTRA VEZ. Es lo mismo que se decidió con
// `previaMotor` para los trece tipos nuevos: la previa sirve para decidir sin
// publicar, y dos dibujos escritos a mano por separado acaban distintos justo
// donde nadie mira. SI CAMBIA EL DE LA TIENDA, HAY QUE VOLVER A PASARLO.
//
// LO QUE SE LE QUITA, y por qué:
//
//  · LOS ENLACES. En la tienda cada cartel y cada logo es un `<a>`; aquí un
//    clic se llevaría al operador de la pantalla con los cambios sin guardar.
//    Son `<span>` con las mismas clases, así que se ven igual.
//  · EL MOVIMIENTO SOLO. Allá el banner rota cada tantos segundos; aquí se
//    está ajustando un color o un alto, y algo que se mueve cada cinco
//    segundos estorba. Se pasa a mano con las flechas y los puntitos, que son
//    los mismos.
//  · SWIPER. Las categorías destacadas y «Nuestras marcas» se mueven allá con
//    Swiper, que les pone las medidas por JavaScript. Aquí las pone el CSS con
//    los MISMOS seis por página (cinco en cuadrado, seis marcas), que es lo
//    único que Swiper decidía de lo que se ve.
//
// Y DE DÓNDE SALEN LOS DATOS: los ajustes, del FORMULARIO —para que el dibujo
// se mueva mientras se escribe—; el contenido (las imágenes de la galería, las
// categorías, las marcas), de `ecommerce/seccion/previaContenido/{id}`, que
// llama a las mismas funciones de la base que la tienda.
import {
  Component, Input, signal, ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';

/** Una imagen de galería, tal como la manda la tienda. */
export interface ImagenPrevia {
  imagen: string | null;
  imagen_movil: string | null;
  nombre: string | null;
  /** `todos`, `computadora` o `celular`. */
  mostrar_en: string | null;
}

/** Una categoría o una marca: de las dos sólo hacen falta tres cosas. */
export interface CartelPrevia {
  id: number;
  nombre: string;
  imagen: string | null;
}

/** Las claves de las ocho de siempre que este dibujo sabe pintar. */
export type ClaveClasica = 'banner_principal' | 'banner_simple' | 'categorias_destacadas'
                         | 'mosaico' | 'marcas_promocion' | 'marcas';

/** La sección, con sus ajustes del formulario y su contenido del servidor. */
export interface SeccionClasica {
  clave: ClaveClasica;
  titulo: string | null;
  estilo: { tamano?: string | null; color?: string | null; fuente?: string | null } | null;
  /** El aire de la sección: compacta | normal | amplia | extra. */
  alto: string | null;
  /** El alto de la franja de un banner: imagen | bajo | medio | alto | extra. */
  alto_imagen: string | null;
  /** Del banner simple: carteles | rotativo | completo. */
  vista: string | null;
  /** De las destacadas: circulo | cuadrado. */
  forma: string | null;
  imagenes: ImagenPrevia[];
  categorias: CartelPrevia[];
  marcas: CartelPrevia[];
}

// Las mismas listas que `rotulo.util.ts` en la tienda: lo que no esté en
// ellas es como si no hubiera llegado. Una clave inventada no puede acabar
// escribiendo en el CSS.
const TAMANOS = ['pequeno', 'normal', 'grande', 'enorme'];
const FUENTES = ['titulos', 'texto', 'deportiva', 'serif',
                 'impacto', 'manuscrita', 'elegante', 'gruesa'];
const ALTOS = ['compacta', 'normal', 'amplia', 'extra'];
const ALTOS_IMAGEN = ['imagen', 'bajo', 'medio', 'alto', 'extra'];

// Los colores de los carteles, por posición (promo-categorias.component.ts)
const COLORES = ['celeste', 'ambar', 'rojo', 'magenta'];

// Cuántos caben en una página. Son los de la tienda: seis carteles, tres si
// van pelados (los de un banner, que son cuadrados y anchos), seis categorías
// destacadas —cinco si son cuadradas— y seis marcas.
const POR_PAGINA_CARTEL = 6;
const POR_PAGINA_PELADO = 3;
const POR_PAGINA_DESTACADAS = 6;
const POR_PAGINA_CUADRADAS = 5;
const POR_PAGINA_MARCAS = 6;

@Component({
  selector: 'app-previa-clasica',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './previaClasica.component.html',
  styleUrls: ['./previaClasica.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
})
export class PreviaClasicaComponent {

  @Input({ required: true }) set seccion(v: SeccionClasica) {
    // SI CAMBIA DE SECCIÓN SE VUELVE A LA PRIMERA PÁGINA: quedarse en la
    // cuarta de la sección anterior enseñaría un hueco en blanco.
    if (v?.clave !== this._s?.clave) { this._indice.set(0); }
    this._s = v;
  }

  private _s: SeccionClasica = {
    clave: 'banner_principal', titulo: null, estilo: null, alto: null,
    alto_imagen: null, vista: null, forma: null,
    imagenes: [], categorias: [], marcas: [],
  };

  /** Se dibuja para celular (390 px) o para computadora (1200 px). */
  @Input() celular = false;

  /** En qué imagen o en qué página va. */
  private readonly _indice = signal(0);
  readonly actual = this._indice.asReadonly();
  readonly pagina = this._indice.asReadonly();

  get clave(): ClaveClasica { return this._s.clave; }
  get titulo(): string | null { return (this._s.titulo ?? '').trim() || null; }
  get vista(): string { return (this._s.vista ?? '').trim() || 'rotativo'; }
  get forma(): string { return (this._s.forma ?? '').trim() || 'circulo'; }
  get categorias(): CartelPrevia[] { return this._s.categorias ?? []; }

  // ------------------------------------------------------------- el rótulo

  /** Las clases del rótulo, igual que `clasesRotulo` en la tienda. */
  get clasesRotulo(): string {
    const e = this._s.estilo ?? {};
    const clases: string[] = [];
    const tamano = this.deLaLista(e.tamano, TAMANOS, 'normal');
    const fuente = this.deLaLista(e.fuente, FUENTES, 'titulos');
    if (tamano !== 'normal') { clases.push('ae-rotulo--' + tamano); }
    if (fuente !== 'titulos') { clases.push('ae-rotulo--' + fuente); }
    return clases.join(' ');
  }

  /** El color, o null para dejar el de la tienda. */
  get colorRotulo(): string | null {
    const v = String(this._s.estilo?.color ?? '').trim().toLowerCase();
    return /^#[0-9a-f]{6}$/.test(v) ? v : null;
  }

  get claseDelBloque(): string {
    const v = this.deLaLista(this._s.alto, ALTOS, 'normal');
    return v === 'normal' ? '' : 'ae-alto--' + v;
  }

  get claseAltoImagen(): string {
    const v = this.deLaLista(this._s.alto_imagen, ALTOS_IMAGEN, 'imagen');
    return v === 'imagen' ? '' : 'ae-banner-alto--' + v;
  }

  private deLaLista(valor: unknown, lista: string[], porDefecto: string): string {
    const v = String(valor ?? '').trim().toLowerCase();
    return lista.includes(v) ? v : porDefecto;
  }

  // -------------------------------------------------------------- el banner

  /**
   * Las imágenes que tocan en este ancho.
   *
   * ES LO MISMO QUE HACE LA TIENDA (`imagenesVisibles`), y por eso la previa
   * de celular puede enseñar OTRAS imágenes que la de computadora: una imagen
   * marcada «sólo computadora» no sale en el teléfono, y eso es justo lo que
   * se viene a comprobar aquí.
   */
  get imagenesVisibles(): ImagenPrevia[] {
    return (this._s.imagenes ?? []).filter(i => {
      if (!i?.imagen) { return false; }
      if (i.mostrar_en === 'computadora') { return !this.celular; }
      if (i.mostrar_en === 'celular') { return this.celular; }
      return true;
    });
  }

  // ----------------------------------------------------------- la cartelera

  /** Los carteles de un banner en carteles: pelados y cuadrados. */
  get cartelesDeImagenes(): { id: number; nombre: string; imagen: string; clase: string }[] {
    return this.aCarteles(this.imagenesVisibles.map((i, n) => ({
      id: n, nombre: (i.nombre ?? '').trim() || 'Promoción', imagen: i.imagen,
    })), true);
  }

  get cartelesDeCategorias() { return this.aCarteles(this._s.categorias ?? [], false); }
  get cartelesDeMarcas()     { return this.aCarteles(this._s.marcas ?? [], false); }

  /**
   * SIN FOTO NO HAY CARTEL, igual que en la tienda: el cartel ES la foto, y
   * sin ella quedaría un rectángulo de color. Lo que falta se arregla
   * subiendo la imagen, no pintando un hueco.
   */
  private aCarteles(lista: { id: number; nombre: string; imagen: string | null }[],
                    pelada: boolean) {
    return lista
      .filter(x => (x?.imagen ?? '').trim() !== '')
      .map((x, i) => ({
        id: x.id,
        nombre: (x.nombre ?? '').trim() || 'Promoción',
        imagen: x.imagen as string,
        clase: 'ae-cartelera__cartel ae-cartelera__cartel--' + COLORES[i % COLORES.length]
               + (pelada ? ' ae-cartelera__cartel--pelado' : ''),
      }));
  }

  get tituloDeFabrica(): string {
    if (this.clave === 'banner_simple') { return 'Promociones'; }
    return this.clave === 'marcas_promocion' ? 'Marcas en promoción' : 'Categorías en promoción';
  }

  paginasDe(carteles: unknown[], pelada: boolean): number {
    const porPagina = pelada ? POR_PAGINA_PELADO : POR_PAGINA_CARTEL;
    return Math.max(1, Math.ceil((carteles?.length ?? 0) / porPagina));
  }

  paginaDe<T>(carteles: T[], pelada: boolean): T[] {
    const porPagina = pelada ? POR_PAGINA_PELADO : POR_PAGINA_CARTEL;
    const desde = this.enRango(this.paginasDe(carteles, pelada)) * porPagina;
    return (carteles ?? []).slice(desde, desde + porPagina);
  }

  // ------------------------------------------------- destacadas y marcas

  private get porPaginaDestacadas(): number {
    return this.forma === 'cuadrado' ? POR_PAGINA_CUADRADAS : POR_PAGINA_DESTACADAS;
  }

  get paginasDestacadas(): number {
    return Math.max(1, Math.ceil(this.categorias.length / this.porPaginaDestacadas));
  }

  get destacadasDeLaPagina(): CartelPrevia[] {
    const desde = this.enRango(this.paginasDestacadas) * this.porPaginaDestacadas;
    return this.categorias.slice(desde, desde + this.porPaginaDestacadas);
  }

  /** «Nuestras marcas»: sólo las que tienen logo, como en la tienda. */
  get marcasConLogo(): CartelPrevia[] {
    return (this._s.marcas ?? []).filter(m => (m?.imagen ?? '').trim() !== '');
  }

  get paginasMarcas(): number {
    return Math.max(1, Math.ceil(this.marcasConLogo.length / POR_PAGINA_MARCAS));
  }

  get marcasDeLaPagina(): CartelPrevia[] {
    const desde = this.enRango(this.paginasMarcas) * POR_PAGINA_MARCAS;
    return this.marcasConLogo.slice(desde, desde + POR_PAGINA_MARCAS);
  }

  // ------------------------------------------------------------ lo vacío

  /** Si con lo que hay no se pinta nada. */
  get vacia(): boolean {
    switch (this.clave) {
      case 'banner_principal':
      case 'banner_simple':          return this.imagenesVisibles.length === 0;
      case 'categorias_destacadas':  return this.categorias.length === 0;
      case 'mosaico':                return this.cartelesDeCategorias.length === 0;
      case 'marcas_promocion':       return this.cartelesDeMarcas.length === 0;
      case 'marcas':                 return this.marcasConLogo.length === 0;
      default:                       return false;
    }
  }

  /**
   * Y POR QUÉ ESTÁ VACÍA, que es lo único útil que se puede decir aquí.
   *
   * La tienda, con esto, SE SALTA LA SECCIÓN entera (`fn_cuerpo_publico` la
   * descarta si su lista viene vacía), así que no es un fallo del dibujo:
   * es lo que va a pasar al publicar.
   */
  get porQueVacia(): string {
    const final = ' Mientras siga así, la tienda se salta esta sección.';
    switch (this.clave) {
      case 'banner_principal':
      case 'banner_simple':
        return (this._s.imagenes ?? []).length === 0
          ? 'Su galería no tiene imágenes, o ninguna está en fecha.' + final
          : 'Ninguna de sus imágenes se ve en ' + (this.celular ? 'celular' : 'computadora')
            + ': mira el «se ve en» de cada una.' + final;
      case 'mosaico':
        return 'No hay categorías en promoción con imagen.' + final;
      case 'marcas_promocion':
        return 'No hay marcas en promoción con imagen.' + final;
      case 'categorias_destacadas':
        return 'No hay categorías destacadas.' + final;
      case 'marcas':
        return 'Ninguna marca tiene logo.' + final;
      default:
        return 'No hay nada que enseñar todavía.' + final;
    }
  }

  // -------------------------------------------------------------- mandos

  irA(i: number): void { this._indice.set(Math.max(0, i)); }

  mover(hacia: -1 | 1, total: number): void {
    const n = Math.max(1, total);
    this._indice.set(((this._indice() + hacia) % n + n) % n);
  }

  /** Para el `@for` de los puntitos. */
  cuenta(n: number): number[] { return Array.from({ length: Math.max(0, n) }, (_, i) => i); }

  /** La inicial de una categoría sin foto, como en la tienda. */
  inicial(nombre: string): string {
    return (nombre ?? '').trim().charAt(0).toUpperCase();
  }

  /** La página en la que se está, sin salirse de las que hay. */
  private enRango(cuantas: number): number {
    return Math.min(this._indice(), Math.max(0, cuantas - 1));
  }
}
