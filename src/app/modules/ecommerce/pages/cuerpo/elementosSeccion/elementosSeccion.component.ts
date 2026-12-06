import {
  Component, Input, Output, EventEmitter, inject, ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormControl, FormGroup } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { ElementoService } from '../../../services/elemento.service';
import { CampoPlantillaComponent } from '../campoPlantilla/campoPlantilla.component';
import {
  ContenidoPlantilla, ElementoSeccion, CampoPlantilla,
  elementosDe, soloLoCambiadoDelElemento, faltanEnLista, medidaRecomendada,
} from '../../../interfaces/seccionModel';

/**
 * UNA DE LAS LISTAS QUE LLEVA UNA SECCIÓN POR DENTRO.
 *
 * Los logos de una cinta de marcas, las tarjetas de una vitrina, las frases de
 * una cinta promocional, la imagen de un banner. Cada lista es un
 * `plantilla_contenidos` y lo que hay dentro son `seccion_elementos`.
 *
 * ESTO NO ES UNA GALERÍA. Una galería es una pantalla con vida propia —con su
 * papelera y sus imágenes programadas por fechas— que varias secciones pueden
 * APUNTAR. Esto es contenido que no existe fuera de su sección y se va con
 * ella; por eso se edita aquí dentro y no hay dónde «ir a verlo».
 *
 * ----------------------------------------------------------------------------
 * SE GUARDA AL VUELO, NO CON UN BOTÓN
 * ----------------------------------------------------------------------------
 * Subir una imagen ya escribe en la base —el fichero tiene que ir a algún
 * sitio—, así que un «Guardar» para los textos de al lado dejaría media fila
 * guardada y media no. Cada cambio se manda cuando el campo pierde el foco.
 *
 * ----------------------------------------------------------------------------
 * LA PANTALLA NO SABE QUÉ CAMPOS TIENE CADA ELEMENTO
 * ----------------------------------------------------------------------------
 * Los dibuja recorriendo `contenido.campos`, igual que la sección recorre los
 * suyos. Un tipo nuevo con una lista nueva no toca este fichero.
 */
