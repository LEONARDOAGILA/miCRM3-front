import { Component, OnInit, OnDestroy, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  FormArray, FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators,
} from '@angular/forms';
import { NgbModal, NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { Subject, firstValueFrom } from 'rxjs';
import { debounceTime, takeUntil } from 'rxjs/operators';
import {
  CdkDrag, CdkDragDrop, CdkDragHandle, CdkDragPlaceholder, CdkDropList, moveItemInArray,
} from '@angular/cdk/drag-drop';

import { SeguridadService } from '../../../../seguridad/services/seguridad.service';
import { AccesoModel } from '../../../../seguridad/interfaces/accesoModel';
import { PieService } from '../../../services/pie.service';
import {
  ANCHOS_COLUMNA, CAMPOS_COLOR, COLORES_SUGERIDOS, ColumnaPieModel, ElementoEnArbol,
  ElementoPieModel, EstadoPie, FUENTES_TIENDA, FuenteTienda, PieDeLaLista, PieModel,
  TIPOS_ELEMENTO, TOPES, TipoElemento, ZonaPie, arbolDeElementos, detalleElemento,
  rangoDeFechas, tipoElemento,
} from '../../../interfaces/pieModel';
import { cargarLetrasDeLaTienda } from '../../../interfaces/letrasTienda';

import { PanelComponent } from '../../../../../components/panel/panel.component';
import { TabPanelComponent, PestanaTab } from '../../../../../components/campos/tabPanel/tabPanel.component';
import { CampoTextoComponent } from '../../../../../components/campos/campoTexto/campoTexto.component';
import { CheckboxComponent } from '../../../../../components/campos/checkbox/checkbox.component';
import { CampoNumeroEnteroComponent } from '../../../../../components/campos/campoNumeroEntero/campoNumeroEntero.component';
import { CampoColorComponent } from '../../../../../components/campos/campoColor/campoColor.component';
import { CampoIconoTiendaComponent } from '../../../../../components/campos/campoIconoTienda/campoIconoTienda.component';
import { IconoTiendaComponent } from '../../../../../components/campos/campoIconoTienda/iconoTienda.component';
import { AuditoriaModalComponent } from '../../../../../components/auditoria-modal/auditoria-modal.component';

import { VistaPieComponent } from '../vistaPie/vistaPie.component';
import { SavePieColumnaComponent } from '../savePieColumna/savePieColumna.component';
import { SavePieElementoComponent } from '../savePieElemento/savePieElemento.component';
import { PapeleraPieComponent } from '../papeleraPie/papeleraPie.component';

/**
 * EL PIE DE LA TIENDA.
 *
 * LA PANTALLA ES LA DEL ENCABEZADO, no la de la oficina: a la izquierda la
 * lista de pies (con su estrella, su palanca y quién manda hoy) y a la derecha
 * el que se está editando. Se eligió así porque esa pantalla ya existe aquí,
 * está probada y hace exactamente esto mismo para los encabezados de campaña;
 * copiar la distribución de la oficina habría dejado dos pantallas hermanas
 * con dos aspectos distintos.
 *
 * LA VISTA PREVIA SE QUEDA SIEMPRE ARRIBA, y no en una pestaña como en el
 * encabezado: aquí la previa no es el editor —no se pincha para editar— sino
 * la comprobación de lo que se está tocando abajo, así que esconderla al
 * cambiar de pestaña sería esconder justo lo que hay que mirar.
 *
 * QUÉ SE GUARDA CUÁNDO:
 *
 *   · El NOMBRE, las FECHAS, las REDES, los COLORES y el texto de los
 *     DERECHOS se guardan con su botón: son formularios que se revisan juntos.
 *   · Las COLUMNAS y los ELEMENTOS se guardan AL MOMENTO (crear, borrar,
 *     mover, encender): cada uno es una fila suya, y un botón «guardar» para
 *     eso obligaría a recordar qué se tocó.
 *
 * Y CASI TODO DEVUELVE EL PIE ENTERO: cualquier cambio puede mover el orden de
 * otra rama, así que la pantalla repinta lo que llega en vez de parchear.
 */
@Component({
  selector: 'app-editPie',
  templateUrl: './editPie.component.html',
  styleUrls: ['./editPie.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule, RouterLink, ReactiveFormsModule, FormsModule, NgbDropdownModule,
    PanelComponent, TabPanelComponent, CampoTextoComponent, CheckboxComponent,
    CampoNumeroEnteroComponent, CampoColorComponent,
    CampoIconoTiendaComponent, IconoTiendaComponent,
    VistaPieComponent,
    CdkDropList, CdkDrag, CdkDragHandle, CdkDragPlaceholder,
  ],
})
export class EditPieComponent implements OnInit, OnDestroy {

  public titulo = 'Pie de página';
  public accesoModel!: AccesoModel;

  /** La lista de la izquierda. */
  public pies: PieDeLaLista[] = [];
  /** El que se está editando, entero. */
  public modelo: PieModel | null = null;

  public cargando = true;
  public guardando = false;
  public trabajando = false;

  public listaPlegada = false;
  public previaPlegada = false;
  public verOcultos = true;
  public buscarPie = '';
  /** El nombre del que se está creando; null = no se está creando ninguno. */
  public nombreNuevo: string | null = null;

  public readonly pestanas: PestanaTab[] = [
    { id: 'marca',    texto: 'Marca y redes',  icono: 'fa-solid fa-share-nodes' },
    { id: 'colores',  texto: 'Colores y letra', icono: 'fa-solid fa-palette' },
    { id: 'columnas', texto: 'Columnas',        icono: 'fa-solid fa-table-columns' },
    { id: 'abajo',    texto: 'Franja de abajo', icono: 'fa-solid fa-grip-lines' },
    { id: 'derechos', texto: 'Derechos',        icono: 'fa-solid fa-copyright' },
  ];
  public pestana: 'marca' | 'colores' | 'columnas' | 'abajo' | 'derechos' = 'marca';

  /** Los datos del pie: nombre y fechas. */
  public datosForm!: FormGroup;
  /** La caja de marca: título, su estilo, la descripción y las redes. */
  public form!: FormGroup;
  /** Los siete colores y la letra. */
  public coloresForm!: FormGroup;
  /** El texto de la franja de los derechos. */
  public derechosForm!: FormGroup;

  /**
   * El pie tal como lo enseñaría la tienda AHORA MISMO, con lo escrito y
   * todavía sin guardar. Es lo que recibe la vista previa.
   *
   * SE CALCULA A MANO y no en un getter: la previa reconstruye los árboles en
   * cada cambio de su `@Input`, y un getter le daría un objeto nuevo en cada
   * ciclo de detección —o sea, en cada tecla de cualquier campo de la
   * pantalla—.
   */
  public vista: PieModel | null = null;

  /** Las columnas repartidas por franja, con sus elementos ya en árbol. */
  public columnasArriba: { columna: ColumnaPieModel; arbol: ElementoEnArbol[] }[] = [];
  public columnasAbajo: { columna: ColumnaPieModel; arbol: ElementoEnArbol[] }[] = [];
  /** Los enlaces de la franja de abajo del todo. */
  public derechos: ElementoEnArbol[] = [];

  public readonly fuentes = FUENTES_TIENDA;
  public readonly anchos = ANCHOS_COLUMNA;
  public readonly camposColor = CAMPOS_COLOR;
  public readonly paleta = COLORES_SUGERIDOS;
  public readonly tipos = TIPOS_ELEMENTO;
  public readonly topes = TOPES;

  public readonly detalleElemento = detalleElemento;
  public readonly tipoElemento = tipoElemento;

  /** Las de un clic del menú «Añadir»; no es una lista cerrada. */
  public readonly sugeridas = [
    { icono: 'facebook',  nombre: 'Facebook' },
    { icono: 'x',         nombre: 'X' },
    { icono: 'instagram', nombre: 'Instagram' },
    { icono: 'linkedin',  nombre: 'LinkedIn' },
    { icono: 'tiktok',    nombre: 'TikTok' },
    { icono: 'youtube',   nombre: 'YouTube' },
    { icono: 'whatsapp',  nombre: 'WhatsApp' },
  ];

  private _pieService = inject(PieService);
  private _seguridadService = inject(SeguridadService);
  private _toastr = inject(ToastrService);
  private modal = inject(NgbModal);
  private fb = inject(FormBuilder);
  private activeRoute = inject(ActivatedRoute);
  private destruir$ = new Subject<void>();

  get puedeEditar(): boolean { return this.accesoModel?.editar === true; }
  get puedeCrear(): boolean { return this.accesoModel?.crear === true; }
  get puedeEliminar(): boolean { return this.accesoModel?.eliminar === true; }
  get puedeVaciar(): boolean { return this.accesoModel?.vaciar === true; }

  get redes(): FormArray { return this.form.controls['redes'] as FormArray; }
  get ctrlEstilo(): FormGroup { return this.form.controls['titulo_redes_estilo'] as FormGroup; }
  get ctrlTamano(): FormControl { return this.ctrlEstilo.controls['tamano'] as FormControl; }
  get ctrlFuente(): FormControl { return this.ctrlEstilo.controls['fuente'] as FormControl; }
  get ctrlLetraPie(): FormControl { return this.coloresForm.controls['fuente'] as FormControl; }

  /** Los pies de la lista que casan con lo escrito en el buscador. */
  get piesFiltrados(): PieDeLaLista[] {
    const q = this.buscarPie.trim().toLowerCase();
    if (!q) { return this.pies; }
    return this.pies.filter(p => p.nombre.toLowerCase().includes(q));
  }

  get hayCambios(): boolean {
    return this.datosForm?.dirty || this.form?.dirty
        || this.coloresForm?.dirty || this.derechosForm?.dirty;
  }

  /** El pie elegido, visto desde la lista (trae `manda` y los conteos). */
  get elegido(): PieDeLaLista | null {
    return this.pies.find(p => p.id === this.modelo?.id) ?? null;
  }

  // ================================================================
  // ARRANQUE
  // ================================================================

  ngOnInit(): void {
    this.accesoModel = this.activeRoute.snapshot.data['access'];

    this.datosForm = this.fb.group({
      nombre: ['', [Validators.required, Validators.maxLength(60)]],
      desde:  [''],
      hasta:  [''],
    });

    this.form = this.fb.group({
      titulo_redes: ['', [Validators.maxLength(60)]],
      // Los tres en nulo = «el que la tienda le dé». Los topes son los mismos
      // que comprueba el servidor; aquí sólo evitan el viaje.
      titulo_redes_estilo: this.fb.group({
        tamano: [null as number | null, [Validators.min(10), Validators.max(60)]],
        color:  [null as string | null],
        fuente: [null as FuenteTienda | null],
      }),
      descripcion: ['', [Validators.maxLength(500)]],
      redes: this.fb.array([]),
    });

    this.coloresForm = this.fb.group({
      fondo:          [null as string | null],
      titulo:         [null as string | null],
      texto:          [null as string | null],
      enlace:         [null as string | null],
      efecto:         [null as string | null],
      derechos_fondo: [null as string | null],
      derechos_texto: [null as string | null],
      fuente:         [null as FuenteTienda | null],
    });

    this.derechosForm = this.fb.group({
      texto:  ['', [Validators.maxLength(200)]],
      activo: [true],
    });

    // LA PREVIA SIGUE A LO QUE SE ESCRIBE, con un respiro: sin el debounce se
    // reconstruirían los árboles del pie en cada tecla
    for (const f of [this.form, this.coloresForm, this.derechosForm]) {
      f.valueChanges
        .pipe(debounceTime(180), takeUntil(this.destruir$))
        .subscribe(() => this.rehacerVista());
    }

    cargarLetrasDeLaTienda();
    this.cargar();
  }

  ngOnDestroy(): void {
    this.destruir$.next();
    this.destruir$.complete();
  }

  /** La lista y el pie elegido (o el predeterminado la primera vez). */
  async cargar(pieId?: number | null): Promise<void> {
    this.cargando = true;
    try {
      const [lista, uno]: any[] = await Promise.all([
        firstValueFrom(this._pieService.pies()),
        firstValueFrom(this._pieService.getPie(pieId ?? this.modelo?.id ?? null)),
      ]);
      this.pies = lista?.data ?? [];
      this.pintar(uno?.data);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo cargar el pie', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.cargando = false;
    }
  }

  /** Sólo la lista: tras encender, apagar o nombrar predeterminado. */
  private async recargarLista(): Promise<void> {
    try {
      const lista: any = await firstValueFrom(this._pieService.pies());
      this.pies = lista?.data ?? [];
    } catch { /* la lista se queda como estaba; el pie elegido ya se repintó */ }
  }

  /**
   * Pinta el pie que llega del servidor.
   *
   * LOS FORMULARIOS SE MARCAN LIMPIOS al final: lo que acaba de llegar ES lo
   * guardado, y dejarlos sucios encendería «Cambios sin guardar» justo después
   * de guardar.
   */
  private pintar(data: PieModel | null | undefined): void {
    if (!data) { return; }
    this.modelo = data;

    this.datosForm.setValue({
      nombre: data.nombre ?? '',
      desde:  data.desde ?? '',
      hasta:  data.hasta ?? '',
    });

    this.form.controls['titulo_redes'].setValue(data.config?.titulo_redes ?? '');
    this.form.controls['descripcion'].setValue(data.config?.descripcion ?? '');

    const estilo = data.config?.titulo_redes_estilo ?? {};
    this.ctrlEstilo.setValue({
      tamano: estilo.tamano ?? null,
      color:  estilo.color ?? null,
      fuente: estilo.fuente ?? null,
    });

    // Lo guardado y nada más: la lista es la que hay, en su orden
    this.redes.clear();
    for (const red of data.config?.redes ?? []) {
      this.redes.push(this.filaRed(red.icono, red.nombre, red.enlace, red.activo));
    }

    const c = data.config?.colores ?? {};
    this.coloresForm.setValue({
      fondo:          c.fondo ?? null,
      titulo:         c.titulo ?? null,
      texto:          c.texto ?? null,
      enlace:         c.enlace ?? null,
      efecto:         c.efecto ?? null,
      derechos_fondo: c.derechos_fondo ?? null,
      derechos_texto: c.derechos_texto ?? null,
      fuente:         data.config?.fuente ?? null,
    });

    this.derechosForm.setValue({
      texto:  data.config?.barra_inferior?.texto ?? '',
      activo: data.config?.barra_inferior?.activo !== false,
    });

    this.repartirColumnas();
    this.rehacerVista();

    this.datosForm.markAsPristine();
    this.form.markAsPristine();
    this.coloresForm.markAsPristine();
    this.derechosForm.markAsPristine();

    if (!this.puedeEditar) {
      this.form.disable();
      this.coloresForm.disable();
      this.derechosForm.disable();
      this.datosForm.disable();
    }
  }

  /**
   * Las columnas por franja, con sus elementos en árbol.
   *
   * SON LOS MISMOS OBJETOS que los de `modelo.columnas`, no copias: moverlos
   * al arrastrar tiene que cambiar el orden de verdad.
   */
  private repartirColumnas(): void {
    const columnas = this.modelo?.columnas ?? [];
    const armar = (zona: ZonaPie) => columnas
      .filter(c => (c.zona ?? 'arriba') === zona)
      .map(columna => ({ columna, arbol: arbolDeElementos(columna.elementos) }));

    this.columnasArriba = armar('arriba');
    this.columnasAbajo  = armar('abajo');
    this.derechos = arbolDeElementos(this.modelo?.derechos);
  }

  /**
   * El pie que ve la previa: el guardado con lo escrito encima.
   *
   * Las COLUMNAS y los ELEMENTOS no se parchean —ya están guardados, y el
   * modelo es lo que devolvió el servidor—; lo que se pega es la
   * configuración, que es lo que puede estar a medio escribir.
   */
  private rehacerVista(): void {
    if (!this.modelo) { this.vista = null; return; }

    const v = this.form.getRawValue();
    const c = this.coloresForm.getRawValue();
    const d = this.derechosForm.getRawValue();

    this.vista = {
      ...this.modelo,
      config: {
        ...this.modelo.config,
        titulo_redes: (v.titulo_redes ?? '').trim() || null,
        titulo_redes_estilo: {
          tamano: Number(v.titulo_redes_estilo?.tamano) || null,
          color:  v.titulo_redes_estilo?.color || null,
          fuente: v.titulo_redes_estilo?.fuente || null,
        },
        descripcion: (v.descripcion ?? '').trim() || null,
        redes: (v.redes ?? []).map((r: any) => ({
          icono:  (r.icono ?? '').trim() || null,
          nombre: (r.nombre ?? '').trim() || null,
          enlace: (r.enlace ?? '').trim() || null,
          activo: r.activo === true,
        })),
        colores: {
          fondo: c.fondo, titulo: c.titulo, texto: c.texto, enlace: c.enlace,
          efecto: c.efecto, derechos_fondo: c.derechos_fondo, derechos_texto: c.derechos_texto,
        },
        fuente: c.fuente,
        barra_inferior: {
          texto: (d.texto ?? '').trim() || null,
          activo: d.activo !== false,
        },
      },
    };
  }

  // ================================================================
  // LOS PIES
  // ================================================================

  cuandoSeVe(p: PieDeLaLista | PieModel | null): string {
    if (!p) { return ''; }
    if (p.principal) { return 'Vale siempre (es el de reserva)'; }
    return rangoDeFechas(p.desde, p.hasta);
  }

  esElQueEdito(p: PieDeLaLista): boolean { return this.modelo?.id === p.id; }

  async elegirPie(p: PieDeLaLista): Promise<void> {
    if (this.esElQueEdito(p)) { return; }

    // Lo escrito y no guardado se perdería al cambiar de pie: se avisa antes,
    // que es lo que no hace una pantalla que «se recarga sola»
    if (this.hayCambios && !confirm(
      'Hay cambios sin guardar en este pie.\n\nSi cambias de pie se pierden. ¿Seguir?')) {
      return;
    }

    await this.cargar(p.id);
    this.pestana = 'marca';
  }

  async crearPie(): Promise<void> {
    const nombre = (this.nombreNuevo ?? '').trim();
    if (!nombre || this.trabajando) { return; }

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(
        this._pieService.addPie(nombre, this.modelo?.id ?? null));
      this._toastr.success(res?.message ?? 'Pie creado', 'Listo',
                           { timeOut: 15000, closeButton: true });
      this.nombreNuevo = null;
      await this.cargar(res?.data?.id ?? null);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo crear el pie', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  /** Nombre y fechas. Van juntos porque se leen juntos. */
  async guardarDatos(): Promise<void> {
    if (!this.puedeEditar || !this.modelo || this.guardando) { return; }

    this.datosForm.markAllAsTouched();
    if (this.datosForm.invalid) {
      this._toastr.error('El pie necesita un nombre.', 'No se puede guardar',
                         { timeOut: 15000, closeButton: true });
      return;
    }

    const v = this.datosForm.getRawValue();
    this.guardando = true;
    try {
      const res: any = await firstValueFrom(this._pieService.savePie(this.modelo.id, {
        nombre: (v.nombre ?? '').trim(),
        desde:  (v.desde ?? '') || null,
        hasta:  (v.hasta ?? '') || null,
        activo: this.modelo.activo,
      }));
      this._toastr.success(res?.message ?? 'Guardado', 'Listo');
      this.pintar(res?.data);
      await this.recargarLista();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.guardando = false;
    }
  }

  async alternarPie(p: PieDeLaLista): Promise<void> {
    if (!this.puedeEditar || this.trabajando) { return; }
    await this.accion(() => this._pieService.activarPie(p.id), p.id === this.modelo?.id);
  }

  async hacerPredeterminado(p: PieDeLaLista): Promise<void> {
    if (!this.puedeEditar || this.trabajando || p.principal) { return; }
    if (!confirm(`«${p.nombre}» será el pie de reserva: el que sale cuando ninguna campaña `
                 + 'está en fecha.\n\nSe le quitan las fechas y se enciende. ¿Seguir?')) {
      return;
    }
    await this.accion(() => this._pieService.principalPie(p.id), p.id === this.modelo?.id);
  }

  async borrarPie(p: PieDeLaLista): Promise<void> {
    if (this._seguridadService.isexpired() || !this.puedeEliminar || this.trabajando) { return; }

    // NO HAY PAPELERA PARA UN PIE ENTERO: hay que decirlo claro y con cuánto
    // se pierde, que es lo que se piensa antes de borrar
    if (!confirm(`Se borrará «${p.nombre}» con sus ${p.columnas} columna(s) y `
                 + `${p.elementos} elemento(s).\n\nEsto NO va a la papelera y no se puede `
                 + 'deshacer. ¿Seguir?')) {
      return;
    }

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._pieService.deletePie(p.id));
      this._toastr.success(res?.message ?? 'Pie borrado', 'Listo');
      // El servidor devuelve el predeterminado: es lo que hay que enseñar
      // cuando desaparece el que se estaba mirando
      this.pintar(res?.data);
      await this.recargarLista();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo borrar el pie', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  // ================================================================
  // LA CAJA DE MARCA Y LAS REDES
  // ================================================================

  /** El de la pantalla, o el blanco del pie para que la muestra se vea. */
  get colorTitulo(): string {
    return (this.ctrlEstilo.controls['color'].value ?? '') || '#ffffff';
  }

  get hayColorTitulo(): boolean { return !!this.ctrlEstilo.controls['color'].value; }

  /** La letra de la muestra. Sin elegir, la de los títulos de la tienda. */
  get cssFuente(): string {
    const elegida = this.fuentes.find(f => f.id === this.ctrlFuente.value);
    return elegida?.css ?? this.fuentes[0].css;
  }

  ponerColorTitulo(color: string): void {
    if (!this.puedeEditar) { return; }
    this.ctrlEstilo.controls['color'].setValue((color ?? '').trim() || null);
    this.form.markAsDirty();
    this.rehacerVista();
  }

  ponerFuente(fuente: FuenteTienda | null): void {
    if (!this.puedeEditar) { return; }
    this.ctrlFuente.setValue(fuente);
    this.form.markAsDirty();
    this.rehacerVista();
  }

  /** Una fila del formulario de redes. Los avisos los da el servidor. */
  private filaRed(icono?: string | null, nombre?: string | null,
                  enlace?: string | null, activo?: boolean): FormGroup {
    return this.fb.group({
      icono:  [icono ?? ''],
      nombre: [nombre ?? '', [Validators.maxLength(40)]],
      enlace: [enlace ?? '', [Validators.maxLength(250)]],
      activo: [activo === true],
    });
  }

  controlRed(indice: number): FormGroup { return this.redes.at(indice) as FormGroup; }

  ctrlRedActivo(indice: number): FormControl {
    return this.controlRed(indice).controls['activo'] as FormControl;
  }

  /**
   * Una fila nueva, abajo del todo.
   *
   * NACE ENCENDIDA cuando viene de las sugeridas: se eligió «Facebook» para
   * ponerlo, no para dejarlo apagado. La de «Otro…» nace en blanco y apagada,
   * porque todavía no hay nada que enseñar.
   */
  anadirRed(sugerida?: { icono: string; nombre: string }): void {
    if (!this.puedeEditar) { return; }
    this.redes.push(this.filaRed(sugerida?.icono, sugerida?.nombre, '', false));
    this.form.markAsDirty();
  }

  /**
   * Quita la fila de la pantalla.
   *
   * NO BORRA NADA TODAVÍA: hasta que no se pulse «Guardar» la de la base sigue
   * donde estaba, así que una quitada por error se recupera volviendo a cargar
   * la pantalla. Por eso no pregunta.
   */
  quitarRed(indice: number): void {
    if (!this.puedeEditar) { return; }
    this.redes.removeAt(indice);
    this.form.markAsDirty();
  }

  /**
   * Reordenar arrastrando.
   *
   * moveItemInArray NO VALE AQUÍ: lo de dentro no es un arreglo sino los
   * controles del FormArray, y moverlos es sacar y volver a meter. Como el
   * `@for` sigue al control y no a la posición, la fila se lleva lo escrito.
   */
  soltarRed(evento: CdkDragDrop<unknown>): void {
    if (!this.puedeEditar || evento.previousIndex === evento.currentIndex) { return; }
    const fila = this.redes.at(evento.previousIndex);
    this.redes.removeAt(evento.previousIndex);
    this.redes.insert(evento.currentIndex, fila);
    this.form.markAsDirty();
    this.rehacerVista();
  }

  async guardarMarca(): Promise<void> {
    if (!this.puedeEditar || !this.modelo || this.guardando) { return; }

    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this._toastr.error('Revise las direcciones.', 'No se puede guardar',
                         { timeOut: 20000, closeButton: true });
      return;
    }

    // Sólo las que tienen algo: una fila en blanco y apagada no hace falta
    // guardarla, y así la configuración no se llena de huecos
    const redes = this.redes.getRawValue()
      .filter((r: any) => r.activo || (r.icono ?? '').trim()
                                   || (r.nombre ?? '').trim() || (r.enlace ?? '').trim())
      .map((r: any) => ({
        icono:  (r.icono ?? '').trim() || null,
        nombre: (r.nombre ?? '').trim() || null,
        enlace: (r.enlace ?? '').trim() || null,
        activo: r.activo === true,
      }));

    const estilo = this.ctrlEstilo.getRawValue();

    await this.guardarConfig({
      titulo_redes: (this.form.controls['titulo_redes'].value ?? '').trim() || null,
      titulo_redes_estilo: {
        // El tamaño viene del campo como texto: vacío es nulo, no cero
        tamano: Number(estilo.tamano) || null,
        color:  (estilo.color ?? '') || null,
        fuente: estilo.fuente ?? null,
      },
      descripcion: (this.form.controls['descripcion'].value ?? '').trim() || null,
      redes,
    });
  }

  // ================================================================
  // LOS COLORES Y LA LETRA
  // ================================================================

  valorColor(campo: string): string {
    return (this.coloresForm.controls[campo]?.value ?? '') || '#ffffff';
  }

  hayColor(campo: string): boolean {
    return !!this.coloresForm.controls[campo]?.value;
  }

  ponerColor(campo: string, color: string): void {
    if (!this.puedeEditar) { return; }
    this.coloresForm.controls[campo].setValue((color ?? '').trim() || null);
    this.coloresForm.markAsDirty();
    this.rehacerVista();
  }

  ponerLetraPie(fuente: FuenteTienda | null): void {
    if (!this.puedeEditar) { return; }
    this.ctrlLetraPie.setValue(fuente);
    this.coloresForm.markAsDirty();
    this.rehacerVista();
  }

  /** Cuántos colores se le han tocado, para decirlo en la pestaña. */
  get coloresPuestos(): number {
    return this.camposColor.filter(c => this.hayColor(c.campo)).length;
  }

  async guardarColores(): Promise<void> {
    if (!this.puedeEditar || !this.modelo || this.guardando) { return; }

    const v = this.coloresForm.getRawValue();
    await this.guardarConfig({
      colores: {
        fondo: v.fondo, titulo: v.titulo, texto: v.texto, enlace: v.enlace,
        efecto: v.efecto, derechos_fondo: v.derechos_fondo, derechos_texto: v.derechos_texto,
      },
      fuente: v.fuente,
    });
  }

  // ================================================================
  // LOS DERECHOS
  // ================================================================

  async guardarDerechos(): Promise<void> {
    if (!this.puedeEditar || !this.modelo || this.guardando) { return; }

    this.derechosForm.markAllAsTouched();
    if (this.derechosForm.invalid) {
      this._toastr.error('Revise el texto.', 'No se puede guardar',
                         { timeOut: 20000, closeButton: true });
      return;
    }

    const v = this.derechosForm.getRawValue();
    await this.guardarConfig({
      barra_inferior: {
        texto:  (v.texto ?? '').trim() || null,
        activo: v.activo !== false,
      },
    });
  }

  /**
   * Guarda un TROZO de la configuración.
   *
   * El servidor acepta que llegue sólo una parte y deja lo demás como estaba
   * (`fn_pie_validar_config` devuelve únicamente las claves que recibe), así
   * que guardar los colores no puede llevarse por delante las redes de la otra
   * pestaña.
   */
  private async guardarConfig(config: any): Promise<void> {
    this.guardando = true;
    try {
      const res: any = await firstValueFrom(
        this._pieService.editPie(config, this.modelo!.id));
      this._toastr.success(res?.message ?? 'Pie guardado', 'Listo');
      this.pintar(res?.data);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar el pie', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.guardando = false;
    }
  }

  // ================================================================
  // COLUMNAS
  // ================================================================

  nuevaColumna(zona: ZonaPie = 'arriba'): void {
    if (this._seguridadService.isexpired() || !this.puedeCrear) { return; }

    const lista = zona === 'abajo' ? this.columnasAbajo : this.columnasArriba;
    if (lista.length >= TOPES.columnas) {
      this._toastr.info(`La franja ya tiene ${TOPES.columnas} columnas, que es el tope.`,
                        'No caben más');
      return;
    }

    const ref = this.modal.open(SavePieColumnaComponent,
      { size: 'md', backdrop: 'static', centered: true });
    ref.componentInstance.columna = null;
    ref.componentInstance.pieId = this.modelo?.id ?? null;
    ref.componentInstance.zona = zona;
    ref.result.then((data: any) => this.tras(data), () => { /* se cerró sin guardar */ });
  }

  editarColumna(columna: ColumnaPieModel): void {
    if (this._seguridadService.isexpired() || !this.puedeEditar) { return; }

    const ref = this.modal.open(SavePieColumnaComponent,
      { size: 'md', backdrop: 'static', centered: true });
    ref.componentInstance.columna = columna;
    ref.componentInstance.pieId = this.modelo?.id ?? null;
    ref.result.then((data: any) => this.tras(data), () => { /* cerrada */ });
  }

  async borrarColumna(columna: ColumnaPieModel): Promise<void> {
    if (this._seguridadService.isexpired() || !this.puedeEliminar || this.trabajando) { return; }

    const n = columna.elementos?.length ?? 0;
    const aviso = n === 0
      ? `¿Enviar la columna «${columna.titulo}» a la papelera?`
      : `La columna «${columna.titulo}» tiene ${n === 1 ? '1 elemento' : n + ' elementos'} `
        + 'dentro, y se van con ella.\n\nRestaurar la columna los devuelve. ¿Seguir?';

    if (!confirm(aviso)) { return; }
    await this.accion(() => this._pieService.deleteColumna(columna.id));
  }

  // ================================================================
  // ELEMENTOS
  // ================================================================

  /**
   * Uno nuevo. `tipo` viene del menú, así que la ventana abre ya sabiendo qué
   * se va a poner y no hay que elegirlo dos veces.
   */
  nuevoElemento(columna: ColumnaPieModel, tipo: TipoElemento = 'enlace'): void {
    if (this._seguridadService.isexpired() || !this.puedeCrear) { return; }

    const cuantos = (columna.elementos ?? []).filter(e => !e.padre_id).length;
    if (cuantos >= TOPES.elementos) {
      this._toastr.info(`La columna ya tiene ${TOPES.elementos} elementos, que es el tope.`,
                        'No caben más');
      return;
    }

    this.abrirElemento({ columnaId: columna.id, dondeVa: columna.titulo, tipoInicial: tipo });
  }

  /** Un sub-enlace, colgando de otro enlace. */
  nuevoSubenlace(padre: ElementoEnArbol): void {
    if (this._seguridadService.isexpired() || !this.puedeCrear) { return; }

    if (padre.nivel + 1 >= TOPES.niveles) {
      this._toastr.info('El pie admite tres niveles de enlaces.', 'No se puede bajar más');
      return;
    }
    if ((padre.arbol?.length ?? 0) >= TOPES.subenlaces) {
      this._toastr.info(`Ese enlace ya tiene ${TOPES.subenlaces} sub-enlaces, que es el tope.`,
                        'No caben más');
      return;
    }

    this.abrirElemento({ padreId: padre.id, dondeVa: padre.texto, soloEnlace: true });
  }

  /** Un enlace de la franja de los derechos. */
  nuevoDerecho(): void {
    if (this._seguridadService.isexpired() || !this.puedeCrear) { return; }

    if (this.derechos.length >= TOPES.derechos) {
      this._toastr.info(`La franja ya tiene ${TOPES.derechos} enlaces, que es el tope.`,
                        'No caben más');
      return;
    }

    this.abrirElemento({ dondeVa: 'la franja de los derechos', soloEnlace: true });
  }

  editarElemento(elemento: ElementoPieModel): void {
    if (this._seguridadService.isexpired() || !this.puedeEditar) { return; }
    this.abrirElemento({ elemento });
  }

  private abrirElemento(opciones: {
    elemento?: ElementoPieModel;
    columnaId?: number;
    padreId?: number;
    dondeVa?: string;
    tipoInicial?: TipoElemento;
    soloEnlace?: boolean;
  }): void {
    const ref = this.modal.open(SavePieElementoComponent,
      { size: 'lg', backdrop: 'static', centered: true, scrollable: true });

    ref.componentInstance.elemento   = opciones.elemento ?? null;
    ref.componentInstance.columnaId  = opciones.columnaId ?? null;
    ref.componentInstance.padreId    = opciones.padreId ?? null;
    ref.componentInstance.pieId      = this.modelo?.id ?? null;
    ref.componentInstance.dondeVa    = opciones.dondeVa ?? '';
    ref.componentInstance.tipoInicial = opciones.tipoInicial ?? 'enlace';
    ref.componentInstance.soloEnlace = opciones.soloEnlace === true;

    ref.result.then((data: any) => this.tras(data), () => { /* cerrada */ });
  }

  async alternarElemento(e: ElementoPieModel): Promise<void> {
    if (!this.puedeEditar || this.trabajando) { return; }
    await this.accion(() => this._pieService.activarElemento(e.id));
  }

  async borrarElemento(e: ElementoEnArbol): Promise<void> {
    if (this._seguridadService.isexpired() || !this.puedeEliminar || this.trabajando) { return; }

    const n = e.arbol?.length ?? 0;
    const aviso = n === 0
      ? `¿Enviar «${e.texto}» a la papelera?`
      : `«${e.texto}» tiene ${n === 1 ? '1 sub-enlace' : n + ' sub-enlaces'} dentro, y se van `
        + 'con él.\n\nRestaurarlo los devuelve. ¿Seguir?';

    if (!confirm(aviso)) { return; }
    await this.accion(() => this._pieService.deleteElemento(e.id));
  }

  // ================================================================
  // ARRASTRAR
  // ================================================================

  /**
   * Se movió una columna.
   *
   * CADA FRANJA SE ORDENA SOLA: se manda únicamente la lista de la suya, y el
   * servidor numera por el sitio que ocupa cada una en lo que recibe. Mandar
   * las de las dos mezclaría dos numeraciones que no tienen nada que ver.
   */
  async soltarColumna(evento: CdkDragDrop<any[]>, zona: ZonaPie): Promise<void> {
    if (!this.puedeEditar || evento.previousIndex === evento.currentIndex) { return; }

    const lista = zona === 'abajo' ? this.columnasAbajo : this.columnasArriba;
    moveItemInArray(lista, evento.previousIndex, evento.currentIndex);
    await this.guardarOrden(() =>
      this._pieService.ordenarColumnas(lista.map(c => c.columna.id)));
  }

  /** Los identificadores de las listas de primer nivel, para conectarlas. */
  get listasConectadas(): string[] {
    return [
      ...this.columnasArriba.map(c => 'pie-col-' + c.columna.id),
      ...this.columnasAbajo.map(c => 'pie-col-' + c.columna.id),
    ];
  }

  /**
   * Se soltó un elemento.
   *
   * DOS COSAS DISTINTAS: si cayó en OTRA lista, cambió de columna y eso lo
   * hace `moverElemento` (que además renumera lo que deja atrás); si cayó en
   * la suya, sólo cambió de sitio y basta con mandar el orden nuevo.
   *
   * `antes_de` es el hermano delante del cual queda, y se saca de la lista de
   * destino ANTES de tocarla: después de `moveItemInArray` el de esa posición
   * ya es el que se movió.
   */
  async soltarElemento(evento: CdkDragDrop<ElementoEnArbol[]>,
                       columnaDestino: number | null): Promise<void> {
    if (!this.puedeEditar) { return; }

    const movido: ElementoEnArbol = evento.item.data;
    const mismaLista = evento.previousContainer === evento.container;

    if (mismaLista && evento.previousIndex === evento.currentIndex) { return; }

    if (mismaLista) {
      const lista = evento.container.data;
      moveItemInArray(lista, evento.previousIndex, evento.currentIndex);
      await this.guardarOrden(() => this._pieService.ordenarElementos(lista.map(e => e.id)));
      return;
    }

    const destino = evento.container.data ?? [];
    const antesDe = destino[evento.currentIndex]?.id ?? null;

    await this.guardarOrden(() => this._pieService.moverElemento(movido.id, {
      columna_id: columnaDestino,
      antes_de: antesDe,
    }));
  }

  /** Los sub-enlaces de un enlace: sólo se ordenan entre ellos. */
  async soltarSubenlace(evento: CdkDragDrop<ElementoEnArbol[]>): Promise<void> {
    if (!this.puedeEditar || evento.previousIndex === evento.currentIndex) { return; }

    const lista = evento.container.data;
    moveItemInArray(lista, evento.previousIndex, evento.currentIndex);
    await this.guardarOrden(() => this._pieService.ordenarElementos(lista.map(e => e.id)));
  }

  async soltarDerecho(evento: CdkDragDrop<ElementoEnArbol[]>): Promise<void> {
    if (!this.puedeEditar || evento.previousIndex === evento.currentIndex) { return; }

    moveItemInArray(this.derechos, evento.previousIndex, evento.currentIndex);
    await this.guardarOrden(() =>
      this._pieService.ordenarElementos(this.derechos.map(e => e.id)));
  }

  // ================================================================
  // LO QUE COMPARTEN TODAS LAS ACCIONES
  // ================================================================

  /** Una acción que devuelve el pie entero. */
  private async accion(llamada: () => any, tambienLista = true): Promise<void> {
    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(llamada());
      this._toastr.success(res?.message ?? 'Listo', 'Listo');
      this.pintar(res?.data);
      if (tambienLista) { await this.recargarLista(); }
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo completar la acción', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  /** Igual, pero sin aviso: ver que se queda donde se soltó ya lo confirma. */
  private async guardarOrden(llamada: () => any): Promise<void> {
    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(llamada());
      this.pintar(res?.data);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar el orden', 'Error',
                         { timeOut: 15000, closeButton: true });
      // Se volvió a dejar donde estaba en la pantalla pero no en la base: se
      // recarga para que las dos digan lo mismo
      await this.cargar();
    } finally {
      this.trabajando = false;
    }
  }

  /** Lo que devuelve un diálogo: el pie entero, o `true` si no hubo cambios. */
  private tras(data: any): void {
    if (data && data !== true) {
      this.pintar(data);
      this.recargarLista();
    } else if (data === true) {
      this.cargar();
    }
  }

  // ================================================================
  // PAPELERA Y AUDITORÍA
  // ================================================================

  abrirPapelera(): void {
    if (this._seguridadService.isexpired()) { return; }

    const ref = this.modal.open(PapeleraPieComponent,
      { size: 'lg', backdrop: 'static', centered: true, scrollable: true });
    ref.componentInstance.puedeVaciar = this.puedeVaciar;
    ref.componentInstance.pieId = this.modelo?.id ?? null;
    ref.componentInstance.pieNombre = this.modelo?.nombre ?? '';
    ref.result.then((hubo: boolean) => { if (hubo) { this.cargar(); } }, () => { /* cerrada */ });
  }

  /**
   * Quién tocó qué.
   *
   * EL PIE SON CUATRO TABLAS, así que hay que decirle al modal de qué fila se
   * quiere la historia: del pie, de una columna, de un elemento o de un icono.
   */
  verAuditoria(tabla: 'pie' | 'pie_columnas' | 'pie_elementos' | 'pie_iconos',
               id: number): void {
    if (this._seguridadService.isexpired()) { return; }

    const ref = this.modal.open(AuditoriaModalComponent,
      { size: 'xl', backdrop: 'static', centered: true, scrollable: true });
    // El modal sólo pide la tabla y el id: el título lo arma él solo
    ref.componentInstance.tablaNombre = tabla;
    ref.componentInstance.registroId = id;
  }

  /** El estado de algo, con sus palabras. */
  textoEstado(estado: EstadoPie): string {
    switch (estado) {
      case 'oculto':     return 'Oculto';
      case 'programado': return 'Programado';
      case 'terminado':  return 'Terminado';
      default:           return 'Se ve';
    }
  }
}
