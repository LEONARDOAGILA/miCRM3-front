import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgbTooltip } from '@ng-bootstrap/ng-bootstrap';

/**
 * LA AYUDA DE UN CAMPO, EN UN ICONO.
 *
 * Nace de los formularios de la tienda, donde cada campo arrastraba su párrafo
 * explicativo debajo: el de «Un cuerpo» tenía diez, y entre todos ocupaban más
 * alto que los propios campos, así que el formulario no cabía en la pantalla y
 * había que recorrerlo entero para llegar a Guardar. El texto no sobra —hace
 * falta la primera vez—, pero ocupar sitio para siempre por algo que se lee
 * una vez sí sobra.
 *
 * SE LEE AL PASAR EL RATÓN, y también con el teclado: lleva `triggers="hover
 * focus"` y es un `<button>`, porque un texto que sólo aparece con el ratón no
 * existe para quien tabula.
 *
 * `container="body"` NO ES OPCIONAL: dentro de un modal, o de un panel con
 * `overflow`, el globo se recorta por el borde de la caja y se lee media
 * frase. Colgado del `<body>` se coloca encima de todo.
 *
 * EL ANCHO DEL GLOBO LO DA `.tooltip-ayuda` EN `styles.css`: el globo se pinta
 * fuera del componente, así que su estilo no puede vivir aquí.
 */
@Component({
  selector: 'app-ayuda',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, NgbTooltip],
  templateUrl: './ayuda.component.html',
  styleUrls: ['./ayuda.component.css'],
})
export class AyudaComponent {

  /** Lo que se explica. Vacío no se pinta nada: un icono que no dice nada estorba. */
  @Input() texto = '';

  /**
   * `aviso` para lo que puede salir mal (naranja, con el triángulo); `info`
   * para lo que sólo hace falta saber.
   */
  @Input() tono: 'info' | 'aviso' = 'info';

  /** Dónde sale el globo. Arriba por defecto, que es donde suele haber sitio. */
  @Input() lado: 'top' | 'bottom' | 'start' | 'end' = 'top';

  get icono(): string {
    return this.tono === 'aviso' ? 'fa-triangle-exclamation' : 'fa-circle-info';
  }
}
