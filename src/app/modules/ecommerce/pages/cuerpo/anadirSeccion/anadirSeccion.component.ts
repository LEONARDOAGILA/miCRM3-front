import { Component, Input, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { SeccionService } from '../../../services/seccion.service';
import { Producto360Service } from '../../../services/producto360.service';
import { SiluetaPlantillaComponent } from '../siluetaPlantilla/siluetaPlantilla.component';
import { PlantillaDelCatalogo } from '../../../interfaces/seccionModel';

/**
 * AÑADIR UNA SECCIÓN A LA PÁGINA.
 *
 * Desde el 30/11/2026 una página nace VACÍA y las secciones se añaden una a
 * una eligiendo su tipo del catálogo. Antes la página se creaba con las seis de
 * fábrica y había que entrar a apagar lo que no se usaba.
 *
 * EL CATÁLOGO LO MANDA LA BASE (`ecommerce.plantillas`), no está escrito aquí:
 * un tipo nuevo de sección aparece en esta lista sin tocar esta pantalla.
 *
 * SÓLO UN TIPO PIDE ALGO MÁS: el de productos, que necesita saber QUÉ grupo
 * enseña. Lo dice la `fuente` de su plantilla, así que tampoco hay una lista
 * de casos especiales: si la fuente es `grupo`, sale el desplegable.
 *
 * LA SECCIÓN NACE APAGADA. Está vacía —sin imágenes, sin su grupo elegido—, y
 * la tienda se salta las vacías: encendida parecería estar en la página sin
 * estarlo. Se enciende cuando tenga qué enseñar.
 */
@Component({
  selector: 'app-anadirSeccion',
  templateUrl: './anadirSeccion.component.html',
  styleUrls: ['./anadirSeccion.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, FormsModule, SiluetaPlantillaComponent],
})
export class AnadirSeccionComponent implements OnInit {

  /** El catálogo, que llega ya cargado con el árbol de la página. */
  @Input() plantillas: PlantillaDelCatalogo[] = [];
  /** En qué página se añade. */
  @Input() cuerpoId: number | null = null;
  @Input() cuerpoNombre = '';

  public elegida: PlantillaDelCatalogo | null = null;
  public nombre = '';

  /** Para las de productos: los grupos que todavía no están en esta página. */
  public grupos: { id: number; nombre: string; cuantos: number; en_paginas: number }[] = [];
  public grupoElegido: number | null = null;
  public cargandoGrupos = false;

  /** Para el «Producto en 360°»: los que tienen sus 36 fotos. */
  public productos360: { producto_id: number; codigo: string; nombre: string }[] = [];
  public producto360Elegido: number | null = null;
  public cargando360 = false;

  public trabajando = false;

  private _seccionService = inject(SeccionService);
  private _producto360Service = inject(Producto360Service);
  private _toastr = inject(ToastrService);
  public activeModal = inject(NgbActiveModal);

  ngOnInit(): void {
    // Los grupos se piden al abrir y no al elegir el tipo: así al pulsar
    // «Productos» la lista ya está, en vez de enseñar un desplegable vacío que
    // se llena medio segundo después.
    this.cargarGrupos();

    // Y los giros completos, por lo mismo: el desplegable tiene que estar
    // lleno cuando se pulse el tipo, no medio segundo después.
    this.cargar360();
  }

  /** Si el tipo elegido necesita que se le diga un grupo de productos. */
  get pideGrupo(): boolean {
    return this.elegida?.fuente === 'grupo';
  }

  /** O un producto con su giro de 36 fotos. */
  get pideProducto360(): boolean {
    return this.elegida?.fuente === 'producto360';
  }

  /** Lo que se le va a crear de más, dicho antes de crearlo. */
  get loQueTrae(): string {
    switch (this.elegida?.fuente) {
      case 'galeria':    return 'Se le crea su propia galería vacía: las imágenes se le meten después.';
      case 'grupo':      return 'Enseña los productos del grupo que elijas, en el orden que tengan allí.';
      case 'categorias': return 'Las categorías salen solas, de «Categorías de la tienda».';
      case 'marcas':     return 'Las marcas salen solas, de «Marcas de la tienda».';
      case 'catalogo':   return 'Salen todos los productos con su palanca «Página web» encendida, '
                              + 'con sus filtros y su buscador.';
      case 'producto360': return 'Enseña el producto girando con sus 36 fotos; el nombre y el precio '
                               + 'salen del producto.';
      case 'propio':     return 'Lo que enseña se le mete aquí dentro: las imágenes, las frases o '
                              + 'los logos de esta sección y de ninguna otra.';
      default:           return '';
    }
  }

  private async cargarGrupos(): Promise<void> {
    this.cargandoGrupos = true;
    try {
      const res: any = await firstValueFrom(this._seccionService.gruposDisponibles(this.cuerpoId));
      this.grupos = res?.data ?? [];
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudieron cargar los grupos de productos', 'Error',
                         { timeOut: 15000, closeButton: true });
      this.grupos = [];
    } finally {
      this.cargandoGrupos = false;
    }
  }

  private async cargar360(): Promise<void> {
    this.cargando360 = true;
    try {
      const res: any = await firstValueFrom(this._producto360Service.disponibles360());
      this.productos360 = res?.data ?? [];
    } catch {
      // NO SE AVISA AQUÍ. Esto se pide siempre, aunque nadie vaya a añadir un
      // 360, y un error rojo al abrir el cuadro para elegir un banner sería
      // ruido. Si de verdad hace falta, el aviso sale al elegir el tipo: el
      // desplegable dirá que no hay ninguno.
      this.productos360 = [];
    } finally {
      this.cargando360 = false;
    }
  }

  elegir(p: PlantillaDelCatalogo): void {
    this.elegida = p;
    // El nombre arranca con el del tipo: se renombra si hace falta, y así no
    // hay que escribir «Banner» cada vez que se añade uno.
    this.nombre = p.nombre;
    this.grupoElegido = null;
    this.producto360Elegido = null;
  }

  /** Cuántos productos tiene y en cuántas páginas sale ya, para el desplegable. */
  rotuloGrupo(g: { nombre: string; cuantos: number; en_paginas: number }): string {
    const cuantos = g.cuantos === 1 ? '1 producto' : g.cuantos + ' productos';
    const donde = g.en_paginas === 0 ? 'en ninguna página'
                : g.en_paginas === 1 ? 'ya en 1 página'
                : 'ya en ' + g.en_paginas + ' páginas';
    return g.nombre + ' — ' + cuantos + ', ' + donde;
  }

  get puedeAnadir(): boolean {
    if (!this.elegida || this.trabajando) { return false; }
    if (!this.nombre.trim()) { return false; }
    if (this.pideGrupo) { return !!this.grupoElegido; }
    if (this.pideProducto360) { return !!this.producto360Elegido; }
    return true;
  }

  async anadir(): Promise<void> {
    if (!this.puedeAnadir) { return; }

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._seccionService.addSeccion({
        plantilla_id: this.elegida!.id,
        nombre: this.nombre.trim(),
        grupo_id: this.pideGrupo ? this.grupoElegido : null,
        producto_id: this.pideProducto360 ? this.producto360Elegido : null,
      }, this.cuerpoId));

      this._toastr.success(res?.message ?? 'Sección añadida', 'Listo');
      // Se devuelve el árbol entero y el id de la nueva: quien abrió este
      // cuadro la elige y la enseña, sin volver a pedir nada.
      this.activeModal.close(res?.data ?? null);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo añadir la sección', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  cerrar(): void { this.activeModal.dismiss(); }
}
