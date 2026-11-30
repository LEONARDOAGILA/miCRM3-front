import { Component, Input, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { PieService } from '../../../services/pie.service';
import {
  ANCHOS_COLUMNA, AnchoColumna, ColumnaPieModel, ImagenColumnaPie, PieModel, ZonaPie,
} from '../../../interfaces/pieModel';

import { CampoTextoComponent } from '../../../../../components/campos/campoTexto/campoTexto.component';
import { CheckboxComponent } from '../../../../../components/campos/checkbox/checkbox.component';

/**
 * UNA COLUMNA DEL PIE: su título, cuánto ocupa y la imagen que puede llevar
 * en vez de su contenido.
 *
 * LO QUE VA DENTRO NO SE EDITA AQUÍ. Hasta el 29/11/2026 este diálogo servía
 * también para los enlaces, porque un enlace era «un título más una
 * dirección»; ahora dentro de una columna caben cuatro cosas distintas, cada
 * una con sus campos, y eso tiene su propia ventana
 * (`savePieElemento`).
 *
 * EL ANCHO NO ES DECORACIÓN: la tienda reparte la fila con `grid`, así que
 * poner una columna «ancha» se lo quita a las demás. Se dice en la ayuda,
 * porque mirando una sola columna no se nota.
 *
 * NO HAY CASILLA DE «ABRIR EN OTRA PESTAÑA», igual que en el encabezado: la
 * decide el servidor por la dirección. Aquí sólo se dice qué va a pasar.
 */
@Component({
  selector: 'app-savePieColumna',
  templateUrl: './savePieColumna.component.html',
  styleUrls: ['./savePieColumna.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, ReactiveFormsModule, CampoTextoComponent, CheckboxComponent],
})
export class SavePieColumnaComponent implements OnInit {

  /** La que se modifica; sin ella, se crea. */
  @Input() columna: ColumnaPieModel | null = null;

  /** De qué pie es la nueva. */
  @Input() pieId: number | null = null;

  /**
   * En qué franja nace.
   *
   * Sólo al CREAR: modificar una columna no la cambia de franja, y por eso al
   * editar no se manda. Sin esto, todas nacerían arriba.
   */
  @Input() zona: ZonaPie | null = null;

  public form!: FormGroup;
  public guardando = false;
  public readonly anchos = ANCHOS_COLUMNA;

  private fb = inject(FormBuilder);
  private _pieService = inject(PieService);
  private _toastr = inject(ToastrService);
  public activeModal = inject(NgbActiveModal);

  get esNuevo(): boolean { return this.columna === null; }

  get titulo(): string {
    if (!this.esNuevo) { return 'Modificar columna'; }
    return this.zona === 'abajo' ? 'Nueva columna en la franja de abajo' : 'Nueva columna';
  }

  get ctrlActivo(): FormControl { return this.form.controls['activo'] as FormControl; }
  get ctrlAncho(): FormControl { return this.form.controls['ancho'] as FormControl; }

  ngOnInit(): void {
    const c: any = this.columna ?? {};

    this.form = this.fb.group({
      titulo: [c.titulo ?? '', [Validators.required, Validators.maxLength(60)]],
      ancho:  [c.ancho ?? 'normal' as AnchoColumna],
      activo: [c.activo !== false],
      imagen_alt:    [c.imagen?.alt ?? '', [Validators.maxLength(120)]],
      imagen_enlace: [c.imagen?.enlace ?? '', [Validators.maxLength(250)]],
    });

    this.imagen = c.imagen ?? null;
  }

  ponerAncho(ancho: AnchoColumna): void {
    this.ctrlAncho.setValue(ancho);
    this.form.markAsDirty();
  }

  // ================================================================
  // LA IMAGEN DE LA COLUMNA
  // ================================================================
  //
  // CON IMAGEN, LA TIENDA NO ENSEÑA LO QUE HAY DENTRO de esta columna. No se
  // borra: quitar la imagen lo devuelve tal cual, así que probar no cuesta.
  //
  // EL FICHERO SE SUBE AL MOMENTO y no con «Guardar»: necesita que la columna
  // exista para colgarse de ella, así que en una columna nueva el bloque no
  // sale hasta que se guarda por primera vez.

  public imagen: ImagenColumnaPie | null = null;
  public subiendo = false;
  /** El pie que devolvió la última subida, para que la pantalla no se quede vieja. */
  private pieActualizado: PieModel | null = null;

  get esGuardada(): boolean { return !this.esNuevo; }
  get hayImagen(): boolean { return !!this.imagen?.url; }

  /** Lo que va a hacer la imagen al pincharla. */
  get avisoPestanaImagen(): string {
    const enlace: string = (this.form?.controls['imagen_enlace']?.value ?? '').trim();
    if (!enlace) { return ''; }
    return enlace.startsWith('https://')
      ? 'Va a otro sitio: se abrirá en una pestaña nueva.'
      : 'Es de la propia tienda: se abrirá en la misma pestaña.';
  }

  async elegirImagen(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    // Se limpia siempre: sin esto, elegir DOS VECES el mismo fichero no
    // dispara el evento y parece que la pantalla se quedó colgada
    entrada.value = '';
    if (!archivo || this.subiendo) { return; }

    this.subiendo = true;
    try {
      const res: any = await firstValueFrom(
        this._pieService.subirImagenColumna(this.columna!.id, archivo));
      this.recogerPie(res);
      this._toastr.success(res?.message ?? 'Imagen guardada', 'Listo');
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo subir la imagen', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.subiendo = false;
    }
  }

  async quitarImagen(): Promise<void> {
    if (this.subiendo || !this.hayImagen) { return; }

    this.subiendo = true;
    try {
      const res: any = await firstValueFrom(
        this._pieService.quitarImagenColumna(this.columna!.id));
      this.recogerPie(res);
      this._toastr.success(res?.message ?? 'Imagen quitada', 'Listo');
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo quitar la imagen', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.subiendo = false;
    }
  }

  /** Del pie que devuelve el servidor, la imagen de ESTA columna. */
  private recogerPie(res: any): void {
    const pie: PieModel | null = res?.data ?? null;
    if (!pie) { return; }
    this.pieActualizado = pie;
    this.imagen = (pie.columnas ?? []).find(c => c.id === this.columna!.id)?.imagen ?? null;
  }

  /**
   * Cerrar sin guardar.
   *
   * SI SE SUBIÓ O SE QUITÓ UNA IMAGEN, eso YA está guardado: se cierra
   * devolviendo el pie para que la pantalla de detrás no enseñe lo de antes.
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
    const v = this.form.value;

    const payload: any = {
      titulo: (v.titulo ?? '').trim(),
      ancho:  v.ancho ?? 'normal',
      activo: v.activo !== false,
      // El fichero NO va aquí: ya se subió por su puerta
      imagen_alt:    (v.imagen_alt ?? '').trim() || null,
      imagen_enlace: (v.imagen_enlace ?? '').trim() || null,
    };

    // Sólo al crear: cambiar de franja o de pie no es cosa de esta ventana
    if (this.esNuevo) {
      payload.pie_id = this.pieId;
      if (this.zona) { payload.zona = this.zona; }
    }

    try {
      const res: any = await firstValueFrom(this.esNuevo
        ? this._pieService.addColumna(payload)
        : this._pieService.editColumna(this.columna!.id, payload));

      this._toastr.success(res?.message ?? 'Guardado', 'Listo');
      // Vuelve el pie entero: la pantalla lo pinta tal cual
      this.activeModal.close(res?.data ?? true);

    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.guardando = false;
    }
  }
}
