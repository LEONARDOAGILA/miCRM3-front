import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

/**
 * LAS SECCIONES DE UNA PÁGINA (motor de plantillas).
 *
 * Sustituye a `InicioService`, que hablaba con `ecommerce.inicio_secciones`.
 * La diferencia que se nota aquí es que ahora una sección SE CREA y SE BORRA:
 * una página nace vacía y se le añaden secciones eligiendo su plantilla del
 * catálogo.
 *
 * SIN `cuerpoId`, EL PRINCIPAL. Es lo que pedía la pantalla cuando sólo había
 * una portada, y así las llamadas de otras pantallas no tienen que enterarse
 * de que ahora hay varias.
 *
 * CASI TODO DEVUELVE EL ÁRBOL ENTERO de la página que se tocó: mover, apagar o
 * borrar una sección cambia a las demás, y recomponerlo aquí acabaría enseñando
 * algo distinto de lo que ve la tienda.
 */
@Injectable({ providedIn: 'root' })
export class SeccionService {

  private _http = inject(HttpClient);
  private readonly URL = environment.URL_SERVICIOS + 'ecommerce/seccion/';

  private conCuerpo(ruta: string, cuerpoId?: number | null): string {
    return this.URL + ruta + (cuerpoId ? '?cuerpo_id=' + cuerpoId : '');
  }

  // ---------------------------------------------------------------- leer

  /** El árbol de la página: sus secciones en orden y el catálogo de plantillas. */
  allSecciones(cuerpoId?: number | null): Observable<any> {
    return this._http.get(this.conCuerpo('allSecciones', cuerpoId));
  }

  /**
   * Una sección con SU PLANTILLA al lado.
   *
   * Los dos en un viaje porque la pantalla no puede dibujar los campos sin la
   * plantilla: ella dice qué ajustes tiene este tipo de sección.
   */
  getSeccion(id: number): Observable<any> {
    return this._http.get(this.URL + 'getSeccion/' + id);
  }

  /**
   * Los productos de un grupo TAL COMO LOS VA A RECIBIR LA TIENDA, para la
   * vista previa.
   *
   * No vale la lista de «Grupos de productos»: aquélla es la del CRM —costo,
   * códigos, descripción en HTML— y no trae ni las fotos con su dirección ni
   * el precio anterior, que es justo lo que la tarjeta enseña.
   */
  previaProductos(grupoId: number): Observable<any> {
    return this._http.get(this.URL + 'previaProductos/' + grupoId);
  }

  /**
   * El contenido de una sección CLÁSICA para la previa: las imágenes de su
   * galería, sus categorías o sus marcas.
   *
   * Las ocho de siempre no guardan su contenido en ninguna parte: lo buscan
   * al pintarse. El formulario del CRM no tiene de dónde sacarlo, así que lo
   * resuelve el servidor con las mismas funciones que usa la tienda.
   */
  previaContenido(seccionId: number): Observable<any> {
    return this._http.get(this.URL + 'previaContenido/' + seccionId);
  }

  /** Los grupos de productos que todavía no están en esta página. */
  gruposDisponibles(cuerpoId?: number | null): Observable<any> {
    return this._http.get(this.conCuerpo('gruposDisponibles', cuerpoId));
  }

  // -------------------------------------------------------------- escribir

  /** { plantilla_id, nombre?, grupo_id?, valores?, valores_tarjeta? } */
  addSeccion(datos: any, cuerpoId?: number | null): Observable<any> {
    return this._http.post(this.conCuerpo('addSeccion', cuerpoId),
                           { ...datos, cuerpo_id: cuerpoId ?? null });
  }

  /**
   * { nombre, visible?, desde?, hasta?, valores?, valores_tarjeta? }
   *
   * LOS VALORES SE ESCRIBEN COMPLETOS, no clave a clave: lo que no vaya deja de
   * estar guardado y vuelve al valor de fábrica de la plantilla. Es justo lo
   * que hace el botón de «volver al de la plantilla» de cada campo.
   */
  editSeccion(id: number, datos: any): Observable<any> {
    return this._http.post(this.URL + 'editSeccion/' + id, datos);
  }

  /** Sin `visible`, alterna. Es lo que hace el interruptor del árbol. */
  visibleSeccion(id: number, visible?: boolean): Observable<any> {
    return this._http.post(this.URL + 'visibleSeccion/' + id,
                           visible === undefined ? {} : { visible });
  }

  /**
   * UN SOLO AJUSTE, sin tocar los demás.
   *
   * Para las pantallas que deciden una sola cosa: el modelado estira una
   * sección con el ratón y lo único que cambia es su alto. Pasar eso por
   * `editSeccion` —que escribe los valores enteros— borraría lo demás.
   */
  campoSeccion(id: number, clave: string, valor: string | null): Observable<any> {
    return this._http.post(this.URL + 'campoSeccion/' + id, { clave, valor });
  }

  /** El nuevo orden, tal como quedó al arrastrar. Tienen que ir TODAS. */
  ordenarSecciones(ids: number[], cuerpoId?: number | null): Observable<any> {
    return this._http.post(this.conCuerpo('ordenarSecciones', cuerpoId),
                           { ids, cuerpo_id: cuerpoId ?? null });
  }

  // --------------------------------------------------------------- imagen

  /**
   * La imagen de la sección, por su propia puerta.
   *
   * `editSeccion` escribe los valores enteros, así que guardar el rótulo
   * borraría la imagen si viajara con el resto.
   */
  subirImagenSeccion(id: number, archivo: File): Observable<any> {
    const datos = new FormData();
    datos.append('imagen', archivo);
    return this._http.post(this.URL + 'imagenSeccion/' + id, datos);
  }

  quitarImagenSeccion(id: number): Observable<any> {
    return this._http.delete(this.URL + 'imagenSeccion/' + id);
  }

  // -------------------------------------------------------------- papelera

  /** A la papelera. Hay que apagarla antes; lo exige la base. */
  deleteSeccion(id: number): Observable<any> {
    return this._http.delete(this.URL + 'deleteSeccion/' + id);
  }

  /** Sin `cuerpoId`, las de TODAS las páginas: es una sola papelera. */
  papelera(cuerpoId?: number | null): Observable<any> {
    return this._http.get(this.conCuerpo('papelera', cuerpoId));
  }

  /** Vuelve al final de su página y apagada. */
  restaurarSeccion(id: number): Observable<any> {
    return this._http.post(this.URL + 'restaurarSeccion/' + id, {});
  }

  /** Sin ids: vacía la papelera entera, como el resto de las de la casa. */
  vaciarPapelera(): Observable<any> {
    return this._http.delete(this.URL + 'vaciarPapelera');
  }
}
