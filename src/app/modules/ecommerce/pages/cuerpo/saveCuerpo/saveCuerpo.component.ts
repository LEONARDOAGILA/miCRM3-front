import { Component, Input, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { CuerpoService } from '../../../services/cuerpo.service';
import { CategoriaWebService } from '../../../services/categoriaWeb.service';
import { MarcaWebService } from '../../../services/marcaWeb.service';
import { GrupoProductosService } from '../../../services/grupoProductos.service';
import { SeccionService } from '../../../services/seccion.service';
import { CuerpoModel, DESTINOS, DestinoCuerpo } from '../../../interfaces/cuerpoModel';
import { contrasteEntre } from '../../../interfaces/inicioModel';

import { CampoTextoComponent } from '../../../../../components/campos/campoTexto/campoTexto.component';
import { CampoTextoAreaComponent } from '../../../../../components/campos/campoTextoArea/campoTextoArea.component';
import { CheckboxComponent } from '../../../../../components/campos/checkbox/checkbox.component';
import { ComboComponent } from '../../../../../components/campos/combo/combo.component';
import { CampoColorComponent } from '../../../../../components/campos/campoColor/campoColor.component';
import { AyudaComponent } from '../../../../../components/campos/ayuda/ayuda.component';
import { ModalHeaderComponent } from '../../../../../components/modal/modal-header/modal-header.component';
import { ModalFooterComponent } from '../../../../../components/modal/modal-footer/modal-footer.component';
import { PanelComponent } from '../../../../../components/panel/panel.component';

/** Una categoría o una marca, ya aplanada para el desplegable. */
interface Opcion { id: number; nombre: string; }

/** Una sección de productos de «Grupos de productos», con lo que hace falta decir de él. */
interface OpcionSeccionProductos extends Opcion { etiqueta: string; }

/**
 * UN CUERPO DE LA TIENDA: crear y modificar, en el mismo diálogo.
 *
 * LA DIRECCIÓN ES LO QUE SE VE EN LA BARRA del navegador, así que se escribe
 * y se enseña entera mientras se escribe. Se propone sola a partir del
 * nombre, y deja de proponerse en cuanto se toca: «Línea Blanca» da
 * «linea-blanca», que es lo que se quiere el 90% de las veces, pero quien
 * necesite otra la escribe y nadie se la cambia después.
 *
 * A QUÉ APUNTA ES LO QUE HACE QUE LOS ENLACES SALGAN SOLOS. Si el cuerpo dice
 * «yo soy la categoría Movilidad», el clic en Movilidad —en el menú, en las
 * destacadas, en el mosaico— lleva aquí en vez de al catálogo filtrado, sin
 * tener que enlazarlo a mano en cada sitio.
 *
 * EL PRINCIPAL NO APUNTA A NADA Y NO SE APAGA: es la entrada de la tienda. Se
 * dice en la pantalla y además lo prohíbe la base, así que aquí se esconden
 * los dos campos en vez de enseñarlos y rechazarlos luego.
 *
 * QUÉ PRODUCTOS ENSEÑA, y que no haya que acordarse después:
 *
 *  · Apuntando a una categoría o a una marca, el CATÁLOGO nace ENCENDIDO: una
 *    página de «Línea Blanca» sin un solo producto de línea blanca no es lo
 *    que nadie quería, y hasta el 15/11/2026 había que acordarse de bajar
 *    hasta la casilla. Se puede apagar, y apagarlo no borra lo que se le haya
 *    puesto a esa sección.
 *  · Sin categoría ni marca no hay nada que filtrar, así que ahí lo que se
 *    ofrece es una SECCIÓN DE PRODUCTOS —una lista armada a mano en «Productos por
 *    sección»— con el que la página nace. Sólo al crearla: después, los
 *    secciones de productos se ponen y se quitan en el editor de la página, y tenerlo en
 *    dos sitios es tener dos sitios donde mirar.
 *
 * EL CATÁLOGO DE UNA PÁGINA SUELTA es el catálogo ENTERO, no uno filtrado: es
 * lo que es /shop, que es una página suelta con su catálogo encendido. Por eso
 * la casilla sale también ahí y no sólo con categoría o marca: esconderla hacía
 * que guardar /shop desde este formulario apagara su catálogo sin avisar.
 */
@Component({
  selector: 'app-saveCuerpo',
  templateUrl: './saveCuerpo.component.html',
  styleUrls: ['./saveCuerpo.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule, ReactiveFormsModule,
    CampoTextoComponent, CampoTextoAreaComponent, CheckboxComponent, ComboComponent, CampoColorComponent,
    AyudaComponent, ModalHeaderComponent, ModalFooterComponent, PanelComponent,
  ],
})
export class SaveCuerpoComponent implements OnInit {

  /** El que se modifica; sin él, se crea. */
  @Input() cuerpo: CuerpoModel | null = null;

  /**
   * A qué apunta uno NUEVO, ya elegido.
   *
   * Lo manda quien llega desde «Categorías de la tienda» o «Marcas de la
   * tienda» con su botón «Hacerle una página»: allí ya se sabe de qué
   * categoría se habla, y volver a buscarla en el desplegable es pedir que se
   * equivoque de rama.
   */
  @Input() categoriaInicial: number | null = null;
  @Input() marcaInicial: number | null = null;

  /**
   * LA PÁGINA DE LA QUE SE COPIA. Con ella, esto es un clon: se crea una
   * página nueva con la ficha del origen y las secciones que se elijan.
   *
   * NO VIENE CON SU CATEGORÍA NI CON SU MARCA, a propósito: de una categoría
   * hay una sola página, así que heredarlas sería crear algo que la base
   * rechaza. La copia nace suelta y se le pone destino aquí si se quiere.
   */
  @Input() origen: CuerpoModel | null = null;

  /**
   * Las secciones del origen, con la palomita de si se copian.
   *
   * SE ELIGEN una a una porque copiar una página suele ser querer su esqueleto
   * —el encabezado, los banners, el pie de la página— sin la promoción que ya
   * se acabó.
   */
  public secciones: { id: number; nombre: string; plantilla: string;
                      visible: boolean; copiar: boolean }[] = [];
  public cargandoSecciones = false;

  public form!: FormGroup;
  public guardando = false;

  public readonly destinos = DESTINOS;
  /** Campos y no getters: con `[items]` de un getter, ng-select pierde lo elegido. */
  public categorias: Opcion[] = [];
  public marcas: Opcion[] = [];
  /** Los de «Grupos de productos», para que la página pueda nacer con uno. */
  public seccionesProductos: OpcionSeccionProductos[] = [];
  public cargandoListas = true;

  /**
   * Mientras no se toque la casilla del catálogo, la pone el destino.
   *
   * Es lo mismo que hace la dirección con el nombre: se propone sola hasta que
   * alguien decide. Quien apaga el catálogo y luego cambia de categoría no
   * quiere que se le vuelva a encender a su espalda.
   */
  private catalogoAMano = false;

  /** Mientras no se toque, la dirección se propone del nombre. */
  private rutaAMano = false;

  private fb = inject(FormBuilder);
  private _cuerpoService = inject(CuerpoService);
  private _categoriaService = inject(CategoriaWebService);
  private _marcaService = inject(MarcaWebService);
  private _grupoService = inject(GrupoProductosService);
  private _seccionService = inject(SeccionService);
  private _toastr = inject(ToastrService);
  public activeModal = inject(NgbActiveModal);

  get esNuevo(): boolean { return this.cuerpo === null; }
  get esPrincipal(): boolean { return this.cuerpo?.principal === true; }

  /** Copiando otra página: es un alta, pero con la ficha y las secciones de aquélla. */
  get esClon(): boolean { return this.cuerpo === null && this.origen !== null; }

  get titulo(): string {
    if (this.esClon) { return 'Copiar «' + this.origen!.nombre + '»'; }
    if (this.esNuevo) { return 'Nuevo cuerpo'; }
    return this.esPrincipal ? 'El cuerpo principal' : 'Modificar cuerpo';
  }

  /** Cuántas secciones se van a copiar. */
  get cuantasCopia(): number {
    return this.secciones.filter(s => s.copiar).length;
  }

  get todasMarcadas(): boolean {
    return this.secciones.length > 0 && this.cuantasCopia === this.secciones.length;
  }

  /** La palomita de todas, que con quince secciones es la que se usa. */
  marcarTodas(copiar: boolean): void {
    this.secciones.forEach(s => s.copiar = copiar);
  }

  get ctrlCatalogo(): FormControl { return this.form.controls['catalogo'] as FormControl; }
  get ctrlActivo(): FormControl { return this.form.controls['activo'] as FormControl; }

  // ================================================================
  // QUÉ PRODUCTOS ENSEÑA
  // ================================================================

  /** El nombre de a lo que apunta, para decirlo en la casilla. */
  get nombreDelDestino(): string {
    if (this.destino === 'categoria') {
      const id = this.form?.value?.categoria_id;
      return (this.categorias.find(c => c.id === id)?.nombre ?? '').trim();
    }
    if (this.destino === 'marca') {
      const id = this.form?.value?.marca_id;
      return (this.marcas.find(m => m.id === id)?.nombre ?? '').trim();
    }
    return '';
  }

  /** Lo que dice la casilla, que no es lo mismo con categoría que sin ella. */
  get rotuloCatalogo(): string {
    const encendido = this.ctrlCatalogo?.value === true;

    if (this.destino === 'libre') {
      return encendido ? 'Enseña el catálogo entero de la tienda'
                       : 'Sin catálogo: sólo las secciones';
    }

    const nombre = this.nombreDelDestino;
    if (!encendido) { return 'Sin productos: sólo las secciones'; }
    return nombre ? 'Enseña todos los productos de «' + nombre + '»'
                  : 'Enseña todos sus productos';
  }

  /** La sección sólo se ofrece al crear una página suelta. */
  get ofreceSeccionProductos(): boolean {
    // Copiando no: la copia nace con las secciones del origen, y una sección
    // de productos de regalo encima de ellas no la pidió nadie.
    return this.esNuevo && !this.esClon && this.destino === 'libre';
  }

  /** Alguien tocó la casilla: a partir de ahí manda él, no el destino. */
  catalogoTocado(): void { this.catalogoAMano = true; }

  get destino(): DestinoCuerpo {
    return (this.form?.value?.destino ?? 'libre') as DestinoCuerpo;
  }

  /** La dirección entera, como se va a ver. */
  get direccion(): string {
    if (this.esPrincipal) { return '/'; }
    const ruta = (this.form?.value?.ruta ?? '').toString().trim();
    return ruta ? '/' + ruta : '/…';
  }

  /** Lo que hace el destino elegido, para decirlo debajo. */
  get ayudaDestino(): string {
    return this.destinos.find(d => d.valor === this.destino)?.ayuda ?? '';
  }

  // ================================================================
  // EL FONDO DE LA PÁGINA
  // ================================================================
  //
  // ES DE ESTA PÁGINA, NO DE LA TIENDA: el rojo de los botones y del
  // encabezado se elige una sola vez en «Encabezado» y vale para todas. Aquí
  // se cambia el papel sobre el que se pinta ESTA, que hasta hoy era blanco.
  //
  // UN FONDO OSCURO NO SE PROHÍBE, SE AVISA. Los rótulos de las secciones se
  // escriben en negro, así que sobre un fondo oscuro desaparecen; pero puede
  // ser justo lo que se busca para una campaña, y entonces se le pone a cada
  // rótulo su color. Lo mismo que hace el color del rótulo en las secciones.

  /** Fondos que se ven bien, para no tener que buscarlos. */
  public readonly paletaFondo = ['#f7f7f7', '#f8f5ef', '#eef4ff', '#f1f7f1', '#fdf2f2', '#1d1d1f'];

  /** El color del texto de la tienda: es contra el que tiene que leerse el fondo. */
  private readonly NEGRO_TIENDA = '#1d1d1f';

  get fondoElegido(): string {
    return (this.form?.value?.fondo ?? '').toString().trim();
  }

  get hayFondoPropio(): boolean { return this.fondoElegido !== ''; }

  /** El que se va a ver: el elegido, o el blanco de siempre. */
  get fondoQueSeVe(): string { return this.fondoElegido || '#ffffff'; }

  ponerFondo(color: string): void {
    this.form.patchValue({ fondo: (color ?? '').trim() });
    this.form.markAsDirty();
  }

  get contrasteFondo(): number {
    return contrasteEntre(this.fondoQueSeVe, this.NEGRO_TIENDA);
  }

  /** Como se escribe aquí: con coma. */
  get contrasteTexto(): string {
    return this.contrasteFondo.toFixed(1).replace('.', ',');
  }

  /** Con menos de 4,5:1 los rótulos en negro no se leen encima. */
  get fondoIlegible(): boolean { return this.contrasteFondo < 4.5; }

  // ================================================================
  // EL FONDO EN IMAGEN: una para PC y otra para celular
  // ================================================================
  //
  // SON DOS Y NO UNA porque una foto pensada para 1920 × 1080 en un celular
  // sale recortada por el centro y no se reconoce. La de celular es un
  // REEMPLAZO de la de PC: sin la de PC no va sola, y quitar la de PC se la
  // lleva (lo hace la base, y aquí se avisa antes).
  //
  // VAN POR SU PROPIA PUERTA, no con el resto del formulario: guardar la
  // página escribe su fila entera y borraría el fondo recién subido.
  //
  // Y AL CREAR UNA PÁGINA TODAVÍA NO HAY DÓNDE SUBIRLAS. Se guarda el fichero
  // aquí, se enseña una previa del propio navegador, y se suben en cuanto la
  // página existe: así no queda nunca un fichero en el disco de una página que
  // al final no se creó.

  public readonly fondos = [
    { cual: 'pc' as const, etiqueta: 'Fondo en PC', id: 'fondo-pc',
      medida: '1920 × 1080 px (horizontal)', pista: 'Queda fija detrás de las secciones.' },
    { cual: 'movil' as const, etiqueta: 'Fondo en celular', id: 'fondo-celular',
      medida: '1080 × 1920 px (vertical)', pista: 'Sin ella se usa la de PC.' },
  ];

  /** Lo que hay guardado en el servidor, por lado. */
  public fondoUrl: Record<'pc' | 'movil', string | null> = { pc: null, movil: null };

  /** Lo elegido y todavía sin subir (sólo al crear), con su previa del navegador. */
  public fondoPendiente: Record<'pc' | 'movil', File | null> = { pc: null, movil: null };
  public fondoPrevia: Record<'pc' | 'movil', string | null> = { pc: null, movil: null };

  public subiendoFondo: 'pc' | 'movil' | null = null;

  get ctrlTransparente(): FormControl { return this.form.controls['fondo_transparente'] as FormControl; }

  /** Lo que se ve en el hueco: la previa de lo elegido, o lo que está guardado. */
  fondoQueSeEnsena(cual: 'pc' | 'movil'): string | null {
    return this.fondoPrevia[cual] ?? this.fondoUrl[cual];
  }

  hayFondo(cual: 'pc' | 'movil'): boolean {
    return !!this.fondoQueSeEnsena(cual);
  }

  /** La de celular no va sola: hasta que haya una de PC, su hueco está apagado. */
  get puedeFondoMovil(): boolean { return this.hayFondo('pc'); }

  /**
   * Elegir un fichero.
   *
   * Con la página ya creada se sube al momento, como en las galerías. Creando,
   * se guarda para subirlo en cuanto exista.
   */
  async elegirFondo(cual: 'pc' | 'movil', evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    // El input se vacía siempre: sin esto, volver a elegir el MISMO fichero no
    // dispara «change» y parecería que no pasó nada
    input.value = '';
    if (!archivo || this.subiendoFondo) { return; }

    if (archivo.size > 2 * 1024 * 1024) {
      this._toastr.error('Pesa ' + (archivo.size / 1048576).toFixed(1)
                         + ' MB y el máximo son 2 MB. Guárdala en WebP: un fondo de '
                         + '1920 × 1080 baja de 4 MB a unos 200 KB.',
                         'La imagen pesa demasiado', { timeOut: 20000, closeButton: true });
      return;
    }

    if (this.esNuevo) {
      this.soltarPrevia(cual);
      this.fondoPendiente[cual] = archivo;
      this.fondoPrevia[cual] = URL.createObjectURL(archivo);
      this.form.markAsDirty();
      return;
    }

    this.subiendoFondo = cual;
    try {
      const res: any = await firstValueFrom(
        this._cuerpoService.subirFondoCuerpo(this.cuerpo!.id, cual, archivo));
      this._toastr.success(res?.message ?? 'Fondo guardado', 'Listo');
      this.ponerFondos(res?.data);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo subir el fondo', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.subiendoFondo = null;
    }
  }

  async quitarFondo(cual: 'pc' | 'movil'): Promise<void> {
    if (this.subiendoFondo) { return; }

    // Quitar la de PC se lleva la de celular: se avisa antes, no después
    if (cual === 'pc' && this.hayFondo('movil')
        && !confirm('Al quitar el fondo de PC se quita también el de celular: '
                    + 'ése no puede ir solo.\n\n¿Seguir?')) {
      return;
    }

    if (this.esNuevo) {
      this.soltarPrevia(cual);
      this.fondoPendiente[cual] = null;
      if (cual === 'pc') { this.soltarPrevia('movil'); this.fondoPendiente['movil'] = null; }
      this.apagarTransparenteSinFondo();
      return;
    }

    this.subiendoFondo = cual;
    try {
      const res: any = await firstValueFrom(
        this._cuerpoService.quitarFondoCuerpo(this.cuerpo!.id, cual));
      this._toastr.success(res?.message ?? 'Fondo quitado', 'Listo');
      this.ponerFondos(res?.data);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo quitar el fondo', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.subiendoFondo = null;
    }
  }

  /** La ficha que devolvió el servidor: sus dos fondos y su palanca. */
  private ponerFondos(c: any): void {
    if (!c) { return; }
    this.fondoUrl = { pc: c.fondo_imagen_url ?? null, movil: c.fondo_imagen_movil_url ?? null };
    this.soltarPrevia('pc');
    this.soltarPrevia('movil');
    this.fondoPendiente = { pc: null, movil: null };
    this.ctrlTransparente.setValue(c.fondo_transparente === true);
  }

  /** Sin imagen, la palanca no decide nada: se apaga para que no mienta. */
  private apagarTransparenteSinFondo(): void {
    if (!this.hayFondo('pc')) { this.ctrlTransparente.setValue(false); }
  }

  /**
   * Suelta la previa del navegador.
   *
   * `URL.createObjectURL` reserva memoria hasta que se la suelta a mano: sin
   * esto, elegir diez veces una foto de 2 MB deja veinte megas colgados hasta
   * que se recargue la pantalla.
   */
  private soltarPrevia(cual: 'pc' | 'movil'): void {
    if (this.fondoPrevia[cual]) {
      URL.revokeObjectURL(this.fondoPrevia[cual]!);
      this.fondoPrevia[cual] = null;
    }
  }

  /** Las que se eligieron antes de que la página existiera, ya con su id. */
  private async subirLosPendientes(id: number): Promise<void> {
    // La de PC primero: la de celular no se puede subir sin ella
    for (const cual of ['pc', 'movil'] as const) {
      const archivo = this.fondoPendiente[cual];
      if (!archivo) { continue; }
      try {
        await firstValueFrom(this._cuerpoService.subirFondoCuerpo(id, cual, archivo));
      } catch (e: any) {
        // LA PÁGINA YA SE CREÓ: no se deshace nada, se dice qué falta. Volver
        // a abrirla y subir el fondo es un clic; perder la página, no.
        this._toastr.warning(
          'La página se creó, pero su ' + (cual === 'pc' ? 'fondo' : 'fondo de celular')
          + ' no se pudo subir: ' + (e?.error?.message ?? 'error al subirlo')
          + '. Vuelve a abrirla para ponerlo.',
          'Falta el fondo', { timeOut: 25000, closeButton: true });
      }
    }
  }

  ngOnInit(): void {
    const c = this.cuerpo;
    // COPIANDO, LA FICHA SALE DEL ORIGEN pero la página es nueva: `cuerpo`
    // sigue siendo null —no se está modificando nada— y de aquél se toman los
    // valores con los que nace el formulario.
    const o = this.origen;

    // Uno nuevo que llega con su categoría o su marca ya elegida nace
    // apuntando ahí; si no, a una categoría, que es lo más habitual.
    // LA COPIA NACE SUELTA: de una categoría hay una página y la del origen ya
    // la tiene, así que heredarla sería pedirle a la base algo que rechaza.
    const destino: DestinoCuerpo = c
      ? (c.destino === 'inicio' ? 'libre' : c.destino)
      : o ? 'libre'
      : this.marcaInicial ? 'marca' : 'categoria';

    // «Inicio» → «Inicio (copia)»: se ve de dónde salió y no choca con
    // ninguna. Se cambia antes de guardar, y la dirección sigue al nombre.
    const nombreInicial = c?.nombre ?? (o ? (o.nombre + ' (copia)').slice(0, 100) : '');

    this.form = this.fb.group({
      nombre:       [nombreInicial, [Validators.required, Validators.maxLength(100)]],
      // LA DIRECCIÓN SE CALCULA AQUÍ Y NO LA DEJA EL SUSCRIPTOR DEL NOMBRE:
      // ése sólo salta cuando el nombre CAMBIA, y copiando el nombre ya viene
      // puesto. Sin esto la copia nacía sin dirección, el formulario quedaba
      // inválido y Guardar no hacía nada sin decir por qué.
      ruta:         [c?.ruta ?? (o ? this.comoDireccion(nombreInicial) : ''),
                     [Validators.required, Validators.maxLength(60)]],
      destino:      [destino],
      categoria_id: [c?.categoria_id ?? this.categoriaInicial ?? null],
      marca_id:     [c?.marca_id ?? this.marcaInicial ?? null],
      titulo:       [c?.titulo ?? o?.titulo ?? '', [Validators.maxLength(120)]],
      descripcion:  [c?.descripcion ?? o?.descripcion ?? '', [Validators.maxLength(4000)]],
      // El fondo de ESTA página; vacío, blanco
      fondo:        [c?.fondo ?? o?.fondo ?? ''],
      // Si las secciones dejan ver la imagen de fondo en vez de taparla con
      // su propio color. Las IMÁGENES no están en el formulario: van por su
      // propia puerta, o guardar la página las borraría.
      fondo_transparente: [c?.fondo_transparente ?? o?.fondo_transparente ?? false],
      // UNA PÁGINA NUEVA DE UNA CATEGORÍA O DE UNA MARCA NACE CON SUS
      // PRODUCTOS: es a lo que va. Una suelta no, que ahí el catálogo es el
      // entero y eso se pide a propósito
      // COPIANDO NO SE DECIDE AQUÍ: la casilla del catálogo es el reflejo de
      // si hay una sección de catálogo, y eso lo deciden las secciones que se
      // copien. La base la pone sola al terminar.
      catalogo:     [c?.catalogo ?? (o ? false : destino !== 'libre')],
      // Con el que nace, si se elige. Sólo al crear una página suelta
      seccion_productos_id: [null],
      activo:       [c?.activo ?? o?.activo ?? true],
    });

    // Los fondos que ya tiene, con la dirección que armó el servidor. Los del
    // origen se enseñan igual —son los que va a tener la copia—, pero no se
    // pueden cambiar desde aquí: se copian tal cual y se cambian después.
    this.fondoUrl = {
      pc:    c?.fondo_imagen_url ?? o?.fondo_imagen_url ?? null,
      movil: c?.fondo_imagen_movil_url ?? o?.fondo_imagen_movil_url ?? null,
    };

    // Modificando, la dirección ya está puesta: no se toca sola
    this.rutaAMano = !this.esNuevo;

    // Escribir el nombre propone la dirección, hasta que se toque la
    // dirección. `dirty` es lo que distingue teclearla de ponerla aquí:
    // `patchValue` no marca el control, y el campo del formulario sí.
    this.form.controls['nombre'].valueChanges.subscribe((nombre: string) => {
      if (this.rutaAMano || this.form.controls['ruta'].dirty) { return; }
      this.form.controls['ruta'].setValue(this.comoDireccion(nombre ?? ''),
                                          { emitEvent: false });
    });

    this.cargarListas();
    if (this.esClon) { this.cargarSeccionesDelOrigen(); }
  }

  /**
   * Las secciones de la página que se copia, todas marcadas.
   *
   * MARCADAS DE ENTRADA porque lo normal es querer la página entera; las que
   * sobran se desmarcan, que son menos. Si no se pueden leer, se avisa y se
   * copia la página entera igual: la lista es para elegir, no un requisito.
   */
  private async cargarSeccionesDelOrigen(): Promise<void> {
    this.cargandoSecciones = true;
    try {
      const res: any = await firstValueFrom(this._seccionService.allSecciones(this.origen!.id));
      this.secciones = (res?.data?.secciones ?? []).map((s: any) => ({
        id: s.id,
        nombre: s.nombre,
        plantilla: s.plantilla,
        visible: s.visible === true,
        copiar: true,
      }));
    } catch (e: any) {
      this._toastr.warning('No se pudieron leer las secciones de «' + this.origen!.nombre
                           + '»: se copiarán todas.', 'Aviso', { timeOut: 10000 });
      this.secciones = [];
    } finally {
      this.cargandoSecciones = false;
    }
  }

  /**
   * Las categorías y las marcas de la TIENDA, no las del catálogo entero.
   *
   * Amarrar un cuerpo a una categoría que la tienda no enseña sería hacer una
   * página a la que nadie puede llegar.
   */
  private async cargarListas(): Promise<void> {
    try {
      // Las secciones de productos sólo hacen falta al crear: es cuando se ofrecen
      const [cats, marcas, seccionesProductos]: any[] = await Promise.all([
        firstValueFrom(this._categoriaService.allCategoriasWeb()),
        firstValueFrom(this._marcaService.allMarcasWeb()),
        this.esNuevo && !this.esClon ? firstValueFrom(this._grupoService.allGrupos())
                                     : Promise.resolve(null),
      ]);

      // El árbol llega plano y en su orden: la sangría de `nivel` es lo que
      // permite distinguir «Refrigeración» de Línea Blanca de la de Vehículos
      this.categorias = (cats?.data ?? [])
        .filter((c: any) => c.estado === 'visible')
        .map((c: any) => ({
          id: c.id,
          nombre: ' '.repeat(Math.max(0, ((c.nivel ?? 1) - 1) * 4)) + c.nombre,
        }));

      this.marcas = (marcas?.data ?? [])
        .filter((m: any) => !m.oculta && m.activo)
        .map((m: any) => ({ id: m.id, nombre: m.nombre }));

      // Con cuántos productos tiene cada uno y si está apagado: uno vacío se
      // puede elegir, pero la tienda se lo salta y no se vería nada
      this.seccionesProductos = (seccionesProductos?.data ?? []).map((s: any) => ({
        id: s.id,
        nombre: s.nombre,
        etiqueta: s.nombre
          + ' · ' + ((s.productos ?? 0) === 1 ? '1 producto' : (s.productos ?? 0) + ' productos')
          + (s.visible === false ? ' · apagado' : ''),
      }));

      this.proponerNombre();

    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudieron cargar las categorías y las marcas',
                         'Error', { timeOut: 15000, closeButton: true });
    } finally {
      this.cargandoListas = false;
    }
  }

  /**
   * Llegando desde una categoría o una marca, el nombre se propone solo.
   *
   * Quien pulsa «Hacerle una página» en Movilidad quiere una página de
   * Movilidad: escribirlo otra vez —y la dirección detrás— es trabajo que ya
   * estaba hecho. Se puede cambiar antes de guardar.
   */
  private proponerNombre(): void {
    if (!this.esNuevo || this.form.value.nombre) { return; }

    const lista = this.marcaInicial ? this.marcas : this.categorias;
    const id = this.marcaInicial ?? this.categoriaInicial;
    if (!id) { return; }

    // De las categorías se quita la sangría del desplegable
    const nombre = (lista.find(o => o.id === id)?.nombre ?? '').replace(/ /g, '').trim();
    if (!nombre) { return; }

    this.form.patchValue({ nombre });
    this.form.controls['ruta'].setValue(this.comoDireccion(nombre), { emitEvent: false });
  }

  /** «Línea Blanca» → «linea-blanca». Sin tildes, ni mayúsculas, ni espacios. */
  private comoDireccion(texto: string): string {
    return texto.toString()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')   // fuera las tildes
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
  }

  ponerDestino(valor: DestinoCuerpo): void {
    this.form.patchValue({ destino: valor });

    // Mientras nadie haya tocado la casilla, la pone el destino: con categoría
    // o con marca, encendida. Es lo mismo que hace la dirección con el nombre
    if (this.esNuevo && !this.esClon && !this.catalogoAMano) {
      this.ctrlCatalogo.setValue(valor !== 'libre');
    }

    this.form.markAsDirty();
  }

  async guardar(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.guardando) { return; }

    const v = this.form.value;
    const destino: DestinoCuerpo = this.esPrincipal ? 'libre' : v.destino;

    if (destino === 'categoria' && !v.categoria_id) {
      this._toastr.warning('Elige la categoría a la que apunta', 'Falta algo');
      return;
    }
    if (destino === 'marca' && !v.marca_id) {
      this._toastr.warning('Elige la marca a la que apunta', 'Falta algo');
      return;
    }

    const payload: any = {
      nombre:       (v.nombre ?? '').trim(),
      ruta:         this.comoDireccion(v.ruta ?? ''),
      // Una u otra, nunca las dos: lo que no es el destino elegido se manda
      // vacío a propósito, para que cambiar de destino lo suelte de verdad
      categoria_id: destino === 'categoria' ? v.categoria_id : null,
      marca_id:     destino === 'marca'     ? v.marca_id     : null,
      titulo:       (v.titulo ?? '').trim() || null,
      descripcion:  (v.descripcion ?? '').trim() || null,
      // Vacío es blanco: el que no elige nada no cambia nada
      fondo:        (v.fondo ?? '').trim() || null,
      // Si las secciones dejan ver la imagen. Sin imagen no decide nada, y la
      // base la apaga sola; se manda lo que diga la palanca y no se adivina
      fondo_transparente: v.fondo_transparente === true,
      // En una página suelta el catálogo es el ENTERO, que es lo que es
      // /shop: por eso se manda lo que diga la casilla y no un false fijo,
      // que apagaba el catálogo de /shop con sólo abrir y guardar
      catalogo:     v.catalogo === true,
      // La sección con el que nace. Sólo al crear una página suelta: en una
      // que ya existe, las secciones de productos se ponen en el editor de la página
      seccion_productos_id: this.ofreceSeccionProductos ? (v.seccion_productos_id ?? null) : null,
      activo:       this.esPrincipal ? true : v.activo !== false,
    };

    // COPIANDO, LAS SECCIONES ELEGIDAS VIAJAN EN SU ORDEN. Si la lista no se
    // pudo leer no se manda nada, y el servidor las copia todas.
    if (this.esClon && this.secciones.length) {
      payload.secciones = this.secciones.filter(s => s.copiar).map(s => s.id);
    }

    this.guardando = true;
    try {
      const res: any = await firstValueFrom(
        this.esClon  ? this._cuerpoService.clonarCuerpo(this.origen!.id, payload)
        : this.esNuevo ? this._cuerpoService.addCuerpo(payload)
                       : this._cuerpoService.editCuerpo(this.cuerpo!.id, payload));

      this._toastr.success(res?.message ?? 'Guardado', 'Listo');

      // LOS FONDOS QUE ESPERABAN A QUE LA PÁGINA EXISTIERA. Van después de
      // crearla y antes de cerrar: así la pantalla de atrás recibe la página
      // ya con su fondo y no tiene que volver a pedirla.
      const creado = res?.data;
      if (this.esNuevo && creado?.id) {
        await this.subirLosPendientes(creado.id);
      }

      // Vuelve el cuerpo entero: la pantalla lo pinta tal cual
      this.activeModal.close(creado ?? true);

    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.guardando = false;
    }
  }
}