@Component({
  selector: 'app-elementos-seccion',
  standalone: true,
  templateUrl: './elementosSeccion.component.html',
  styleUrls: ['./elementosSeccion.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CampoPlantillaComponent],
})
export class ElementosSeccionComponent {

  @Input({ required: true }) seccionId!: number;
  @Input({ required: true }) contenido!: ContenidoPlantilla;

  @Input() set elementos(v: ElementoSeccion[]) {
    this._todos = v ?? [];
    this.rehacerFormularios();
  }

  @Input() puedeCrear = false;
  @Input() puedeEditar = false;
  @Input() puedeEliminar = false;

  /** La lista entera, ya actualizada: quien escuche la guarda y repinta. */
  @Output() cambiada = new EventEmitter<ElementoSeccion[]>();

  private _todos: ElementoSeccion[] = [];

  /** Un formulario por elemento, por su id. */
  public formularios: Record<number, FormGroup> = {};

  /** El que está subiendo o guardando ahora mismo (para el spinner de su fila). */
  public trabajando: number | null = null;
  public anadiendo = false;

  private _elementoService = inject(ElementoService);
  private _toastr = inject(ToastrService);

  // -------------------------------------------------------------- lo que hay

  get mios(): ElementoSeccion[] {
    return elementosDe(this._todos, this.contenido?.id);
  }

  get cuantos(): number { return this.mios.length; }

  get lleno(): boolean {
    return this.contenido.maximo !== null && this.cuantos >= this.contenido.maximo;
  }

  /** «Faltan 2» cuando no llega al mínimo; null cuando ya llega. */
  get falta(): string | null {
    return faltanEnLista(this.contenido, this.cuantos);
  }

  get medida(): string | null { return medidaRecomendada(this.contenido); }

  /** Si esta lista ES de imágenes: sin fichero no hay elemento que crear. */
  get conImagen(): boolean { return this.contenido.tipo === 'imagen'; }

  /**
   * Si el elemento PUEDE llevar imagen aunque no sea una lista de imágenes.
   *
   * La pieza de una cinta es una frase, un ícono, o las dos cosas: se añade
   * vacía y la imagen se pone después, si se quiere. Por eso no vale
   * `conImagen` para las dos preguntas —«¿se añade subiendo?» y «¿tiene
   * hueco de foto?»—, que es lo que había y dejaba las piezas sin manera de
   * ponerles el ícono.
   */
  get llevaFoto(): boolean {
    return this.contenido.tipo === 'imagen' || this.contenido.tipo === 'pieza';
  }

  get tope(): string {
    const { minimo, maximo } = this.contenido;
    if (maximo === null) { return minimo > 0 ? 'desde ' + minimo : 'sin tope'; }
    if (minimo === maximo) { return 'exactamente ' + maximo; }
    return 'de ' + minimo + ' a ' + maximo;
  }

  get pesoMaximo(): string | null {
    const kb = this.contenido.peso_maximo_kb;
    if (!kb) { return null; }
    return kb >= 1024 ? (kb / 1024) + ' MB' : kb + ' KB';
  }

  campos(): CampoPlantilla[] {
    return (this.contenido.campos ?? []).slice().sort((a, b) => a.orden - b.orden || a.id - b.id);
  }

  formulario(e: ElementoSeccion): FormGroup {
    return this.formularios[e.id];
  }

  // ------------------------------------------------------------- plegarlas

  /**
   * LAS FILAS SE PLIEGAN Y SÓLO SE VE SU RESUMEN.
   *
   * Una cinta lleva hasta treinta frases, cada una con su texto, su color y su
   * «se ve»: desplegadas todas, la pantalla es un muro y no se distingue ni
   * cuántas hay ni en qué orden van, que es lo primero que se mira. Igual que
   * en la oficina, y que los grupos de ajustes de al lado.
   */
  private abiertos = new Set<number>();

  /** Los que ya se miraron al llegar: para no volver a abrir lo que se cerró. */
  private yaMirados = new Set<number>();

  /** Con uno solo, o sin campos que esconder, no hay nada que plegar. */
  get sePliega(): boolean {
    return this.campos().length > 0 && this.cuantos > 1;
  }

  abierto(e: ElementoSeccion): boolean {
    return !this.sePliega || this.abiertos.has(e.id);
  }

  alternar(e: ElementoSeccion): void {
    if (!this.sePliega) { return; }
    if (this.abiertos.has(e.id)) { this.abiertos.delete(e.id); } else { this.abiertos.add(e.id); }
  }

  get todosAbiertos(): boolean {
    return this.cuantos > 0 && this.mios.every(e => this.abiertos.has(e.id));
  }

  alternarTodos(): void {
    const abrir = !this.todosAbiertos;
    for (const e of this.mios) {
      if (abrir) { this.abiertos.add(e.id); } else { this.abiertos.delete(e.id); }
    }
  }

  /**
   * Lo escrito en la fila, para reconocerla sin abrirla.
   *
   * Los dos primeros textos y ya: el resumen es una línea, y una línea que se
   * parte en tres deja de ser un resumen.
   */
  resumen(e: ElementoSeccion): string {
    return this.campos()
      .filter(c => c.tipo === 'texto' || c.tipo === 'texto_formato')
      .map(c => String(e.valores?.[c.clave] ?? '').trim())
      .filter(t => t)
      .slice(0, 2)
      .join(' · ');
  }

  /** El color de la fila, para la muestra del resumen (la frase va en él). */
  colorDe(e: ElementoSeccion): string | null {
    const c = this.campos().find(x => x.tipo === 'color');
    if (!c) { return null; }
    const v = e.valores?.[c.clave];
    return (v === null || v === undefined || v === '' ? c.defecto : String(v)) || null;
  }

  /** Apagada a propósito: hay que verlo con la fila cerrada o no se entiende. */
  oculto(e: ElementoSeccion): boolean {
    const c = this.campos().find(x => x.tipo === 'booleano' && x.clave === 'visible');
    if (!c) { return false; }
    const v = e.valores?.[c.clave];
    const crudo = (v === null || v === undefined || v === '') ? c.defecto : v;
    return String(crudo) === 'false';
  }

  /**
   * Le falta un dato que no se puede dejar vacío y la plantilla no lo rellena.
   *
   * Una fila así nace ABIERTA: si no, lo que falta se queda escondido detrás
   * de un resumen vacío y hay que ir abriéndolas una a una para encontrarlo.
   */
  private faltaDato(e: ElementoSeccion): boolean {
    return this.campos().some(c => {
      if (!c.obligatorio || c.defecto !== null) { return false; }
      const v = e.valores?.[c.clave];
      return v === null || v === undefined || String(v).trim() === '';
    });
  }

  // ------------------------------------------------------------ formularios

  /**
   * Un formulario por fila, con los valores CRUDOS.
   *
   * Crudos y no resueltos: el control vacío quiere decir «el de la plantilla»,
   * y es lo que mantiene el elemento atado al catálogo. El valor de fábrica se
   * enseña de fondo, en el `placeholder`.
   */
  private rehacerFormularios(): void {
    const nuevos: Record<number, FormGroup> = {};
    for (const e of this.mios) {
      // SE REUSA EL QUE YA HABÍA si el elemento sigue siendo el mismo: si se
      // rehiciera en cada respuesta, escribir en un campo y que llegue la
      // respuesta de otro borraría lo que se estaba escribiendo.
      if (this.formularios[e.id]) {
        nuevos[e.id] = this.formularios[e.id];
        continue;
      }
      const controles: Record<string, FormControl> = {};
      for (const c of this.campos()) {
        controles[c.clave] = new FormControl(e.valores?.[c.clave] ?? '');
      }
      nuevos[e.id] = new FormGroup(controles);
    }
    this.formularios = nuevos;

    // AL QUE LE FALTE UN DATO OBLIGATORIO SE LE ABRE, PERO UNA SOLA VEZ: si se
    // mirara en cada respuesta, una fila que se cerró a sabiendas volvería a
    // abrirse sola al guardar la de al lado.
    for (const e of this.mios) {
      if (this.yaMirados.has(e.id)) { continue; }
      this.yaMirados.add(e.id);
      if (this.faltaDato(e)) { this.abiertos.add(e.id); }
    }
  }

  // -------------------------------------------------------------- escribir

  /** Añade uno. Con imagen si la lista la lleva; vacío si son piezas. */
  async anadir(ev?: Event): Promise<void> {
    const entrada = ev?.target as HTMLInputElement | undefined;
    const fichero = entrada?.files?.[0] ?? null;

    if (this.conImagen && !fichero) { return; }

    // LO QUE SE ACABA DE AÑADIR NACE ABIERTO: se añade para escribir en ello,
    // y plegado no habría dónde.
    const antes = new Set(this.mios.map(x => x.id));

    this.anadiendo = true;
    try {
      const res: any = await firstValueFrom(
        this._elementoService.addElemento(this.seccionId, this.contenido.id, {}, fichero));
      this.aplicar(res);
      for (const e of this.mios) {
        if (!antes.has(e.id)) { this.abiertos.add(e.id); }
      }
      this._toastr.success(res?.message ?? 'Añadido', 'Listo');
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo añadir', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.anadiendo = false;
      // SE LIMPIA EL <input file> o elegir DOS VECES EL MISMO FICHERO no
      // dispara el `change`: el navegador ve el mismo valor y se calla.
      if (entrada) { entrada.value = ''; }
    }
  }

  /** Cambia la imagen de uno (o le pone la de celular). */
  async cambiarImagen(e: ElementoSeccion, ev: Event, cual: 'pc' | 'movil'): Promise<void> {
    const entrada = ev.target as HTMLInputElement;
    const fichero = entrada.files?.[0];
    if (!fichero) { return; }

    this.trabajando = e.id;
    try {
      const res: any = await firstValueFrom(
        this._elementoService.imagenElemento(e.id, fichero, cual));
      this.aplicar(res);
    } catch (err: any) {
      this._toastr.error(err?.error?.message ?? 'No se pudo guardar la imagen', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = null;
      entrada.value = '';
    }
  }

  async quitarImagen(e: ElementoSeccion, cual: 'pc' | 'movil'): Promise<void> {
    this.trabajando = e.id;
    try {
      const res: any = await firstValueFrom(this._elementoService.quitarImagen(e.id, cual));
      this.aplicar(res);
    } catch (err: any) {
      this._toastr.error(err?.error?.message ?? 'No se pudo quitar la imagen', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = null;
    }
  }

  /**
   * Guarda los textos de una fila.
   *
   * SE LLAMA AL SALIR DEL CAMPO y no en cada tecla: una petición por letra
   * escrita sería una tormenta, y el back valida con la base en cada una.
   */
  async guardar(e: ElementoSeccion): Promise<void> {
    const f = this.formulario(e);
    if (!f || !f.dirty) { return; }

    const valores = soloLoCambiadoDelElemento(this.contenido, f.getRawValue());

    this.trabajando = e.id;
    try {
      const res: any = await firstValueFrom(this._elementoService.editElemento(e.id, valores));
      f.markAsPristine();
      this.aplicar(res);
    } catch (err: any) {
      this._toastr.error(err?.error?.message ?? 'No se pudo guardar', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = null;
    }
  }

  /** Lo sube o lo baja un puesto. */
  async mover(e: ElementoSeccion, hacia: -1 | 1): Promise<void> {
    const lista = this.mios.slice();
    const i = lista.findIndex(x => x.id === e.id);
    const j = i + hacia;
    if (i < 0 || j < 0 || j >= lista.length) { return; }

    [lista[i], lista[j]] = [lista[j], lista[i]];

    this.trabajando = e.id;
    try {
      const res: any = await firstValueFrom(this._elementoService.ordenarElementos(
        this.seccionId, this.contenido.id, lista.map(x => x.id)));
      this.aplicar(res);
    } catch (err: any) {
      this._toastr.error(err?.error?.message ?? 'No se pudo mover', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = null;
    }
  }

  /** Lo borra. SIN PAPELERA: es un trozo de la sección, no un registro. */
  async borrar(e: ElementoSeccion): Promise<void> {
    this.trabajando = e.id;
    try {
      const res: any = await firstValueFrom(this._elementoService.deleteElemento(e.id));
      delete this.formularios[e.id];
      this.aplicar(res);
      // El back avisa cuando la lista se queda por debajo de su mínimo: eso no
      // es un error —se está reemplazando uno— pero conviene decirlo.
      if (res?.message && res.message.includes('al menos')) {
        this._toastr.info(res.message, 'Ojo', { timeOut: 10000 });
      }
    } catch (err: any) {
      this._toastr.error(err?.error?.message ?? 'No se pudo borrar', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = null;
    }
  }

  /** La respuesta trae la lista ENTERA de la sección: se pasa hacia arriba. */
  private aplicar(res: any): void {
    const lista: ElementoSeccion[] = res?.data ?? [];
    this._todos = lista;
    this.rehacerFormularios();
    this.cambiada.emit(lista);
  }

  /** Para el `@for`: el id, que es lo único estable. */
  porId(_i: number, e: ElementoSeccion): number { return e.id; }
}
