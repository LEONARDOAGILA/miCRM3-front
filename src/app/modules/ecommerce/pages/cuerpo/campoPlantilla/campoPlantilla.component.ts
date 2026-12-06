import {
  Component, Input, Output, EventEmitter, ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormControl } from '@angular/forms';

import { CampoColorComponent } from '../../../../../components/campos/campoColor/campoColor.component';
import {
  CampoPlantilla, opcionesDe, OpcionDeCampo,
} from '../../../interfaces/seccionModel';
import { FUENTES_ROTULO, COLORES_ROTULO } from '../../../interfaces/inicioModel';

/**
 * UN AJUSTE DE UNA SECCIÓN, PINTADO SEGÚN LO QUE DICE SU PLANTILLA.
 *
 * Los trece tipos de la etapa 5 tienen TRESCIENTOS CINCO ajustes entre todos.
 * Escribirlos a mano en la pantalla —como están los de las ocho clásicas— no
 * es que sea largo: es que cada tipo nuevo volvería a ser una tanda de HTML, y
 * eso es justo lo que el motor de plantillas venía a quitar.
 *
 * Así que esto dibuja UNO, mirando su `tipo`: un color con su paleta, un
 * entero con sus topes, una opción con su lista, una letra con su muestra. La
 * pantalla sólo recorre `plantilla.campos` y pone uno de éstos por cada fila.
 *
 * ----------------------------------------------------------------------------
 * EL VALOR DE FÁBRICA NO SE ESCRIBE EN EL CONTROL
 * ----------------------------------------------------------------------------
 * Un campo vacío significa «usa el de la plantilla», y eso es lo que mantiene
 * la sección atada al catálogo: cambiar el defecto mueve todas las secciones
 * que no lo tocaron. Si el formulario arrancara con el defecto dentro, al
 * guardar se escribiría como si alguien lo hubiera elegido y la sección se
 * quedaría clavada en ese valor para siempre.
 *
 * Por eso el defecto va en el `placeholder` (y, en los que no tienen
 * placeholder, como una opción «el de la plantilla» al principio de la lista).
 * Y por eso hay un botón de deshacer: vuelve al vacío, que NO es lo mismo que
 * volver a escribir el defecto a mano.
 *
 * ----------------------------------------------------------------------------
 * LO QUE NO PINTA
 * ----------------------------------------------------------------------------
 * `galeria`, `grupo` e `imagen` no salen aquí: ésos no son un ajuste sino de
 * dónde come la sección, y ya tienen su sitio en la pestaña de Contenido con
 * su propio selector. Un `<select>` genérico de galerías al lado de un color
 * sería la misma pregunta hecha en dos sitios.
 */
