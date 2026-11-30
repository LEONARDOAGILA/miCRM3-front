import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

/**
 * El diseño de la ficha del producto: varios diseños, sus seis bloques y sus
 * cintas.
 *
 * Como en el pie y en el encabezado, CASI TODO DEVUELVE EL DISEÑO ENTERO
 * —también crear, borrar y ordenar—: cualquier cambio puede mover el orden de
 * lo demás, y la pantalla se limita a pintar lo que llega. Las excepciones
 * son la LISTA, la PAPELERA y la AUDITORÍA, que son otra cosa.
 */
@Injectable({
  providedIn: 'root',
})
export class FichaProductoService {

  private URL_SERVICIOS: string;

  constructor(
    private _http: HttpClient,
  ) {
    this.URL_SERVICIOS = environment.URL_SERVICIOS + 'ecommerce/detalleProducto/';
  }

  // ================================================================
  // LOS DISEÑOS
  // ================================================================

  disenos(): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'disenos');
  }

  getDiseno(id?: number | null): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'getDiseno' + (id ? '?diseno_id=' + id : ''));
  }

  /** Nace COPIANDO a otro: en blanco habría que escribirlo todo otra vez. */
  addDiseno(nombre: string, copiarDe?: number | null): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'addDiseno', { nombre, copiar_de: copiarDe ?? null });
  }

  saveDiseno(id: number, data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'saveDiseno/' + id, data);
  }

  /** Sin `activo`, alterna. El predeterminado no se puede apagar. */
  activarDiseno(id: number, activo?: boolean): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'activarDiseno/' + id,
      activo === undefined ? {} : { activo });
  }

  principalDiseno(id: number): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'principalDiseno/' + id, {});
  }

  /** NO TIENE PAPELERA: se lleva sus bloques y sus cintas. */
  deleteDiseno(id: number): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'deleteDiseno/' + id);
  }

  // ================================================================
  // LOS BLOQUES
  // ================================================================
  // No se crean ni se borran: son siempre los mismos seis.

  saveBloque(id: number, data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'saveBloque/' + id, data);
  }

  /** Sin `visible`, alterna. El precio y los botones no se esconden. */
  activarBloque(id: number, visible?: boolean): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'activarBloque/' + id,
      visible === undefined ? {} : { visible });
  }

  ordenarBloques(ids: number[]): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'ordenarBloques', { ids });
  }

  // ================================================================
  // LAS CINTAS
  // ================================================================

  addCinta(data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'addCinta', data);
  }

  /** Las `filas` sólo se mandan si se tocaron: lo demás se queda como está. */
  saveCinta(id: number, data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'saveCinta/' + id, data);
  }

  deleteCinta(id: number): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'deleteCinta/' + id);
  }

  ordenarCintas(ids: number[]): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'ordenarCintas', { ids });
  }

  /**
   * Sube un logo para un grupo de iconos y devuelve { archivo, url }.
   *
   * NO GUARDA NADA: un icono vive dentro del jsonb de las filas y no tiene id
   * propio, así que la pantalla mete el nombre donde toca y guarda la cinta.
   * Es multipart, así que NO se le pone Content-Type a mano.
   */
  subirLogo(archivo: File): Observable<any> {
    const datos = new FormData();
    datos.append('imagen', archivo);
    return this._http.post(this.URL_SERVICIOS + 'imagenCinta', datos);
  }

  // ================================================================
  // PAPELERA Y AUDITORÍA
  // ================================================================

  papelera(disenoId?: number | null): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'papelera' + (disenoId ? '?diseno_id=' + disenoId : ''));
  }

  restaurarCinta(id: number): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'restaurarCinta/' + id, {});
  }

  vaciarPapelera(disenoId?: number | null): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'vaciarPapelera'
      + (disenoId ? '?diseno_id=' + disenoId : ''));
  }

  /** `tabla` viaja porque el diseño son TRES tablas. */
  auditoria(tabla: 'detalle_producto' | 'detalle_producto_bloques' | 'detalle_producto_cintas',
            id: number, pagina = 1, tamanio = 20): Observable<any> {
    return this._http.get(this.URL_SERVICIOS
      + `auditoria?tabla=${tabla}&id=${id}&pagina=${pagina}&tamanio=${tamanio}`);
  }
}
