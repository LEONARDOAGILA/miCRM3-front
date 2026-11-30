import { Component, Input, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { VentanaEmergenteService } from '../../../services/ventanaEmergente.service';
import {
  FilaPapeleraVentana, ICONOS_TIPO_VENTANA, NOMBRES_TIPO_VENTANA,
} from '../../../interfaces/ventanaEmergenteModel';

/**
 * La papelera de las ventanas emergentes.
 *
 * AL RESTAURAR, UNA VENTANA PUEDE CHOCAR POR EL NOMBRE: mientras estaba aquí,
 * alguien pudo crear otra que se llama igual, y los nombres no se pueden
 * repetir. El servidor lo dice con un mensaje que se entiende —«ya hay una
 * ventana llamada X, cámbiele el nombre a esa antes»— en vez de dejar salir el
 * error del índice único.
 *
 * VACIAR BORRA DE VERDAD, vacía la papelera ENTERA —no sólo lo que se ve— Y
 * ADEMÁS BORRA LOS FICHEROS del disco: ésa es la diferencia con las otras
 * papeleras de la casa. Se borran sólo los que ya no usa ninguna ventana viva
 * (la misma imagen puede estar en dos), y eso lo decide el servidor. Por eso se
 * pregunta, y por eso el permiso lo comprueba también el servidor: esconder el
 * botón no impide la llamada.
 *
 * MIENTRAS UNA VENTANA ESTÉ AQUÍ, SU FICHERO SIGUE EN EL DISCO. Tiene que ser
 * así para que restaurarla la devuelva entera y no con un hueco.
 */
@Component({
  selector: 'app-papeleraVentanasEmergentes',
  templateUrl: './papeleraVentanasEmergentes.component.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule],
  // Son dos reglas y sólo las usa esta plantilla: un fichero .css aparte para
  // esto es un fichero más que abrir para leer cuatro líneas.
  styles: [`
    .papelera-foto {
      flex: 0 0 auto;
      width: 44px;
      height: 32px;
      border-radius: .25rem;
      object-fit: cover;
      box-shadow: 0 0 0 1px var(--bs-border-color, #dee2e6);
    }

    .papelera-foto--vacia {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background-color: var(--bs-gray-800, #2d353c);
      color: var(--bs-gray-500, #adb5bd);
      font-size: 13px;
    }
  `],
})
export class PapeleraVentanasEmergentesComponent implements OnInit {

  /** Si el perfil puede vaciarla; el servidor lo comprueba igual. */
  @Input() puedeVaciar = false;

  public filas: FilaPapeleraVentana[] = [];
  public cargando = true;
  public trabajando = false;
  /** true en cuanto se restaura o se vacía algo: la lista de atrás recarga. */
  public hubocambios = false;

  public readonly iconos = ICONOS_TIPO_VENTANA;
  public readonly nombresTipo = NOMBRES_TIPO_VENTANA;

  private _ventanaService = inject(VentanaEmergenteService);
  private _toastr = inject(ToastrService);
  public activeModal = inject(NgbActiveModal);

  get vacia(): boolean { return !this.cargando && this.filas.length === 0; }

  ngOnInit(): void { this.cargar(); }

  async cargar(): Promise<void> {
    this.cargando = true;
    try {
      const res: any = await firstValueFrom(this._ventanaService.papelera());
      this.filas = res?.data ?? [];
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo abrir la papelera', 'Error');
    } finally {
      this.cargando = false;
    }
  }

  /** La miniatura, o null si es un vídeo (de un vídeo no hay miniatura). */
  miniatura(fila: FilaPapeleraVentana): string | null {
    return fila.tipo === 'video' ? null : (fila.imagen_url ?? null);
  }

  async restaurar(fila: FilaPapeleraVentana): Promise<void> {
    if (this.trabajando) { return; }
    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._ventanaService.restaurar([fila.id]));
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
    if (!confirm('Se borrarán definitivamente todas las ventanas de la papelera, '
                 + 'y también sus imágenes y vídeos del servidor. Esto no se puede deshacer.'
                 + '\n\n¿Seguir?')) {
      return;
    }

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._ventanaService.vaciarPapelera());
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
