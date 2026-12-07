import {
  Component, Input, Output, EventEmitter, inject, ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  CdkDrag, CdkDragDrop, CdkDragPlaceholder, CdkDropList, moveItemInArray,
} from '@angular/cdk/drag-drop';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { Producto360Service } from '../../../services/producto360.service';
// LA PREVIA NO SE DIBUJA AQUÍ: es el MISMO visor que pinta la tienda, que el
// CRM ya tiene copiado para la vista previa de los cuerpos. Con 36 fotos lo
// único que importa es si el giro va suave y sin saltos, y eso sólo se ve en
// el visor de verdad.
import { PreviaMotorComponent } from '../../cuerpo/previaMotor/previaMotor.component';
import { SeccionMotor } from '../../cuerpo/previaMotor/motorPrevia';

/** Una casilla del giro: la posición y, si la hay, su foto. */
export interface CasillaGiro {
  orden: number;
  imagen: string | null;
  imagen_url?: string | null;
}

/**
 * LAS 36 CASILLAS DEL GIRO 360° DE UN PRODUCTO.
 *
 * Treinta y seis fotos tomadas cada diez grados. La tienda las va pasando
 * según el cliente arrastra el ratón, y el producto parece girar.
 *
 * ----------------------------------------------------------------------------
 * UNA SOLA PIEZA PARA LOS DOS SITIOS
 * ----------------------------------------------------------------------------
 * Se edita desde la pantalla de giros («Ecommerce → Giros 360°», que los
 * enseña todos) y desde la pestaña «Giro 360°» de la FICHA DEL PRODUCTO, que
 * es donde se está cuando se acaban de subir las fotos. Son dos caminos al
 * mismo sitio, así que el editor es uno: dos copias de esta rejilla acabarían
 * distintas justo donde nadie mira.
 *
 * ----------------------------------------------------------------------------
 * EL GIRO ES DEL PRODUCTO, NO DE LA SECCIÓN
 * ----------------------------------------------------------------------------
 * Es la diferencia con el CRM de la oficina, donde las 36 fotos son elementos
 * de la sección: allá el mismo producto en dos páginas son 72 subidas y dos
 * juegos que se pueden desincronizar. Aquí se suben UNA VEZ y las usa
 * cualquier sección «Producto en 360°», en cualquier página — y por eso tiene
 * sentido que se suban desde la ficha del producto.
 *
 * ----------------------------------------------------------------------------
 * LAS 36 CASILLAS SALEN SIEMPRE, LLENAS O VACÍAS
 * ----------------------------------------------------------------------------
 * Una rejilla fija de 36 huecos numerados deja ver de un vistazo cuál falta.
 * Con una lista de «las que hay», «la 7 está vacía» y «la 7 no existe» serían
 * la misma cosa, y justo eso es lo que hay que ver antes de publicar.
 *
 * ----------------------------------------------------------------------------
 * SE SUBEN DE UNA EN UNA
 * ----------------------------------------------------------------------------
 * Son 36 ficheros. En un solo viaje son decenas de megas que, si se cortan, no
 * dejan nada. De una en una se ve avanzar, se puede parar a medias y seguir
 * mañana, y una foto que falle no se lleva por delante las otras treinta y
 * cinco. Se puede elegir un montón de golpe: la pantalla las manda en fila.
 *
 * ----------------------------------------------------------------------------
 * EL ORDEN SE ARREGLA ARRASTRANDO
 * ----------------------------------------------------------------------------
 * El orden ES el giro: dos fotos cambiadas de sitio son un tirón en medio de
 * la vuelta. Y la cámara casi nunca numera como gira el producto —se repite
 * una toma, se rehace la 14—, así que el orden que llega del explorador no es
 * el bueno. Arreglarlo quitando y volviendo a subir son 36 subidas para mover
 * una foto; arrastrándola es un gesto.
 *
 * ARRASTRAR REORDENA, NO INTERCAMBIA: la foto se mete donde se suelta y las
 * demás corren un sitio. Intercambiar las dos dejaría la otra en un lugar que
 * nadie eligió, y en un giro eso es un segundo tirón donde no había ninguno.
 */
