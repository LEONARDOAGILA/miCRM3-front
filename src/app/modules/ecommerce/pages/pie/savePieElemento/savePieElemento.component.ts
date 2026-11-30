import { Component, Input, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
// FormsModule va aparte del reactivo: las filas de iconos se escriben con
// `[(ngModel)]` porque no son parte del formulario —se guardan al momento, una
// por una—. Sin él, NG0201 al pintar y el bloque se queda vacío.
import {
  FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators,
} from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { PieService } from '../../../services/pie.service';
import {
  COLORES_SUGERIDOS, ElementoPieModel, FORMAS_ICONO, FormaIcono, IconoPieModel,
  PieModel, TIPOS_ELEMENTO, TIPOS_ICONOS, TipoElemento, TipoIconos, TOPES, tipoElemento,
} from '../../../interfaces/pieModel';

import { CampoTextoComponent } from '../../../../../components/campos/campoTexto/campoTexto.component';
import { CampoNumeroEnteroComponent } from '../../../../../components/campos/campoNumeroEntero/campoNumeroEntero.component';
import { CheckboxComponent } from '../../../../../components/campos/checkbox/checkbox.component';
import { CampoColorComponent } from '../../../../../components/campos/campoColor/campoColor.component';
import { CampoIconoTiendaComponent } from '../../../../../components/campos/campoIconoTienda/campoIconoTienda.component';
import { IconoTiendaComponent } from '../../../../../components/campos/campoIconoTienda/iconoTienda.component';

/**
 * UN ELEMENTO DE UNA COLUMNA DEL PIE: un enlace, un párrafo, una imagen o una
 * franja de iconos.
 *
 * EL TIPO SE ELIGE AL CREAR Y NO SE CAMBIA. Convertir un párrafo en una franja
 * de iconos dejaría media ficha contestando a otra pregunta —el texto, el
 * alto, la forma—, y nadie sabría qué se guardó y qué se perdió. Para cambiar
 * de tipo se borra y se crea: es un clic más y no hay dudas.
 *
 * DÓNDE VA LO DICE QUIEN ABRE LA VENTANA, no esta ficha: `columnaId` para una
 * columna, `padreId` para colgarlo de un enlace, y ninguno de los dos para la
 * franja de los derechos. Mover algo de sitio es ARRASTRARLO, y mezclarlo aquí
 * dejaría dos caminos para lo mismo.
 *
 * LOS ICONOS DE UNA FRANJA SE GUARDAN AL MOMENTO, cada uno por su cuenta, y no
 * con el botón «Guardar»: cuelgan del elemento, así que en una franja nueva el
 * bloque no sale hasta que se guarda por primera vez. Es lo mismo que hace la
 * imagen de una columna.
 */
@Component({
  selector: 'app-savePieElemento',
  templateUrl: './savePieElemento.component.html',
  styleUrls: ['./savePieElemento.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule, ReactiveFormsModule, FormsModule,
    CampoTextoComponent, CampoNumeroEnteroComponent, CheckboxComponent,
    CampoColorComponent, CampoIconoTiendaComponent, IconoTiendaComponent,
  ],
})
export class SavePieElementoComponent implements OnInit {

  /** El que se modifica; sin él, se crea. */
  @Input() elemento: ElementoPieModel | null = null;

  /** En qué columna nace. */
  @Input() columnaId: number | null = null;

  /** O de qué enlace cuelga (entonces la columna la saca de su padre). */
  @Input() padreId: number | null = null;

  /** O, sin los dos, en qué pie va su franja de derechos. */
  @Input() pieId: number | null = null;

  /** Para decir en la cabecera dónde se está metiendo. */
  @Input() dondeVa = '';

  /** Con qué tipo nace, si quien abre la ventana ya lo eligió. */
  @Input() tipoInicial: TipoElemento = 'enlace';

  /** En la franja de derechos sólo caben enlaces, así que no se elige tipo. */
  @Input() soloEnlace = false;

  public form!: FormGroup;
  public guardando = false;
  public tipo: TipoElemento = 'enlace';

  public readonly tipos = TIPOS_ELEMENTO;
  public readonly tiposIconos = TIPOS_ICONOS;
  public readonly formas = FORMAS_ICONO;
  public readonly paleta = COLORES_SUGERIDOS;
  public readonly topes = TOPES;

  private fb = inject(FormBuilder);
  private _pieService = inject(PieService);
  private _toastr = inject(ToastrService);
  public activeModal = inject(NgbActiveModal);

  get esNuevo(): boolean { return this.elemento === null; }
  get esGuardado(): boolean { return !this.esNuevo; }

  get tipoActual() { return tipoElemento(this.tipo); }

  get titulo(): string {
    if (!this.esNuevo) { return 'Modificar ' + this.tipoActual.nombre.toLowerCase(); }
    return this.dondeVa ? `Nuevo en «${this.dondeVa}»` : 'Nuevo elemento';
  }

  /** Los dos que llevan texto y estilo; la imagen y la franja no. */
  get llevaTexto(): boolean { return this.tipo === 'enlace' || this.tipo === 'parrafo'; }

  get ctrlActivo(): FormControl { return this.form.controls['activo'] as FormControl; }
  get ctrlTipoIconos(): FormControl { return this.form.controls['iconos_tipo'] as FormControl; }
  get ctrlForma(): FormControl { return this.form.controls['forma'] as FormControl; }

  /** El sitio donde se guarda un color, para el cuentagotas. */
  valorColor(campo: string): string {
    return (this.form?.controls[campo]?.value ?? '') || '#ffffff';
  }

  hayColor(campo: string): boolean {
    return !!this.form?.controls[campo]?.value;
  }

  ponerColor(campo: string, color: string): void {
    this.form.controls[campo].setValue((color ?? '').trim() || null);
    this.form.markAsDirty();
  }

  /** Lo que va a hacer al pincharlo, en vez de esconderlo tras una casilla. */
  get avisoPestana(): string {
    const enlace: string = (this.form?.controls['enlace']?.value ?? '').trim();
    if (!enlace) { return ''; }
    return enlace.startsWith('https://')
      ? 'Va a otro sitio: se abrirá en una pestaña nueva.'
      : 'Es de la propia tienda: se abrirá en la misma pestaña.';
  }

  ngOnInit(): void {
    const e: any = this.elemento ?? {};
    this.tipo = this.esNuevo
      ? (this.soloEnlace ? 'enlace' : this.tipoInicial)
      : (e.tipo ?? 'enlace');

    this.form = this.fb.group({
      // Un párrafo llega a 500; el texto de un enlace, a 60. El tope lo pone
      // `topeTexto` según el tipo, y el servidor lo vuelve a comprobar.
      texto:  [e.texto ?? '', [Validators.required, Validators.maxLength(500)]],
      enlace: [e.enlace ?? '', [Validators.maxLength(250)]],
      icono:  [e.icono ?? ''],
      activo: [e.activo !== false],

      // Entre qué fechas se ve. Vacías: siempre.
      desde: [e.desde ?? ''],
      hasta: [e.hasta ?? ''],

      // Cómo se pinta. En nulo = lo que diga el pie, que es lo normal.
      negrita:     [e.negrita === true],
      cursiva:     [e.cursiva === true],
      mayusculas:  [e.mayusculas === true],
      tamano:      [e.tamano ?? null, [Validators.min(8), Validators.max(40)]],
      color:       [e.color ?? null],
      color_icono: [e.color_icono ?? null],

      // El elemento imagen (el fichero va por su puerta)
      imagen_alt: [e.imagen_alt ?? '', [Validators.maxLength(150)]],
      ancho:      [e.ancho ?? null, [Validators.min(20), Validators.max(400)]],

      // La franja de iconos
      iconos_tipo:       [e.iconos_tipo ?? 'redes' as TipoIconos],
      forma:             [e.forma ?? 'circulo' as FormaIcono],
      alto:              [e.alto ?? null, [Validators.min(16), Validators.max(80)]],
      color_fondo_icono: [e.color_fondo_icono ?? null],
      color_contorno:    [e.color_contorno ?? null],
    });

    this.imagenUrl = e.imagen_url ?? null;
    this.iconos = [...(e.iconos ?? [])];
  }

  /** El tope del texto, que depende del tipo. */
  get topeTexto(): number { return this.tipo === 'parrafo' ? 500 : 60; }

  elegirTipo(tipo: TipoElemento): void {
    if (!this.esNuevo) { return; }
    this.tipo = tipo;
    // El texto de un enlace es corto; el de un párrafo, largo. Lo escrito se
    // queda: cambiar de idea no puede borrar lo que ya se escribió.
    this.form.controls['texto'].setValidators(
      [Validators.required, Validators.maxLength(this.topeTexto)]);
    this.form.controls['texto'].updateValueAndValidity();
  }

  // ================================================================
  // LA IMAGEN (tipo «imagen»)
  // ================================================================

  public imagenUrl: string | null = null;
  public subiendo = false;
  /** Lo que devolvió la última llamada que YA guardó algo. */
  private pieActualizado: PieModel | null = null;

  get hayImagen(): boolean { return !!this.imagenUrl; }

  async elegirImagen(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    // Se limpia siempre: sin esto, elegir DOS VECES el mismo fichero no
    // dispara el evento y parece que la pantalla se quedó colgada
    entrada.value = '';
    if (!archivo || this.subiendo || !this.elemento) { return; }

    this.subiendo = true;
    try {
      const res: any = await firstValueFrom(
        this._pieService.subirImagenElemento(this.elemento.id, archivo));
      this.recogerPie(res);
      this._toastr.success(res?.message ?? 'Imagen guardada', 'Listo');
    } catch (err: any) {
      this._toastr.error(err?.error?.message ?? 'No se pudo subir la imagen', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.subiendo = false;
    }
  }

  async quitarImagen(): Promise<void> {
    if (this.subiendo || !this.hayImagen || !this.elemento) { return; }

    this.subiendo = true;
    try {
      const res: any = await firstValueFrom(
        this._pieService.quitarImagenElemento(this.elemento.id));
      this.recogerPie(res);
      this._toastr.success(res?.message ?? 'Imagen quitada', 'Listo');
    } catch (err: any) {
      this._toastr.error(err?.error?.message ?? 'No se pudo quitar la imagen', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.subiendo = false;
    }
  }

  // ================================================================
  // LOS ICONOS DE LA FRANJA (tipo «iconos»)
  // ================================================================

  public iconos: IconoPieModel[] = [];
  /** El que se está escribiendo; null = ninguno. */
  public iconoNuevo: { red: string; imagen_alt: string; enlace: string } | null = null;
  public trabajandoIcono = false;

  get esDeLogos(): boolean { return this.ctrlTipoIconos.value === 'logos'; }
  get cabenMasIconos(): boolean { return this.iconos.length < TOPES.iconos; }

  empezarIcono(): void {
    if (!this.cabenMasIconos) {
      this._toastr.info(`La franja ya tiene ${TOPES.iconos} iconos, que es el tope.`, 'No caben más');
      return;
    }
    this.iconoNuevo = { red: '', imagen_alt: '', enlace: '' };
  }

  async guardarIcono(): Promise<void> {
    if (!this.iconoNuevo || !this.elemento || this.trabajandoIcono) { return; }

    // En una franja de REDES el nombre del dibujo es lo único imprescindible;
    // en una de LOGOS la fila nace vacía y el fichero se sube después
    if (!this.esDeLogos && !this.iconoNuevo.red.trim()) {
      this._toastr.error('Elija el dibujo de la red.', 'Falta el dibujo');
      return;
    }

    this.trabajandoIcono = true;
    try {
      const res: any = await firstValueFrom(this._pieService.addIcono({
        elemento_id: this.elemento.id,
        red:         this.esDeLogos ? null : this.iconoNuevo.red.trim(),
        imagen_alt:  this.iconoNuevo.imagen_alt.trim() || null,
        enlace:      this.iconoNuevo.enlace.trim() || null,
      }));
      this.recogerPie(res);
      this.iconoNuevo = null;
      this._toastr.success(res?.message ?? 'Icono agregado', 'Listo');
    } catch (err: any) {
      this._toastr.error(err?.error?.message ?? 'No se pudo agregar el icono', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajandoIcono = false;
    }
  }

  async alternarIcono(icono: IconoPieModel): Promise<void> {
    if (this.trabajandoIcono) { return; }

    this.trabajandoIcono = true;
    try {
      const res: any = await firstValueFrom(
        this._pieService.editIcono(icono.id, { activo: !icono.activo }));
      this.recogerPie(res);
    } catch (err: any) {
      this._toastr.error(err?.error?.message ?? 'No se pudo cambiar el icono', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.trabajandoIcono = false;
    }
  }

  async borrarIcono(icono: IconoPieModel): Promise<void> {
    if (this.trabajandoIcono) { return; }
    if (!confirm(`¿Quitar «${icono.red || icono.imagen_alt || 'este icono'}» de la franja?`)) { return; }

    this.trabajandoIcono = true;
    try {
      const res: any = await firstValueFrom(this._pieService.deleteIcono(icono.id));
      this.recogerPie(res);
      this._toastr.success(res?.message ?? 'Icono quitado', 'Listo');
    } catch (err: any) {
      this._toastr.error(err?.error?.message ?? 'No se pudo quitar el icono', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.trabajandoIcono = false;
    }
  }

  /** El logo de un icono de una franja de logos. */
  async subirLogo(icono: IconoPieModel, evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = '';
    if (!archivo || this.trabajandoIcono) { return; }

    this.trabajandoIcono = true;
    try {
      const res: any = await firstValueFrom(this._pieService.subirImagenIcono(icono.id, archivo));
      this.recogerPie(res);
      this._toastr.success(res?.message ?? 'Logo guardado', 'Listo');
    } catch (err: any) {
      this._toastr.error(err?.error?.message ?? 'No se pudo subir el logo', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajandoIcono = false;
    }
  }

  /**
   * Del pie que devuelve el servidor, lo de ESTE elemento.
   *
   * Hay que buscarlo: el servidor devuelve el pie entero, y lo que cambió
   * puede estar en cualquier columna o en los derechos.
   */
  private recogerPie(res: any): void {
    const pie: PieModel | null = res?.data ?? null;
    if (!pie || !this.elemento) { return; }
    this.pieActualizado = pie;

    const todos = [
      ...(pie.columnas ?? []).flatMap(c => c.elementos ?? []),
      ...(pie.derechos ?? []),
    ];
    const mio = todos.find(e => e.id === this.elemento!.id);
    if (!mio) { return; }

    this.imagenUrl = mio.imagen_url ?? null;
    this.iconos = [...(mio.iconos ?? [])];
  }

  /**
   * Cerrar sin guardar.
   *
   * SI SE SUBIÓ UNA IMAGEN O SE TOCARON LOS ICONOS, eso YA está guardado: se
   * cierra devolviendo el pie para que la pantalla de detrás no enseñe lo de
   * antes.
   */
  cerrar(): void {
    if (this.pieActualizado) {
      this.activeModal.close(this.pieActualizado);
    } else {
      this.activeModal.dismiss();
    }
  }

  async guardar(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.guardando) { return; }

    this.guardando = true;
    const v = this.form.getRawValue();

    // SÓLO LO QUE USA SU TIPO: mandar el alto de los iconos en un párrafo
    // llenaría la fila de valores que no contestan a nada, y en la auditoría
    // parecerían cambios de verdad.
    const payload: any = {
      texto:  (v.texto ?? '').trim(),
      activo: v.activo !== false,
      desde:  (v.desde ?? '') || null,
      hasta:  (v.hasta ?? '') || null,
    };

    if (this.esNuevo) {
      payload.tipo = this.tipo;
      if (this.padreId)        { payload.padre_id = this.padreId; }
      else if (this.columnaId) { payload.columna_id = this.columnaId; }
      else                     { payload.pie_id = this.pieId; }
    }

    if (this.tipo === 'enlace') {
      payload.enlace = (v.enlace ?? '').trim() || null;
      payload.icono  = (v.icono ?? '').trim() || null;
      payload.color_icono = v.color_icono || null;
    }

    if (this.llevaTexto) {
      payload.negrita    = v.negrita === true;
      payload.cursiva    = v.cursiva === true;
      payload.mayusculas = v.mayusculas === true;
      // Vacío es NULO, no cero: «el tamaño que le dé la tienda»
      payload.tamano = Number(v.tamano) || null;
      payload.color  = v.color || null;
    }

    if (this.tipo === 'imagen') {
      payload.imagen_alt = (v.imagen_alt ?? '').trim() || null;
      payload.ancho      = Number(v.ancho) || null;
      payload.enlace     = (v.enlace ?? '').trim() || null;
    }

    if (this.tipo === 'iconos') {
      payload.iconos_tipo       = v.iconos_tipo || 'redes';
      payload.forma             = v.forma || 'circulo';
      payload.alto              = Number(v.alto) || null;
      payload.color_icono       = v.color_icono || null;
      payload.color_fondo_icono = v.color_fondo_icono || null;
      payload.color_contorno    = v.color_contorno || null;
    }

    try {
      const res: any = await firstValueFrom(this.esNuevo
        ? this._pieService.addElemento(payload)
        : this._pieService.editElemento(this.elemento!.id, payload));

      this._toastr.success(res?.message ?? 'Guardado', 'Listo');
      // Vuelve el pie entero: la pantalla lo pinta tal cual
      this.activeModal.close(res?.data ?? true);

    } catch (err: any) {
      this._toastr.error(err?.error?.message ?? 'No se pudo guardar', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.guardando = false;
    }
  }
}