@Component({
  selector: 'app-campo-plantilla',
  standalone: true,
  templateUrl: './campoPlantilla.component.html',
  styleUrls: ['./campoPlantilla.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CampoColorComponent],
})
export class CampoPlantillaComponent {

  @Input({ required: true }) campo!: CampoPlantilla;
  @Input({ required: true }) control!: FormControl;
  /** Un prefijo para el `id`, porque el mismo campo sale en la sección y en sus elementos. */
  @Input() prefijo = 'cp';
  @Input() deshabilitado = false;

  /**
   * Avisa de un cambio EN CADA TECLA, para que la pantalla marque «sin
   * guardar» y la vista previa se mueva mientras se escribe.
   */
  @Output() cambio = new EventEmitter<void>();

  /**
   * Avisa de que el valor QUEDÓ FIJO: al salir de una caja de texto, o al
   * instante en lo que se elige de golpe (un color, una palanca, una lista).
   *
   * NO ES LO MISMO QUE `cambio`, Y CONFUNDIRLOS COSTÓ EL FOCO. Quien guarda
   * contra el servidor —el editor de elementos— escuchaba `cambio`: una
   * petición por letra, y cada respuesta repintaba la fila y echaba al cursor
   * de la caja. No se podía escribir una frase.
   */
  @Output() asentado = new EventEmitter<void>();

  public readonly fuentes = FUENTES_ROTULO;
  public readonly colores = COLORES_ROTULO;

  get id(): string { return this.prefijo + '-' + this.campo.clave; }

  /** Lo escrito, tal cual: vacío es vacío y quiere decir «el de la plantilla». */
  get valor(): any { return this.control?.value; }

  /** Si este campo se apartó del valor de fábrica (y por tanto se guarda). */
  get cambiado(): boolean {
    const v = this.valor;
    if (v === null || v === undefined || v === '') { return false; }
    // El booleano siempre «vale»: un `false` es una decisión, no un hueco
    if (this.campo.tipo === 'booleano') {
      return String(v) !== String(this.campo.defecto ?? 'false');
    }
    return String(v) !== String(this.campo.defecto ?? '');
  }

  /** El de fábrica, ya legible: es lo que se enseña de fondo en la caja. */
  get textoDefecto(): string {
    const d = this.campo.defecto;
    if (d === null || d === undefined || d === '') {
      // SIN DEFECTO, EL QUE PONE LA TIENDA. Los colores y las letras de estos
      // tipos nacen vacíos a propósito: así el tema manda y cambiarlo mueve
      // la tienda entera.
      return this.campo.tipo === 'color' || this.campo.tipo === 'fuente'
        ? 'El de la tienda' : '';
    }
    if (this.campo.tipo === 'opcion') {
      return this.opciones.find(o => o.valor === d)?.texto ?? d;
    }
    if (this.campo.tipo === 'fuente') {
      return this.fuentes.find(f => f.valor === d)?.texto ?? d;
    }
    return d;
  }

  get opciones(): OpcionDeCampo[] { return opcionesDe(this.campo); }

  get largoMaximo(): number { return this.campo.largo_maximo ?? 250; }

  get largoActual(): number { return (this.valor ?? '').toString().length; }

  /** Falta un obligatorio Y la plantilla no tiene con qué rellenarlo. */
  get faltaObligatorio(): boolean {
    return this.campo.obligatorio
        && !this.campo.defecto
        && (this.valor === null || this.valor === undefined || this.valor === '');
  }

  get fueraDeRango(): boolean {
    if (this.campo.tipo !== 'entero') { return false; }
    const v = Number(this.valor);
    if (this.valor === null || this.valor === '' || Number.isNaN(v)) { return false; }
    return (this.campo.minimo !== null && v < this.campo.minimo)
        || (this.campo.maximo !== null && v > this.campo.maximo);
  }

  /** El color que enseña la muestra: el puesto o, si no hay, el de fábrica. */
  get colorMuestra(): string {
    return (this.valor || this.campo.defecto || '#ffffff').toString();
  }

  /** Si el color es suyo o viene de la tienda (lo pinta distinto el selector). */
  get colorPropio(): boolean {
    return !!this.valor;
  }

  // -------------------------------------------------------------------------

  /**
   * Escribe el valor.
   *
   * `firme` quiere decir «ya no va a cambiar más por esta interacción»: lo que
   * se elige de golpe lo es desde el primer momento; lo que se teclea, no lo
   * es hasta que se sale de la caja.
   */
  poner(v: any, firme = false): void {
    this.control.setValue(v);
    this.control.markAsDirty();
    this.cambio.emit();
    if (firme) { this.asentado.emit(); }
  }

  /** Se salió de la caja: lo escrito ya es definitivo. */
  asentar(): void { this.asentado.emit(); }

  /**
   * Vuelve al valor de la plantilla.
   *
   * DEJA EL CONTROL VACÍO y no escribe el defecto: son dos cosas distintas.
   * Vacío quiere decir «lo que diga el catálogo» y sigue al catálogo cuando
   * cambie; escrito quiere decir «esto, pase lo que pase».
   */
  restablecer(): void {
    this.poner(this.campo.tipo === 'booleano' ? null : '', true);
  }

  /** Para el `<select>` de opciones: el vacío es una opción más, la primera. */
  elegirOpcion(v: string): void { this.poner(v, true); }

  elegirColor(c: string | null): void { this.poner(c ?? '', true); }

  escribirEntero(v: string): void {
    const t = (v ?? '').toString().trim();
    this.poner(t === '' ? '' : Number(t), true);
  }

  /**
   * CÓMO SALE LA PALANCA CUANDO NADIE LA HA TOCADO.
   *
   * El control arranca VACÍO —vacío quiere decir «el de la plantilla», y es lo
   * que mantiene el elemento atado al catálogo—, pero una palanca no tiene
   * `placeholder` donde enseñar el de fábrica: o está encendida o está
   * apagada. Con el vacío leído como apagada, una pieza recién añadida decía
   * «Se ve: No» mientras la tienda la enseñaba, porque su defecto es `true`.
   */
  get marcado(): boolean {
    const v = this.valor;
    if (v === null || v === undefined || v === '') {
      return String(this.campo.defecto) === 'true';
    }
    return v === true || v === 'true';
  }

  marcar(v: boolean): void { this.poner(v, true); }
}