@Component({
  selector: 'app-giro360',
  standalone: true,
  templateUrl: './giro360.component.html',
  styleUrls: ['./giro360.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule, PreviaMotorComponent,
    CdkDropList, CdkDrag, CdkDragPlaceholder,
  ],
})
export class Giro360Component {

  /**
   * DE QUÉ PRODUCTO. Al cambiar se recarga solo.
   *
   * `null` es «todavía no hay producto»: un producto que se está creando no
   * tiene id, y sin id no hay dónde colgar las fotos.
   */
  @Input({ required: true }) set productoId(v: number | null) {
    if (v === this._id) { return; }
    this._id = v ?? null;
    this.casillas = [];
    if (this._id) { this.cargar(); }
  }
  get productoId(): number | null { return this._id; }
  private _id: number | null = null;

  /** Para el rótulo, cuando quien lo usa los tiene a mano. */
  @Input() nombre: string | null = null;
  @Input() codigo: string | null = null;

  /**
   * Si alguna sección de la tienda lo está enseñando.
   *
   * Lo sabe la LISTA de giros, no la ficha, así que se pasa desde fuera. Sin
   * él no se pierde nada: el back rechaza el borrado igualmente y aquí se ve
   * su mensaje; lo que se pierde es el aviso ANTES de intentarlo.
   */
  @Input() enUso = false;

  @Input() puedeCrear = true;
  @Input() puedeEditar = true;
  @Input() puedeEliminar = true;

  /** Si se pinta el nombre del producto y la ✕ de cerrar (la pantalla sí; la pestaña no). */
  @Input() conCabecera = true;
  @Input() conCerrar = false;

  /** Cuántas fotos tiene ahora: quien lo use pinta su contador o refresca su lista. */
  @Output() cambiado = new EventEmitter<{ cuantas: number; completo: boolean }>();
  @Output() cerrado = new EventEmitter<void>();

  public casillas: CasillaGiro[] = [];
  public cargando = false;

  /** Cuántas van subidas de la tanda que se está subiendo. */
  public subiendo = 0;
  public deSubida = 0;

  /** Mientras el orden nuevo va camino de la base. */
  public ordenando = false;

  private _servicio = inject(Producto360Service);
  private _toastr = inject(ToastrService);

  get cuantasTiene(): number {
    return this.casillas.filter(c => !!c.imagen).length;
  }

  get completo(): boolean { return this.cuantasTiene === 36; }

  // ------------------------------------------------------- la vista previa

  /**
   * SE VE GIRANDO, no en una rejilla de miniaturas.
   *
   * Una cuadrícula de 36 fotos dice si están todas; no dice lo único que hay
   * que saber antes de publicar, que es si el giro va SUAVE: si el producto
   * baila dentro del encuadre, si la luz cambia de una foto a otra o si hay
   * un salto donde la cámara se movió. Eso sólo se ve girando.
   *
   * ES EL VISOR DE LA TIENDA (`app-previa-motor` con la clave
   * `producto_360`), el mismo que la vista previa de los cuerpos: escribir
   * aquí un segundo visor sería tener dos giros que se mueven distinto.
   */
  public previaAbierta = true;

  /** Las que hay, EN ORDEN y sin los huecos: es como gira en la tienda. */
  get fotosDelGiro(): string[] {
    return this.casillas
      .filter(c => !!c.imagen_url)
      .map(c => c.imagen_url!);
  }

  /** Con una sola foto no hay nada que girar. */
  get hayQueEnsenar(): boolean { return this.fotosDelGiro.length > 1; }

  get seccionDeLaPrevia(): SeccionMotor {
    return {
      clave: 'producto_360',
      // Vacíos: los de fábrica. Los colores, el alto y la letra los elige
      // CADA SECCIÓN de la tienda que enseñe este giro, y aquí no se sabe
      // cuál será; lo que se viene a mirar son las fotos.
      ajustes: {},
      elementos: {},
      tarjeta: null,
      giro: this.fotosDelGiro,
      producto: this.nombre ? { nombre: this.nombre, precio: null, marca: null } : null,
    };
  }

  // ------------------------------------------------------------------ leer

