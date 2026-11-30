import { Component, Input, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { PieService } from '../../../services/pie.service';
import { FilaPapeleraPie, tipoElemento } from '../../../interfaces/pieModel';

/**
 * La papelera del pie: columnas, elementos e iconos en un solo cesto.
 *
 * ES LA DE UN PIE, no la de todos. Con cuatro pies, un cajón común sería un
 * sitio donde no se sabe de cuál venía cada cosa.
 *
 * Borrar una columna se lleva lo que tenía dentro, y borrar un enlace se lleva
 * su rama, así que aparecen juntos y restaurar el de arriba devuelve el resto.
 *
 * NADA VUELVE SOLO SI SU SITIO SIGUE AQUÍ, y es distinto del encabezado: allí
 * un desplegable huérfano vuelve como enlace principal, pero en el pie no
 * existe «sin columna» —todo se pinta DENTRO de una—, así que no habría dónde
 * ponerlo. Se agrupan debajo del suyo y se dice que vuelven con él, en vez de
 * dejar que el servidor rechace el intento después.
 */
@Component({
  selector: 'app-papeleraPie',
  templateUrl: './papeleraPie.component.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule],
})
export class PapeleraPieComponent implements OnInit {

  @Input() puedeVaciar = false;

  /** De qué pie es esta papelera. */
  @Input() pieId: number | null = null;

  /** Para decirlo en la cabecera: con cuatro pies hace falta saber de cuál. */
  @Input() pieNombre = '';

  public filas: FilaPapeleraPie[] = [];
  public cargando = true;
  public trabajando = false;
  public hubocambios = false;

  private _pieService = inject(PieService);
  private _toastr = inject(ToastrService);
  public activeModal = inject(NgbActiveModal);

  get vacia(): boolean { return !this.cargando && this.filas.length === 0; }

  get columnas(): FilaPapeleraPie[] { return this.filas.filter(f => f.tipo === 'columna'); }

  /** Lo que se puede devolver solo: su columna (si la tenía) no está aquí. */
  get sueltos(): FilaPapeleraPie[] {
    const columnasAqui = new Set(this.columnas.map(c => c.id));
    const elementosAqui = new Set(
      this.filas.filter(f => f.tipo === 'elemento').map(f => f.id));

    return this.filas.filter(f =>
      (f.tipo === 'elemento' && !columnasAqui.has(f.columna_id ?? -1))
      // Un icono vuelve solo si su franja no está también en la papelera
      || (f.tipo === 'icono' && !elementosAqui.has(f.elemento_id ?? -1)));
  }

  /** Lo que se fue con una columna. */
  dentroDe(columna: FilaPapeleraPie): FilaPapeleraPie[] {
    return this.filas.filter(f => f.tipo === 'elemento' && f.columna_id === columna.id);
  }

  /** Y los iconos que se fueron con su franja. */
  iconosDe(elemento: FilaPapeleraPie): FilaPapeleraPie[] {
    return this.filas.filter(f => f.tipo === 'icono' && f.elemento_id === elemento.id);
  }

  /** El dibujo y el nombre del tipo, para no repetir el `switch` en la plantilla. */
  pinta(fila: FilaPapeleraPie): { icono: string; nombre: string } {
    if (fila.tipo === 'columna') {
      return { icono: 'fa-solid fa-table-columns', nombre: 'Columna' };
    }
    if (fila.tipo === 'icono') {
      return { icono: 'fa-solid fa-circle-nodes', nombre: 'Icono' };
    }
    const t = tipoElemento(fila.elemento_tipo);
    return { icono: t.icono, nombre: t.nombre };
  }

  ngOnInit(): void { this.cargar(); }

  async cargar(): Promise<void> {
    this.cargando = true;
    try {
      const res: any = await firstValueFrom(this._pieService.papelera(this.pieId));
      this.filas = res?.data ?? [];
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo abrir la papelera', 'Error');
    } finally {
      this.cargando = false;
    }
  }

  async restaurar(fila: FilaPapeleraPie): Promise<void> {
    if (this.trabajando) { return; }
    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._pieService.restaurar(fila.tipo, fila.id));
      this._toastr.success(res?.message ?? 'Restaurado', 'Listo');
      this.hubocambios = true;
      await this.cargar();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo restaurar', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  async vaciar(): Promise<void> {
    if (this.trabajando || !this.puedeVaciar) { return; }
    if (!confirm('Se borrarán definitivamente todas las columnas, los elementos y los iconos '
                 + `de la papelera${this.pieNombre ? ' de «' + this.pieNombre + '»' : ''}.\n\n`
                 + 'Esto no se puede deshacer. ¿Seguir?')) {
      return;
    }

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._pieService.vaciarPapelera(this.pieId));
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
