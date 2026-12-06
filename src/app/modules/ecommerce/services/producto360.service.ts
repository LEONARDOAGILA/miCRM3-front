import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

/**
 * EL GIRO 360° DE UN PRODUCTO.
 *
 * Treinta y seis fotos tomadas cada diez grados. La tienda las va pasando
 * según el cliente arrastra el ratón y el producto parece girar.
 *
 * ES DEL PRODUCTO, NO DE LA SECCIÓN: se suben una vez y las usa cualquier
 * sección «Producto en 360°», en cualquier página. Por eso todo va por el id
 * DEL PRODUCTO y no hay un id de giro: un producto «tiene 360» cuando tiene
 * fotos.
 *
 * LAS FOTOS SE SUBEN DE UNA EN UNA. Son 36: mandarlas juntas es una petición
 * de decenas de megas que, si se corta, no deja nada. De una en una se ve
 * avanzar y se puede parar a medias y seguir mañana.
 */
@Injectable({ providedIn: 'root' })
export class Producto360Service {

  private _http = inject(HttpClient);
  private readonly URL = environment.URL_SERVICIOS + 'ecommerce/producto360/';

  /** La lista: un producto por fila, con cuántas lleva y si está completo. */
  all360(): Observable<any> {
    return this._http.get(this.URL + 'all360');
  }

  /** Las 36 casillas de un producto, LLENAS O VACÍAS. */
  get360(productoId: number): Observable<any> {
    return this._http.get(this.URL + 'get360/' + productoId);
  }

  /**
   * Los que puede elegir una sección: sólo los COMPLETOS.
   *
   * A un giro con huecos se le ve el salto en el sitio donde falta, y en la
   * tienda eso parece un parpadeo que nadie sabe explicar.
   */
  disponibles360(): Observable<any> {
    return this._http.get(this.URL + 'disponibles360');
  }

  /** Una foto en su casilla (1 a 36). Si ya había una, la reemplaza. */
  imagen360(productoId: number, orden: number, imagen: File): Observable<any> {
    const fd = new FormData();
    fd.append('orden', String(orden));
    fd.append('imagen', imagen);
    return this._http.post(this.URL + 'imagen360/' + productoId, fd);
  }

  /** Vacía una casilla y borra el fichero. */
  quitarImagen360(productoId: number, orden: number): Observable<any> {
    return this._http.delete(this.URL + 'imagen360/' + productoId + '?orden=' + orden);
  }

  /**
   * El orden del giro: llega la lista de FICHEROS en el orden nuevo.
   *
   * De ficheros y no de ids porque la pantalla arrastra casillas y lo que
   * tiene a mano es el nombre de cada foto. La base comprueba que sean
   * exactamente las que ya hay, para que reordenar no pueda quitar ninguna.
   */
  ordenar360(productoId: number, imagenes: string[]): Observable<any> {
    return this._http.post(this.URL + 'ordenar360/' + productoId, { imagenes });
  }

  /** El giro entero. No deja si alguna sección lo está enseñando. */
  delete360(productoId: number): Observable<any> {
    return this._http.delete(this.URL + 'delete360/' + productoId);
  }
}