  /**
   * @param callado Sin el «Cargando…»: para releer después de guardar algo.
   *   Con el rótulo, la rejilla entera desaparece y vuelve, y recolocar una
   *   foto acabaría con un parpadeo de toda la pantalla.
   */
  async cargar(callado = false): Promise<void> {
    if (!this._id) { return; }
    this.cargando = !callado;
    try {
      const res: any = await firstValueFrom(this._servicio.get360(this._id));
      this.casillas = res?.data?.fotos ?? [];
      this.nombre = this.nombre ?? res?.data?.nombre ?? null;
      this.codigo = this.codigo ?? res?.data?.codigo ?? null;
      this.avisar();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo abrir el giro', 'Error',
                         { timeOut: 15000, closeButton: true });
      this.casillas = [];
    } finally {
      this.cargando = false;
    }
  }

  private avisar(): void {
    this.cambiado.emit({ cuantas: this.cuantasTiene, completo: this.completo });
  }

  // --------------------------------------------------------------- escribir

  /**
   * Sube una o varias fotos desde la primera casilla vacía.
   *
   * SE MANDAN EN FILA, no todas a la vez: 36 peticiones en paralelo saturan el
   * back de un solo proceso (cada una carga Laravel entero) y el navegador las
   * encola igual. En fila se ve el progreso de verdad y, si una falla, se sabe
   * cuál.
   */
  async subir(ev: Event, desde?: number): Promise<void> {
    const entrada = ev.target as HTMLInputElement;
    const ficheros = Array.from(entrada.files ?? []);
    // Se limpia siempre: sin esto, elegir DOS VECES el mismo fichero no
    // dispara el evento y parece que la pantalla se quedó colgada
    entrada.value = '';
    if (!ficheros.length || !this._id) { return; }

    let hueco = desde ?? this.primeraVacia();
    this.deSubida = ficheros.length;
    this.subiendo = 0;

    for (const f of ficheros) {
      if (hueco > 36) {
        this._toastr.info('El giro ya tiene las 36 fotos: las demás no se subieron', 'Ojo',
                          { timeOut: 10000 });
        break;
      }
      try {
        const res: any = await firstValueFrom(this._servicio.imagen360(this._id, hueco, f));
        this.ponerEnCasilla(hueco, res?.data?.imagen ?? null, res?.data?.imagen_url ?? null);
      } catch (e: any) {
        this._toastr.error(
          'La foto ' + hueco + ': ' + (e?.error?.message ?? 'no se pudo subir'), 'Error',
          { timeOut: 20000, closeButton: true });
        break;
      }
      this.subiendo++;
      hueco = desde !== undefined ? hueco + 1 : this.primeraVacia();
    }

    this.deSubida = 0;
    this.subiendo = 0;
    this.avisar();
  }

  /** La primera casilla sin foto; 37 si están todas llenas. */
  private primeraVacia(): number {
    const libre = this.casillas.find(c => !c.imagen);
    return libre ? libre.orden : 37;
  }

  private ponerEnCasilla(orden: number, imagen: string | null, url: string | null): void {
    const c = this.casillas.find(x => x.orden === orden);
    if (c) { c.imagen = imagen; c.imagen_url = url; }
  }

  async quitar(c: CasillaGiro): Promise<void> {
    if (!this._id || !c.imagen) { return; }
    try {
      await firstValueFrom(this._servicio.quitarImagen360(this._id, c.orden));
      this.ponerEnCasilla(c.orden, null, null);
      this.avisar();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo quitar la foto', 'Error',
                         { timeOut: 15000, closeButton: true });
    }
  }

  // ------------------------------------------------------- arrastrar y soltar

  /**
   * Con una sola foto no hay orden que cambiar, y mientras se sube o se
   * guarda el orden, la rejilla se queda quieta: mover una casilla a la que
   * le está entrando una foto sería adivinar dónde acaba.
   */
  get sePuedeArrastrar(): boolean {
    return this.puedeEditar && this.cuantasTiene > 1
           && !this.ordenando && this.deSubida === 0;
  }

  /** La última casilla CON foto (0 a 35); -1 si no hay ninguna. */
  private get ultimaConFoto(): number {
    let ultima = -1;
    this.casillas.forEach((c, i) => { if (c.imagen) { ultima = i; } });
    return ultima;
  }

  /**
   * NO SE SUELTA MÁS ALLÁ DE LA ÚLTIMA FOTO.
   *
   * Los huecos del final no son sitios: soltar ahí la foto 3 de un giro de
   * cuatro no la lleva a la casilla 20 —el orden se guarda seguido—, la lleva
   * al final. El gesto prometería una cosa y haría otra, así que esa zona
   * directamente no acepta.
   *
   * Es un campo y no un método porque el CDK se lo queda tal cual.
   */
  soltarSoloEntreLasFotos = (indice: number): boolean => indice <= this.ultimaConFoto;

  /**
   * La foto cambia de sitio y el orden nuevo se guarda.
   *
   * SE MUEVE PRIMERO Y SE GUARDA DESPUÉS: la mano acaba de soltar y el ojo
   * tiene que ver la foto donde la dejó; esperar al viaje de ida y vuelta se
   * siente como que el arrastre no cogió. Si la base lo rechaza, se vuelve a
   * leer lo que hay de verdad y se dice qué pasó.
   */
  async soltar(ev: CdkDragDrop<CasillaGiro[]>): Promise<void> {
    if (!this._id || !this.puedeEditar) { return; }
    if (ev.previousIndex === ev.currentIndex) { return; }

    // Antes de mover: si había huecos, el orden que se guarda los quita, y eso
    // hay que decirlo — la foto 5 pasa a ser la 3 y los números cambian solos.
    const habiaHuecos = this.ultimaConFoto + 1 !== this.cuantasTiene;

    moveItemInArray(this.casillas, ev.previousIndex, ev.currentIndex);
    // EL NÚMERO ES LA POSICIÓN, no una etiqueta que viaja con la foto: si no
    // se renumera, la rejilla queda con el 7 delante del 3.
    this.casillas.forEach((c, i) => c.orden = i + 1);

    this.ordenando = true;
    try {
      const ficheros = this.casillas.filter(c => !!c.imagen).map(c => c.imagen!);
      await firstValueFrom(this._servicio.ordenar360(this._id, ficheros));
      // Se relee: los `orden` de verdad los pone la base (seguidos, de 1 en
      // adelante), y así la ✕ de cada casilla apunta a la posición buena.
      await this.cargar(true);
      if (habiaHuecos) {
        this._toastr.info(
          'El orden quedó guardado y las fotos, seguidas: reordenar no deja huecos.',
          'Listo', { timeOut: 8000 });
      }
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar el orden', 'Error',
                         { timeOut: 15000, closeButton: true });
      await this.cargar(true);
    } finally {
      this.ordenando = false;
    }
  }

  /**
   * Compacta el giro: quita los huecos y deja las fotos seguidas.
   *
   * Hace falta porque la cámara no siempre numera las fotos como gira el
   * producto, y porque al quitar una en medio queda un hueco que el visor ve
   * como un salto.
   */
  async compactar(): Promise<void> {
    if (!this._id) { return; }
    const ficheros = this.casillas.filter(c => !!c.imagen).map(c => c.imagen!);
    if (!ficheros.length) { return; }

    try {
      await firstValueFrom(this._servicio.ordenar360(this._id, ficheros));
      await this.cargar();
      this._toastr.success('Las fotos quedaron seguidas, sin huecos', 'Listo');
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo reordenar', 'Error',
                         { timeOut: 15000, closeButton: true });
    }
  }

  /** Borra las 36 de golpe. SIN PAPELERA. */
  async borrarTodo(): Promise<void> {
    if (!this._id || !this.cuantasTiene) { return; }
    if (this.enUso) {
      this._toastr.info('Hay secciones enseñando este giro: quítalas primero', 'No se puede',
                        { timeOut: 12000 });
      return;
    }
    if (!confirm('Se borran las ' + this.cuantasTiene + ' fotos del giro'
                 + (this.nombre ? ' de «' + this.nombre + '»' : '')
                 + '.\n\nEsto no tiene papelera. ¿Seguir?')) { return; }

    try {
      const res: any = await firstValueFrom(this._servicio.delete360(this._id));
      this._toastr.success(res?.message ?? 'Giro borrado', 'Listo');
      await this.cargar();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo borrar', 'Error',
                         { timeOut: 20000, closeButton: true });
    }
  }

  porOrden(_i: number, c: CasillaGiro): number { return c.orden; }
}
