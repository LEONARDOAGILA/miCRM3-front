import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

/**
 * EL ESQUEMA DE UN TIPO DE SECCIÓN.
 *
 * Un dibujo en gris de cómo queda el bloque: dónde va la imagen, dónde las
 * tarjetas, dónde el título y el botón. Se enseña en el catálogo de «Añadir
 * sección» para poder elegir sin adivinar.
 *
 * POR QUÉ UN DIBUJO Y NO UN ÍCONO. Con veintiún tipos, un ícono de Font
 * Awesome no distingue «Banner lateral + texto» de «Banner lateral +
 * carrusel»: los dos serían una imagen. El esquema enseña la diferencia de un
 * vistazo, que es justo la pregunta que se hace quien añade una sección.
 *
 * POR QUÉ NO UNA CAPTURA. Una captura se queda vieja en cuanto alguien toca
 * la tienda, y habría que mantener veintiún ficheros PNG fuera del código.
 * Esto son cuatro rectángulos y pesa nada.
 *
 * UN CÓDIGO SIN ESQUEMA NO ROMPE NADA: sale el genérico. Así un tipo nuevo
 * sembrado en la base aparece en el catálogo aunque todavía no tenga dibujo.
 *
 * LOS COLORES SON VARIABLES, no hexadecimales: el CRM tiene tema claro y
 * oscuro, y un gris escrito a mano desaparece en uno de los dos.
 */
@Component({
  selector: 'app-silueta-plantilla',
  standalone: true,
  templateUrl: './siluetaPlantilla.component.html',
  styleUrls: ['./siluetaPlantilla.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiluetaPlantillaComponent {
  /** El `codigo` de la plantilla, que es lo que decide el dibujo. */
  @Input() codigo = '';

  /** Las repeticiones de los carruseles y las cuadrículas. */
  readonly tres   = [0, 1, 2];
  readonly cuatro = [0, 1, 2, 3];
  readonly cinco  = [0, 1, 2, 3, 4];
  readonly seis   = [0, 1, 2, 3, 4, 5];
  readonly ocho   = [0, 1, 2, 3, 4, 5, 6, 7];
}
