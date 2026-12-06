import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

/**
 * LOS ELEMENTOS DE UNA SECCIÓN.
 *
 * Las listas que una sección lleva POR DENTRO: las imágenes de un banner, las
 * tarjetas de una vitrina, los logos de una cinta de marcas, las frases de una
 * cinta promocional.
 *
 * NO ES UNA GALERÍA NI UN GRUPO DE PRODUCTOS. Aquéllos son pantallas con vida
 * propia que la sección APUNTA (y se eligen con un desplegable); esto es
 * contenido que no existe fuera de su sección y se va con ella.
 *
 * TODO DEVUELVE LA LISTA ENTERA de elementos de la sección que se tocó: añadir
 * uno renumera, borrar uno también, y recomponerla aquí acabaría enseñando un
 * orden distinto del que tiene la base.
 */
@Injectable({ providedIn: 'root' })
export class ElementoService {

  private _http = inject(HttpClient);
  private readonly URL = environment.URL_SERVICIOS + 'ecommerce/elemento/';

  /**
   * Un elemento nuevo al final de su lista, con su imagen si la lleva.
   *
   * LOS DOS EN EL MISMO VIAJE: en una vitrina, «añadir una tarjeta» ES elegir
   * una imagen, y en dos peticiones una fila vacía se quedaría en la pantalla
   * si la segunda falla.
   *
   * CON FICHERO VA COMO FORMULARIO, y ahí no caben objetos: los valores viajan
   * como texto json en un campo `json`, que es lo que el back desempaqueta.
   */
  addElemento(seccionId: number, contenidoId: number,
              valores: Record<string, any> = {},
              imagen?: File | null,
              extra: Record<string, any> = {}): Observable<any> {
    const datos = { seccion_id: seccionId, contenido_id: contenidoId, valores, ...extra };

    if (!imagen) {
      return this._http.post(this.URL + 'addElemento', datos);
    }

    const fd = new FormData();
    fd.append('json', JSON.stringify(datos));
    fd.append('imagen', imagen);
    return this._http.post(this.URL + 'addElemento', fd);
  }

  /** Los ajustes de un elemento. LA IMAGEN NO: va por su propia puerta. */
  editElemento(id: number, valores: Record<string, any>,
               extra: Record<string, any> = {}): Observable<any> {
    return this._http.post(this.URL + 'editElemento/' + id, { valores, ...extra });
  }

  /**
   * La imagen de PC o la de celular.
   *
   * VA APARTE DE `editElemento` por lo mismo que en las secciones: aquélla
   * escribe los valores enteros, así que guardar un texto borraría la imagen.
   */
  imagenElemento(id: number, imagen: File, cual: 'pc' | 'movil' = 'pc'): Observable<any> {
    const fd = new FormData();
    fd.append('cual', cual);
    fd.append('imagen', imagen);
    return this._http.post(this.URL + 'imagenElemento/' + id, fd);
  }

  /** La quita y borra el fichero del disco. */
  quitarImagen(id: number, cual: 'pc' | 'movil' = 'pc'): Observable<any> {
    return this._http.delete(this.URL + 'imagenElemento/' + id + '?cual=' + cual);
  }

  /** El orden dentro de una lista. Van TODOS los ids de ese contenido. */
  ordenarElementos(seccionId: number, contenidoId: number, ids: number[]): Observable<any> {
    return this._http.post(this.URL + 'ordenarElementos',
                           { seccion_id: seccionId, contenido_id: contenidoId, ids });
  }

  /** Lo borra, sin papelera, y se lleva sus ficheros. */
  deleteElemento(id: number): Observable<any> {
    return this._http.delete(this.URL + 'deleteElemento/' + id);
  }
}
