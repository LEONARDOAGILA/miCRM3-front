import { Component, Input, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { SeccionService } from '../../../services/seccion.service';
import { SeccionEnPapelera } from '../../../interfaces/seccionModel';

/**
 * LA PAPELERA DE SECCIONES.
 *
 * Existe desde el 30/11/2026, cuando las secciones pasaron a crearse y
 * borrarse: antes no había nada que borrar —cada sección existía porque la
 * tienda sabía pintarla y nacía con la página—, así que tampoco de dónde
 * recuperarla.
 *
 * UNA SOLA PAPELERA PARA TODAS LAS PÁGINAS, como la de los cuerpos: la sección
 * dice de qué página venía, y es lo que hace falta saber para decidir si vuelve.
 *
 * VUELVE AL FINAL DE SU PÁGINA Y APAGADA, no al sitio que ocupaba: mientras
 * estaba fuera las demás se movieron, y aparecer de golpe en medio de la página
 * —encendida, delante de los clientes— no es lo que nadie espera.
 *
 * SI SU PÁGINA TAMBIÉN ESTÁ EN LA PAPELERA no se puede restaurar sola: primero
 * la página. Se dice en la fila en vez de dejar que el servidor lo rechace.
 *
 * VACIAR BORRA DE VERDAD, con las galerías de los banners que se queden sin
 * dueño. Las IMÁGENES de esas galerías no se borran: se eligieron de la
 * biblioteca compartida y pueden estar puestas en otras diez partes.
 */
@Component({
  selector: 'app-papeleraSecciones',
  templateUrl: './papeleraSecciones.component.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule],
})
export class PapeleraSeccionesComponent implements OnInit {

  @Input() puedeVaciar = false;
  /** Si se pasa, sólo las de esa página; sin él, las de todas. */
  @Input() cuerpoId: number | null = null;

  public filas: SeccionEnPapelera[] = [];
  public cargando = true;
  public trabajando = false;
  public hubocambios = false;

  private _seccionService = inject(SeccionService);
  private _toastr = inject(ToastrService);
  public activeModal = inject(NgbActiveModal);

  get vacia(): boolean { return !this.cargando && this.filas.length === 0; }

  ngOnInit(): void { this.cargar(); }

  async cargar(): Promise<void> {
    this.cargando = true;
    try {
      const res: any = await firstValueFrom(this._seccionService.papelera(this.cuerpoId));
      this.filas = res?.data ?? [];
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo abrir la papelera', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.cargando = false;
    }
  }

  async restaurar(s: SeccionEnPapelera): Promise<void> {
    if (this.trabajando || s.cuerpo_en_papelera) { return; }

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._seccionService.restaurarSeccion(s.id));
      this._toastr.success(res?.message ?? 'Sección restaurada', 'Listo');
      this.hubocambios = true;
      await this.cargar();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo restaurar', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  /**
   * Vacía la papelera ENTERA, también lo de otras páginas.
   *
   * Se dice con todas las letras aunque el cuadro se haya abierto desde una
   * página: el botón no borra «lo de esta lista», borra la papelera.
   */
  async vaciar(): Promise<void> {
    if (this.trabajando || !this.puedeVaciar) { return; }
    if (!confirm('Se borrarán definitivamente TODAS las secciones de la papelera, '
                 + 'también las de otras páginas, con las galerías de los banners que '
                 + 'se queden sin dueño.\n\n'
                 + 'Las imágenes no se borran: siguen en la biblioteca.\n\n'
                 + 'Esto no se puede deshacer. ¿Seguir?')) {
      return;
    }

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._seccionService.vaciarPapelera());
      this._toastr.success(res?.message ?? 'Papelera vaciada', 'Listo');
      this.hubocambios = true;
      await this.cargar();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo vaciar la papelera', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  cerrar(): void { this.activeModal.close(this.hubocambios); }
}
