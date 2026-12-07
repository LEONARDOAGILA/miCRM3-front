import {
  Component, OnInit, AfterViewInit, AfterViewChecked, OnDestroy, ElementRef,
  HostListener, ViewChild, inject, ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';
import {
  CdkDrag, CdkDragDrop, CdkDragHandle, CdkDragPlaceholder, CdkDropList,
} from '@angular/cdk/drag-drop';

import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

import { SeguridadService } from '../../../../seguridad/services/seguridad.service';
import { AccesoModel } from '../../../../seguridad/interfaces/accesoModel';
import { SeccionService } from '../../../services/seccion.service';
import { CuerpoService } from '../../../services/cuerpo.service';
import { CuerpoModel, ALCANCES, AlcanceSeccion } from '../../../interfaces/cuerpoModel';
import { SaveCuerpoComponent } from '../saveCuerpo/saveCuerpo.component';
import { PapeleraCuerposComponent } from '../papeleraCuerpos/papeleraCuerpos.component';
import { PapeleraSeccionesComponent } from '../papeleraSecciones/papeleraSecciones.component';
import { AnadirSeccionComponent } from '../anadirSeccion/anadirSeccion.component';
import { AuditoriaModalComponent } from '../../../../../components/auditoria-modal/auditoria-modal.component';
import {
  SeccionModel, PlantillaModel, PlantillaDelCatalogo, FichaDeSeccion, CampoPlantilla,
  PestanaCampo, camposDeLaTarjeta, campoDe, tieneCampo, opcionesDe, soloLoCambiado,
  ContenidoPlantilla, ElementoSeccion, camposDe, elementosDe,
} from '../../../interfaces/seccionModel';
import {
  VistaSeccion, ESTADOS_SECCION, EstadoSeccion, VISTA_SECCIONES, VISTA_POR_DEFECTO,
  vistaDeProductos,
  TAMANOS_ROTULO, FUENTES_ROTULO, COLORES_ROTULO, ROTULO_BASE_PX, ROTULO_COLOR_TIENDA,
  BOTONES_TARJETA, COLORES_TARJETA, ColorDeTarjeta, colorDeTextoSobre, contrasteEntre,
  SOMBRAS_TARJETA, SombraTarjeta,
  DISPOSICIONES, LadoImagen, llevaImagenAlLado, esPaginada, POR_PAGINA_DEFECTO,
  VISTAS_BANNER, VistaBanner,
  FORMAS_FICHA, FormaFicha,
  ALTOS_SECCION, AIRE_BASE_PX,
  ALTOS_IMAGEN_BANNER, ALTO_BANNER_CELULAR, AltoImagenBanner,
} from '../../../interfaces/inicioModel';
import { cargarLetrasDeLaTienda } from '../../../interfaces/letrasTienda';

/**
 * CÓMO SE LEE CADA «PIEZA» DE UNA PLANTILLA.
 *
 * La base agrupa los ajustes por la parte del bloque a la que pintan
 * (`plantilla_campos.pieza`), con una clave corta. Esto sólo dice cómo se lee
 * cada una en el panel: la base manda cuáles hay, y una que no esté aquí sale
 * como «Lo demás» —feo pero funcionando, que es mejor que un hueco—.
 */
const NOMBRES_DE_PIEZA: Record<string, string> = {
  contenedor:  'La caja de la sección',
  franja:      'La franja',
  titulo:      'El título',
  subtitulo:   'El subtítulo',
  texto:       'El texto',
  boton:       'El botón',
  carrusel:    'El paso automático',
  flechas:     'Las flechas',
  contador:    'El contador',
  movimiento:  'El movimiento',
  antes:       'Antes del evento',
  aviso:       'Cuando ya empezó',
  imagen:      'La imagen',
  celular:     'En celular',
  tarjetas:    'Las tarjetas',
  tarjeta:     'La tarjeta',
  etiqueta:    'Las etiquetas',
  caja_precio: 'La caja del precio',
  precio:      'El precio',
  nombre:      'El nombre',
  marca:       'La marca',
  regalo:      'El regalo',
  modelo:      'El giro',
  iconos:      'Los íconos',
  logos:       'Los logos',
  afiche:      'Los afiches',
};

import { PanelComponent } from '../../../../../components/panel/panel.component';
import { CampoColorComponent } from '../../../../../components/campos/campoColor/campoColor.component';
import { CampoTextoComponent } from '../../../../../components/campos/campoTexto/campoTexto.component';
import { CheckboxComponent } from '../../../../../components/campos/checkbox/checkbox.component';
import { GaleriaImagenesComponent } from '../../galerias/galeriaImagenes/galeriaImagenes.component';
import { CampoPlantillaComponent } from '../campoPlantilla/campoPlantilla.component';
import { ElementosSeccionComponent } from '../elementosSeccion/elementosSeccion.component';
import { Producto360Service } from '../../../services/producto360.service';
import { PreviaMotorComponent } from '../previaMotor/previaMotor.component';
import {
  PreviaClasicaComponent, SeccionClasica, ClaveClasica,
} from '../previaClasica/previaClasica.component';
import {
  SeccionMotor, ClaveMotor, ProductoPrevia,
} from '../previaMotor/motorPrevia';

/**
 * LAS PÁGINAS DE LA TIENDA Y SUS SECCIONES.
 *
 * Una página —un «cuerpo»— es una PILA DE SECCIONES en el orden en que se ven.
 * Por eso la pantalla es ese árbol y se arrastra para mover, en vez de un campo
 * «orden» por sección que obliga a imaginarse el resultado.
 *
 * DESDE EL 30/11/2026 UNA PÁGINA NUEVA NACE VACÍA y las secciones se añaden una
 * a una eligiendo su tipo del catálogo. Antes la página se creaba con seis «de
 * fábrica» y había que entrar a apagar lo que no se usaba: la lista enseñaba
 * seis cosas que no estaban en la página.
 *
 * Y ESTA PANTALLA YA NO SABE QUÉ AJUSTES EXISTE CADA TIPO. Los campos se
 * dibujan recorriendo la PLANTILLA de la sección (`ecommerce.plantillas`), y
 * las preguntas que antes eran «¿es un banner?» ahora son «¿tiene este campo?».
 * Un tipo nuevo de sección es una fila en la base, no una línea aquí.
 *
 * TRES ZONAS, como las páginas de la oficina: el ÁRBOL a la izquierda (las
 * páginas, y las secciones de la que está abierta), la VISTA PREVIA en grande
 * en el medio, y el panel «Estilos» a la derecha, que se cierra para que la
 * previa se lleve todo el sitio.
 *
 * EL NOMBRE DE LA SECCIÓN ES DE AQUÍ; EL RÓTULO ES DEL CLIENTE. «Banner» es
 * como la llamamos nosotros, y es como se reconoce en el árbol. Lo que lee el
 * cliente encima se escribe en «Texto» y se puede cambiar para una campaña.
 * Vacío, la tienda pone el suyo de fábrica.
 *
 * EL INTERRUPTOR Y EL ORDEN GUARDAN SOLOS, porque cada uno es una sola
 * decisión y apagar una sección tiene que funcionar siempre —aunque le falte
 * algo por corregir—. Todo lo demás va con «Guardar cambios», y mientras haya
 * algo sin guardar se avisa y se puede descartar.
 */

/**
 * LAS CUATRO PREGUNTAS del panel, en pestañas.
 *
 * No son «apartados plegados»: son cuatro cosas distintas que se deciden en
 * momentos distintos. El contenido al crear la sección, el texto al escribir la
 * campaña, el diseño al afinar y las fechas al programar.
 *
 * SON LAS MISMAS QUE `plantilla_campos.pestana` en la base: cada campo del
 * catálogo dice en cuál se contesta, así que un campo nuevo cae en su sitio sin
 * tocar esta pantalla.
 */
export type ClavePestana = 'contenido' | 'texto' | 'diseno' | 'cuando';

export interface PestanaDelPanel {
  valor: ClavePestana;
  texto: string;
  icono: string;
  /** Lo que se contesta en ella, para el title del botón. */
  pista: string;
}

export const PESTANAS: PestanaDelPanel[] = [
  { valor: 'contenido', texto: 'Contenido', icono: 'fa-layer-group',
    pista: 'Qué enseña esta sección y de dónde sale' },
  { valor: 'texto',     texto: 'Texto',     icono: 'fa-font',
    pista: 'Lo que el cliente lee encima de la sección' },
  { valor: 'diseno',    texto: 'Diseño',    icono: 'fa-wand-magic-sparkles',
    pista: 'Cómo se ve: su alto, su forma y sus colores' },
  { valor: 'cuando',    texto: 'Cuándo se ve', icono: 'fa-clock',
    pista: 'Entre qué fechas sale en la tienda' },
];

/**
 * QUÉ PIEZA DE LA VISTA PREVIA SE ESTÁ TOCANDO.
 *
 * La previa no es sólo un dibujo: cada parte se pulsa y sale su mando, con lo
 * justo para cambiarla. Es como se edita una tarjeta en un editor de los de
 * siempre —se toca lo que se quiere cambiar, no se busca en una lista de
 * campos— y es la diferencia entre «¿dónde estaba el color del botón de
 * WhatsApp?» y pulsar el punto verde.
 *
 * «color» vale para los seis colores de la tarjeta y para el cartel del
 * descuento: el mando es el mismo —una paleta y, si lo lleva, la de su letra—,
 * así que lo que cambia es la lista que se le pasa, no el mando.
 */
export type PiezaPrevia = 'titulo' | 'subtitulo' | 'aire' | 'franja' | 'forma' | 'imagen' | 'color';

/** Qué dibujo le toca a una sección en la vista previa. */
export type FormaDePrevia = 'banner_franja' | 'banner_carteles' | 'circulos' | 'cuadros'
                          | 'promos' | 'logos' | 'productos' | 'catalogo' | 'ninguna';

@Component({
  selector: 'app-cuerpo-principal',
  templateUrl: './cuerpo-principal.component.html',
  styleUrls: ['./cuerpo-principal.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule, RouterLink, ReactiveFormsModule, FormsModule,
    PanelComponent, CampoColorComponent, CampoTextoComponent, CheckboxComponent,
    GaleriaImagenesComponent, CampoPlantillaComponent, ElementosSeccionComponent,
    PreviaMotorComponent,
    PreviaClasicaComponent,
    CdkDropList, CdkDrag, CdkDragHandle, CdkDragPlaceholder,
  ],
})
export class CuerpoPrincipalComponent
  implements OnInit, AfterViewInit, AfterViewChecked, OnDestroy {

  public titulo = 'Páginas de la tienda';
  public accesoModel!: AccesoModel;

  public cargando = true;
  /**
   * Si todavía no se ha pintado nada: SÓLO LA PRIMERA CARGA tapa la pantalla.
   *
   * La lista de páginas se vuelve a pedir cada vez que algo cambia su cuenta de
   * secciones —al guardar, al añadir, al borrar—, y con el spinner de pantalla
   * completa atado a eso, guardar una sección hacía desaparecer el árbol, la
   * previa y el panel durante medio segundo: parecía que la pantalla se había
   * ido. Lo cazó la prueba del navegador, que se quedó sin el aviso de
   * «cambios sin guardar» justo después de pulsar «Guardar».
   */
  public primeraCarga = true;
  public cargandoCuerpos = true;
  public trabajando = false;
  public guardando = false;

  public readonly estados = ESTADOS_SECCION;
  public readonly tamanos = TAMANOS_ROTULO;
  public readonly altos = ALTOS_SECCION;
  public readonly fuentes = FUENTES_ROTULO;
  public readonly colores = COLORES_ROTULO;
  public readonly colorTienda = ROTULO_COLOR_TIENDA;
  public readonly pestanas = PESTANAS;
  public readonly alcances = ALCANCES;
  public readonly botones = BOTONES_TARJETA;
  public readonly coloresTarjeta = COLORES_TARJETA;
  public readonly sombras = SOMBRAS_TARJETA;
  public readonly disposiciones = DISPOSICIONES;
  public readonly vistasBanner = VISTAS_BANNER;
  public readonly altosImagen = ALTOS_IMAGEN_BANNER;
  public readonly formasFicha = FORMAS_FICHA;

  private _seccionService = inject(SeccionService);
  private _cuerpoService = inject(CuerpoService);
  private _producto360Service = inject(Producto360Service);
  private _seguridadService = inject(SeguridadService);
  private _toastr = inject(ToastrService);
  private fb = inject(FormBuilder);
  private activeRoute = inject(ActivatedRoute);
  private modalService = inject(NgbModal);
  private host = inject(ElementRef) as ElementRef<HTMLElement>;

  get puedeEditar(): boolean { return this.accesoModel?.editar === true; }
  get puedeCrear(): boolean { return this.accesoModel?.crear === true; }
  get puedeEliminar(): boolean { return this.accesoModel?.eliminar === true; }

  // ================================================================
  // EL ÁRBOL: LAS PÁGINAS Y LAS SECCIONES DE LA ABIERTA
  // ================================================================
  //
  // UN SOLO ÁRBOL y no dos columnas: una sección no se entiende sin su página
  // —el mismo grupo de productos sale en varias, cada una con su rótulo—, y
  // tenerlas en listas separadas obligaba a mirar a dos sitios para saber qué
  // se estaba tocando.
  //
  // AL ENTRAR SE ABRE EL PRINCIPAL: es la página que se toca todos los días.

  public cuerpos: CuerpoModel[] = [];
  /** La página abierta en el árbol. Sólo una. */
  public cuerpoElegido: number | null = null;

  public secciones: SeccionModel[] = [];
  /** El catálogo de tipos, que llega con el árbol. */
  public plantillas: PlantillaDelCatalogo[] = [];

  /**
   * EL BUSCADOR DEL ÁRBOL, sólo de la pantalla.
   *
   * No se pide nada al servidor ni se guarda en ningún sitio: son ocho filas
   * que ya están en memoria, y volver a pedirlas sería esperar por algo que ya
   * está. Busca por el nombre y por la dirección, que es por lo que se busca
   * una página.
   *
   * LA ABIERTA NO SE ESCONDE NUNCA, aunque no case con lo escrito: sus
   * secciones están desplegadas debajo y hacerla desaparecer mientras se las
   * está tocando sería sacar la silla de debajo.
   */
  public busqueda = '';

  get cuerposQueSeVen(): CuerpoModel[] {
    const q = this.busqueda.trim().toLowerCase();
    if (!q) { return this.cuerpos; }
    return this.cuerpos.filter(c =>
      c.id === this.cuerpoElegido
      || (c.nombre ?? '').toLowerCase().includes(q)
      || (c.ruta ?? '').toLowerCase().includes(q));
  }

  get elCuerpo(): CuerpoModel | null {
    return this.cuerpos.find(c => c.id === this.cuerpoElegido) ?? null;
  }

  /** La dirección del cuerpo abierto, para enseñarla y para abrirla. */
  get urlDelCuerpo(): string {
    return this.elCuerpo?.url ?? '/';
  }

  aDondeApunta(c: CuerpoModel): string {
    if (c.principal)  { return 'La entrada de la tienda'; }
    if (c.categoria)  { return c.categoria; }
    if (c.marca)      { return 'Marca: ' + c.marca; }
    return 'Página suelta';
  }

  iconoDe(c: CuerpoModel): string {
    if (c.principal) { return 'fa-house'; }
    if (c.categoria_id) { return 'fa-sitemap'; }
    if (c.marca_id) { return 'fa-tag'; }
    return 'fa-file';
  }

  /** Cuántas se ven de las que tiene, como «3/7». */
  cuantasSecciones(c: CuerpoModel): string {
    return (c.visibles ?? 0) + '/' + (c.secciones ?? 0);
  }

  /**
   * Las páginas, y de paso se abre una.
   *
   * SE MANTIENE LA ABIERTA si sigue estando: guardar una página o cambiar de
   * principal recarga la lista, y saltar al principal cada vez sacaría de la
   * página que se estaba montando.
   *
   * LA RUTA PUEDE PEDIR UNA PÁGINA CONCRETA. Es lo que hace el menú «Tienda»:
   * misma pantalla, abierta en /shop. Lo dice el `data: { ruta: 'shop' }` de la
   * ruta —no un parámetro en la dirección, porque el menú no sabe pintar un
   * «?»— y sólo manda la primera vez.
   */
  async cargarCuerpos(): Promise<void> {
    this.cargandoCuerpos = true;
    try {
      const res: any = await firstValueFrom(this._cuerpoService.allCuerpos());
      this.cuerpos = res?.data ?? [];

      const pedida = String(this.activeRoute.snapshot.data?.['ruta'] ?? '').trim().toLowerCase();
      const porRuta = pedida ? this.cuerpos.find(c => (c.ruta ?? '').toLowerCase() === pedida) : undefined;

      if (porRuta && this.cuerpoElegido === null) {
        this.cuerpoElegido = porRuta.id;
      } else if (!this.cuerpos.some(c => c.id === this.cuerpoElegido)) {
        this.cuerpoElegido = (this.cuerpos.find(c => c.principal) ?? this.cuerpos[0])?.id ?? null;
      }
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudieron cargar las páginas', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.cargandoCuerpos = false;
    }
  }

  /** Lo que de verdad tapa la pantalla: sólo mientras no hay nada pintado. */
  get arrancando(): boolean {
    return this.primeraCarga && this.cargandoCuerpos;
  }

  /**
   * Clic en una página: se despliegan sus secciones (o se pliega).
   *
   * SE PREGUNTA ANTES SI HAY CAMBIOS SIN GUARDAR: cambiar de página cambia la
   * sección elegida, y perder lo escrito sin avisar es lo que convierte esta
   * pantalla en algo que da miedo tocar.
   */
  async alternarCuerpo(c: CuerpoModel): Promise<void> {
    if (!await this.confirmarDescarte()) { return; }

    if (this.cuerpoElegido === c.id) {
      this.cuerpoElegido = null;
      this.secciones = [];
      this.cerrarSeccion();
      return;
    }

    this.cuerpoElegido = c.id;
    this.cerrarSeccion();
    // La lista se vacía mientras llega la suya: dejar la de la página anterior
    // sería invitar a tocar la sección de otra página
    this.secciones = [];
    await this.cargar();
  }

  /** Las secciones de la página abierta. */
  async cargar(): Promise<void> {
    if (this.cuerpoElegido === null) { this.secciones = []; return; }

    this.cargando = true;
    try {
      const res: any = await firstValueFrom(this._seccionService.allSecciones(this.cuerpoElegido));
      this.pintar(res?.data);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudieron cargar las secciones', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.cargando = false;
    }
  }

  /** Pinta el árbol que devolvió el servidor. */
  private pintar(data: any): void {
    if (!data) { return; }
    this.secciones = data.secciones ?? [];
    if (data.plantillas) { this.plantillas = data.plantillas; }
    // La elegida pudo irse a la papelera desde otro sitio
    if (this.elegida !== null && !this.secciones.some(s => s.id === this.elegida)) {
      this.cerrarSeccion();
    }
  }

  // ---------------------------------------------------------------- páginas

  async nuevoCuerpo(): Promise<void> {
    if (!this.puedeCrear || !await this.confirmarDescarte()) { return; }

    const ref = this.modalService.open(SaveCuerpoComponent, { size: 'xl', backdrop: 'static' });
    ref.componentInstance.cuerpo = null;

    const creado = await ref.result.catch(() => null);
    if (!creado) { return; }

    // Se entra en la nueva: lo siguiente que se quiere es montarla
    this.cuerpoElegido = creado?.id ?? this.cuerpoElegido;
    this.cerrarSeccion();
    await this.cargarCuerpos();
    await this.cargar();
  }

  async editarCuerpo(c: CuerpoModel, evento?: Event): Promise<void> {
    evento?.stopPropagation();
    if (!this.puedeEditar) { return; }

    const ref = this.modalService.open(SaveCuerpoComponent, { size: 'xl', backdrop: 'static' });
    ref.componentInstance.cuerpo = c;

    const guardado = await ref.result.catch(() => null);
    if (!guardado) { return; }
    await this.cargarCuerpos();
    // La casilla del catálogo crea o apaga una sección: el árbol ya no vale
    if (this.cuerpoElegido === c.id) { await this.cargar(); }
  }

  /**
   * COPIAR UNA PÁGINA ENTERA, con las secciones que se elijan.
   *
   * Es el mismo diálogo de siempre con el origen puesto: nombre y dirección se
   * proponen («Inicio (copia)»), lo demás sale de aquélla y debajo se eligen
   * las secciones. No toca a la página abierta ni cambia de página: la copia
   * queda en la lista y se entra a ella cuando se quiera.
   */
  async clonarCuerpo(c: CuerpoModel, evento?: Event): Promise<void> {
    evento?.stopPropagation();
    if (!this.puedeCrear) { return; }

    const ref = this.modalService.open(SaveCuerpoComponent, { size: 'xl', backdrop: 'static' });
    ref.componentInstance.cuerpo = null;
    ref.componentInstance.origen = c;

    const creada = await ref.result.catch(() => null);
    if (!creada) { return; }

    await this.cargarCuerpos();
  }

  /** El interruptor de la página. No cambia la que está abierta. */
  async alternarActivoCuerpo(c: CuerpoModel, evento: Event): Promise<void> {
    evento.stopPropagation();
    evento.preventDefault();
    if (!this.puedeEditar || this.trabajando) { return; }

    await this.conCuerpos(() => this._cuerpoService.activarCuerpo(c.id));
  }

  async hacerPrincipal(c: CuerpoModel, evento: Event): Promise<void> {
    evento.stopPropagation();
    if (!this.puedeEditar || this.trabajando || c.principal) { return; }
    if (!confirm('«' + c.nombre + '» va a ser la página que sale al abrir la tienda, '
                 + 'y «' + (this.cuerpos.find(x => x.principal)?.nombre ?? 'la de ahora')
                 + '» pasará a verse sólo en su dirección.\n\n¿Seguir?')) {
      return;
    }

    await this.conCuerpos(() => this._cuerpoService.principalCuerpo(c.id));
  }

  async borrarCuerpo(c: CuerpoModel, evento: Event): Promise<void> {
    evento.stopPropagation();
    if (!this.puedeEliminar || this.trabajando) { return; }
    if (!confirm('«' + c.nombre + '» se va a la papelera con sus ' + (c.secciones ?? 0)
                 + ' sección(es).\n\nSe puede restaurar después. ¿Seguir?')) {
      return;
    }

    await this.conCuerpos(() => this._cuerpoService.deleteCuerpo(c.id));
    // Si era la que se estaba mirando, se cae al principal
    if (this.cuerpoElegido === c.id) {
      this.cuerpoElegido = null;
      this.cerrarSeccion();
      await this.cargarCuerpos();
      await this.cargar();
    }
  }

  async abrirPapelera(): Promise<void> {
    const ref = this.modalService.open(PapeleraCuerposComponent, { size: 'lg' });
    ref.componentInstance.puedeVaciar = this.puedeEliminar;

    const hubocambios = await ref.result.catch(() => false);
    if (hubocambios) { await this.cargarCuerpos(); }
  }

  /**
   * La papelera de SECCIONES, que es otra.
   *
   * Una sección puede estar en la papelera con su página viva, así que son dos
   * papeleras distintas y no una: juntarlas haría que «restaurar» significara
   * dos cosas en la misma lista.
   */
  async abrirPapeleraSecciones(): Promise<void> {
    const ref = this.modalService.open(PapeleraSeccionesComponent, { size: 'lg' });
    ref.componentInstance.puedeVaciar = this.puedeEliminar;

    const hubocambios = await ref.result.catch(() => false);
    if (hubocambios) {
      await this.cargarCuerpos();
      await this.cargar();
    }
  }

  /** La auditoría de una página: quién la tocó y qué cambió. */
  auditarCuerpo(c: CuerpoModel, evento?: Event): void {
    evento?.stopPropagation();
    const ref = this.modalService.open(AuditoriaModalComponent,
                                       { size: 'xl', scrollable: true });
    ref.componentInstance.tablaNombre = 'cuerpos';
    ref.componentInstance.registroId = c.id;
  }

  /** Y la de una sección, que es otra fila de otra tabla. */
  auditarSeccion(): void {
    if (!this.elegida) { return; }
    const ref = this.modalService.open(AuditoriaModalComponent,
                                       { size: 'xl', scrollable: true });
    ref.componentInstance.tablaNombre = 'secciones';
    ref.componentInstance.registroId = this.elegida;
  }

  /** Como `accion`, pero para la lista de páginas. */
  private async conCuerpos(llamada: () => any): Promise<void> {
    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(llamada());
      this._toastr.success(res?.message ?? 'Listo', 'Listo');
      await this.cargarCuerpos();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo completar la acción', 'Error',
                         { timeOut: 20000, closeButton: true });
      await this.cargarCuerpos();
    } finally {
      this.trabajando = false;
    }
  }

  // ================================================================
  // AÑADIR, APAGAR, ORDENAR Y BORRAR SECCIONES
  // ================================================================
  //
  // ESTO ES NUEVO DEL 30/11/2026. Antes las secciones no se creaban ni se
  // borraban: las de fábrica nacían con la página y las de productos se armaban
  // en «Grupos de productos». Ahora la página arranca vacía y se monta aquí.

  /**
   * @param c La página a la que se le añade. Va en los botones de CADA fila,
   *   así que puede no ser la que está abierta: entonces se abre primero. Sin
   *   eso, el botón de una página cerrada le metería la sección a otra —a la
   *   abierta—, que es el peor error posible aquí y encima silencioso.
   */
  async anadirSeccion(c?: CuerpoModel, evento?: Event): Promise<void> {
    evento?.stopPropagation();
    if (!this.puedeCrear) { return; }

    if (c && this.cuerpoElegido !== c.id) {
      await this.alternarCuerpo(c);
      // `alternarCuerpo` pregunta por lo que esté sin guardar: si el usuario
      // dijo que no, no se ha movido de sitio y aquí no se sigue.
      if (this.cuerpoElegido !== c.id) { return; }
    }
    if (this.cuerpoElegido === null) { return; }
    if (!await this.confirmarDescarte()) { return; }

    const ref = this.modalService.open(AnadirSeccionComponent,
                                       { size: 'xl', backdrop: 'static',
                                         windowClass: 'catalogo-secciones' });
    ref.componentInstance.plantillas = this.plantillas;
    ref.componentInstance.cuerpoId = this.cuerpoElegido;
    ref.componentInstance.cuerpoNombre = this.elCuerpo?.nombre ?? '';

    const data = await ref.result.catch(() => null);
    if (!data) { return; }

    this.pintar(data);
    await this.cargarCuerpos();
    // Se abre sola: lo siguiente que hay que hacer es configurarla
    if (data.id) { await this.elegir(data.id); }
  }

  /**
   * El interruptor de una sección.
   *
   * VA POR SU PROPIA PUERTA, aparte de «Guardar»: apagar una sección tiene que
   * funcionar SIEMPRE, aunque le falte algo por corregir. Si pasara por el
   * guardado entero, una sección a medias no se podría apagar.
   */
  async alternarVisible(s: SeccionModel, evento: Event): Promise<void> {
    evento.stopPropagation();
    evento.preventDefault();
    if (!this.puedeEditar || this.trabajando) { return; }
    if (this._seguridadService.isexpired()) { return; }

    await this.accion(() => this._seccionService.visibleSeccion(s.id));
    // Si es la elegida, su formulario y lo guardado también cambian
    if (this.elegida === s.id && this.formulario) {
      const ahora = this.secciones.find(x => x.id === s.id);
      if (ahora) { this.visible = ahora.visible; this.refirmar(); }
    }
    await this.cargarCuerpos();
  }

  /**
   * Borrar la sección elegida: a la papelera.
   *
   * HAY QUE APAGARLA PRIMERO, igual que una página: borrar lo que el cliente
   * está viendo en ese momento no puede ser un clic. Lo exige también la base.
   */
  async borrarSeccion(): Promise<void> {
    const s = this.laElegida;
    if (!s || !this.puedeEliminar || this.trabajando) { return; }

    if (s.visible) {
      this._toastr.error('Para eliminar «' + s.nombre + '», primero apáguela con su interruptor.',
                         'Está encendida', { timeOut: 15000, closeButton: true });
      return;
    }

    if (!confirm('«' + s.nombre + '» se va a la papelera de secciones.\n\n'
                 + 'Se puede restaurar después, y vuelve al final de la página.'
                 + (this.hayCambios ? '\n\nLos cambios sin guardar se pierden.' : '')
                 + '\n\n¿Seguir?')) {
      return;
    }

    this.hayCambios = false;
    await this.accion(() => this._seccionService.deleteSeccion(s.id));
    this.cerrarSeccion();
    await this.cargarCuerpos();
  }

  /**
   * Mover una sección de sitio.
   *
   * El orden se guarda al soltar y no con un botón: es una sola decisión, y lo
   * que se ve en el árbol es lo que va a ver el cliente. Si falla, se vuelve a
   * pedir la lista para no quedarse enseñando un orden que no se guardó.
   */
  async soltar(evento: CdkDragDrop<SeccionModel[]>): Promise<void> {
    if (!this.puedeEditar || evento.previousIndex === evento.currentIndex) { return; }

    const antes = [...this.secciones];
    const movida = this.secciones[evento.previousIndex];
    if (!movida) { return; }

    const resto = this.secciones.filter(s => s !== movida);
    resto.splice(evento.currentIndex, 0, movida);
    this.secciones = resto;

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._seccionService.ordenarSecciones(
        this.secciones.map(s => s.id), this.cuerpoElegido));
      this.pintar(res?.data);
    } catch (e: any) {
      this.secciones = antes;
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar el orden', 'Error',
                         { timeOut: 15000, closeButton: true });
      await this.cargar();
    } finally {
      this.trabajando = false;
    }
  }

  private async accion(llamada: () => any, avisar = true): Promise<void> {
    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(llamada());
      if (avisar) { this._toastr.success(res?.message ?? 'Listo', 'Listo'); }
      this.pintar(res?.data);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo completar la acción', 'Error',
                         { timeOut: 20000, closeButton: true });
      await this.cargar();
    } finally {
      this.trabajando = false;
    }
  }

  // ================================================================
  // LA SECCIÓN ELEGIDA Y SU FORMULARIO
  // ================================================================
  //
  // UN SOLO FORMULARIO, el de la sección elegida, y no uno por fila: es lo que
  // hace posible el aviso de «cambios sin guardar» y el botón de descartar.
  // Con un formulario por sección había cambios colgando en filas que ya no se
  // estaban mirando, y nadie sabía cuáles.
  //
  // SE CONSTRUYE DESDE LA PLANTILLA: un control por cada campo del catálogo, y
  // tres más que no son campos —el nombre de la sección, y sus dos fechas—.

  public elegida: number | null = null;
  /** La sección con su plantilla, tal como llegó del servidor. */
  public ficha: FichaDeSeccion | null = null;
  public formulario: FormGroup | null = null;
  /** El interruptor de la elegida, que se guarda aparte. */
  public visible = true;
  public cargandoFicha = false;

  /** La firma de lo guardado, para saber si hay cambios. */
  private firmaGuardada = '';
  public hayCambios = false;

  /** Cómo se ve la previa: como en una computadora o como en un celular. */
  public modo: 'pc' | 'celular' = 'pc';

  get laElegida(): SeccionModel | null {
    return this.secciones.find(s => s.id === this.elegida) ?? null;
  }

  get plantilla(): PlantillaModel | null {
    return this.ficha?.plantilla ?? null;
  }

  /**
   * Elegir una sección: su previa y sus campos.
   *
   * NO ALTERNA. Volver a pulsar la que ya está elegida la deja como está:
   * «cerrarla» dejaría media pantalla en blanco sin que nadie lo haya pedido.
   */
  async elegir(id: number): Promise<void> {
    if (this.elegida === id && this.ficha) { return; }
    if (!await this.confirmarDescarte()) { return; }

    this.elegida = id;
    this.ficha = null;
    this.formulario = null;
    this.hayCambios = false;
    this.cerrarPieza();
    // La pestaña vuelve a la primera: quedarse en «Diseño» al abrir otra
    // sección enseña media pantalla de colores de algo que no se ha mirado
    this.pestana = 'contenido';

    this.cargandoFicha = true;
    try {
      const res: any = await firstValueFrom(this._seccionService.getSeccion(id));
      // Mientras llegaba pudieron elegir otra
      if (this.elegida !== id) { return; }
      this.montar(res?.data);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo abrir la sección', 'Error',
                         { timeOut: 15000, closeButton: true });
      this.cerrarSeccion();
    } finally {
      this.cargandoFicha = false;
    }
  }

  private montar(ficha: FichaDeSeccion | null | undefined): void {
    if (!ficha?.plantilla) { return; }
    // Al cambiar de sección, los grupos vuelven a su estado de entrada. Esta
    // misma función se llama al recargar la ficha de la que ya está abierta
    // —al guardar, al subir una imagen—, y ahí lo que el usuario abrió tiene
    // que quedarse abierto.
    if (this.ficha?.seccion?.id !== ficha.seccion?.id) { this.aperturaDePieza = {}; }
    this.ficha = ficha;
    this.visible = ficha.seccion.visible;
    this.formulario = this.formularioDe(ficha);
    if (!this.puedeEditar) { this.formulario.disable(); }
    this.refirmar();

    // Cada tecla y cada clic se comparan con lo guardado: es lo que enciende
    // el aviso y los botones de descartar y guardar.
    this.formulario.valueChanges.subscribe(() => this.revisarCambios());

    // Lo que la previa no puede sacar del formulario: los productos del grupo
    // y las fotos del giro.
    void this.cargarLoDeLaPrevia();
  }

  private cerrarSeccion(): void {
    this.elegida = null;
    this.ficha = null;
    this.formulario = null;
    this.hayCambios = false;
    this.cerrarPieza();
  }

  /**
   * Un control por campo de la plantilla.
   *
   * EL VALOR QUE SE PONE ES EL EFECTIVO —lo guardado o el de fábrica—, no lo
   * guardado a secas: un `<select>` vacío no enseña nada y la previa tiene que
   * pintar lo que la tienda pintaría. Al guardar se vuelve a quitar lo que sea
   * igual al de fábrica (`soloLoCambiado`), así que la sección sigue atada al
   * catálogo y no a una copia de sus valores.
   */
  private formularioDe(ficha: FichaDeSeccion): FormGroup {
    const grupo: Record<string, any> = {
      // El nombre de ESTA LISTA, no el rótulo que lee el cliente
      nombre: [ficha.seccion.nombre ?? '', [Validators.required, Validators.maxLength(100)]],
      desde:  [this.soloFecha(ficha.seccion.desde)],
      hasta:  [this.soloFecha(ficha.seccion.hasta)],
    };

    for (const c of (ficha.plantilla.campos ?? []).filter(x => x.contenido_id === null)) {
      grupo[c.clave] = [this.inicialDe(c, ficha.seccion.valores)];
    }
    for (const c of camposDeLaTarjeta(ficha.plantilla)) {
      grupo[c.clave] = [this.inicialDe(c, ficha.seccion.valores_tarjeta)];
    }

    // SÓLO DE LA PANTALLA: en una sección de productos primero se decide SI la
    // fila pasa sola y luego cada cuánto. Lo que se guarda es un número o nada.
    grupo['mueve_sola'] = [this.valorGuardado(ficha.seccion.valores, 'segundos') !== null];

    return this.fb.group(grupo);
  }

  private inicialDe(c: CampoPlantilla, valores: Record<string, any>): any {
    const guardado = this.valorGuardado(valores, c.clave);
    if (guardado !== null) { return guardado; }

    // Sin valor de fábrica, el control arranca vacío: es lo que hay que
    // enseñar en un color («el de la tienda») o en un número («el de siempre»).
    if (c.defecto === null || c.defecto === undefined) {
      return c.tipo === 'booleano' ? false : '';
    }
    if (c.tipo === 'booleano') { return String(c.defecto) === 'true'; }
    if (c.tipo === 'entero')   { return Number(c.defecto); }
    return c.defecto;
  }

  private valorGuardado(valores: Record<string, any> | null | undefined, clave: string): any {
    const v = valores?.[clave];
    return (v === null || v === undefined || v === '') ? null : v;
  }

  /**
   * La fecha sin la hora, para el `<input type="date">`.
   *
   * La base guarda `timestamptz` y el campo de la pantalla es de día: la hora
   * llegaría como «2026-12-01T00:00:00-05:00» y el input se quedaría vacío sin
   * decir nada.
   */
  private soloFecha(valor: string | null): string {
    return (valor ?? '').toString().slice(0, 10);
  }

  // ---------------------------------------------------- guardar y descartar

  /** Lo que se mandaría ahora mismo. Es la firma con la que se comparan los cambios. */
  private cargaDeGuardado(): any {
    const v = this.formulario?.getRawValue() ?? {};
    const pl = this.plantilla;

    const bruto: Record<string, any> = {};
    for (const c of (pl?.campos ?? []).filter(x => x.contenido_id === null)) {
      // La imagen NO viaja aquí: se sube por su propia puerta, y mandarla en el
      // guardado la borraría cada vez que se guarda cualquier otra cosa.
      if (c.tipo === 'imagen') { continue; }
      bruto[c.clave] = this.loQueVale(c, v);
    }

    const brutoTarjeta: Record<string, any> = {};
    for (const c of camposDeLaTarjeta(pl)) {
      brutoTarjeta[c.clave] = v[c.clave];
    }

    return {
      nombre:  (v['nombre'] ?? '').toString().trim(),
      visible: this.visible,
      desde:   (v['desde'] ?? '').toString().trim() || null,
      hasta:   (v['hasta'] ?? '').toString().trim() || null,
      valores: soloLoCambiado(pl, bruto),
      valores_tarjeta: soloLoCambiado(pl, brutoTarjeta, true),
    };
  }

  /**
   * Lo que vale un campo teniendo en cuenta los demás.
   *
   * SON LAS DOS ÚNICAS REGLAS QUE CRUZAN CAMPOS, y están aquí y no en un `if`
   * por tipo de sección porque dependen de lo que se haya elegido, no de qué
   * clase de sección es:
   *
   *   - los segundos de una fila de productos los manda su palanca: apagada se
   *     guarda vacío aunque haya un número escrito, para que volver a
   *     encenderla lo recupere;
   *   - cuántas salen antes del botón sólo lo mira la vista paginada.
   */
  private loQueVale(c: CampoPlantilla, v: any): any {
    // LAS DOS REGLAS SON DE LAS CLÁSICAS Y SÓLO DE ELLAS. En los tipos nuevos
    // `segundos` lo manda `rotar_solo`, que es un campo de la plantilla y se
    // guarda como cualquier otro: aplicar aquí la palanca de la pantalla le
    // borraría los segundos al guardar.
    if (this.esDelMotor) { return v[c.clave]; }
    if (c.clave === 'segundos' && this.esDeGrupo && !v['mueve_sola']) { return null; }
    if (c.clave === 'por_pagina' && this.esDeGrupo && !this.esPaginadaLa()) { return null; }
    return v[c.clave];
  }

  private refirmar(): void {
    this.firmaGuardada = JSON.stringify(this.cargaDeGuardado());
    this.hayCambios = false;
  }

  public revisarCambios(): void {
    this.hayCambios = !!this.formulario
      && JSON.stringify(this.cargaDeGuardado()) !== this.firmaGuardada;
  }

  /** true = se puede seguir (no había cambios, o se aceptó perderlos). */
  private async confirmarDescarte(): Promise<boolean> {
    if (!this.hayCambios) { return true; }
    const ok = confirm('Los cambios en «' + (this.laElegida?.nombre ?? 'la sección')
                       + '» no se han guardado.\n\n¿Descartarlos?');
    if (ok) { this.hayCambios = false; }
    return ok;
  }

  async descartar(): Promise<void> {
    if (!this.hayCambios || !this.ficha) { return; }
    if (!confirm('¿Descartar los cambios y volver a lo guardado?')) { return; }

    this.montar(this.ficha);
    this.cerrarPieza();
  }

  async guardar(): Promise<void> {
    if (!this.puedeEditar || !this.formulario || !this.elegida || this.guardando) { return; }
    if (this._seguridadService.isexpired()) { return; }

    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) {
      this._toastr.error('Revise los campos.', 'No se puede guardar',
                         { timeOut: 15000, closeButton: true });
      return;
    }

    const carga = this.cargaDeGuardado();
    if (carga.desde && carga.hasta && carga.hasta < carga.desde) {
      this._toastr.error('La fecha «hasta» es anterior a la de «desde».', 'Las fechas van al revés',
                         { timeOut: 15000, closeButton: true });
      return;
    }

    const id = this.elegida;
    this.guardando = true;
    try {
      const res: any = await firstValueFrom(this._seccionService.editSeccion(id, carga));
      this._toastr.success(res?.message ?? 'Guardado', 'Listo');
      this.pintar(res?.data);
      await this.cargarCuerpos();

      // Se vuelve a pedir la ficha: la base limpia y normaliza lo que se
      // guardó —recorta espacios, baja las opciones a minúsculas, apaga el
      // «abrir aparte» si no quedó enlace—, y seguir enseñando lo que se
      // escribió haría que el aviso de «sin guardar» no se apagara nunca.
      const ficha: any = await firstValueFrom(this._seccionService.getSeccion(id));
      if (this.elegida === id) { this.montar(ficha?.data); }
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.guardando = false;
    }
  }

  // ================================================================
  // LAS PREGUNTAS QUE ANTES ERAN «¿QUÉ CLASE DE SECCIÓN ES?»
  // ================================================================
  //
  // AHORA SON «¿TIENE ESTE CAMPO?» o «¿DE DÓNDE COME?». Es el cambio de fondo
  // de la pantalla: un tipo nuevo de sección que lleve un rótulo y un alto
  // enseña sus dos campos sin que nadie añada un caso aquí.

  /** Si lo que enseña sale de una galería de imágenes (los dos banners). */
  get tieneGaleria(): boolean { return this.ficha?.plantilla?.fuente === 'galeria'; }

  /** Si enseña los productos de un grupo armado a mano. */
  get esDeGrupo(): boolean { return this.ficha?.plantilla?.fuente === 'grupo'; }

  /**
   * Si pinta TARJETAS DE PRODUCTO, y entonces se le pueden elegir sus colores.
   *
   * Lo dice su plantilla: las que pintan tarjetas tienen la plantilla de la
   * tarjeta colgada, y las demás no. Antes era una lista de dos claves.
   */
  get conBotones(): boolean { return !!this.ficha?.plantilla?.tarjeta; }

  /** Si se puede pintar de dos formas (hoy sólo las categorías destacadas). */
  get esDestacadas(): boolean { return this.tiene('forma'); }

  // ================================================================
  // LOS TIPOS DE LA ETAPA 5
  // ================================================================
  //
  // EL PANEL TIENE DOS CARAS Y SON EXCLUYENTES. Las ocho secciones clásicas
  // llevan su editor escrito a mano, campo por campo, con sus explicaciones y
  // sus reglas cruzadas; los trece tipos nuevos llevan TRESCIENTOS CINCO
  // ajustes entre todos y se pintan recorriendo la plantilla.
  //
  // NO SE MEZCLAN, Y NO ES POR ORDEN: hay claves que están en los dos lados y
  // quieren decir cosas distintas. `segundos` en una sección de productos lo
  // manda una palanca de la pantalla («¿se mueve sola?») y se guarda vacío si
  // está apagada; en un carrusel nuevo lo manda `rotar_solo`, que es un campo
  // de la plantilla. Con las dos caras encendidas a la vez, abrir un carrusel
  // nuevo le habría borrado los segundos al guardar. Y `alto` es una opción
  // («amplia») en las clásicas y un número de píxeles en la cuenta regresiva.

  /** Si esta sección se edita con el editor genérico. */
  get esDelMotor(): boolean { return !!this.ficha?.plantilla?.ajustes_resueltos; }

  /** Las listas que lleva por dentro (los logos de una cinta, las tarjetas). */
  get contenidos(): ContenidoPlantilla[] {
    return (this.ficha?.plantilla?.contenidos ?? [])
      .slice().sort((a, b) => a.orden - b.orden || a.id - b.id);
  }

  /** Todo lo que hay en esas listas, junto. */
  get elementos(): ElementoSeccion[] { return this.ficha?.elementos ?? []; }

  /** Los campos de una pestaña, para el editor genérico. */
  camposPestana(p: PestanaCampo): CampoPlantilla[] { return camposDe(this.plantilla, p); }

  /** Los de la tarjeta, que son de OTRA plantilla. */
  get camposDeTarjeta(): CampoPlantilla[] { return camposDeLaTarjeta(this.plantilla); }

  /**
   * Los ajustes de diseño, agrupados por la PIEZA a la que pintan.
   *
   * Una cuenta regresiva tiene cuarenta ajustes y la mitad son colores. En una
   * sola columna no se encuentra ninguno: «el color del título» aparece tres
   * veces —el de antes del evento, el del aviso y el del contador— y hay que
   * leerlos todos para saber cuál es cuál.
   *
   * La `pieza` del campo es justo la pregunta que se hace quien busca: «¿dónde
   * cambio el botón?». La manda la base, así que un tipo nuevo se agrupa solo.
   *
   * EL ORDEN LO DA EL PRIMER CAMPO DE CADA PIEZA, no un diccionario: así el
   * orden del panel es el que se sembró en el catálogo, y cambiarlo allí lo
   * cambia aquí.
   */
  get gruposDeDiseno(): { pieza: string; texto: string; campos: CampoPlantilla[] }[] {
    const campos = this.camposPestana('diseno');
    const grupos: { pieza: string; texto: string; campos: CampoPlantilla[] }[] = [];

    for (const c of campos) {
      const pieza = c.pieza ?? '';
      let g = grupos.find(x => x.pieza === pieza);
      if (!g) {
        g = { pieza, texto: NOMBRES_DE_PIEZA[pieza] ?? 'Lo demás', campos: [] };
        grupos.push(g);
      }
      g.campos.push(c);
    }

    return grupos;
  }

  // ================================================================
  // LA VISTA PREVIA DE LOS TIPOS DEL MOTOR
  // ================================================================
  //
  // NO ES UN BOCETO: es el MISMO dibujo que pinta la tienda, portado a
  // `app-previa-motor`. Las ocho clásicas siguen con su boceto de cajas
  // grises —que además se pulsa para editar— porque ése es más útil ahí: son
  // pocas formas y lo que se toca es el rótulo. Los trece nuevos son
  // cuarenta ajustes de color, tamaño y letra, y un boceto gris no contesta
  // la única pregunta que importa, que es cómo va a quedar.
  //
  // SE PINTA CON EL FORMULARIO, no con lo guardado: elegir un color y tener
  // que guardar para ver si queda bien es probar a ciegas.

  /**
   * EL DIBUJO SE HACE A TAMAÑO DE TIENDA Y SE ACHICA.
   *
   * Pintarlo en los 700 px del hueco sería mentir: la tienda es responsiva y
   * a 700 px cambia de disposición, así que la previa enseñaría la versión de
   * celular mientras el mando dice «computadora». Se dibuja a 1200 (o a 390
   * en celular) y se reduce con `transform: scale()`.
   *
   * Y POR ESO HAY QUE MEDIR EL ALTO A MANO: un elemento con `scale` sigue
   * ocupando su alto original en el flujo, así que debajo quedaría un hueco
   * enorme. La medida llega ANTES que las imágenes —una foto que carga
   * después cambia el alto—, de ahí el `ResizeObserver` en vez de medir una
   * vez.
   */
  @ViewChild('lienzoPrevia') lienzoPrevia?: ElementRef<HTMLElement>;

  public escalaDeLaPrevia = 1;
  public altoDeLaPrevia = 0;
  private vigilante: ResizeObserver | null = null;

  get anchoDeDiseno(): number { return this.modo === 'celular' ? 390 : 1200; }

  /**
   * DOS DE LOS TRECE SE QUEDAN EN BOCETO, y no es un olvido.
   *
   * El «carrusel de productos» y el «banner + carrusel» no los pinta
   * `seccion-motor` en la tienda: los pinta `app-seccion-productos`, la misma
   * pieza que las secciones de productos de siempre, para que todas las filas
   * de tarjetas se vean igual. Esa pieza arrastra el carrito, el enrutador y
   * sus servicios, y traerla aquí sería traerse media tienda para dos tipos.
   *
   * Así que éstos siguen con el boceto de cajas grises —el mismo que el CRM
   * ya dibuja para las secciones de productos clásicas—, que para una fila de
   * tarjetas dice lo que hay que saber: cuántas caben y de qué alto.
   */
  private static readonly SIN_DIBUJO = ['banner_productos', 'productos_carrusel'];

  get previaConDibujo(): boolean {
    return this.esDelMotor
        && !CuerpoPrincipalComponent.SIN_DIBUJO.includes(this.laElegida?.codigo ?? '');
  }

  /**
   * Y LAS CLÁSICAS QUE TAMBIÉN SE DIBUJAN DE VERDAD (01/12/2026).
   *
   * Seis de las ocho de siempre: los dos banners, las destacadas, las
   * categorías y las marcas en promoción y «Nuestras marcas». Las otras dos
   * —las secciones de productos y el catálogo— se quedan con el boceto por lo
   * mismo que sus dos primas del motor: en la tienda las pinta
   * `app-seccion-productos`, que arrastra el carrito y el enrutador.
   *
   * Su contenido NO sale del formulario —una galería, el catálogo, las
   * marcas— y por eso hace falta pedírselo al servidor: ver
   * `cargarLoDeLaPrevia`.
   */
  private static readonly CLASICAS_CON_DIBUJO = [
    'banner_principal', 'banner_simple', 'categorias_destacadas',
    'mosaico', 'marcas_promocion', 'marcas',
  ];

  get previaClasicaConDibujo(): boolean {
    return !this.esDelMotor
        && CuerpoPrincipalComponent.CLASICAS_CON_DIBUJO.includes(this.laElegida?.codigo ?? '');
  }

  ngAfterViewChecked(): void {
    const lienzo = this.lienzoPrevia?.nativeElement;
    if (!lienzo) {
      if (this.vigilante) { this.vigilante.disconnect(); this.vigilante = null; }
      return;
    }
    if (!this.vigilante) {
      this.vigilante = new ResizeObserver(() => this.medirLaPrevia());
      this.vigilante.observe(lienzo);
      const caja = lienzo.parentElement;
      if (caja) { this.vigilante.observe(caja); }
    }
    this.medirLaPrevia();
  }

  private medirLaPrevia(): void {
    const lienzo = this.lienzoPrevia?.nativeElement;
    const caja = lienzo?.parentElement;
    if (!lienzo || !caja) { return; }

    const hueco = caja.clientWidth || this.anchoDeDiseno;
    // Nunca se agranda: una sección estrecha dibujada al doble se vería con
    // los bordes gordos y la letra enorme, que no es lo que se publica.
    const escala = Math.min(1, hueco / this.anchoDeDiseno);
    const alto = Math.round(lienzo.offsetHeight * escala);

    if (Math.abs(escala - this.escalaDeLaPrevia) > 0.001 || alto !== this.altoDeLaPrevia) {
      this.escalaDeLaPrevia = escala;
      this.altoDeLaPrevia = alto;
    }
  }

  /** Los productos del grupo, traídos para la previa (tal como los ve la tienda). */
  public productosPrevia: ProductoPrevia[] = [];
  /** Las 36 fotos del giro, si la sección es un 360. */
  public giroPrevia: string[] = [];
  /** Lo que una sección CLÁSICA saca de fuera: su galería, sus categorías o sus marcas. */
  public contenidoPrevia: { imagenes?: any[]; categorias?: any[]; marcas?: any[] } = {};
  private pedidoPrevia: string | null = null;

  /**
   * LA SECCIÓN QUE RECIBE EL DIBUJO.
   *
   * Los ajustes van RESUELTOS Y CON SU TIPO, igual que los manda la base a la
   * tienda: un entero como número y un sí/no como booleano, porque al otro
   * lado hay un `[style.width.px]` y un `@if`. El formulario ya lleva el
   * valor efectivo, así que aquí sólo hay que respetar el tipo y dejar en
   * `null` lo vacío —que es lo que hace que un color sin elegir se pinte con
   * el del tema, como se verá publicado—.
   */
  get seccionDeLaPrevia(): SeccionMotor {
    const pl = this.plantilla;
    const v = this.formulario?.getRawValue() ?? {};

    const ajustes: Record<string, any> = {};
    for (const c of (pl?.campos ?? []).filter(x => x.contenido_id === null)) {
      ajustes[c.clave] = this.comoLoRecibeLaTienda(c, v[c.clave]);
    }

    const tarjeta: Record<string, any> = {};
    for (const c of camposDeLaTarjeta(pl)) {
      tarjeta[c.clave] = this.comoLoRecibeLaTienda(c, v[c.clave]);
    }

    // LAS LISTAS, AGRUPADAS POR LA CLAVE DE SU CONTENIDO, que es como llegan
    // a la tienda. Y la imagen con su dirección completa bajo el nombre
    // `imagen`: en la ficha del CRM viene en `imagen_url` porque al lado va
    // el nombre del fichero, que es lo que se vuelve a guardar.
    const elementos: Record<string, any[]> = {};
    for (const k of this.contenidos) {
      elementos[k.clave] = this.elementos
        .filter(e => e.contenido_id === k.id)
        .map(e => ({
          ...e,
          ...(e.valores ?? {}),
          imagen: e.imagen_url ?? null,
          imagen_movil: e.imagen_movil_url ?? null,
        }));
    }

    return {
      clave: (this.laElegida?.codigo ?? 'banner_ancho') as ClaveMotor,
      ajustes,
      elementos,
      tarjeta: Object.keys(tarjeta).length ? tarjeta : null,
      productos: this.productosPrevia,
      giro: this.giroPrevia,
      producto: this.ficha?.seccion?.producto
        ? { nombre: this.ficha.seccion.producto, precio: null, marca: null }
        : null,
    };
  }

  /**
   * LA SECCIÓN CLÁSICA QUE RECIBE EL DIBUJO.
   *
   * Mitad y mitad, y a propósito: los AJUSTES salen del formulario —para que
   * el dibujo se mueva mientras se escribe, que es para lo que sirve una
   * previa— y el CONTENIDO del servidor, porque las ocho de siempre no lo
   * guardan en ninguna parte.
   */
  get seccionClasicaDeLaPrevia(): SeccionClasica {
    const v = this.formulario?.getRawValue() ?? {};
    const texto = (x: any) => {
      const s = String(x ?? '').trim();
      return s === '' ? null : s;
    };

    return {
      clave: (this.laElegida?.codigo ?? 'banner_principal') as ClaveClasica,
      titulo: texto(v['titulo']),
      // El rótulo viaja a la tienda como un objeto (fn_rotulo_estilo); aquí se
      // arma con los mismos tres campos del formulario.
      estilo: {
        tamano: texto(v['rotulo_tamano']),
        color:  texto(v['rotulo_color']),
        fuente: texto(v['rotulo_fuente']),
      },
      alto:        texto(v['alto']),
      alto_imagen: texto(v['alto_imagen']),
      vista:       texto(v['vista']),
      forma:       texto(v['forma']),
      imagenes:    this.contenidoPrevia.imagenes ?? [],
      categorias:  this.contenidoPrevia.categorias ?? [],
      marcas:      this.contenidoPrevia.marcas ?? [],
    };
  }

  /** Un valor del formulario, con el tipo que la base le daría. */
  private comoLoRecibeLaTienda(c: CampoPlantilla, valor: any): any {
    if (valor === null || valor === undefined || valor === '') { return null; }
    if (c.tipo === 'entero')   { return Number(valor); }
    if (c.tipo === 'booleano') { return valor === true || valor === 'true'; }
    return valor;
  }

  /**
   * Trae lo que la previa no puede sacar del formulario: los productos del
   * grupo y las fotos del giro.
   *
   * SE PIDE UNA VEZ POR SECCIÓN. Sin la marca, cada repintado —y hay uno por
   * tecla escrita— lanzaría la petición otra vez.
   */
  private async cargarLoDeLaPrevia(): Promise<void> {
    const s = this.laElegida;
    const id = this.ficha?.seccion?.id ?? null;
    const marca = (!s || (!this.esDelMotor && !this.previaClasicaConDibujo))
      ? null
      : 's' + id + '|g' + (this.ficha?.seccion?.grupo_id ?? '')
        + '|p' + (this.ficha?.seccion?.producto_id ?? '');
    if (marca === this.pedidoPrevia) { return; }
    this.pedidoPrevia = marca;
    this.productosPrevia = [];
    this.giroPrevia = [];
    this.contenidoPrevia = {};

    // LAS CLÁSICAS NO GUARDAN SU CONTENIDO: lo sacan de una galería, del
    // catálogo o de las marcas al pintarse, así que el formulario no lo tiene
    // y hay que pedirlo. Lo resuelve la misma función de la base que la
    // tienda, de modo que lo que aquí no salga tampoco saldrá publicado.
    if (this.previaClasicaConDibujo && id) {
      try {
        const r: any = await firstValueFrom(this._seccionService.previaContenido(id));
        this.contenidoPrevia = r?.data ?? {};
      } catch (e) { /* la previa lo dirá: «su galería no tiene imágenes» */ }
      return;
    }

    if (!s || !this.esDelMotor) { return; }

    const grupo = this.ficha?.seccion?.grupo_id;
    if (grupo) {
      try {
        const r: any = await firstValueFrom(this._seccionService.previaProductos(grupo));
        this.productosPrevia = r?.data ?? [];
      } catch (e) { /* la previa se queda sin productos, no es para tanto */ }
    }

    const producto = this.ficha?.seccion?.producto_id;
    if (producto) {
      try {
        const r: any = await firstValueFrom(this._producto360Service.get360(producto));
        // LA FICHA DEVUELVE LAS 36 CASILLAS, llenas o vacías: las vacías se
        // quitan, porque el visor pinta una por foto.
        this.giroPrevia = (r?.data?.fotos ?? [])
          .map((f: any) => f?.imagen_url)
          .filter((u: any) => !!u);
      } catch (e) { /* idem */ }
    }
  }

  /**
   * QUÉ GRUPOS DE DISEÑO ESTÁN DESPLEGADOS.
   *
   * SE ABRE SÓLO EL PRIMERO. Una cuenta regresiva tiene cuarenta ajustes en
   * diez grupos: abiertos todos, el panel es un rollo de tres pantallas y hay
   * que arrastrar para ver qué grupos existen, que es justo lo primero que se
   * mira («¿dónde cambio el botón?»). Plegados, los diez nombres caben de una
   * vez.
   *
   * SIN DIARIO: lo que el usuario abra se recuerda mientras esté en esa
   * sección y se olvida al cambiar de sección. Guardarlo sería recordar en qué
   * estaba mirando hace una semana.
   */
  private aperturaDePieza: Record<string, boolean> = {};

  grupoAbierto(pieza: string, i: number): boolean {
    const puesto = this.aperturaDePieza[pieza];
    return puesto === undefined ? i === 0 : puesto;
  }

  alternarGrupo(pieza: string, i: number): void {
    this.aperturaDePieza[pieza] = !this.grupoAbierto(pieza, i);
  }

  /**
   * Cuando el editor de elementos cambia algo.
   *
   * SE GUARDA LA LISTA Y SE VUELVE A PEDIR EL ÁRBOL. Lo primero, porque los
   * elementos ya están escritos en la base y la ficha de aquí tiene que
   * reflejarlo; lo segundo, porque el árbol enseña si la sección está vacía, y
   * acabar de ponerle su primer logo la deja de estarlo.
   */
  elementosCambiados(lista: ElementoSeccion[]): void {
    const antes = this.ficha?.elementos?.length ?? 0;
    if (this.ficha) { this.ficha = { ...this.ficha, elementos: lista }; }

    // EL ÁRBOL SÓLO SE REPINTA SI LA LISTA CAMBIÓ DE TAMAÑO. Lo único que el
    // árbol sabe de los elementos es cuántos hay —si la sección está vacía o
    // no—, y repintarlo al guardar un texto arrastra la ficha entera: la fila
    // se vuelve a pintar debajo del cursor y el foco se cae de la caja.
    if (lista.length !== antes) { this.cargar(); }
  }

  /** Si este tipo de sección tiene ese ajuste. */
  tiene(clave: string): boolean { return tieneCampo(this.plantilla, clave); }

  /** Un campo de la plantilla, para su etiqueta, su ayuda y sus límites. */
  campo(clave: string): CampoPlantilla | null { return campoDe(this.plantilla, clave); }

  /** Las opciones de un campo, con el texto de la pantalla. */
  opciones(clave: string) {
    const c = this.campo(clave);
    return c ? opcionesDe(c) : [];
  }

  /** Lo que hay puesto en un control del formulario. */
  valor(clave: string): any {
    return this.formulario?.getRawValue()?.[clave] ?? null;
  }

  private texto(clave: string): string {
    return (this.valor(clave) ?? '').toString().trim();
  }

  /** Pone un valor en un control y marca que hay cambios. */
  poner(clave: string, valor: any): void {
    if (!this.puedeEditar || !this.formulario) { return; }
    this.formulario.patchValue({ [clave]: valor });
    this.formulario.markAsDirty();
  }

  /**
   * De dónde saca lo que enseña: de toda la tienda o de lo de esta página.
   *
   * EN EL PRINCIPAL NO SE PREGUNTA: no apunta a ninguna categoría ni marca, así
   * que «lo de esta página» no querría decir nada.
   */
  get miraElAlcance(): boolean {
    return this.tiene('alcance') && !!this.elCuerpo && !this.elCuerpo.principal
           && (!!this.elCuerpo.categoria_id || !!this.elCuerpo.marca_id);
  }

  get alcanceDe(): AlcanceSeccion {
    return (this.texto('alcance') || 'tienda') as AlcanceSeccion;
  }

  /** Qué va a enseñar con el alcance que tiene puesto, dicho con sus nombres. */
  get queEnsena(): string {
    const c = this.elCuerpo;
    const codigo = this.laElegida?.codigo ?? '';
    if (!c) { return ''; }
    if (this.alcanceDe === 'tienda') {
      return codigo === 'marcas' ? 'Todas las marcas que se ven en la tienda.'
           : codigo === 'mosaico' ? 'Las categorías marcadas «en promoción».'
           : 'Las categorías marcadas «destacadas».';
    }
    if (c.categoria) {
      return codigo === 'marcas'
        ? 'Las marcas que tienen productos en ' + c.categoria + '.'
        : 'Las categorías que cuelgan de ' + c.categoria + '.';
    }
    return codigo === 'marcas'
      ? 'Sólo ' + c.marca + '.'
      : 'Las categorías que tienen productos de ' + c.marca + '.';
  }

  // ================================================================
  // LA CARA DE CADA SECCIÓN
  // ================================================================

  /**
   * Lo que se enseña de una sección: su icono, para qué sirve y si la tienda
   * pinta un rótulo encima.
   *
   * VA POR EL `codigo` DE SU PLANTILLA, que es la misma clave que recibe la
   * tienda. Las de productos no están en el catálogo de caras porque su nombre
   * es el del grupo, y ése lo pone quien lo creó.
   */
  vista(s: SeccionModel): VistaSeccion {
    if (s.fuente === 'grupo') { return vistaDeProductos(s.nombre); }
    return VISTA_SECCIONES[s.codigo] ?? VISTA_POR_DEFECTO;
  }

  /** El estado de una sección, como el de antes: lo que pasa hoy en la tienda. */
  estadoDe(s: SeccionModel): EstadoSeccion {
    if (!s.visible) { return 'oculta'; }
    if (!s.vigente) {
      const hoy = new Date().toISOString().slice(0, 10);
      return (s.desde ?? '').slice(0, 10) > hoy ? 'programada' : 'terminada';
    }
    return 'visible';
  }

  /** Si está encendida, se puede llenar y está vacía: la tienda se la salta. */
  sinContenido(s: SeccionModel): boolean {
    return s.cuantas !== null && s.cuantas === 0 && this.estadoDe(s) === 'visible';
  }

  /** Lo que se lee en la fila del árbol sin abrirla. */
  resumen(s: SeccionModel): string {
    const n = s.cuantas;
    if (n === null) {
      return s.fuente === 'catalogo' ? 'Los productos de la web' : 'Sale solo de la tienda';
    }
    if (s.fuente === 'galeria') {
      return n === 0 ? 'Sin imágenes' : n + (n === 1 ? ' imagen' : ' imágenes');
    }
    return n === 0 ? 'Sin productos todavía' : n + (n === 1 ? ' producto' : ' productos');
  }

  /** Cómo se llama en la tienda: el rótulo en cuanto se pone uno. */
  comoSeLlama(s: SeccionModel): string {
    if (this.elegida === s.id && this.formulario) {
      return this.texto('titulo') || s.nombre;
    }
    return s.nombre;
  }

  /** Lo que la tienda pondría encima si el campo se deja vacío. */
  get rotuloVacio(): string {
    const deFabrica = this.laElegida ? this.vista(this.laElegida).rotuloDeFabrica : null;
    return deFabrica
      ? 'Vacío, la tienda pone «' + deFabrica + '».'
      : 'Vacío, la sección sale sin nada escrito encima.';
  }

  get ejemploRotulo(): string {
    return (this.laElegida ? this.vista(this.laElegida).rotuloDeFabrica : null)
           ?? 'Lo que se lee encima de la sección';
  }

  /** Si esta sección lleva rótulo, y de qué clase. */
  get conRotulo(): boolean {
    return !!this.laElegida && this.vista(this.laElegida).rotulo !== 'ninguno';
  }

  get conSubtitulo(): boolean {
    return !!this.laElegida && this.vista(this.laElegida).rotulo === 'titulo_subtitulo'
           && this.tiene('subtitulo');
  }

  /** Si esta sección se llena en otra pantalla, cuál y con qué regla. */
  get seLlenaEn(): { ruta: string; pantalla: string; regla: string; params?: Record<string, any> } | null {
    const s = this.laElegida;
    if (!s) { return null; }

    switch (s.fuente) {
      case 'grupo':
        return {
          ruta: '/ecommerce/grupo-productos',
          pantalla: 'Grupos de productos',
          // El enlace lleva el grupo puesto: llegar a una lista y tener que
          // buscar el que se estaba mirando es el paso que sobra.
          params: s.grupo_id ? { grupo: s.grupo_id } : undefined,
          regla: 'Salen aquí los productos que le metas a ese grupo, en el orden que '
               + 'tengan allí. Lo que aquí se decide es dónde va en la página, qué se '
               + 'lee encima y entre qué fechas se ve.',
        };
      case 'categorias':
        return {
          ruta: '/ecommerce/allCategoriasWeb',
          pantalla: 'Categorías de la tienda',
          regla: s.codigo === 'mosaico'
            ? 'Salen aquí las categorías que marques como «En promoción», con su imagen '
            + 'programada. Sin imagen, la tarjeta sale igual con su nombre.'
            : 'Salen aquí sólo las categorías que marques como «destacada», con su imagen '
            + 'programada. Sin imagen, la tienda pinta su inicial.',
        };
      case 'marcas':
        return {
          ruta: '/ecommerce/allMarcasWeb',
          pantalla: 'Marcas de la tienda',
          regla: 'Salen aquí las marcas encendidas para la tienda, en su orden, con su '
               + 'imagen programada o, si no tienen, con el logo del catálogo. La tienda '
               + 'sólo enseña las que tienen una de las dos.',
        };
      case 'catalogo':
        return {
          ruta: '/inventarios/allProductos',
          pantalla: 'Productos',
          regla: 'Esta sección NO se arma a mano: salen todos los productos activos que '
               + 'tengan encendida su palanca «Página web», con sus filtros, su buscador y '
               + 'su paginación. Lo que aquí se decide es dónde va en la página, qué se lee '
               + 'encima y cómo se ven sus tarjetas.',
        };
      default:
        return null;
    }
  }

  // ================================================================
  // LA MUESTRA: CÓMO SE VA A LEER EN LA TIENDA
  // ================================================================
  //
  // Se pinta con lo que hay en el FORMULARIO, no con lo guardado: elegir un
  // color y tener que guardar para saber si queda bien es probar a ciegas, y en
  // la tienda eso se prueba en vivo delante de los clientes.

  /** Lo que se leería ahora mismo: lo escrito, o lo que pone la tienda. */
  get textoMuestra(): string {
    const deFabrica = this.laElegida ? this.vista(this.laElegida).rotuloDeFabrica : null;
    return this.texto('titulo') || deFabrica || 'Sin rótulo';
  }

  get subtituloMuestra(): string {
    return this.texto('subtitulo');
  }

  /** En píxeles, como se vería en computadora. */
  get tamanoMuestra(): number {
    const elegido = this.texto('rotulo_tamano');
    const tamano = this.tamanos.find(t => t.valor === elegido) ?? this.tamanos[1];
    return Math.round(ROTULO_BASE_PX * tamano.escala);
  }

  /**
   * El aire que va a dejar la sección, en píxeles de computadora.
   *
   * Se enseña el número porque «Amplia» no dice nada hasta que se ve: 84 px sí
   * se puede comparar con lo que ya hay en la página.
   */
  get aireMuestra(): number {
    const elegido = this.texto('alto');
    const alto = this.altos.find(a => a.valor === elegido) ?? this.altos[1];
    return Math.round(AIRE_BASE_PX * alto.escala);
  }

  get fuenteMuestra() {
    const elegida = this.texto('rotulo_fuente');
    return this.fuentes.find(f => f.valor === elegida) ?? this.fuentes[0];
  }

  /** El color elegido, o el de la tienda mientras no se elija ninguno. */
  get colorMuestra(): string {
    return this.texto('rotulo_color') || this.colorTienda;
  }

  /** Si se eligió uno a mano: mientras no, manda la tienda. */
  get colorPropio(): boolean {
    return this.texto('rotulo_color') !== '';
  }

  elegirColor(color: string): void {
    this.poner('rotulo_color', color);
  }

  // ================================================================
  // EL COLOR DE LOS BOTONES Y DE LA TARJETA
  // ================================================================
  //
  // Los cuatro botones, el fondo, el borde, el cartel del descuento y la
  // etiqueta se configuran igual —misma paleta, mismo selector, mismo
  // «quitar»—, así que comparten estos métodos: la plantilla recorre la lista y
  // pasa cuál es.
  //
  // SÓLO SE ELIGE EL FONDO. La letra y el icono los calcula `colorDeTextoSobre`
  // y la tienda hace lo mismo con la misma fórmula, así que la muestra de aquí
  // es lo que se va a ver.

  /** El cartel del descuento y la etiqueta, sueltos: la muestra los pinta aparte. */
  public readonly cartel = COLORES_TARJETA.find(c => c.campo === 'descuento_color')!;
  public readonly etiqueta = COLORES_TARJETA.find(c => c.campo === 'etiqueta_color')!;

  /** El fondo elegido para ese botón, o el que usa la tienda hoy. */
  colorBoton(b: ColorDeTarjeta): string {
    return this.texto(b.campo) || b.deLaTienda;
  }

  /** Si se eligió fondo a mano; mientras no, manda la tienda. */
  botonPropio(b: ColorDeTarjeta): boolean {
    return this.texto(b.campo) !== '';
  }

  /**
   * La letra del botón: la elegida, o la que la tienda va a poner.
   *
   * Y lo que la tienda pone depende de si hay fondo propio: con fondo propio
   * calcula la que se lea encima, y sin él usa la suya de siempre. Esta
   * pantalla tiene que decir lo mismo, o la muestra miente.
   */
  textoBoton(b: ColorDeTarjeta): string {
    const elegida = b.campoTexto ? this.texto(b.campoTexto) : '';
    if (elegida) { return elegida; }
    return this.botonPropio(b) ? colorDeTextoSobre(this.colorBoton(b)) : b.textoDeLaTienda;
  }

  textoPropio(b: ColorDeTarjeta): boolean {
    return !!b.campoTexto && this.texto(b.campoTexto) !== '';
  }

  ponerColorBoton(b: ColorDeTarjeta, color: string): void {
    this.poner(b.campo, color);
  }

  ponerTextoBoton(b: ColorDeTarjeta, color: string): void {
    // El fondo y el borde de la tarjeta no tienen letra que elegir
    if (!b.campoTexto) { return; }
    this.poner(b.campoTexto, color);
  }

  /**
   * Si ese par de colores no se va a leer en la tienda.
   *
   * SE AVISA, NO SE PROHÍBE: la combinación puede ser justo la de una campaña,
   * y quien administra está mirando la muestra de al lado. Pero un botón que se
   * eligió por bonito y resulta ilegible es un fallo que nadie ve hasta que lo
   * ve un cliente. El 4,5:1 es el mínimo de la WCAG para texto normal.
   *
   * SÓLO SE AVISA DE LO QUE SE ELIGIÓ AQUÍ: los colores de siempre de la tienda
   * no se deciden en esta pantalla, y avisar de ellos pondría una advertencia
   * permanente en todas las secciones. Un aviso que sale siempre no se lee.
   */
  botonFlojo(b: ColorDeTarjeta): boolean {
    if (!this.botonPropio(b) && !this.textoPropio(b)) { return false; }
    return this.contrasteBoton(b) < 4.5;
  }

  contrasteBotonTexto(b: ColorDeTarjeta): string {
    return this.contrasteBoton(b).toFixed(1).replace('.', ',');
  }

  private contrasteBoton(b: ColorDeTarjeta): number {
    return contrasteEntre(this.colorBoton(b), this.textoBoton(b));
  }

  /** Lo que diría la etiqueta hoy. Vacío = no hay etiqueta que enseñar. */
  get textoEtiqueta(): string { return this.texto('etiqueta'); }

  get fondoTarjeta(): string { return this.texto('tarjeta_fondo_color') || '#ffffff'; }

  get bordeTarjeta(): string { return this.texto('tarjeta_borde_color') || '#ececec'; }

  /**
   * LA LETRA DE LA TARJETA, que no se elige: la calcula la tienda.
   *
   * Con un fondo oscuro, el nombre del producto y los precios —gris oscuro—
   * desaparecerían. La tienda pone la que se lea encima, y esta pantalla tiene
   * que decir lo mismo o la muestra miente.
   */
  get letraTarjeta(): string {
    const fondo = this.texto('tarjeta_fondo_color');
    return fondo ? colorDeTextoSobre(fondo) : '#374151';
  }

  get letraFlojaTarjeta(): string { return this.conAlfa(this.letraTarjeta, 0.62); }

  get lineaTarjeta(): string { return this.conAlfa(this.letraTarjeta, 0.22); }

  /**
   * El color de «Tarjeta Crédito» y «Crédito Directo».
   *
   * ES EL ROJO DE LA CASA, salvo que el fondo elegido no lo deje leer: con un
   * azul oscuro detrás, ese rojo se queda en nada y los dos rótulos
   * desaparecen. El 3:1 es el mínimo de la WCAG para texto pequeño en negrita.
   */
  get acentoTarjeta(): string {
    const fondo = this.texto('tarjeta_fondo_color');
    if (!fondo) { return '#df1122'; }
    return contrasteEntre(fondo, '#df1122') >= 3 ? '#df1122' : this.letraTarjeta;
  }

  /**
   * Si el cartel del descuento se va a confundir con la tarjeta.
   *
   * No es cuestión de leer la letra —de eso avisa `botonFlojo`—, sino de que el
   * cartel entero se pierda: con el mismo color de fondo que la tarjeta, el
   * «-12%» queda flotando sin su pastilla y parece un fallo.
   */
  cartelSeConfunde(b: ColorDeTarjeta): boolean {
    if (b.campo !== 'descuento_color' || !this.botonPropio(b)) { return false; }
    return contrasteEntre(this.colorBoton(b), this.fondoTarjeta) < 3;
  }

  get sombraDe(): SombraTarjeta {
    return (this.texto('tarjeta_sombra') || 'ninguna') as SombraTarjeta;
  }

  /** El mismo box-shadow que la tienda. */
  get sombraMuestra(): string {
    return SOMBRAS_TARJETA.find(x => x.valor === this.sombraDe)?.css ?? 'none';
  }

  /** Un «#rrggbb» con transparencia, para los textos apagados de la muestra. */
  private conAlfa(hex: string, alfa: number): string {
    const n = parseInt((hex || '').replace('#', ''), 16);
    if (isNaN(n)) { return hex; }
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alfa})`;
  }

  /** Los cuatro botones y los cuatro colores de la tarjeta, por su clave. */
  colorPorCampo(campo: string): ColorDeTarjeta | null {
    return [...BOTONES_TARJETA, ...COLORES_TARJETA].find(x => x.campo === campo) ?? null;
  }

  /**
   * Si ese color del rótulo se va a leer mal sobre el fondo blanco.
   *
   * SE AVISA, NO SE PROHÍBE. El 3:1 es el mínimo de la WCAG para texto grande,
   * que es lo que son estos rótulos.
   */
  get colorFlojo(): boolean {
    return this.colorPropio && contrasteEntre(this.colorMuestra, '#ffffff') < 3;
  }

  get contraste(): string {
    return contrasteEntre(this.colorMuestra, '#ffffff').toFixed(1).replace('.', ',');
  }

  // ================================================================
  // CÓMO SE ENSEÑA LA SECCIÓN
  // ================================================================

  get vistaDe(): VistaBanner {
    return (this.texto('vista') || 'rotativo') as VistaBanner;
  }

  ponerVista(valor: VistaBanner): void { this.poner('vista', valor); }

  get altoImagenDe(): AltoImagenBanner {
    return (this.texto('alto_imagen') || 'imagen') as AltoImagenBanner;
  }

  /** Cuántos píxeles mide la franja en computadora, o null si manda la imagen. */
  get pxImagen(): number | null {
    return ALTOS_IMAGEN_BANNER.find(a => a.valor === this.altoImagenDe)?.px ?? null;
  }

  /** Y en celular, que la tienda los encoge sola. */
  get pxImagenCelular(): number {
    return Math.round((this.pxImagen ?? 0) * ALTO_BANNER_CELULAR);
  }

  /**
   * Qué es lo que cambia cada tantos segundos en ese banner.
   *
   * Un banner se mueve siempre; lo que cambia es QUÉ. Rotando es la imagen; en
   * carteles, la página de carteles.
   */
  get queCambia(): string {
    return this.tieneGaleria && this.tiene('vista') && this.vistaDe === 'carteles'
      ? 'de página de carteles' : 'de imagen';
  }

  /** Si la palanca de «pasa sola» está encendida. */
  get seMueveSola(): boolean {
    return this.valor('mueve_sola') === true;
  }

  get formaDe(): FormaFicha {
    return (this.texto('forma') || 'circulo') as FormaFicha;
  }

  ponerForma(valor: FormaFicha): void { this.poner('forma', valor); }

  get disposicionDe(): LadoImagen {
    return (this.texto('disposicion') || 'sola') as LadoImagen;
  }

  ponerDisposicion(valor: LadoImagen): void { this.poner('disposicion', valor); }

  /**
   * Si la manera elegida lleva imagen a un lado.
   *
   * NO ES «distinto de sola»: «en carteles» tampoco la lleva —ahí lo que cambia
   * es la forma de las tarjetas—, y con la comparación de antes la pantalla
   * pedía subir una imagen que no se iba a usar.
   */
  get conImagenAlLado(): boolean {
    return llevaImagenAlLado(this.disposicionDe);
  }

  /**
   * SI LA SECCIÓN SE PAGINA en vez de ponerse en una fila.
   *
   * Las otras cuatro maneras son una fila que se mueve con las flechas —y que
   * puede pasar sola—; ésta las enseña TODAS en rejilla, de tantas en tantas,
   * con un botón debajo. Por eso ahí no se pregunta cada cuántos segundos pasa:
   * no pasa, se baja.
   */
  esPaginadaLa(): boolean {
    return esPaginada(this.disposicionDe);
  }

  /** Cuántas tarjetas salen antes del botón, con el valor de siempre si no se eligió. */
  get porPaginaDe(): number {
    const escrito = Number(this.texto('por_pagina'));
    return Number.isFinite(escrito) && escrito > 0 ? escrito : POR_PAGINA_DEFECTO;
  }

  /**
   * Si tiene sentido ofrecer «abrir en otra pestaña».
   *
   * SÓLO PARA LOS `https://`, que es la regla de la casa (`fn_nueva_pestana` en
   * la base): un enlace de la propia tienda nunca abre pestaña y un `http://`
   * sin cifrar tampoco se puede abrir en la ventana de dentro.
   */
  get puedeAbrirPestana(): boolean {
    return this.texto('imagen_enlace').toLowerCase().startsWith('https://');
  }

  // ---------------------------------------------------------------- la imagen

  public subiendoImagen = false;

  /** La dirección de la imagen subida; la arma el servidor. */
  get imagenUrl(): string | null {
    return this.ficha?.seccion?.valores?.['imagen_url'] ?? null;
  }

  get hayImagen(): boolean { return !!this.imagenUrl; }

  /**
   * Si se eligió un lado pero todavía no hay imagen.
   *
   * SE AVISA Y SE GUARDA IGUAL: el lado elegido se conserva, así que subir la
   * imagen más tarde lo recupera. Pero mientras no esté, la tienda enseña la
   * sección sola, y eso hay que decirlo o parecerá que no se guardó.
   */
  get faltaImagen(): boolean { return this.conImagenAlLado && !this.hayImagen; }

  async elegirImagen(evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    // El input se vacía siempre: sin esto, volver a elegir el MISMO fichero no
    // dispara «change» y parecería que no pasó nada
    input.value = '';
    if (!archivo || !this.puedeEditar || !this.elegida) { return; }

    await this.conImagen(() => this._seccionService.subirImagenSeccion(this.elegida!, archivo));
  }

  async quitarImagen(): Promise<void> {
    if (!this.puedeEditar || !this.hayImagen || !this.elegida) { return; }
    await this.conImagen(() => this._seccionService.quitarImagenSeccion(this.elegida!));
  }

  /**
   * Sube o quita la imagen y vuelve a pedir la ficha.
   *
   * SE PIDE LA FICHA OTRA VEZ y no se parchea a mano: la respuesta trae el
   * árbol, no los valores de la sección, y el nombre del fichero nuevo lo pone
   * el servidor al azar. La firma se rehace, así que subir una imagen no deja
   * la pantalla diciendo que hay cambios sin guardar.
   */
  private async conImagen(llamada: () => any): Promise<void> {
    const id = this.elegida!;
    this.subiendoImagen = true;
    try {
      const res: any = await firstValueFrom(llamada());
      this._toastr.success(res?.message ?? 'Listo', 'Listo');
      this.pintar(res?.data);

      const ficha: any = await firstValueFrom(this._seccionService.getSeccion(id));
      if (this.elegida === id) { this.montar(ficha?.data); }
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar la imagen', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.subiendoImagen = false;
    }
  }

  /** Una galería de dentro cambió: la cuenta de su sección ya no vale. */
  async galeriaCambiada(): Promise<void> {
    await this.cargar();
    await this.cargarCuerpos();
  }

  // ================================================================
  // LAS PESTAÑAS DEL PANEL
  // ================================================================
  //
  // Son cuatro preguntas distintas y cada una se responde una vez: QUÉ enseña,
  // QUÉ SE LEE encima, CÓMO se ve y CUÁNDO se ve. La vista previa no se va con
  // la pestaña: es lo que contesta «¿y cómo va a salir?», y eso se pregunta en
  // las cuatro.
  //
  // LAS QUE NO TIENEN NADA QUE ENSEÑAR NO SE PINTAN, y ahora se sabe mirando la
  // PLANTILLA: si ninguno de sus campos cae en esa pestaña, la pestaña no
  // existe para esta sección. Antes era una lista de casos por tipo.

  public pestana: ClavePestana = 'contenido';

  get pestanasDeLaElegida(): PestanaDelPanel[] {
    return PESTANAS.filter(p => this.pestanaSirve(p.valor));
  }

  private pestanaSirve(cual: ClavePestana): boolean {
    // Las fechas las tienen todas: son de la sección, no de su plantilla
    if (cual === 'cuando') { return true; }

    const campos = (this.plantilla?.campos ?? []).filter(c => c.contenido_id === null);
    const hay = campos.some(c => c.pestana === (cual as PestanaCampo));

    // LOS TIPOS DEL MOTOR LO DECIDEN TODO POR SU PLANTILLA, y «contenido» la
    // tienen SIEMPRE.
    //
    // Los campos de las listas de dentro —la frase de una cinta, el nombre de
    // un logo— cuelgan de un CONTENIDO, así que el filtro de arriba los quita
    // y para una cinta no quedaba ninguno: la pestaña no se pintaba, y con
    // ella se iban las listas y el nombre de la sección. Resultado: una cinta
    // promocional no se podía llenar NI renombrar, y no había ningún error que
    // lo dijera. Le pasaba a siete de los trece.
    //
    // Y `conRotulo` tampoco les sirve: es de las clásicas (mira la `vista` de
    // la sección), y aquí quien manda es que la plantilla tenga campos de esa
    // pestaña.
    if (this.esDelMotor) {
      if (cual === 'contenido') { return true; }
      // Los de la tarjeta son de OTRA plantilla y se pintan en diseño
      if (cual === 'diseno') { return hay || this.camposDeTarjeta.length > 0; }
      return hay;
    }

    // El texto sólo donde la tienda pinta un rótulo
    if (cual === 'texto') { return this.conRotulo; }
    // Y el resto, si la plantilla tiene algún campo de esa pestaña. Los de la
    // tarjeta cuentan como diseño: son colores, y es donde se buscan.
    if (cual === 'diseno') { return hay || this.conBotones; }
    // Y «contenido» también cuando la sección tiene de dónde comer: su galería,
    // su grupo o su explicación de dónde se llena
    return hay || this.tieneGaleria || !!this.seLlenaEn;
  }

  verPestana(cual: ClavePestana): void {
    this.pestana = cual;
    // Al abrir los estilos por una pestaña, el panel se abre
    this.panelAbierto = true;
  }

  /** Si esa pestaña es la que se está viendo (y existe en esta sección). */
  enPestana(cual: ClavePestana): boolean {
    const hay = this.pestanasDeLaElegida;
    if (!hay.length) { return false; }
    const puesta = hay.some(p => p.valor === this.pestana) ? this.pestana : hay[0].valor;
    return puesta === cual;
  }

  nombreDeLaPestana(cual: ClavePestana): string {
    return PESTANAS.find(p => p.valor === cual)?.texto ?? '';
  }

  /** Escape cierra el mando de la previa, como cualquier cuadro de esta casa. */
  @HostListener('document:keydown.escape')
  alPulsarEscape(): void {
    if (this.pieza) { this.cerrarPieza(); }
  }

  // ================================================================
  // LA VISTA PREVIA
  // ================================================================
  //
  // UN BOCETO, NO LA TIENDA: cajas grises del alto y la forma que van a tener,
  // con los colores y el rótulo de verdad. Se pinta con lo que hay en el
  // FORMULARIO, que es lo que la hace útil: elegir un color y tener que guardar
  // para ver si queda bien es probar a ciegas, y aquí se prueba delante de los
  // clientes.
  //
  // Las alturas van a un tercio, como en el modelado: a tamaño real una franja
  // de 560 px no cabe.

  /** Qué dibujo le toca a la sección elegida. */
  get formaDeLaPrevia(): FormaDePrevia {
    const s = this.laElegida;
    if (!s) { return 'ninguna'; }
    if (this.tieneGaleria) {
      return this.tiene('vista') && this.vistaDe === 'carteles' ? 'banner_carteles' : 'banner_franja';
    }
    if (this.esDestacadas) { return this.formaDe === 'cuadrado' ? 'cuadros' : 'circulos'; }
    if (s.codigo === 'mosaico' || s.codigo === 'marcas_promocion') { return 'promos'; }
    if (s.codigo === 'marcas') { return 'logos'; }
    if (s.codigo === 'catalogo') { return 'catalogo'; }
    if (this.esDeGrupo) { return 'productos'; }
    return 'ninguna';
  }

  /** Cuántas cajas se dibujan en la fila, según lo que enseñe. */
  get cuantasEnLaPrevia(): number[] {
    const forma = this.formaDeLaPrevia;
    // En celular todo cabe más estrecho: la tienda enseña menos por fila, y
    // dibujar seis círculos en un móvil de 390 px sería mentir.
    const enCelular = this.modo === 'celular';
    const cuantas = forma === 'circulos' ? (enCelular ? 3 : 6)
                  : forma === 'cuadros' ? (enCelular ? 2 : 4)
                  : forma === 'promos' ? (enCelular ? 2 : 4)
                  : forma === 'logos' ? (enCelular ? 3 : 6)
                  : forma === 'banner_carteles' ? (enCelular ? 1 : 3)
                  : forma === 'catalogo' ? (enCelular ? 2 : 5)
                  : this.disposicionDe === 'cartel' ? (enCelular ? 1 : 3)
                  : this.disposicionDe === 'paginada' ? (enCelular ? 4 : 8)
                  : (enCelular ? 2 : 4);
    return Array.from({ length: cuantas }, (_, i) => i);
  }

  /** El alto de la franja de un banner en la previa, o null si lo pone la imagen. */
  get altoFranjaPrevia(): number | null {
    const px = this.modo === 'celular' ? this.pxImagenCelular : this.pxImagen;
    if (this.pxImagen === null) { return null; }
    return Math.round((px ?? 150) / 3);
  }

  /** Si la imagen de al lado se dibuja, y de qué lado. */
  get ladoDeLaPrevia(): 'izquierda' | 'derecha' | null {
    if (!this.conImagenAlLado) { return null; }
    const lado = this.disposicionDe;
    return lado === 'izquierda' || lado === 'derecha' ? lado : null;
  }

  // ---------------------------------------------- tocar la previa para cambiarla
  //
  // EL MANDO SALE DEBAJO DE LA PREVIA, no flotando encima: taparía justo lo que
  // se está mirando. Para saber qué se está tocando se marca la pieza.
  //
  // NO SUSTITUYE A LAS PESTAÑAS: lo que no tiene pieza que tocar —de dónde
  // salen los productos, cuántos, las fechas, la lista de imágenes— sigue
  // estando sólo ahí, y el mando lleva un enlace a la pestaña que tiene todo lo
  // de esa pieza.

  public pieza: PiezaPrevia | null = null;
  public piezaColores: ColorDeTarjeta[] = [];
  public piezaNombre = '';

  /** Abre (o cierra, si ya estaba) el mando de una pieza. */
  tocar(cual: PiezaPrevia, nombre: string, colores: ColorDeTarjeta[] = []): void {
    if (this.pieza === cual && this.piezaNombre === nombre) { this.cerrarPieza(); return; }
    this.pieza = cual;
    this.piezaNombre = nombre;
    this.piezaColores = colores;

    // El título y la línea de abajo se escriben EN la previa: el campo aparece
    // donde estaba el texto y hay que llevarle el cursor, o habría que pulsar
    // dos veces para escribir en lo que se acaba de pulsar
    if (cual === 'titulo' || cual === 'subtitulo') {
      setTimeout(() => {
        const campo = this.host.nativeElement
          .querySelector('.previa__escribir') as HTMLInputElement | null;
        campo?.focus();
        campo?.select();
      });
    }
  }

  cerrarPieza(): void {
    this.pieza = null;
    this.piezaColores = [];
    this.piezaNombre = '';
  }

  /** Si esa pieza es la que se está tocando (con `nombre`, también cuál). */
  tocando(cual: PiezaPrevia, nombre?: string): boolean {
    return this.pieza === cual && (nombre === undefined || this.piezaNombre === nombre);
  }

  /** En qué pestaña está TODO lo de la pieza que se está tocando. */
  pestanaDeLaPieza(): ClavePestana {
    return this.pieza === 'titulo' || this.pieza === 'subtitulo' ? 'texto' : 'diseno';
  }

  /** Ir a esa pestaña y cerrar el mando: allí está lo mismo y más. */
  verTodoDeLaPieza(): void {
    this.verPestana(this.pestanaDeLaPieza());
    this.cerrarPieza();
  }

  // ================================================================
  // EL ARRANQUE Y EL ALTO
  // ================================================================

  async ngOnInit(): Promise<void> {
    this.accesoModel = this.activeRoute.snapshot.data['access'];
    cargarLetrasDeLaTienda();
    this.leerAnchos();
    // Las páginas primero: hasta saber cuál es la principal no hay secciones
    // que pedir
    await this.cargarCuerpos();
    await this.elCuerpoQuePiden();
    await this.cargar();
    this.primeraCarga = false;
    await this.elegirLaQuePiden();
    // Hasta aquí no había columnas pintadas: no había nada que medir
    setTimeout(() => this.ajustarAlto());
  }

  /**
   * LAS TRES ZONAS LLEGAN HASTA ABAJO DE LA PANTALLA.
   *
   * Aquí no hay quien las estire: esta pantalla no tiene rejilla que se mida a
   * sí misma, así que el alto salía del contenido y con el árbol plegado el
   * panel entero se encogía a un sello.
   *
   * No vale un `calc(100vh - X)`: al expandir el panel se va a pantalla
   * completa y la X cambia. Se mide dónde empieza, como en las demás pantallas.
   */
  ngAfterViewInit(): void {
    this.ajustarAlto();

    // Expandir el panel no cambia el tamaño de la ventana —no salta
    // window:resize— pero sí el del panel: de ahí el observador.
    const panel = this.host.nativeElement.querySelector('.panel') as HTMLElement | null;
    if (panel && typeof ResizeObserver !== 'undefined') {
      this.observador = new ResizeObserver(() => this.ajustarAlto());
      this.observador.observe(panel);
    }
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
  }

  @HostListener('window:resize')
  alCambiarLaVentana(): void { this.ajustarAlto(); }

  private observador?: ResizeObserver;

  private ajustarAlto(): void {
    const el = this.host.nativeElement.querySelector('.inicio.file-manager') as HTMLElement | null;
    if (!el) { return; }

    const MARGEN_INFERIOR = 24;
    const alto = Math.max(320, Math.round(
      window.innerHeight - el.getBoundingClientRect().top - MARGEN_INFERIOR));

    // Poner el alto cambia el del panel, y el panel es a quien escucha el
    // observador: sin esta comparación se llamarían el uno al otro sin parar.
    if (el.style.height === alto + 'px') { return; }
    el.style.height = alto + 'px';
  }

  /**
   * Si se llega desde otra pantalla, con `?cuerpo=`, `?categoria=` o `?marca=`.
   *
   * De «Categorías de la tienda» y de «Marcas de la tienda» se viene con una
   * pregunta hecha: «la página de ESTO». Si ya existe se entra en ella; si no,
   * se abre el diálogo de crearla con su categoría o su marca puesta, que es lo
   * que se iba a hacer de todas formas.
   */
  private async elCuerpoQuePiden(): Promise<void> {
    const p = this.activeRoute.snapshot.queryParamMap;
    const cuerpo = Number(p.get('cuerpo')) || null;
    const categoria = Number(p.get('categoria')) || null;
    const marca = Number(p.get('marca')) || null;

    if (cuerpo && this.cuerpos.some(c => c.id === cuerpo)) {
      this.cuerpoElegido = cuerpo;
      return;
    }
    if (!categoria && !marca) { return; }

    const suyo = this.cuerpos.find(c => (categoria && c.categoria_id === categoria)
                                     || (marca && c.marca_id === marca));
    if (suyo) {
      this.cuerpoElegido = suyo.id;
      return;
    }

    if (!this.puedeCrear) { return; }

    const ref = this.modalService.open(SaveCuerpoComponent, { size: 'xl', backdrop: 'static' });
    ref.componentInstance.cuerpo = null;
    ref.componentInstance.categoriaInicial = categoria;
    ref.componentInstance.marcaInicial = marca;

    const creado = await ref.result.catch(() => null);
    if (!creado) { return; }

    this.cuerpoElegido = creado?.id ?? this.cuerpoElegido;
    await this.cargarCuerpos();
  }

  /**
   * Si se llega desde el modelado, con `?seccion=`, se elige esa.
   *
   * Allí se elige una sección en el dibujo y se pulsa «configurar»; llegar aquí
   * a la lista cerrada y tener que buscarla otra vez sería perder el sitio en
   * el camino.
   *
   * LLEGA EL ID, no la clave. Con el motor de plantillas la clave dejó de ser
   * única dentro de una página —tres banners comparten `banner_simple`—, así
   * que buscarla por clave abriría la primera que coincidiera.
   */
  private async elegirLaQuePiden(): Promise<void> {
    const id = Number(this.activeRoute.snapshot.queryParamMap.get('seccion')) || null;
    const s = id ? this.secciones.find(x => x.id === id) : null;
    if (!s) { return; }

    await this.elegir(s.id);
    // Después de pintarla, que si no todavía no existe en el documento
    setTimeout(() => document.getElementById('seccion-fila-' + s.id)
                             ?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 150);
  }

  /** El botón «Recargar» del panel: los dos lados. */
  async recargar(): Promise<void> {
    if (this.cargando || this.cargandoCuerpos) { return; }
    if (!await this.confirmarDescarte()) { return; }
    await this.cargarCuerpos();
    await this.cargar();
    if (this.elegida) {
      const id = this.elegida;
      this.elegida = null;
      await this.elegir(id);
    }
  }

  // ================================================================
  // LOS DOS DIVISORES Y EL PANEL
  // ================================================================
  //
  // El mismo divisor que el árbol del catálogo de productos: se arrastra para
  // cambiar el ancho, doble clic lo devuelve al de siempre y el ancho se
  // recuerda en este navegador.
  //
  // SON DOS PORQUE SON TRES ZONAS: árbol | previa | estilos. El panel de
  // estilos además se cierra del todo con su pestaña lateral, y entonces la
  // previa se lleva todo el sitio: es para lo que está.

  private readonly CLAVE_ANCHO = 'miCRM3.cuerpoPrincipal.anchoPanel';
  private readonly CLAVE_ANCHO_ARBOL = 'miCRM3.cuerpoPrincipal.anchoArbol';
  private readonly CLAVE_PANEL = 'miCRM3.cuerpoPrincipal.panelAbierto';
  public readonly ANCHO_DEFECTO = 420;
  public readonly ANCHO_ARBOL_DEFECTO = 320;
  private readonly ANCHO_MIN = 300;
  private readonly ANCHO_MAX = 680;
  private readonly ANCHO_ARBOL_MIN = 220;
  private readonly ANCHO_ARBOL_MAX = 520;

  public anchoPanel = this.ANCHO_DEFECTO;
  public anchoArbol = this.ANCHO_ARBOL_DEFECTO;
  public arbolPlegado = false;
  public panelAbierto = true;
  public redimensionando = false;

  alternarPanel(): void {
    this.panelAbierto = !this.panelAbierto;
    this.guardarAncho();
  }

  alternarArbol(): void {
    this.arbolPlegado = !this.arbolPlegado;
  }

  /**
   * Arrastrar un divisor cambia el ancho de su zona.
   *
   * Con captura del puntero: sin ella, al mover deprisa el ratón se sale del
   * divisor y el arrastre se queda a medias.
   */
  iniciarRedimension(ev: PointerEvent, cual: 'panel' | 'arbol' = 'panel'): void {
    if (ev.button !== 0) { return; }
    if (cual === 'arbol' && this.arbolPlegado) { return; }
    if (cual === 'panel' && !this.panelAbierto) { return; }
    ev.preventDefault();

    const divisor = ev.currentTarget as HTMLElement;
    const xInicial = ev.clientX;
    const deArbol = cual === 'arbol';
    const anchoInicial = deArbol ? this.anchoArbol : this.anchoPanel;
    const minimo = deArbol ? this.ANCHO_ARBOL_MIN : this.ANCHO_MIN;
    const maximo = deArbol ? this.ANCHO_ARBOL_MAX : this.ANCHO_MAX;
    this.redimensionando = true;
    divisor.setPointerCapture(ev.pointerId);

    const mover = (e: PointerEvent) => {
      // El árbol crece hacia la derecha y el panel hacia la izquierda: de ahí
      // el signo. Sin eso, arrastrar el divisor del panel lo encogía.
      const delta = deArbol ? (e.clientX - xInicial) : (xInicial - e.clientX);
      const nuevo = Math.min(maximo, Math.max(minimo, Math.round(anchoInicial + delta)));
      if (deArbol) { this.anchoArbol = nuevo; } else { this.anchoPanel = nuevo; }
    };
    const soltar = (e: PointerEvent) => {
      divisor.removeEventListener('pointermove', mover);
      divisor.removeEventListener('pointerup', soltar);
      divisor.removeEventListener('pointercancel', soltar);
      divisor.releasePointerCapture(e.pointerId);
      this.redimensionando = false;
      this.guardarAncho();
    };

    divisor.addEventListener('pointermove', mover);
    divisor.addEventListener('pointerup', soltar);
    divisor.addEventListener('pointercancel', soltar);
  }

  anchoPorDefecto(cual: 'panel' | 'arbol' = 'panel'): void {
    if (cual === 'arbol') {
      this.anchoArbol = this.ANCHO_ARBOL_DEFECTO;
    } else {
      this.anchoPanel = this.ANCHO_DEFECTO;
    }
    this.guardarAncho();
  }

  guardarAncho(): void {
    try {
      localStorage.setItem(this.CLAVE_ANCHO, String(this.anchoPanel));
      localStorage.setItem(this.CLAVE_ANCHO_ARBOL, String(this.anchoArbol));
      localStorage.setItem(this.CLAVE_PANEL, this.panelAbierto ? '1' : '0');
    } catch { /* ventana privada o almacenamiento bloqueado */ }
  }

  private leerAnchos(): void {
    this.anchoPanel = this.leerUno(this.CLAVE_ANCHO, this.ANCHO_DEFECTO,
                                   this.ANCHO_MIN, this.ANCHO_MAX);
    this.anchoArbol = this.leerUno(this.CLAVE_ANCHO_ARBOL, this.ANCHO_ARBOL_DEFECTO,
                                   this.ANCHO_ARBOL_MIN, this.ANCHO_ARBOL_MAX);
    try {
      const guardado = localStorage.getItem(this.CLAVE_PANEL);
      if (guardado !== null) { this.panelAbierto = guardado === '1'; }
    } catch { /* sin almacenamiento: abierto, que es lo útil al entrar */ }
  }

  private leerUno(clave: string, defecto: number, minimo: number, maximo: number): number {
    try {
      const guardado = Number(localStorage.getItem(clave));
      const vale = Number.isFinite(guardado) && guardado >= minimo && guardado <= maximo;
      return vale ? guardado : defecto;
    } catch { return defecto; }
  }

  trackSeccion(_: number, s: SeccionModel): number { return s.id; }

  trackCuerpo(_: number, c: CuerpoModel): number { return c.id; }
}
