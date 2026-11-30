import { Component, Input, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { DecoracionService } from '../../../services/decoracion.service';
import { FilaPapeleraDecoracion, ICONOS_EFECTO } from '../../../interfaces/decoracionModel';

/**
 * La papelera de las decoraciones.
 *
 * AL RESTAURAR, UNA DECORACIÓN PUEDE CHOCAR POR EL NOMBRE: mientras estaba
 * aquí, alguien pudo crear otra que se llama igual, y los nombres no se pueden
 * repetir. El servidor lo dice con un mensaje que se entiende —«ya hay una
 * decoración llamada X, cámbiele el nombre a esa antes»— en vez de dejar salir
 * el error del índice único.
 *
 * VACIAR BORRA DE VERDAD y vacía la papelera ENTERA, no sólo lo que se ve: por
 * eso se pregunta, y por eso el permiso lo comprueba también el servidor
 * (esconder el botón no impide la llamada).
 */
@Component({
  selector: 'app-papeleraDecoraciones',
  templateUrl: './papeleraDecoraciones.component.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule],
})
export class PapeleraDecoracionesComponent implements OnInit {

  /** Si el perfil puede vaciarla; el servidor lo comprueba igual. */
  @Input() puedeVaciar = false;

  public filas: FilaPapeleraDecoracion[] = [];
  public cargando = true;
  public trabajando = false;
  /** true en cuanto se restaura o se vacía algo: la lista de atrás recarga. */
  public hubocambios = false;

  public readonly iconos = ICONOS_EFECTO;

  private _decoracionService = inject(DecoracionService);
  private _toastr = inject(ToastrService);
  public activeModal = inject(NgbActiveModal);

  get vacia(): boolean { return !this.cargando && this.filas.length === 0; }

  ngOnInit(): void { this.cargar(); }

  async cargar(): Promise<void> {
    this.cargando = true;
    try {
      const res: any = await firstValueFrom(this._decoracionService.papelera());
      this.filas = res?.data ?? [];
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo abrir la papelera', 'Error');
    } finally {
      this.cargando = false;
    }
  }

  async restaurar(fila: FilaPapeleraDecoracion): Promise<void> {
    if (this.trabajando) { return; }
    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._decoracionService.restaurar([fila.id]));
      this._toastr.success(res?.message ?? 'Restaurada', 'Listo');
      this.hubocambios = true;
      await this.cargar();
    } catch (e: any) {
      // El choque de nombres se explica aquí: el mensaje viene de la base y
      // dice qué hacer, así que se deja un rato en pantalla.
      this._toastr.error(e?.error?.message ?? 'No se pudo restaurar', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  async vaciar(): Promise<void> {
    if (this.trabajando || !this.puedeVaciar) { return; }
    if (!confirm('Se borrarán definitivamente todas las decoraciones de la papelera. '
                 + 'Esto no se puede deshacer.\n\n¿Seguir?')) {
      return;
    }

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._decoracionService.vaciarPapelera());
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

  cerrar(): void {
    this.activeModal.close(this.hubocambios);
  }
}
