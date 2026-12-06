import {
  Component, OnInit, inject, ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { SeguridadService } from '../../../../seguridad/services/seguridad.service';
import { AccesoModel } from '../../../../seguridad/interfaces/accesoModel';
import { Producto360Service } from '../../../services/producto360.service';
import { ProductoService } from '../../../../inventarios/services/producto.service';

/** Una fila de la lista: un producto con su giro. */
interface FilaGiro {
  producto_id: number;
  codigo: string;
  nombre: string;
  cuantas: number;
  imagen: string | null;
  imagen_url?: string | null;
  completo: boolean;
  en_uso: boolean;
  actualizado: string | null;
}

/** Una casilla del giro: la posición y, si la hay, su foto. */
interface Casilla {
  orden: number;
  imagen: string | null;
  imagen_url?: string | null;
}

/**
 * LOS GIROS 360° DE LOS PRODUCTOS.
 *
 * Treinta y seis fotos tomadas cada diez grados. La tienda las va pasando
 * según el cliente arrastra el ratón, y el producto parece girar.
 *
 * ----------------------------------------------------------------------------
 * EL GIRO ES DEL PRODUCTO, NO DE LA SECCIÓN
 * ----------------------------------------------------------------------------
 * Es la diferencia con el CRM de la oficina, donde las 36 fotos son elementos
 * de la sección: allá el mismo producto en dos páginas son 72 subidas y dos
 * juegos que se pueden desincronizar. Aquí se suben UNA VEZ y las usa
 * cualquier sección «Producto en 360°», en cualquier página.
 *
 * Por eso esta pantalla existe: el giro necesitaba un sitio propio.
 *
 * ----------------------------------------------------------------------------
 * LAS 36 CASILLAS SALEN SIEMPRE, LLENAS O VACÍAS
 * ----------------------------------------------------------------------------
 * Una rejilla fija de 36 huecos numerados deja ver de un vistazo cuál falta.
 * Con una lista de «las que hay», «la 7 está vacía» y «la 7 no existe» serían
 * la misma cosa, y justo eso es lo que hay que ver antes de publicar.
 *
 * ----------------------------------------------------------------------------
 * SE SUBE DE UNA EN UNA
 * ----------------------------------------------------------------------------
 * Son 36 ficheros. En un solo viaje son decenas de megas que, si se cortan, no
 * dejan nada. De una en una se ve avanzar, se puede parar a medias y seguir
 * mañana, y una foto que falle no se lleva por delante las otras treinta y
 * cinco. Se puede elegir un montón de golpe: la pantalla las manda en fila.
 */
@Component({
  selector: 'app-allProductos360',
  templateUrl: './allProductos360.component.html',
  styleUrls: ['./allProductos360.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, FormsModule],
})
export class AllProductos360Component implements OnInit {

  public giros: FilaGiro[] = [];
  public cargando = true;

  /** El producto abierto, con sus 36 casillas. */
  public elegido: FilaGiro | null = null;
  public casillas: Casilla[] = [];
  public cargandoFicha = false;

  /** Cuántas van subidas de la tanda que se está subiendo. */
  public subiendo = 0;
  public deSubida = 0;

  public busqueda = '';

  /** Para añadir un giro a un producto que todavía no lo tiene. */
  public buscandoProducto = '';
  public candidatos: { id: number; codigo: string; nombre: string }[] = [];
  public buscando = false;

  public acceso: AccesoModel | null = null;

  private _servicio = inject(Producto360Service);
  private _productoService = inject(ProductoService);
  private _toastr = inject(ToastrService);
  private _route = inject(ActivatedRoute);
  private _seguridad = inject(SeguridadService);

  ngOnInit(): void {
    this.acceso = this._route.snapshot.data['access'] ?? null;
    this.cargar();
  }

  get puedeCrear(): boolean   { return !!this.acceso?.crear; }
  get puedeEditar(): boolean  { return !!this.acceso?.editar; }
  get puedeEliminar(): boolean { return !!this.acceso?.eliminar; }

  /** Las que se ven con lo escrito en el buscador. */
  get visibles(): FilaGiro[] {
    const q = this.busqueda.trim().toLowerCase();
    if (!q) { return this.giros; }
    return this.giros.filter(g =>
      (g.nombre ?? '').toLowerCase().includes(q) ||
      (g.codigo ?? '').toLowerCase().includes(q));
  }

  get cuantasTiene(): number {
    return this.casillas.filter(c => !!c.imagen).length;
  }

  get completo(): boolean { return this.cuantasTiene === 36; }

  // ------------------------------------------------------------------ leer

  async cargar(): Promise<void> {
    this.cargando = true;
    try {
      const res: any = await firstValueFrom(this._servicio.all360());
      this.giros = res?.data ?? [];

      // Si el que estaba abierto desapareció (lo borró otra persona), se cierra
      if (this.elegido && !this.giros.some(g => g.producto_id === this.elegido!.producto_id)) {
        this.cerrar();
      }
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudieron cargar los giros', 'Error',
                         { timeOut: 15000, closeButton: true });
      this.giros = [];
    } finally {
      this.cargando = false;
    }
  }

  async abrir(g: FilaGiro): Promise<void> {
    this.elegido = g;
    this.cargandoFicha = true;
    this.casillas = [];
    try {
      const res: any = await firstValueFrom(this._servicio.get360(g.producto_id));
      this.casillas = res?.data?.fotos ?? [];
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo abrir el giro', 'Error',
                         { timeOut: 15000, closeButton: true });
      this.elegido = null;
    } finally {
      this.cargandoFicha = false;
    }
  }

  cerrar(): void {
    this.elegido = null;
    this.casillas = [];
  }

  // --------------------------------------------------------------- escribir

  /**
   * Sube una o varias fotos desde la primera casilla vacía.
   *
   * SE MANDAN EN FILA, no todas a la vez: 36 peticiones en paralelo saturan el
   * back de un solo proceso (cada una carga Laravel entero) y el navegador las
   * encola igual. En fila se ve el progreso de verdad y, si una falla, se sabe
   * cuál.
   */
  async subir(ev: Event, desde?: number): Promise<void> {
    const entrada = ev.target as HTMLInputElement;
    const ficheros = Array.from(entrada.files ?? []);
    entrada.value = '';
    if (!ficheros.length || !this.elegido) { return; }

    let hueco = desde ?? this.primeraVacia();
    this.deSubida = ficheros.length;
    this.subiendo = 0;

    for (const f of ficheros) {
      if (hueco > 36) {
        this._toastr.info('El giro ya tiene las 36 fotos: las demás no se subieron', 'Ojo',
                          { timeOut: 10000 });
        break;
      }
      try {
        const res: any = await firstValueFrom(
          this._servicio.imagen360(this.elegido.producto_id, hueco, f));
        this.ponerEnCasilla(hueco, res?.data?.imagen ?? null, res?.data?.imagen_url ?? null);
      } catch (e: any) {
        this._toastr.error(
          'La foto ' + hueco + ': ' + (e?.error?.message ?? 'no se pudo subir'), 'Error',
          { timeOut: 20000, closeButton: true });
        break;
      }
      this.subiendo++;
      hueco = desde !== undefined ? hueco + 1 : this.primeraVacia();
    }

    this.deSubida = 0;
    this.subiendo = 0;
    await this.cargar();
  }

  /** La primera casilla sin foto; 37 si están todas llenas. */
  private primeraVacia(): number {
    const libre = this.casillas.find(c => !c.imagen);
    return libre ? libre.orden : 37;
  }

  private ponerEnCasilla(orden: number, imagen: string | null, url: string | null): void {
    const c = this.casillas.find(x => x.orden === orden);
    if (c) { c.imagen = imagen; c.imagen_url = url; }
  }

  async quitar(c: Casilla): Promise<void> {
    if (!this.elegido || !c.imagen) { return; }
    try {
      await firstValueFrom(this._servicio.quitarImagen360(this.elegido.producto_id, c.orden));
      this.ponerEnCasilla(c.orden, null, null);
      await this.cargar();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo quitar la foto', 'Error',
                         { timeOut: 15000, closeButton: true });
    }
  }

  /**
   * Compacta el giro: quita los huecos y deja las fotos seguidas.
   *
   * Hace falta porque la cámara no siempre numera las fotos como gira el
   * producto, y porque al quitar una en medio queda un hueco que el visor ve
   * como un salto.
   */
  async compactar(): Promise<void> {
    if (!this.elegido) { return; }
    const ficheros = this.casillas.filter(c => !!c.imagen).map(c => c.imagen!);
    if (!ficheros.length) { return; }

    try {
      await firstValueFrom(this._servicio.ordenar360(this.elegido.producto_id, ficheros));
      await this.abrir(this.elegido);
      await this.cargar();
      this._toastr.success('Las fotos quedaron seguidas, sin huecos', 'Listo');
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo reordenar', 'Error',
                         { timeOut: 15000, closeButton: true });
    }
  }

  async borrarGiro(g: FilaGiro): Promise<void> {
    if (g.en_uso) {
      this._toastr.info('Hay secciones enseñando este giro: quítalas primero', 'No se puede',
                        { timeOut: 12000 });
      return;
    }
    if (!confirm('Se borran las ' + g.cuantas + ' fotos del giro de «' + g.nombre
                 + '».\n\nEsto no tiene papelera. ¿Seguir?')) { return; }

    try {
      const res: any = await firstValueFrom(this._servicio.delete360(g.producto_id));
      this._toastr.success(res?.message ?? 'Giro borrado', 'Listo');
      if (this.elegido?.producto_id === g.producto_id) { this.cerrar(); }
      await this.cargar();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo borrar', 'Error',
                         { timeOut: 20000, closeButton: true });
    }
  }

  // ----------------------------------------------- añadir un giro nuevo

  /**
   * Busca productos para empezarles un giro.
   *
   * SE BUSCA EN VEZ DE ENSEÑAR LA LISTA: hay más de mil productos y un
   * desplegable con mil filas no es una ayuda, es un problema.
   */
  async buscarProducto(): Promise<void> {
    const q = this.buscandoProducto.trim();
    if (q.length < 2) { this.candidatos = []; return; }

    this.buscando = true;
    try {
      const res: any = await firstValueFrom(
        this._productoService.allProductos(1, 10, q));
      // Llega con `observe: 'response'`, así que lo de verdad está en `body`
      const cuerpo = res?.body ?? res;
      const filas = cuerpo?.data?.data ?? cuerpo?.data ?? [];
      const yaTienen = new Set(this.giros.map(g => g.producto_id));
      this.candidatos = filas
        .filter((p: any) => !yaTienen.has(p.id))
        .map((p: any) => ({ id: p.id, codigo: p.codigo, nombre: p.nombre }));
    } catch {
      this.candidatos = [];
    } finally {
      this.buscando = false;
    }
  }

  /**
   * Empieza el giro de un producto.
   *
   * NO CREA NADA EN LA BASE: un giro «existe» cuando tiene fotos. Lo que hace
   * es abrir sus 36 casillas vacías para poder subirlas; si se cierra sin
   * subir ninguna, no queda nada.
   */
  empezar(p: { id: number; codigo: string; nombre: string }): void {
    this.elegido = {
      producto_id: p.id, codigo: p.codigo, nombre: p.nombre,
      cuantas: 0, imagen: null, completo: false, en_uso: false, actualizado: null,
    };
    this.casillas = Array.from({ length: 36 }, (_, i) => ({ orden: i + 1, imagen: null }));
    this.candidatos = [];
    this.buscandoProducto = '';
  }

  porOrden(_i: number, c: Casilla): number { return c.orden; }
}
