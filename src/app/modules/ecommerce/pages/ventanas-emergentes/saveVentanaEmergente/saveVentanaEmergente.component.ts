import {
  Component, Input, OnInit, inject, ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { VentanaEmergenteService } from '../../../services/ventanaEmergente.service';
import {
  CATALOGOS_VENTANA_VACIOS, CatalogosVentana, ICONOS_PRESENTACION, ICONOS_TIPO_VENTANA,
  PresentacionVentana, TipoVentana, VentanaEmergenteModel, rangoVentana,
} from '../../../interfaces/ventanaEmergenteModel';

import { CampoTextoComponent } from '../../../../../components/campos/campoTexto/campoTexto.component';
import { ComboComponent } from '../../../../../components/campos/combo/combo.component';

/**
 * LA FICHA de una ventana emergente.
 *
 * Dos columnas: a la izquierda qué se enseña y cuándo, a la derecha una VISTA
 * PREVIA de verdad —el fichero ya subido, dentro de un boceto de la tienda y
 * con la presentación elegida— para ver cómo va a quedar antes de encenderla.
 *
 * ----------------------------------------------------------------------------
 * EL FICHERO SE SUBE AL ELEGIRLO, NO AL GUARDAR
 * ----------------------------------------------------------------------------
 * `subirImagen` / `subirVideo` lo dejan en el disco y devuelven su nombre; eso
 * es lo que se guarda en el campo y lo que viaja al guardar la ventana. Es lo
 * mismo que hace la oficina y es lo que permite VER el vídeo antes de decidir:
 * subirlo al guardar significaría no poder mirarlo hasta después.
 *
 * EL PRECIO son ficheros subidos que nadie llegó a usar si se cierra la ficha
 * sin guardar. Se paga a gusto.
 *
 * ----------------------------------------------------------------------------
 * «CÓMO SE CIERRA» ES UN SOLO CAMPO EN LA BASE
 * ----------------------------------------------------------------------------
 * `segundos`, con dos estados: NULL es «hasta que la cierren» y un número son
 * los segundos que dura. En pantalla son dos cosas —un par de opciones y una
 * cajita— porque no se eligen igual. Al guardar se vuelven a juntar: si el modo
 * es «cerrar», `segundos` va fuera del payload.
 *
 * ----------------------------------------------------------------------------
 * EL RESPALDO NO ES «SALE SIEMPRE»
 * ----------------------------------------------------------------------------
 * Una ventana marcada como respaldo (`predeterminada`) sale SÓLO los días en
 * que ninguna otra está en fecha, y por eso no lleva fechas: dárselas sería
 * decir dos cosas distintas sobre cuándo sale. La palanca esconde las fechas, y
 * la base lo vuelve a comprobar.
 *
 * Y AL REVÉS: una ventana encendida, sin fechas y sin ser el respaldo no
 * saldría NUNCA. Eso no se ve en ninguna parte, así que la base lo rechaza y
 * aquí se avisa antes de mandarlo.
 */
@Component({
  selector: 'app-saveVentanaEmergente',
  templateUrl: './saveVentanaEmergente.component.html',
  styleUrls: ['./saveVentanaEmergente.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule, ReactiveFormsModule,
    CampoTextoComponent, ComboComponent,
  ],
})
export class SaveVentanaEmergenteComponent implements OnInit {

  /** La ventana que se abre; {} para una nueva. */
  @Input() registro_selected: any = {};
  @Input() accion: 'add' | 'edit' | 'view' = 'add';

  public form!: FormGroup;
  public guardando = false;
  public subiendo = false;
  public enviado = false;

  /**
   * Los combos y los límites de los ficheros. ES UN CAMPO Y NO UN GETTER a
   * propósito: con un getter, cada ciclo de detección devuelve un array nuevo y
   * ng-select pierde lo elegido.
   */
  public catalogos: CatalogosVentana = CATALOGOS_VENTANA_VACIOS;
  public readonly iconosTipo = ICONOS_TIPO_VENTANA;
  public readonly iconosPresentacion = ICONOS_PRESENTACION;

  /** La dirección de lo que se está viendo en la previa (no el nombre). */
  public imagenUrl: string | null = null;
  public videoUrl: string | null = null;

  private _ventanaService = inject(VentanaEmergenteService);
  private _toastr = inject(ToastrService);
  private _fb = inject(FormBuilder);
  public activeModal = inject(NgbActiveModal);

  // ================================================================
  // Arranque
  // ================================================================

  get esView(): boolean { return this.accion === 'view'; }
  get esNuevo(): boolean { return !this.ventana?.id; }
  get ventana(): VentanaEmergenteModel | null {
    return this.registro_selected && this.registro_selected.id ? this.registro_selected : null;
  }
  get titulo(): string {
    return this.esNuevo ? 'Nueva ventana emergente'
                        : (this.esView ? 'Ver ventana emergente' : 'Editar ventana emergente');
  }

  ngOnInit(): void {
    const v = this.ventana;

    this.form = this._fb.group({
      nombre:         new FormControl(v?.nombre ?? '', [Validators.required, Validators.maxLength(100)]),
      tipo:           new FormControl<TipoVentana>(v?.tipo ?? 'imagen'),
      // El NOMBRE del fichero ya subido, no el fichero
      imagen:         new FormControl<string | null>(v?.imagen ?? null),
      video:          new FormControl<string | null>(v?.video ?? null),
      presentacion:   new FormControl<PresentacionVentana>(v?.presentacion ?? 'modal'),
      alcance:        new FormControl(v?.alcance ?? 'inicio'),
      enlace:         new FormControl(v?.enlace ?? '', [Validators.maxLength(250)]),
      enlace_nueva:   new FormControl(v?.enlace_nueva ?? false),
      repetir:        new FormControl(v?.repetir ?? false),
      // Encendido en las nuevas: casi todo anuncio lleva voz o música, y el
      // caso raro —el vídeo mudo— se corrige con la palanca. Al revés, quien
      // no la marcara se quedaría sin sonido sin saber por qué.
      sonido:         new FormControl(v ? (v.sonido ?? true) : true),
      // Sólo de pantalla: se vuelve a juntar con `segundos` al guardar
      modo:           new FormControl(v && v.segundos ? 'segundos' : 'cerrar'),
      segundos:       new FormControl(v?.segundos ?? 10),
      predeterminada: new FormControl(v?.predeterminada ?? false),
      desde:          new FormControl(v?.desde ?? ''),
      hasta:          new FormControl(v?.hasta ?? ''),
      activo:         new FormControl(v?.activo ?? true),
    });

    this.imagenUrl = v?.imagen_url ?? null;
    this.videoUrl = v?.video_url ?? null;

    if (this.esView) {
      this.form.disable();
    }

    this.cargarCatalogos();
  }

  /**
   * `app-campoTexto` pide un `FormControl`, y `form.get()` devuelve
   * `AbstractControl`: sin estos getters el chequeo estricto de plantillas se
   * queja. `app-combo` no los necesita porque va por `formControlName`.
   */
  get cNombre(): FormControl { return this.form.get('nombre') as FormControl; }
  get cEnlace(): FormControl { return this.form.get('enlace') as FormControl; }

  private async cargarCatalogos(): Promise<void> {
    try {
      const res: any = await firstValueFrom(this._ventanaService.catalogos());
      this.catalogos = res?.data ?? CATALOGOS_VENTANA_VACIOS;
    } catch {
      // Sin combos no se puede elegir, pero el formulario se abre igual y lo
      // dice: es mejor que un modal en blanco. Los límites de reserva son los
      // mismos que tiene PHP, así que el aviso del peso sigue siendo cierto.
      this.catalogos = CATALOGOS_VENTANA_VACIOS;
      this._toastr.warning('No se pudieron cargar los catálogos. Vuelva a abrir la ficha.', 'Aviso');
    }
  }

  // ================================================================
  // Lo que está elegido
  // ================================================================

  get tipo(): TipoVentana { return this.form.get('tipo')!.value; }
  get esVideo(): boolean { return this.tipo === 'video'; }
  get presentacion(): PresentacionVentana { return this.form.get('presentacion')!.value; }
  get esPantallaCompleta(): boolean { return this.presentacion === 'completa'; }
  get esRespaldo(): boolean { return !!this.form.get('predeterminada')!.value; }

  /** La dirección de lo que hay que enseñar, o null si todavía no se ha subido. */
  get ficheroUrl(): string | null {
    return this.esVideo ? this.videoUrl : this.imagenUrl;
  }

  /** Si ya tiene el fichero que su tipo necesita. */
  get tieneFichero(): boolean {
    return !!(this.esVideo ? this.form.get('video')!.value : this.form.get('imagen')!.value);
  }

  /** «jpg, png, webp o gif» / «mp4 o webm», para el aviso de debajo del botón. */
  get extensionesLegibles(): string {
    const lista = (this.esVideo ? this.catalogos.video : this.catalogos.imagen).extensiones ?? [];
    if (lista.length < 2) {
      return lista.join('');
    }
    return lista.slice(0, -1).join(', ') + ' o ' + lista[lista.length - 1];
  }

  get pesoMaximoMb(): number {
    return (this.esVideo ? this.catalogos.video : this.catalogos.imagen).mb;
  }

  /** Lo que acepta el `<input type="file">`. */
  get aceptaFichero(): string {
    const lista = (this.esVideo ? this.catalogos.video : this.catalogos.imagen).extensiones ?? [];
    return lista.map(e => '.' + e).join(',');
  }

  elegirTipo(id: string): void {
    if (this.esView) { return; }
    this.form.get('tipo')!.setValue(id);
  }

  elegirPresentacion(id: string): void {
    if (this.esView) { return; }
    this.form.get('presentacion')!.setValue(id);
  }

  // ================================================================
  // El fichero
  // ================================================================

  /**
   * Se subió un fichero: va al disco y lo que vuelve es su nombre.
   *
   * SE LIMPIA EL `input.value` ANTES de empezar: si no, volver a elegir el
   * mismo fichero no dispara `change` y parecería que el botón no hace nada.
   */
  async subirFichero(input: HTMLInputElement): Promise<void> {
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo || this.esView || this.subiendo) { return; }

    // El tope de verdad lo pone PHP, que es el que pesa el fichero; esto es
    // para no mandar 30 MB por la red y que lo rechacen al llegar.
    if (archivo.size > this.pesoMaximoMb * 1048576) {
      this._toastr.warning(
        `El fichero pesa ${(archivo.size / 1048576).toFixed(1)} MB y el máximo son `
        + `${this.pesoMaximoMb} MB.`, 'Aviso');
      return;
    }

    this.subiendo = true;
    try {
      const res: any = await firstValueFrom(this.esVideo
        ? this._ventanaService.subirVideo(archivo)
        : this._ventanaService.subirImagen(archivo));

      const nombre = res?.data?.nombre;
      const url = res?.data?.url ?? null;
      if (!nombre) {
        this._toastr.error('El servidor no devolvió el fichero subido', 'Error');
        return;
      }

      if (this.esVideo) {
        this.form.get('video')!.setValue(nombre);
        this.videoUrl = url;
      } else {
        this.form.get('imagen')!.setValue(nombre);
        this.imagenUrl = url;
      }

      this._toastr.success(res?.message ?? 'Fichero listo: se aplica al guardar', 'Listo');
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo subir el fichero', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.subiendo = false;
    }
  }

  // ================================================================
  // Validación de pantalla
  // ================================================================

  invalido(campo: string): boolean {
    const c = this.form.get(campo);
    return !!c && c.invalid && (c.touched || this.enviado);
  }

  get segundosInvalidos(): boolean {
    const v = this.form.getRawValue();
    if (v.modo !== 'segundos') {
      return false;
    }
    const n = Number(v.segundos);
    return !Number.isInteger(n) || n < this.catalogos.segundos_min || n > this.catalogos.segundos_max;
  }

  /**
   * El aviso de las fechas, o cadena vacía.
   *
   * Las mismas tres reglas que la base: el respaldo no lleva fechas; cualquier
   * otra encendida las lleva las dos; y «hasta» no puede ser antes de «desde».
   */
  get errorFechas(): string {
    if (this.esRespaldo) {
      return '';
    }
    const v = this.form.getRawValue();
    if (!v.desde && !v.hasta) {
      return v.activo
        ? 'Elija las fechas, o márquela como respaldo: encendida y sin fechas no saldría nunca.'
        : '';
    }
    if (!v.desde) {
      return 'Elija la fecha desde.';
    }
    if (!v.hasta) {
      return 'Elija la fecha hasta.';
    }
    // Se comparan los textos 'AAAA-MM-DD', que ordenan igual que las fechas:
    // pasarlos por `new Date` es medianoche UTC y en Ecuador eso es el día de
    // antes.
    return v.hasta < v.desde ? 'La fecha «hasta» no puede ser anterior a la fecha «desde».' : '';
  }

  /** Lo que se lee debajo de las fechas. */
  get rangoLegible(): string {
    const v = this.form?.getRawValue();
    return rangoVentana({
      desde: v?.desde || null,
      hasta: v?.hasta || null,
      predeterminada: !!v?.predeterminada,
    });
  }

  // ================================================================
  // Guardar
  // ================================================================

  async guardar(): Promise<void> {
    if (this.esView || this.guardando || this.subiendo) { return; }
    this.enviado = true;

    if (!this.tieneFichero) {
      this._toastr.warning(this.esVideo ? 'Suba el vídeo de la ventana.'
                                        : 'Suba la imagen de la ventana.', 'Aviso');
      return;
    }

    if (this.form.invalid || this.segundosInvalidos || this.errorFechas) {
      this.form.markAllAsTouched();
      this._toastr.warning(this.errorFechas || 'Revise los datos marcados', 'Aviso');
      return;
    }

    const v = this.form.getRawValue();

    // EL FICHERO DEL OTRO TIPO NO SE MANDA: la base lo pone a nulo igual, pero
    // mandarlo sería decirle que guarde una imagen en una ventana de vídeo, y
    // ahí lo que haría es reventar con el CHECK.
    const datos: any = {
      nombre:         String(v.nombre ?? '').trim(),
      tipo:           v.tipo,
      presentacion:   v.presentacion || 'modal',
      alcance:        v.alcance || 'inicio',
      enlace:         String(v.enlace ?? '').trim() || null,
      enlace_nueva:   !!v.enlace_nueva,
      repetir:        v.tipo === 'video' ? !!v.repetir : false,
      sonido:         v.tipo === 'video' ? !!v.sonido : false,
      predeterminada: !!v.predeterminada,
      // El respaldo no lleva fechas (la base las deja vacías igual)
      desde:          v.predeterminada ? null : (v.desde || null),
      hasta:          v.predeterminada ? null : (v.hasta || null),
      activo:         !!v.activo,
    };
    if (v.tipo === 'video') {
      datos.video = v.video;
    } else {
      datos.imagen = v.imagen;
    }

    // «Hasta que la cierren» se manda SIN el campo, no con un 0 ni con un null:
    // la base lo lee como NULL y es lo que la tienda entiende como «no se va
    // sola».
    if (v.modo === 'segundos') {
      datos.segundos = Number(v.segundos);
    }

    this.guardando = true;
    try {
      const id = this.ventana?.id;
      const res: any = await firstValueFrom(
        id ? this._ventanaService.editVentana(id, datos)
           : this._ventanaService.addVentana(datos),
      );
      this._toastr.success(res?.message ?? 'Ventana guardada', 'Listo');
      this.activeModal.close(true);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar la ventana', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.guardando = false;
    }
  }
}
