import { Component, Input, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { FichaProductoService } from '../../../services/fichaProducto.service';
import { FilaPapeleraCinta, TOPES_FICHA } from '../../../interfaces/fichaProductoModel';

/**
 * La papelera de cintas de UN diseño de ficha.
 *
 * Sólo hay cintas: los seis bloques no se borran nunca y el diseño entero no
 * tiene papelera (igual que el encabezado y el pie: lo que se pierde es un
 * puñado de colores, y la copia se rehace en un minuto).
 *
 * ES LA DE UN DISEÑO, no la de todos: con cuatro diseños un cajón común sería
 * un sitio donde no se sabe de cuál venía cada cinta.
 */
@Component({
  selector: 'app-papeleraCintas',
  templateUrl: './papeleraCintas.component.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule],
})
export class PapeleraCintasComponent implements OnInit {

  @Input() puedeVaciar = false;
  @Input() disenoId: number | null = null;
  @Input() disenoNombre = '';

  public filas: FilaPapeleraCinta[] = [];
  public cargando = true;
  public trabajando = false;
  public hubocambios = false;

  public readonly topes = TOPES_FICHA;

  private _ficha = inject(FichaProductoService);
  private _toastr = inject(ToastrService);
  public activeModal = inject(NgbActiveModal);

  get vacia(): boolean { return !this.cargando && this.filas.length === 0; }

  ngOnInit(): void { this.cargar(); }

  async cargar(): Promise<void> {
    this.cargando = true;
    try {
      const res: any = await firstValueFrom(this._ficha.papelera(this.disenoId));
      this.filas = res?.data ?? [];
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo abrir la papelera', 'Error');
    } finally {
      this.cargando = false;
    }
  }

  async restaurar(fila: FilaPapeleraCinta): Promise<void> {
    if (this.trabajando) { return; }
    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._ficha.restaurarCinta(fila.id));
      this._toastr.success(res?.message ?? 'Cinta restaurada', 'Listo');
      this.hubocambios = true;
      await this.cargar();
    } catch (e: any) {
      // El servidor se niega si el diseño ya tiene las diez: se dice tal cual
      this._toastr.error(e?.error?.message ?? 'No se pudo restaurar', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  async vaciar(): Promise<void> {
    if (this.trabajando || !this.puedeVaciar) { return; }
    if (!confirm('Se borrarán definitivamente todas las cintas de la papelera'
                 + `${this.disenoNombre ? ' de «' + this.disenoNombre + '»' : ''}.\n\n`
                 + 'Esto no se puede deshacer. ¿Seguir?')) {
      return;
    }

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._ficha.vaciarPapelera(this.disenoId));
      this._toastr.success(res?.message ?? 'Papelera vaciada', 'Listo');
      this.hubocambios = true;
      await this.cargar();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo vaciar la papelera', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  cerrar(): void { this.activeModal.close(this.hubocambios); }
}
