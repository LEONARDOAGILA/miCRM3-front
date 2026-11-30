import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

/**
 * El pie de la tienda: varios pies, sus columnas y los elementos de dentro.
 *
 * Como en el encabezado, CASI TODO DEVUELVE EL PIE ENTERO —también crear,
 * borrar y ordenar—: cualquier cambio puede mover el orden de otra rama, y la
 * pantalla se limita a pintar lo que llega. Las excepciones son la LISTA de
 * pies, la PAPELERA y la AUDITORÍA, que son otra cosa.
 *
 * EL `pie_id` VIAJA EN CASI TODAS. Sin él, el servidor entiende el
 * predeterminado (ecommerce.fn_pie_cual), que es lo que quiere quien entra a
 * la pantalla sin elegir nada.
 */
@Injectable({
  providedIn: 'root',
})
export class PieService {

  private URL_SERVICIOS: string;

  constructor(
    private _http: HttpClient,
  ) {
    this.URL_SERVICIOS = environment.URL_SERVICIOS + 'ecommerce/pie/';
  }

  // ================================================================
  // LOS PIES
  // ================================================================

  /** La lista de la izquierda: nombre, fechas, estado y quién manda hoy. */
  pies(): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'pies');
  }

  /** Uno entero: configuración, columnas con sus elementos y los derechos. */
  getPie(pieId?: number | null): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'getPie'
      + (pieId ? '?pie_id=' + pieId : ''));
  }

  /** Nace COPIANDO a otro: en blanco habría que escribirlo todo otra vez. */
  addPie(nombre: string, copiarDe?: number | null): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'addPie', { nombre, copiar_de: copiarDe ?? null });
  }

  /** Sus datos: nombre y fechas de campaña. */
  savePie(id: number, data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'savePie/' + id, data);
  }

  /** Sin `activo`, alterna. El predeterminado no se puede apagar. */
  activarPie(id: number, activo?: boolean): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'activarPie/' + id,
      activo === undefined ? {} : { activo });
  }

  principalPie(id: number): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'principalPie/' + id, {});
  }

  /** NO TIENE PAPELERA: se lleva sus columnas y sus elementos. */
  deletePie(id: number): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'deletePie/' + id);
  }

  /** Redes, derechos, colores y letra. Acepta que llegue sólo un trozo. */
  editPie(config: any, pieId?: number | null): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'editPie', { config, pie_id: pieId ?? null });
  }

  // ================================================================
  // COLUMNAS
  // ================================================================

  addColumna(data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'addColumna', data);
  }

  editColumna(id: any, data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'editColumna/' + id, data);
  }

  /** Se lleva sus elementos; restaurarla los devuelve. */
  deleteColumna(id: any): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'deleteColumna/' + id);
  }

  ordenarColumnas(ids: number[]): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'ordenarColumnas', { ids });
  }

  /**
   * La imagen de una columna, por su propia puerta.
   *
   * Va aparte de `editColumna` porque esa escribe todos los campos: con el
   * fichero dentro, renombrar la columna lo borraría. Es multipart, así que NO
   * se le pone Content-Type a mano —el navegador tiene que poner el suyo con
   * el `boundary`—.
   */
  subirImagenColumna(id: number, archivo: File): Observable<any> {
    const datos = new FormData();
    datos.append('imagen', archivo);
    return this._http.post(this.URL_SERVICIOS + 'imagenColumna/' + id, datos);
  }

  quitarImagenColumna(id: number): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'imagenColumna/' + id);
  }

  // ================================================================
  // ELEMENTOS
  // ================================================================

  /**
   * Uno nuevo. Dónde va lo dicen las claves:
   *
   *   columna_id  → en esa columna
   *   padre_id    → colgando de ese enlace (la columna la saca de él)
   *   pie_id solo → en la franja de los derechos
   */
  addElemento(data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'addElemento', data);
  }

  /** El sitio y el tipo NO se mandan: mover es arrastrar, no editar. */
  editElemento(id: number, data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'editElemento/' + id, data);
  }

  /** Sin `activo`, alterna: es el ojo de la tarjeta. */
  activarElemento(id: number, activo?: boolean): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'activarElemento/' + id,
      activo === undefined ? {} : { activo });
  }

  /**
   * Arrastrar. `columna_id` y `padre_id` en nulo a la vez = a la franja de los
   * derechos; `antes_de` es el hermano delante del cual cae (sin él, al final).
   */
  moverElemento(id: number, data: {
    columna_id?: number | null; padre_id?: number | null; antes_de?: number | null;
  }): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'moverElemento/' + id, data);
  }

  /** Se lleva su rama; restaurarlo la devuelve. */
  deleteElemento(id: number): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'deleteElemento/' + id);
  }

  ordenarElementos(ids: number[]): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'ordenarElementos', { ids });
  }

  subirImagenElemento(id: number, archivo: File): Observable<any> {
    const datos = new FormData();
    datos.append('imagen', archivo);
    return this._http.post(this.URL_SERVICIOS + 'imagenElemento/' + id, datos);
  }

  quitarImagenElemento(id: number): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'imagenElemento/' + id);
  }

  // ================================================================
  // LOS ICONOS DE UNA FRANJA
  // ================================================================

  addIcono(data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'addIcono', data);
  }

  editIcono(id: number, data: any): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'editIcono/' + id, data);
  }

  deleteIcono(id: number): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'deleteIcono/' + id);
  }

  ordenarIconos(ids: number[]): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'ordenarIconos', { ids });
  }

  subirImagenIcono(id: number, archivo: File): Observable<any> {
    const datos = new FormData();
    datos.append('imagen', archivo);
    return this._http.post(this.URL_SERVICIOS + 'imagenIcono/' + id, datos);
  }

  // ================================================================
  // PAPELERA Y AUDITORÍA
  // ================================================================

  /** Una por pie: columnas, elementos e iconos en el mismo cesto. */
  papelera(pieId?: number | null): Observable<any> {
    return this._http.get(this.URL_SERVICIOS + 'papelera' + (pieId ? '?pie_id=' + pieId : ''));
  }

  /** El servidor se niega a devolver algo si su sitio sigue borrado. */
  restaurar(tipo: 'columna' | 'elemento' | 'icono', id: number): Observable<any> {
    return this._http.post(this.URL_SERVICIOS + 'restaurar', { tipo, id });
  }

  vaciarPapelera(pieId?: number | null): Observable<any> {
    return this._http.delete(this.URL_SERVICIOS + 'vaciarPapelera' + (pieId ? '?pie_id=' + pieId : ''));
  }

  /**
   * Quién tocó qué. `tabla` viaja porque el pie son CUATRO tablas, y el
   * servidor sólo admite ésas.
   */
  auditoria(tabla: 'pie' | 'pie_columnas' | 'pie_elementos' | 'pie_iconos',
            id: number, pagina = 1, tamanio = 20): Observable<any> {
    return this._http.get(this.URL_SERVICIOS
      + `auditoria?tabla=${tabla}&id=${id}&pagina=${pagina}&tamanio=${tamanio}`);
  }
}
