import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

/**
 * Las DECORACIONES DE TEMPORADA de la tienda (ecommerce.decoraciones).
 *
 * SIN PAGINACIÓN, como las páginas informativas: son unas pocas y no van a ser
 * mil. Vienen todas de una vez y la rejilla pagina, filtra y ordena en el
 * navegador, que con esta cantidad va más rápido que pedir páginas al servidor.
 *
 * NADA DE «CUÁL SALE HOY» SE DECIDE AQUÍ. Eso lo resuelve la base y llega
 * resuelto en `es_la_de_hoy`; la tienda lo pide por su cuenta a
 * `ecommerce/publico/decoraciones/hoy`, que no pasa por este servicio.
 */
@Injectable({
  providedIn: 'root',
})
export class DecoracionService {

  private URL_SERVICIOS: string;

  constructor(
    private _http: HttpClient,
  ) {
    this.URL_SERVICIOS = environment.URL_SERVICIOS + 'ecommerce/decoracion/';
  }

  // ================================================================
  // DECORACIONES
  // ================================================================

  /** Todas, con su estado de hoy ya calculado. */
  allDecoraciones(): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'allDecoraciones');
  }

  /**
   * Los efectos, las intensidades, los alcances y el tope de segundos.
   *
   * SALEN DE LA BASE, no de una constante del front: así la lista de efectos no
   * puede desincronizarse del CHECK de la tabla.
   */
  catalogos(): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'catalogos');
  }

  addDecoracion(data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'addDecoracion', data);
  }

  editDecoracion(id: any, data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'editDecoracion/' + id, data);
  }

  /** Sin `activo` alterna; con él, lo deja como se diga. */
  activarDecoracion(id: any, activo?: boolean): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'activarDecoracion/' + id,
                           activo === undefined ? {} : { activo });
  }

  /**
   * La lista entera en el orden nuevo, no sólo la que se movió.
   *
   * EL ORDEN IMPORTA DE VERDAD AQUÍ: si dos decoraciones tocan el mismo día,
   * gana la de orden más bajo, así que mover una puede cambiar lo que ve el
   * cliente. Por eso el servidor también tira la caché pública al ordenar.
   */
  ordenarDecoraciones(ids: number[]): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'ordenarDecoraciones', { ids });
  }

  /** A la papelera. Se puede restaurar desde ahí. */
  deleteDecoracion(id: any): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'deleteDecoracion/' + id);
  }

  // ================================================================
  // PAPELERA
  // ================================================================

  papelera(): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'papelera');
  }

  restaurar(ids: number[]): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'restaurar', { ids });
  }

  /** No tiene vuelta atrás, y vacía la papelera ENTERA: no lleva ids. */
  vaciarPapelera(): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'vaciarPapelera');
  }

  // ================================================================
  // AUDITORÍA
  // ================================================================

  /**
   * Los movimientos de UNA decoración.
   *
   * No hay SQL propio: los escribe el disparador de la tabla y los lee el
   * lector general de la casa. Por eso la tabla tiene la clave llamada `id` —
   * `auditoria.fn_auditar_cambios()` graba `NEW.id` a pelo y una clave
   * prefijada no se podría auditar.
   */
  auditoria(id: number, pagina = 1, tamanio = 20): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'auditoria'
                          + `?id=${id}&pagina=${pagina}&tamanio=${tamanio}`);
  }
}
