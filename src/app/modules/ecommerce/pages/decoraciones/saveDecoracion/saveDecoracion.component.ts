import {
  AfterViewInit, Component, ElementRef, Input, OnDestroy, OnInit, ViewChild, inject, ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { DecoracionService } from '../../../services/decoracion.service';
import {
  CATALOGOS_VACIOS, CatalogosDecoracion, DecoracionModel, ICONOS_EFECTO, rangoDecoracion,
} from '../../../interfaces/decoracionModel';
import { EfectoDecoracionCanvas } from '../../../interfaces/efectoDecoracion';

import { CampoTextoComponent } from '../../../../../components/campos/campoTexto/campoTexto.component';
import { ComboComponent } from '../../../../../components/campos/combo/combo.component';

/**
 * LA FICHA de una decoración de temporada.
 *
 * Dos columnas: a la izquierda qué es y cuándo sale, a la derecha una VISTA
 * PREVIA DE VERDAD —el mismo motor de canvas que usa la tienda, no una imagen
 * de muestra— cayendo sobre un boceto de la portada.
 *
 * LA VISTA PREVIA TIENE QUE SER EL MISMO DIBUJO QUE EL DE LA TIENDA o no sirve
 * de nada: por eso `interfaces/efectoDecoracion.ts` está duplicado byte a byte
 * con `miEcommerce/src/app/shared/utils/efecto-decoracion.util.ts`. Si se
 * cambia uno, hay que cambiar el otro; está dicho en la cabecera de los dos.
 *
 * «CÓMO APARECE» ES UN SOLO CAMPO EN LA BASE, `segundos`, con dos estados: NULL
 * es «todo el tiempo» y un número son los segundos que dura. En pantalla son
 * dos cosas —un par de opciones y una cajita— porque «todo el tiempo» y «5
 * segundos» no se eligen igual. Al guardar se vuelven a juntar: si el modo es
 * «siempre», `segundos` va fuera del payload.
 *
 * LAS FECHAS SON DE DÍAS ENTEROS y, cuando se repite cada año, el año no
 * significa nada: se piden igual (el control nativo no sabe pedir sólo día y
 * mes) pero debajo se enseña cómo va a quedar, «28/12 al 02/01 · cada año».
 *
 * Y CON «SE REPITE CADA AÑO» LAS FECHAS PUEDEN IR AL REVÉS: del 28/12 al 02/01
 * es un rango bueno de seis días que cruza el fin de año. Sin esa casilla, no:
 * ahí «hasta» antes de «desde» es un error. Las dos reglas las decide la base;
 * aquí sólo se avisa antes de mandar.
 */
@Component({
  selector: 'app-saveDecoracion',
  templateUrl: './saveDecoracion.component.html',
  styleUrls: ['./saveDecoracion.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule, ReactiveFormsModule,
    CampoTextoComponent, ComboComponent,
  ],
})
export class SaveDecoracionComponent implements OnInit, AfterViewInit, OnDestroy {

  /** La decoración que se abre; {} para una nueva. */
  @Input() registro_selected: any = {};
  @Input() accion: 'add' | 'edit' | 'view' = 'add';

  public form!: FormGroup;
  public guardando = false;
  public enviado = false;

  /**
   * Los combos. ES UN CAMPO Y NO UN GETTER a propósito: con un getter, cada
   * ciclo de detección devuelve un array nuevo y ng-select pierde lo elegido.
   */
  public catalogos: CatalogosDecoracion = CATALOGOS_VACIOS;
  public readonly iconos = ICONOS_EFECTO;

  @ViewChild('lienzo') private lienzo?: ElementRef<HTMLCanvasElement>;
  private efecto: EfectoDecoracionCanvas | null = null;
  /** Para no rearrancar el canvas si no cambió nada de lo que lo define. */
  private ultimaPinta = '';

  private _decoracionService = inject(DecoracionService);
  private _toastr = inject(ToastrService);
  private _fb = inject(FormBuilder);
  public activeModal = inject(NgbActiveModal);

  // ================================================================
  // Arranque
  // ================================================================

  get esView(): boolean { return this.accion === 'view'; }
  get esNuevo(): boolean { return !this.decoracion?.id; }
  get decoracion(): DecoracionModel | null {
    return this.registro_selected && this.registro_selected.id ? this.registro_selected : null;
  }
  get titulo(): string {
    return this.esNuevo ? 'Nueva decoración' : (this.esView ? 'Ver decoración' : 'Editar decoración');
  }

  ngOnInit(): void {
    const d = this.decoracion;

    this.form = this._fb.group({
      nombre:     new FormControl(d?.nombre ?? '', [Validators.required, Validators.maxLength(100)]),
      efecto:     new FormControl(d?.efecto ?? '', [Validators.required]),
      intensidad: new FormControl(d?.intensidad ?? 'normal'),
      alcance:    new FormControl(d?.alcance ?? 'inicio'),
      // Sólo de pantalla: se vuelve a juntar con `segundos` al guardar
      modo:       new FormControl(d && d.segundos ? 'segundos' : 'siempre'),
      segundos:   new FormControl(d?.segundos ?? 10),
      desde:      new FormControl(d?.desde ?? '', [Validators.required]),
      hasta:      new FormControl(d?.hasta ?? '', [Validators.required]),
      anual:      new FormControl(d?.anual ?? false),
      activo:     new FormControl(d?.activo ?? true),
    });

    if (this.esView) {
      this.form.disable();
    }

    this.cargarCatalogos();
  }

  /**
   * `app-campoTexto` pide un `FormControl`, y `form.get()` devuelve
   * `AbstractControl`: sin este getter el chequeo estricto de plantillas se
   * queja. `app-combo` no lo necesita porque va por `formControlName`.
   */
  get cNombre(): FormControl { return this.form.get('nombre') as FormControl; }

  ngAfterViewInit(): void {
    // El canvas ya existe: en cuanto haya un efecto elegido, empieza a caer.
    this.repintar();
    this.form.valueChanges.subscribe(() => this.repintar());
  }

  ngOnDestroy(): void {
    this.efecto?.detener();
    this.efecto = null;
  }

  private async cargarCatalogos(): Promise<void> {
    try {
      const res: any = await firstValueFrom(this._decoracionService.catalogos());
      this.catalogos = res?.data ?? CATALOGOS_VACIOS;
    } catch {
      // Sin combos no se puede elegir, pero el formulario se abre igual y lo
      // dice: es mejor que un modal en blanco.
      this.catalogos = CATALOGOS_VACIOS;
      this._toastr.warning('No se pudieron cargar los efectos. Vuelva a abrir la ficha.', 'Aviso');
    }
  }

  // ================================================================
  // La vista previa
  // ================================================================

  /** Lo que se lee debajo de las fechas: «28/12 al 02/01 · cada año». */
  get rangoLegible(): string {
    const v = this.form?.getRawValue();
    return v?.desde && v?.hasta ? rangoDecoracion({ desde: v.desde, hasta: v.hasta, anual: !!v.anual }) : '';
  }

  get segundosDePrueba(): number | null {
    const v = this.form.getRawValue();
    return v.modo === 'segundos' ? Number(v.segundos) || null : null;
  }

  /**
   * Rearranca el canvas sólo si cambió algo que lo defina. Sin esta guarda,
   * cualquier letra del nombre reiniciaría la lluvia.
   */
  private repintar(): void {
    const v = this.form.getRawValue();
    const firma = `${v.efecto}|${v.intensidad}|${v.modo}|${v.segundos}`;
    if (firma === this.ultimaPinta) {
      return;
    }
    this.ultimaPinta = firma;
    this.verDeNuevo();
  }

  /** Vuelve a lanzar el efecto desde cero. También es el botón «Ver de nuevo». */
  verDeNuevo(): void {
    this.efecto?.detener();
    this.efecto = null;

    const canvas = this.lienzo?.nativeElement;
    const v = this.form.getRawValue();
    if (!canvas || !v.efecto) {
      return;
    }

    this.efecto = new EfectoDecoracionCanvas(canvas, {
      efecto: v.efecto,
      intensidad: v.intensidad || 'normal',
      segundos: this.segundosDePrueba,
    });
    this.efecto.iniciar();
  }

  elegirEfecto(id: string): void {
    if (this.esView) { return; }
    this.form.get('efecto')!.setValue(id);
    this.form.get('efecto')!.markAsTouched();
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
   * CON «CADA AÑO» NO SE COMPRUEBA EL ORDEN: ahí el rango al revés es el caso
   * que cruza el fin de año. Lo que sí se mira es que no pase de un año, que es
   * lo mismo que comprueba la base.
   */
  get errorFechas(): string {
    const v = this.form.getRawValue();
    if (!v.desde || !v.hasta) {
      return '';
    }
    const desde = new Date(v.desde + 'T00:00:00');
    const hasta = new Date(v.hasta + 'T00:00:00');
    if (isNaN(desde.getTime()) || isNaN(hasta.getTime())) {
      return '';
    }

    const dias = Math.round((hasta.getTime() - desde.getTime()) / 86400000);

    if (v.anual) {
      return dias >= 365 ? 'Si se repite cada año, el rango no puede pasar de un año.' : '';
    }
    return dias < 0 ? 'La fecha «hasta» no puede ser anterior a la fecha «desde».' : '';
  }

  // ================================================================
  // Guardar
  // ================================================================

  async guardar(): Promise<void> {
    if (this.esView || this.guardando) { return; }
    this.enviado = true;

    if (this.form.invalid || this.segundosInvalidos || this.errorFechas) {
      this.form.markAllAsTouched();
      this._toastr.warning('Revise los datos marcados', 'Aviso');
      return;
    }

    const v = this.form.getRawValue();

    // «Todo el tiempo» se manda SIN el campo, no con un 0 ni con un null: la
    // base lo lee como NULL y es lo que la tienda entiende como «no se quita».
    const datos: any = {
      nombre:     String(v.nombre ?? '').trim(),
      efecto:     v.efecto,
      intensidad: v.intensidad || 'normal',
      alcance:    v.alcance || 'inicio',
      desde:      v.desde,
      hasta:      v.hasta,
      anual:      !!v.anual,
      activo:     !!v.activo,
    };
    if (v.modo === 'segundos') {
      datos.segundos = Number(v.segundos);
    }

    this.guardando = true;
    try {
      const id = this.decoracion?.id;
      const res: any = await firstValueFrom(
        id ? this._decoracionService.editDecoracion(id, datos)
           : this._decoracionService.addDecoracion(datos),
      );
      this._toastr.success(res?.message ?? 'Decoración guardada', 'Listo');
      this.activeModal.close(true);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar la decoración', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.guardando = false;
    }
  }
}
