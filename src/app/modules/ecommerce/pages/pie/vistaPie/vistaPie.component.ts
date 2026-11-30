import {
  AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef,
  Input, NgZone, OnChanges, OnDestroy, ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';

import {
  ANCHOS_COLUMNA, ColumnaPieModel, ElementoEnArbol, FUENTES_TIENDA,
  PieModel, arbolDeElementos,
} from '../../../interfaces/pieModel';
import { IconoTiendaComponent } from '../../../../../components/campos/campoIconoTienda/iconoTienda.component';

/**
 * LA VISTA PREVIA DEL PIE, EN VIVO.
 *
 * Se vuelve a dibujar cada vez que cambia `pie`, con lo que se está editando
 * y todavía no se ha guardado. Enseña lo MISMO que la tienda: las columnas
 * visibles con su ancho, los elementos de cada una (los temporales sólo dentro
 * de sus fechas), la franja de abajo y la de los derechos.
 *
 * SE DIBUJA A 1280 px Y SE ACHICA al ancho que haya, como la previa del
 * encabezado: pintarla al ancho del panel mentiría —en la tienda las columnas
 * caben de sobra y aquí se amontonarían—, y lo que se quiere ver es si el pie
 * va a quedar bien EN LA TIENDA, no en este panel.
 *
 * `verOcultos` enseña también lo apagado y lo fuera de fecha, atenuado: es
 * para editar. Sin él, exactamente lo que vería un cliente.
 *
 * NO LEE NADA DEL SERVIDOR: recibe el pie por `@Input` y ya está. Lo que
 * decide qué se ve es la MISMA regla que en la base
 * (`fn_pie_items_publicos`), escrita aquí otra vez a propósito: la previa
 * tiene que poder enseñar lo que aún no se ha guardado, y para eso no hay
 * servidor al que preguntarle.
 */
@Component({
  selector: 'app-vista-pie',
  templateUrl: './vistaPie.component.html',
  styleUrls: ['./vistaPie.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IconoTiendaComponent],
})
export class VistaPieComponent implements OnChanges, AfterViewInit, OnDestroy {

  /** El pie que se está editando, tal como está AHORA en la pantalla. */
  @Input() pie: PieModel | null = null;

  /** Enseñar también lo que no se vería, atenuado. */
  @Input() verOcultos = false;

  @ViewChild('marco', { static: true }) marco!: ElementRef<HTMLElement>;
  @ViewChild('lienzo', { static: true }) lienzo!: ElementRef<HTMLElement>;

  /** El ancho de la tienda en el escritorio. El pie se dibuja a esto. */
  readonly anchoTienda = 1280;

  /**
   * Cuánto se achica, para `zoom`.
   *
   * SE USA `zoom` Y NO `transform: scale()`, que es lo que hace la previa del
   * encabezado y lo que hacía ésta: `transform` NO cambia el sitio que ocupa
   * el elemento, así que había que medir el alto a mano y escribírselo al
   * marco… y esa medida llega antes de que carguen las imágenes del pie. El
   * resultado era un marco corto que recortaba la franja de los derechos, y
   * parecía que el pie no la tenía. Con `zoom` el alto lo calcula el
   * navegador solo y no hay nada que sincronizar.
   */
  public escala = 1;
  private observador: ResizeObserver | null = null;

  /** Lo ya resuelto para pintar, para no calcularlo en la plantilla. */
  public columnasArriba: { columna: ColumnaPieModel; arbol: ElementoEnArbol[] }[] = [];
  public columnasAbajo: { columna: ColumnaPieModel; arbol: ElementoEnArbol[] }[] = [];
  public derechos: ElementoEnArbol[] = [];
  public plantillaArriba = '1fr';
  public plantillaAbajo = '1fr';
  public textoDerechos = '';
  public redes: { icono: string; nombre: string }[] = [];

  constructor(private zona: NgZone, private cd: ChangeDetectorRef) { }

  ngOnChanges(): void {
    const p = this.pie;

    this.columnasArriba = this.franja(p, 'arriba');
    this.columnasAbajo  = this.franja(p, 'abajo');
    this.plantillaArriba = this.plantilla(this.columnasArriba);
    this.plantillaAbajo  = this.plantilla(this.columnasAbajo);

    this.derechos = this.filtrar(arbolDeElementos(p?.derechos));

    // {anio} lo cambia la tienda por el año que sea; aquí también, o la
    // previa enseñaría una llave que el cliente no va a ver
    this.textoDerechos = String(p?.config?.barra_inferior?.texto ?? '')
      .split('{anio}').join(String(new Date().getFullYear()));

    // Sólo las encendidas y con dibujo: una fila a medias no se pinta
    this.redes = (p?.config?.redes ?? [])
      .filter(r => (r.activo || this.verOcultos) && (r.icono ?? '').trim())
      .map(r => ({ icono: (r.icono ?? '').trim(), nombre: r.nombre ?? '' }));
  }

  ngAfterViewInit(): void {
    if (typeof ResizeObserver === 'undefined') { return; }

    // FUERA DE ANGULAR y volviendo a entrar sólo si algo cambió: el
    // observador se dispara en cada píxel al arrastrar el borde del panel, y
    // un ciclo de detección por píxel se nota en una pantalla con formularios
    // SÓLO EL MARCO, y sólo por su ANCHO: el alto ya no se sincroniza con
    // nada, así que mirar el lienzo no haría más que disparar vueltas de más
    this.zona.runOutsideAngular(() => {
      this.observador = new ResizeObserver(() => this.ajustar());
      this.observador.observe(this.marco.nativeElement);
    });
    this.ajustar();
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
  }

  /**
   * Cuánto hay que achicar para que la tienda quepa en el panel.
   *
   * Sólo el ANCHO: con `zoom`, del alto se encarga el navegador.
   */
  private ajustar(): void {
    const ancho = this.marco?.nativeElement?.clientWidth ?? 0;
    const escala = ancho > 0 ? Math.min(1, ancho / this.anchoTienda) : 1;

    if (escala !== this.escala) {
      this.zona.run(() => {
        this.escala = escala;
        // Y MARCARLO, que este componente es OnPush: volver a entrar en la
        // zona dispara una detección de cambios, pero a un OnPush que nadie
        // ha marcado se la salta.
        this.cd.markForCheck();
      });
    }
  }

  // ================================================================
  // QUÉ SE PINTA
  // ================================================================

  private franja(p: PieModel | null, zona: 'arriba' | 'abajo') {
    return (p?.columnas ?? [])
      .filter(c => c.zona === zona && (c.activo || this.verOcultos))
      .sort((a, b) => a.orden - b.orden || a.id - b.id)
      .map(columna => ({ columna, arbol: this.filtrar(arbolDeElementos(columna.elementos)) }));
  }

  private plantilla(columnas: { columna: ColumnaPieModel }[]): string {
    if (!columnas.length) { return '1fr'; }
    return columnas
      .map(c => (ANCHOS_COLUMNA.find(a => a.id === c.columna.ancho)?.fr ?? 1) + 'fr')
      .join(' ');
  }

  /**
   * Lo que la tienda enseñaría (o todo, si se marcan los ocultos).
   *
   * El `estado` lo decide el SERVIDOR y aquí sólo se lee: comparar fechas con
   * el reloj del navegador es la manera de que la previa diga «se ve» cuando
   * el servidor cree que no. Lo único que se mira aquí es si hay algo que
   * pintar —una imagen sin fichero, una franja sin iconos—, que de eso la
   * pantalla sí sabe tanto como la base.
   */
  private filtrar(arbol: ElementoEnArbol[]): ElementoEnArbol[] {
    return arbol
      .filter(e => this.verOcultos || e.estado === 'visible')
      .map(e => ({ ...e, arbol: this.filtrar(e.arbol) }))
      .filter(e => this.verOcultos || this.hayAlgoQuePintar(e));
  }

  private hayAlgoQuePintar(e: ElementoEnArbol): boolean {
    switch (e.tipo) {
      case 'imagen': return !!e.imagen_url;
      case 'iconos': return this.iconosDe(e).length > 0;
      case 'parrafo': return !!(e.texto ?? '').trim();
      // Un enlace sin dirección y sin hijos sería una línea que parece
      // pinchable y no lleva a ningún sitio
      case 'enlace': return !!e.enlace || e.arbol.length > 0;
      default: return true;
    }
  }

  /** Si algo de esto no se vería en la tienda, para atenuarlo. */
  public oculto(e: ElementoEnArbol): boolean {
    return e.estado !== 'visible' || !this.hayAlgoQuePintar(e);
  }

  public iconosDe(e: ElementoEnArbol) {
    return (e.iconos ?? []).filter(i => (i.activo || this.verOcultos)
      && (e.iconos_tipo === 'logos' ? !!i.imagen_url : !!(i.red ?? '').trim()));
  }

  // ================================================================
  // CÓMO SE PINTA
  // ================================================================

  /**
   * Los colores y la letra, como variables CSS.
   *
   * Los que van en nulo NO se escriben, y entonces manda el valor de reserva
   * del CSS: así un pie al que no se le tocó nada se ve con los colores de la
   * tienda, y no con los que hubiera aquí escritos a mano.
   */
  get variables(): Record<string, string> {
    const c = this.pie?.config?.colores ?? {};
    const f = FUENTES_TIENDA.find(x => x.id === this.pie?.config?.fuente);

    const vars: Record<string, string> = {};
    const poner = (nombre: string, valor?: string | null) => {
      if (valor) { vars[nombre] = valor; }
    };

    poner('--vp-fondo', c.fondo);
    poner('--vp-titulo', c.titulo);
    poner('--vp-texto', c.texto);
    poner('--vp-enlace', c.enlace);
    // Sin color de paso, el del enlace: así no se queda en el de reserva
    poner('--vp-efecto', c.efecto ?? c.enlace);
    poner('--vp-derechos-fondo', c.derechos_fondo);
    poner('--vp-derechos-texto', c.derechos_texto);
    if (f) { vars['font-family'] = f.css; }

    return vars;
  }

  /** El estilo del título de la caja de marca. */
  get estiloTitulo(): Record<string, string> {
    const e = this.pie?.config?.titulo_redes_estilo ?? {};
    const f = FUENTES_TIENDA.find(x => x.id === e.fuente);
    const estilo: Record<string, string> = {};

    if (e.tamano) { estilo['font-size'] = e.tamano + 'px'; }
    if (e.color)  { estilo['color'] = e.color; }
    if (f)        { estilo['font-family'] = f.css; }

    return estilo;
  }

  /** Lo que se le eligió a un elemento; lo que no, lo hereda del pie. */
  public estiloTexto(e: ElementoEnArbol): Record<string, string> {
    const estilo: Record<string, string> = {};

    if (e.negrita)    { estilo['font-weight'] = '700'; }
    if (e.cursiva)    { estilo['font-style'] = 'italic'; }
    if (e.mayusculas) { estilo['text-transform'] = 'uppercase'; }
    if (e.tamano)     { estilo['font-size'] = e.tamano + 'px'; }
    if (e.color)      { estilo['color'] = e.color; }

    return estilo;
  }

  /** La pinta de una franja de iconos, como variables CSS. */
  public variablesIconos(e: ElementoEnArbol): Record<string, string> {
    const alto = e.alto || (e.iconos_tipo === 'logos' ? 40 : 38);

    return {
      '--vp-icono-alto': alto + 'px',
      '--vp-icono-color': e.color_icono || 'inherit',
      '--vp-icono-fondo': e.forma === 'sin_fondo' ? 'transparent'
        : (e.color_fondo_icono || 'transparent'),
      '--vp-icono-borde': e.forma === 'sin_fondo' ? 'transparent'
        : (e.color_contorno || 'rgba(255, 255, 255, .35)'),
      '--vp-icono-redondeo': e.forma === 'circulo' ? '50%'
        : e.forma === 'cuadrado' ? '6px' : '0',
    };
  }
}
