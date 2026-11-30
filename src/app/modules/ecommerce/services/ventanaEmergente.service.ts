import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

/**
 * Las VENTANAS EMERGENTES de la tienda (ecommerce.ventanas_emergentes).
 *
 * SIN PAGINACIÓN, como las decoraciones y las páginas informativas: son unas
 * pocas y no van a ser mil. Vienen todas de una vez y la rejilla pagina, filtra
 * y ordena en el navegador, que con esta cantidad va más rápido que pedir
 * páginas al servidor.
 *
 * NADA DE «CUÁLES SALEN HOY» SE DECIDE AQUÍ. Eso lo resuelve la base y llega
 * resuelto en `sale_hoy`; la tienda lo pide por su cuenta a
 * `ecommerce/publico/ventanas-emergentes/hoy`, que no pasa por este servicio.
 */
@Injectable({
  providedIn: 'root',
})
export class VentanaEmergenteService {

  private URL_SERVICIOS: string;

  constructor(
    private _http: HttpClient,
  ) {
    this.URL_SERVICIOS = environment.URL_SERVICIOS + 'ecommerce/ventanaEmergente/';
  }

  // ================================================================
  // VENTANAS
  // ================================================================

  /** Todas, con su estado de hoy ya calculado y la dirección de su fichero. */
  allVentanas(): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'allVentanas');
  }

  /**
   * Los tipos, las presentaciones, los alcances, el tope de segundos y los
   * límites de los ficheros.
   *
   * LAS LISTAS SALEN DE LA BASE (así no se desincronizan de los CHECK) y LOS
   * LÍMITES DE PHP (es quien pesa el fichero); el servidor junta las dos cosas
   * en esta respuesta.
   */
  catalogos(): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'catalogos');
  }

  /**
   * Deja la imagen en el disco y devuelve `{ nombre, url }`.
   *
   * EL FICHERO SE SUBE ANTES DE GUARDAR, no al guardar: es lo que permite verlo
   * en la vista previa y decidir después. El nombre viaja como un dato más en
   * `addVentana` / `editVentana`.
   */
  subirImagen(archivo: File): Observable<any> {
    const datos = new FormData();
    datos.append('imagen', archivo);
    return this._http.post(this.URL_SERVICIOS + 'subirImagen', datos);
  }

  /** Lo mismo con el vídeo (mp4 o webm). Pesa más y se comprueba distinto. */
  subirVideo(archivo: File): Observable<any> {
    const datos = new FormData();
    datos.append('video', archivo);
    return this._http.post(this.URL_SERVICIOS + 'subirVideo', datos);
  }

  addVentana(data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'addVentana', data);
  }

  editVentana(id: any, data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'editVentana/' + id, data);
  }

  /** Sin `activo` alterna; con él, lo deja como se diga. */
  activarVentana(id: any, activo?: boolean): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'activarVentana/' + id,
                           activo === undefined ? {} : { activo });
  }

  /**
   * La lista entera en el orden nuevo, no sólo la que se movió.
   *
   * EL ORDEN ES LO QUE VE EL CLIENTE: es el orden en que se le van enseñando
   * las ventanas, una detrás de otra. Por eso el servidor también tira la caché
   * pública al ordenar.
   */
  ordenarVentanas(ids: number[]): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'ordenarVentanas', { ids });
  }

  /** A la papelera. Se puede restaurar desde ahí, y su fichero sigue en el disco. */
  deleteVentana(id: any): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'deleteVentana/' + id);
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

  /**
   * No tiene vuelta atrás, y vacía la papelera ENTERA: no lleva ids.
   *
   * ES LA ÚNICA QUE BORRA FICHEROS DEL DISCO, y sólo los que ya no usa ninguna
   * ventana viva: la misma imagen puede estar en dos.
   */
  vaciarPapelera(): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'vaciarPapelera');
  }

  // ================================================================
  // AUDITORÍA
  // ================================================================

  /**
   * Los movimientos de UNA ventana.
   *
   * No hay SQL propio: los escribe el disparador de la tabla y los lee el
   * lector general de la casa. Por eso la tabla tiene la clave llamada `id` y
   * no `ven_id` como en la oficina — `auditoria.fn_auditar_cambios()` graba
   * `NEW.id` a pelo y una clave prefijada no se podría auditar.
   */
  auditoria(id: number, pagina = 1, tamanio = 20): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'auditoria'
                          + `?id=${id}&pagina=${pagina}&tamanio=${tamanio}`);
  }
}
