// ESTE FICHERO ES UNA COPIA del render de la tienda
// (miEcommerce/src/app/components/ui/seccion-motor), portado por
// scratchpad/portar-previa2.js.
//
// POR QUÉ COPIADO Y NO ESCRITO OTRA VEZ. La previa tiene que enseñar lo que se
// va a publicar; dos dibujos escritos a mano por separado acaban distintos
// justo donde nadie mira, y entonces la previa deja de servir para lo único
// que sirve: decidir sin publicar. Lo que se le quita es la navegación —aquí
// un clic no puede llevarse al operador de la pantalla sin guardar— y de dónde
// vienen los datos: no del json público, sino del FORMULARIO, para que el
// dibujo se mueva mientras se escribe.
//
// SI CAMBIA EL DE LA TIENDA, HAY QUE VOLVER A PASARLO.
//
import { Component, Input, computed, signal, inject, DestroyRef, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';

import {
  SeccionMotor, ElementoPublico, ProductoPrevia,
  ajuste, opcion, color, bandera, lista, visibles, uno, letra, texto, frase,
} from './motorPrevia';

// PreviaMotorComponent: pinta los TRECE tipos de sección del motor de plantillas (etapa 5).
//
// UNO SOLO Y NO TRECE COMPONENTES. Todos reciben lo mismo —un `ajustes` con sus campos resueltos y un `elementos`
// con sus listas— y comparten casi todo: el contenedor con su fondo y su aire, el título y el subtítulo arriba, las
// flechas del carrusel. Trece carpetas serían trece copias de ese armazón y trece sitios donde arreglar el mismo
// detalle. Lo que cambia de verdad es el cuerpo, y eso es el @switch de la plantilla.
//
// LO QUE LLEGA VACÍO SE QUEDA VACÍO, no se rellena con un color de respaldo: los colores de estos tipos nacen sin
// valor a propósito para que mande el tema de la tienda. Por eso `color()` devuelve null y el [style.color] con null
// no escribe nada, dejando la variable CSS de siempre.
//
// LAS CINTAS SE MUEVEN CON CSS, no con JavaScript: una animación de `transform` la lleva el compositor del navegador
// y sigue a 60 cuadros aunque el hilo esté ocupado pintando el catálogo. Con un `setInterval` da tirones justo al
// cargar la página, que es cuando más se mira.
@Component({
  selector: 'app-previa-motor',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './previaMotor.component.html',
  styleUrls: ['./previaMotor.component.css'],
})
export class PreviaMotorComponent implements OnDestroy {

  @Input({ required: true }) set seccion(v: SeccionMotor) {
    this._seccion.set(v);
    this.arrancarContador();
  }

  // El valor de arranque sólo existe hasta que llega el `seccion`, que es
  // obligatorio. No pinta nada: sin elementos ni ajustes, el cuerpo de
  // cualquiera de las trece claves se queda vacío.
  private _seccion = signal<SeccionMotor>(
    { clave: 'banner_ancho', ajustes: {}, elementos: {}, tarjeta: null });

  /** Cuánto va adelantado el reloj del servidor; lo pasa la página. */
  @Input() desfaseReloj = 0;

  readonly s = computed(() => this._seccion());

  // Los ayudantes, para no repetir el import en la plantilla
  readonly ajuste = ajuste;
  readonly opcion = opcion;
  readonly color = color;
  readonly bandera = bandera;
  readonly lista = lista;
  readonly visibles = visibles;
  readonly uno = uno;
  readonly letra = letra;
  readonly texto = texto;
  readonly frase = frase;

  // ===================================================================== caja

  /** El fondo de la sección: el elegido o, vacío, el de la página. */
  get fondo(): string | null {
    return color(this.s(), 'fondo') ?? color(this.s(), 'color_fondo');
  }

  get espacioArriba(): number { return ajuste(this.s(), 'espacio_arriba', 0); }
  get espacioAbajo(): number  { return ajuste(this.s(), 'espacio_abajo', 0); }

  // ================================================================== el texto

  get titulo(): string    { return texto(this.s(), 'titulo'); }
  get subtitulo(): string { return texto(this.s(), 'subtitulo'); }

  get conCabecera(): boolean { return !!this.titulo || !!this.subtitulo; }

  // ================================================================ productos

  get productos(): ProductoPrevia[] { return this.s().productos ?? []; }

  /**
   * La carátula de un producto.
   *
   * EL CATÁLOGO MANDA UNA LISTA, no una foto: un producto puede tener varias
   * y la tarjeta enseña la primera.
   */
  fotoDe(p: ProductoPrevia): string | null {
    return p.imagenes?.[0] ?? null;
  }

  // =================================================================== cintas

  /**
   * CUÁNTO TARDA UNA VUELTA DE LA CINTA.
   *
   * La animación mueve la tira media pantalla (`-50%`), porque las piezas van
   * DUPLICADAS: la segunda copia entra por la derecha justo cuando la primera
   * acaba de salir, y así no hay hueco. Lo que elige la persona es la
   * velocidad en píxeles por segundo, así que la duración depende de cuánto
   * mida la tira, y eso no se sabe hasta pintarla.
   *
   * SE ESTIMA CON LA CUENTA DE PIEZAS y no se mide el DOM: medir obligaría a
   * esperar al primer pintado y a volver a medir en cada cambio de tamaño,
   * para ajustar una velocidad que nadie va a cronometrar. Un ancho medio por
   * pieza da un resultado bastante parecido y no cuesta nada.
   */
  get segundosDeVuelta(): number {
    const s = this.s();
    const velocidad = ajuste(s, 'velocidad', 60);
    const separacion = ajuste(s, 'separacion', 48);
    const cuantas = this.piezasDeLaCinta.length || 1;
    const anchoMedio = s.clave === 'cinta_marcas' ? 125 : 180;
    const total = cuantas * (anchoMedio + separacion);
    return Math.max(4, Math.round(total / Math.max(10, velocidad)));
  }

  get piezasDeLaCinta(): ElementoPublico[] {
    const s = this.s();
    return s.clave === 'cinta_marcas' ? visibles(s, 'logos') : visibles(s, 'piezas');
  }

  /** Las piezas DUPLICADAS: es lo que hace que la tira no deje hueco al volver. */
  get piezasEnBucle(): ElementoPublico[] {
    const p = this.piezasDeLaCinta;
    return p.length ? [...p, ...p] : [];
  }

  // ================================================================ contador

  /** Lo que queda, ya partido en días, horas, minutos y segundos. */
  public restante = signal<{ dias: number; horas: number; minutos: number; segundos: number } | null>(null);
  /** Si el contador llegó a cero (y entonces sale el aviso). */
  public termino = signal(false);

  private reloj: any = null;

  private arrancarContador(): void {
    this.pararContador();
    const s = this.s();
    if (s.clave !== 'cuenta_regresiva' && s.clave !== 'ofertas_flash') { return; }

    this.latido();
    this.reloj = setInterval(() => this.latido(), 1000);
  }

  private pararContador(): void {
    if (this.reloj) { clearInterval(this.reloj); this.reloj = null; }
  }

  /**
   * UN LATIDO DEL CONTADOR.
   *
   * SE CUENTA CONTRA LA HORA DEL SERVIDOR, no contra la del equipo: un
   * ordenador con el reloj atrasado dos horas vería la oferta dos horas de
   * más, y uno adelantado la vería terminada antes de empezar. El desfase lo
   * calculó la página al recibir la respuesta.
   */
  private latido(): void {
    const fin = this.cuandoAcaba();
    if (isNaN(fin)) { this.restante.set(null); this.termino.set(false); return; }

    const ahora = Date.now() + this.desfaseReloj;
    let falta = Math.floor((fin - ahora) / 1000);

    if (falta <= 0) {
      this.restante.set({ dias: 0, horas: 0, minutos: 0, segundos: 0 });
      this.termino.set(true);
      // YA NO HACE FALTA SEGUIR CONTANDO: un intervalo por segundo que sólo
      // vuelve a poner ceros mantiene la pestaña despierta para nada.
      this.pararContador();
      return;
    }

    this.termino.set(false);
    const dias = Math.floor(falta / 86400); falta -= dias * 86400;
    const horas = Math.floor(falta / 3600);  falta -= horas * 3600;
    const minutos = Math.floor(falta / 60);
    this.restante.set({ dias, horas, minutos, segundos: falta - minutos * 60 });
  }

  /**
   * CUÁNDO ACABA, LEÍDO EN LA HORA DE ECUADOR.
   *
   * El CRM guarda lo que escribió la persona en un `datetime-local`, que no
   * lleva zona: «2026-12-25T18:00». Y `Date.parse` de una fecha sin zona la
   * lee en la del EQUIPO QUE MIRA. O sea: quien entre desde España vería el
   * contador cinco horas corrido, y el aviso de «ya empezó» le saldría cinco
   * horas antes que al de aquí.
   *
   * Quien escribió esa hora la escribió en hora de Ecuador, así que es la que
   * se le pone. Ecuador no cambia la hora en verano, por eso el -05:00 va fijo
   * y no hace falta una tabla de zonas.
   *
   * Si algún día la fecha llegara CON zona, se respeta la suya.
   */
  private cuandoAcaba(): number {
    const crudo = ((this.s().ajustes['fin'] ?? '') as string).trim();
    if (!crudo) { return NaN; }

    // Ya trae zona (un «Z» o un «-05:00» al final): se respeta la suya
    if (/(Z|[+-]\d{2}:?\d{2})$/.test(crudo)) { return Date.parse(crudo); }

    // El `datetime-local` manda «2026-12-25T18:00» y a veces con segundos.
    // Se completan los segundos si faltan y se le pone la zona de Ecuador.
    const conSegundos = crudo.length === 16 ? crudo + ':00' : crudo;
    return Date.parse(conSegundos + '-05:00');
  }

  /** Un número del contador, siempre con dos cifras. */
  dos(n: number): string { return n < 10 ? '0' + n : String(n); }

  ngOnDestroy(): void { this.pararContador(); }

  // ===================================================================== 360

  /** En qué foto del giro está (0 a 35). */
  public fotograma = signal(0);

  private arrastrando = false;
  private xInicial = 0;
  private fotoInicial = 0;

  get fotosDelGiro(): string[] { return this.s().giro ?? []; }

  /**
   * ARRASTRAR PARA GIRAR.
   *
   * Se usa `pointer` y no `mouse` + `touch`: es el mismo evento para el ratón,
   * el dedo y el lápiz, y con dos juegos separados el dedo acaba disparando
   * los dos.
   */
  empezarGiro(ev: PointerEvent): void {
    if (!this.fotosDelGiro.length) { return; }
    this.arrastrando = true;
    this.xInicial = ev.clientX;
    this.fotoInicial = this.fotograma();
    (ev.target as HTMLElement).setPointerCapture?.(ev.pointerId);
  }

  girar(ev: PointerEvent): void {
    if (!this.arrastrando) { return; }
    const total = this.fotosDelGiro.length;
    if (!total) { return; }

    // Una vuelta entera cada 300 px de arrastre: menos y el producto se
    // dispara con un gesto corto; más y hay que cruzar la pantalla dos veces.
    const avance = Math.round((ev.clientX - this.xInicial) / 300 * total);
    this.fotograma.set(((this.fotoInicial + avance) % total + total) % total);
  }

  terminarGiro(): void { this.arrastrando = false; }
}
