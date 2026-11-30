import {
  AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef,
  Input, NgZone, OnChanges, OnDestroy, ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';

import {
  BloqueFicha, CintaFicha, DisenoFicha, FUENTES_TIENDA, PiezaCinta,
} from '../../../interfaces/fichaProductoModel';
import { IconoTiendaComponent } from '../../../../../components/campos/campoIconoTienda/iconoTienda.component';

/**
 * LA VISTA PREVIA DE LA FICHA DEL PRODUCTO, EN VIVO.
 *
 * Dibuja la COLUMNA DE COMPRA —que es lo que el diseño cambia— con un
 * producto de ejemplo: una referencia, una marca, un nombre largo, un precio
 * con oferta y una cuota. Se usa un ejemplo y no un producto de verdad porque
 * lo que se está mirando es la PINTA, y con un producto concreto la pantalla
 * acabaría discutiendo si ese producto tiene o no cuota.
 *
 * SE DIBUJA A 520 px —el ancho de la columna en la tienda— Y SE ACHICA con
 * `zoom`. Se usa `zoom` y no `transform: scale()` porque `transform` no cambia
 * el sitio que ocupa el elemento: con él hay que medirle el alto al marco a
 * mano y esa medida llega antes de que el contenido termine de crecer.
 *
 * ENSEÑA LO QUE SE ESTÁ EDITANDO, también sin guardar: recibe el diseño por
 * `@Input` y no pregunta nada al servidor.
 */
@Component({
  selector: 'app-vista-ficha',
  templateUrl: './vistaFicha.component.html',
  styleUrls: ['./vistaFicha.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IconoTiendaComponent],
})
export class VistaFichaComponent implements OnChanges, AfterViewInit, OnDestroy {

  @Input() diseno: DisenoFicha | null = null;

  /** Enseñar también los bloques escondidos, atenuados. */
  @Input() verOcultos = false;

  @ViewChild('marco', { static: true }) marco!: ElementRef<HTMLElement>;

  /** El ancho de la columna de compra en la tienda. */
  readonly anchoColumna = 520;

  public escala = 1;
  private observador: ResizeObserver | null = null;

  /** Los bloques en su orden, ya filtrados. */
  public bloques: BloqueFicha[] = [];
  public cintas: CintaFicha[] = [];

  /** El producto de ejemplo. No es de nadie: es para ver la pinta. */
  readonly ejemplo = {
    codigo: 'REF-12345',
    marca: 'MARCA',
    nombre: 'Refrigeradora French Door 28 pies No Frost',
    precio: '$1.299,99',
    antes: '$1.549,99',
    cuota: '$54,16',
  };

  constructor(private zona: NgZone, private cd: ChangeDetectorRef) { }

  ngOnChanges(): void {
    const d = this.diseno;
    this.bloques = (d?.bloques ?? [])
      .filter(b => b.visible || this.verOcultos)
      .slice()
      .sort((a, b) => a.orden - b.orden || a.id - b.id);
    this.cintas = (d?.cintas ?? [])
      .filter(c => c.visible || this.verOcultos)
      .slice()
      .sort((a, b) => a.orden - b.orden || a.id - b.id);
  }

  ngAfterViewInit(): void {
    if (typeof ResizeObserver === 'undefined') { return; }

    // Fuera de Angular: el observador se dispara en cada píxel al estrechar
    // el panel, y un ciclo de detección por píxel se nota
    this.zona.runOutsideAngular(() => {
      this.observador = new ResizeObserver(() => this.ajustar());
      this.observador.observe(this.marco.nativeElement);
    });
    this.ajustar();
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
  }

  private ajustar(): void {
    const ancho = this.marco?.nativeElement?.clientWidth ?? 0;
    const escala = ancho > 0 ? Math.min(1, ancho / this.anchoColumna) : 1;

    if (escala !== this.escala) {
      this.zona.run(() => {
        this.escala = escala;
        // Este componente es OnPush: volver a la zona dispara la detección,
        // pero a un OnPush que nadie marcó se la salta
        this.cd.markForCheck();
      });
    }
  }

  // ================================================================
  // CÓMO SE PINTA
  // ================================================================

  /** El bloque de un tipo, para leerle su pinta. */
  private bloque(tipo: string): BloqueFicha | undefined {
    return this.diseno?.bloques.find(b => b.tipo === tipo);
  }

  /** Si un bloque está escondido (para atenuarlo con «Ver ocultos»). */
  public oculto(b: BloqueFicha): boolean { return !b.visible; }

  get estiloRef(): Record<string, string> {
    const b = this.bloque('referencia');
    return b?.color ? { color: b.color } : {};
  }

  get estiloMarca(): Record<string, string> {
    const b = this.bloque('referencia');
    return b?.color_secundario ? { color: b.color_secundario } : {};
  }

  get estiloTitulo(): Record<string, string> {
    const b = this.bloque('titulo');
    const estilo: Record<string, string> = {};
    if (b?.color) { estilo['color'] = b.color; }
    if (b?.tamano) { estilo['font-size'] = b.tamano + 'px'; }
    if (b?.mayusculas) { estilo['text-transform'] = 'uppercase'; }
    return estilo;
  }

  get estiloPrecio(): Record<string, string> {
    const b = this.bloque('precio');
    const estilo: Record<string, string> = {};
    if (b?.color) { estilo['color'] = b.color; }
    if (b?.tamano) { estilo['font-size'] = b.tamano + 'px'; }
    return estilo;
  }

  get estiloTachado(): Record<string, string> {
    const b = this.bloque('precio');
    return b?.color_secundario ? { color: b.color_secundario } : {};
  }

  /** El precio de antes sólo si no lo apagaron. */
  get hayTachado(): boolean {
    return this.bloque('precio')?.tachado_visible !== false;
  }

  get estiloPago(): Record<string, string> {
    const b = this.bloque('forma_pago');
    return b?.color ? { color: b.color } : {};
  }

  get estiloCuota(): Record<string, string> {
    const b = this.bloque('forma_pago');
    return b?.color_secundario ? { color: b.color_secundario } : {};
  }

  /** Los botones van en fila salvo que el diseño diga lo contrario. */
  get botonesApilados(): boolean {
    return this.bloque('botones')?.disposicion === 'debajo';
  }

  get estiloBoton1(): Record<string, string> {
    const b = this.bloque('botones');
    const estilo: Record<string, string> = {};
    if (b?.color) { estilo['background-color'] = b.color; }
    if (b?.principal_texto) { estilo['color'] = b.principal_texto; }
    if (b?.principal_borde) { estilo['border-color'] = b.principal_borde; }
    if (b?.redondeo != null) { estilo['border-radius'] = b.redondeo + 'px'; }
    return estilo;
  }

  get estiloBoton2(): Record<string, string> {
    const b = this.bloque('botones');
    const estilo: Record<string, string> = {};
    if (b?.secundario_fondo) { estilo['background-color'] = b.secundario_fondo; }
    if (b?.color_secundario) { estilo['color'] = b.color_secundario; }
    if (b?.secundario_borde) { estilo['border-color'] = b.secundario_borde; }
    if (b?.redondeo != null) { estilo['border-radius'] = b.redondeo + 'px'; }
    return estilo;
  }

  // ---------- Las cintas ----------

  /**
   * El marco de una cinta.
   *
   * EN LA PREVIA NO DESFILA, aunque esté puesto en movimiento: una cinta
   * moviéndose al lado de los campos que se están escribiendo es imposible de
   * leer, y lo que hay que comprobar aquí es el contenido y los colores. Que
   * se mueve se dice con una chapa.
   */
  public estiloCinta(c: CintaFicha): Record<string, string> {
    const estilo: Record<string, string> = {};
    const f = FUENTES_TIENDA.find(x => x.id === c.fuente);

    if (c.fondo) { estilo['background-color'] = c.fondo; }
    if (f) { estilo['font-family'] = f.css; }
    if (c.borde_color) {
      estilo['border-top-color'] = c.borde_color;
      estilo['border-bottom-color'] = c.borde_color;
    }
    if (c.borde_grosor != null) {
      estilo['border-top-width'] = c.borde_grosor + 'px';
      estilo['border-bottom-width'] = c.borde_grosor + 'px';
    }
    if (c.relleno != null) {
      estilo['padding-top'] = c.relleno + 'px';
      estilo['padding-bottom'] = c.relleno + 'px';
    }

    return estilo;
  }

  public estiloFrase(p: Extract<PiezaCinta, { tipo: 'frase' }>): Record<string, string> {
    const estilo: Record<string, string> = { 'font-size': p.tamano + 'px' };
    if (p.color) { estilo['color'] = p.color; }
    return estilo;
  }
}
