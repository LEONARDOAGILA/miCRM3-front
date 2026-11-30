import {
  Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, inject, ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, firstValueFrom } from 'rxjs';
import {
  CellClickedEvent, GridApi, GridReadyEvent, IRowNode, RowDragEndEvent, RowDragMoveEvent,
} from 'ag-grid-community';
import { AgGridModule, ICellRendererAngularComp } from 'ag-grid-angular';
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';

///   SERVICIOS    ///
import { SeguridadService } from '../../../../seguridad/services/seguridad.service';
import { DecoracionService } from '../../../services/decoracion.service';
import { AppPrintPdfService } from '../../../../../service/app-printPdf.service';
import { AppExportExcelService } from '../../../../../service/app-exportExcel.service';
import { AppExportCsvService } from '../../../../../service/app-exportCsv.service';
import { AppAgGridService } from '../../../../../service/app-agGrid.service';
import { LoadingService } from '../../../../../service/loading.service';
import {
  AppDescargaService, PeticionDescarga, AccionDescarga,
} from '../../../../../service/app-descarga.service';

///   MODELOS    ///
import {
  CLASES_VIGENCIA, DecoracionModel, ICONOS_EFECTO, NOMBRES_EFECTO, TEXTOS_VIGENCIA,
  comoApareceDecoracion, dondeSaleDecoracion, rangoDecoracion,
} from '../../../interfaces/decoracionModel';
import { AccesoModel } from '../../../../seguridad/interfaces/accesoModel';

///   COMPONENTES    ///
import { SaveDecoracionComponent } from '../saveDecoracion/saveDecoracion.component';
import { PapeleraDecoracionesComponent } from '../papeleraDecoraciones/papeleraDecoraciones.component';
import { AuditoriaModalComponent } from '../../../../../components/auditoria-modal/auditoria-modal.component';
import { CampoBusquedaPaginacionComponent } from '../../../../../components/campos/campoBusquedaPaginacion/campoBusquedaPaginacion.component';
import { MenuContextualComponent, OpcionContextual } from '../../../../../components/menuContextual/menuContextual.component';
import { PanelComponent } from '../../../../../components/panel/panel.component';
import { ActionButtonsComponent } from '../../../../../components/botones/action-buttons/action-buttons.component';
import { FilasEstirablesDirective } from '../../../../../core/directives/filasEstirables.directive';

/**
 * Listado de las DECORACIONES DE TEMPORADA de la tienda (ecommerce.decoraciones).
 *
 * Nieve en diciembre, corazones en febrero, calabazas en octubre: una capa de
 * partículas que cae encima de la página en ciertas fechas. Se trajo del
 * proyecto de la oficina (crm) el 29/11/2026.
 *
 * Mismo esquema que las páginas informativas, de donde se copió esta pantalla:
 * rejilla ag-Grid, barra con buscador / nueva / papelera / auditoría, columna
 * ACCIONES plegable, menú del botón derecho y las tres exportaciones. El
 * renderer de ACCIONES (ButtonAccionDecoracion, al final del fichero) sólo
 * delega.
 *
 * LO QUE HAY QUE ENTENDER DE ESTA PANTALLA:
 *
 *  · SÓLO SE DIBUJA UNA EN LA TIENDA, aunque haya varias a las que les toquen
 *    las fechas. Gana la que NO se repite cada año y, entre iguales, la de
 *    orden más bajo. Lo decide la base y llega resuelto en `es_la_de_hoy`: la
 *    columna «Estado» marca con un punto verde la que está saliendo AHORA.
 *
 *  · POR ESO EL ORDEN IMPORTA DE VERDAD, y no es sólo estética como en otras
 *    listas: arrastrar una fila puede cambiar lo que ve el cliente. El
 *    servidor tira la caché pública también al ordenar.
 *
 *  · «ESTADO» Y «LE TOCA HOY» SON DOS PREGUNTAS. Una decoración apagada a la
 *    que le tocan las fechas dice estado «Apagada» y además lleva la nota de
 *    que le tocaría: así se ve de un vistazo por qué no está saliendo.
 *
 *  · NO PAGINA EN SERVIDOR. Son unas pocas y no van a ser mil: vienen todas de
 *    una vez y la rejilla pagina, filtra y ordena en el navegador.
 *
 *  · SE ARRASTRA PARA ORDENAR, y no se puede arrastrar con la rejilla ordenada
 *    por una columna: lo que se ve entonces no es el orden guardado.
 *
 * NO HAY «ABRIR EN LA TIENDA» como en las páginas: una decoración no tiene
 * dirección propia, cae encima de las que ya hay. Para verla antes de
 * encenderla está la vista previa de la ficha, que usa el mismo motor de
 * dibujo que la tienda.
 */
@Component({
  selector: 'app-allDecoraciones',
  templateUrl: './allDecoraciones.component.html',
  styleUrls: ['./allDecoraciones.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule,
    AgGridModule,
    FilasEstirablesDirective,
    PanelComponent,
    CampoBusquedaPaginacionComponent,
    MenuContextualComponent,
  ],
})
export class AllDecoracionesComponent implements OnInit, OnDestroy {

  // ---------- Estado ----------
  /** Permisos del perfil sobre esta pantalla, del resolver de la ruta. */
  public accesoModel!: AccesoModel;
  /** TODAS las páginas: la rejilla se encarga de paginar y filtrar. */
  public decoraciones: DecoracionModel[] = [];
  /** Fila marcada en la rejilla; habilita el botón de auditoría. */
  public selectedRow: DecoracionModel | null = null;
  /** true mientras la columna ACCIONES está plegada. */
  public accionesPlegadas = false;

  public titulo = 'Decoraciones';
  public isLoading$;

  // ---------- Paginación (la hace la rejilla) ----------
  public paginaActual = 1;
  public totalRegistros = 0;
  public registrosPorPagina = 10;
  public ultimaPagina = 1;

  // ---------- ag-Grid ----------
  public gridApi!: GridApi;
  public columnDefs: any[] = [];

  public searchTerm = '';
  private filtrosColumna: any = {};
  private limpiando = false;

  private touchStartTime = 0;
  private touchStartX = 0;
  private touchStartY = 0;

  private readonly unsubscribe$ = new Subject<void>();
  private timeoutIds = new Set<any>();
  private resizeTimeoutId: any;

  @ViewChild(CampoBusquedaPaginacionComponent) campoBusquedaPaginacion!: CampoBusquedaPaginacionComponent;
  @ViewChild('menuCtx') menuCtx!: MenuContextualComponent;

  private readonly _decoracionService = inject(DecoracionService);
  private readonly _seguridadService = inject(SeguridadService);
  private readonly _appPrintPdfService = inject(AppPrintPdfService);
  private readonly _appExportExcelService = inject(AppExportExcelService);
  private readonly _appExportCsvService = inject(AppExportCsvService);
  private readonly _appDescargaService = inject(AppDescargaService);
  private readonly _loadingService = inject(LoadingService);
  private readonly _toastr = inject(ToastrService);
  public readonly _appAgGridService = inject(AppAgGridService);
  private readonly modal = inject(NgbModal);
  private readonly router = inject(Router);
  private readonly activeRoute = inject(ActivatedRoute);
  private readonly host = inject(ElementRef) as ElementRef<HTMLElement>;

  constructor() {
    this.isLoading$ = this._loadingService.isLoading$;
  }

  /** Referencias estables a los listeners de la cabecera ACCIONES. */
  private headerElement: Element | null = null;
  private readonly onHeaderClick: EventListener = () => this.toggleActionsColumn();
  private readonly onHeaderTouchStart: EventListener = (e) => this.handleTouchStart(e as TouchEvent);
  private readonly onHeaderTouchEnd: EventListener = (e) => this.handleTouchEnd(e as TouchEvent);

  @HostListener('window:resize')
  onResize(): void { this.ajustarTamanoGrid(); }

  // ================================================================
  // CICLO DE VIDA
  // ================================================================

  ngOnInit(): void {
    this.accesoModel = this.activeRoute.snapshot.data['access'];
    this.initializeGrid();
    this.cargar();
  }

  ngOnDestroy(): void {
    this.quitarListenersCabecera();
    this.timeoutIds.forEach(id => clearTimeout(id));
    this.timeoutIds.clear();
    if (this.resizeTimeoutId) { clearTimeout(this.resizeTimeoutId); }
    this.unsubscribe$.next();
    this.unsubscribe$.complete();
  }

  /** setTimeout que se da de baja solo al dispararse. */
  private programar(fn: () => void, ms: number): void {
    const id = setTimeout(() => { this.timeoutIds.delete(id); fn(); }, ms);
    this.timeoutIds.add(id);
  }

  fun_home(): void { this.router.navigate(['/ecommerce/home']); }

  // ================================================================
  // PERMISOS
  // ================================================================

  get puedeCrear(): boolean { return this.accesoModel?.crear === true; }
  get puedeEditar(): boolean { return this.accesoModel?.editar === true; }
  get puedeEliminar(): boolean { return this.accesoModel?.eliminar === true; }

  // ================================================================
  // LA REJILLA
  // ================================================================

  get cuantasColumnasFiltradas(): number {
    return Object.keys(this.filtrosColumna || {}).length;
  }

  get hayFiltro(): boolean {
    return !!this.searchTerm || this.cuantasColumnasFiltradas > 0;
  }

  private initializeGrid(): void {
    this.columnDefs = [
      {
        headerName: 'Id',
        field: 'id',
        cellStyle: { textAlign: 'center' },
        minWidth: 70,
        maxWidth: 70,
        filter: 'agNumberColumnFilter',
      },
      {
        // Segunda columna y PULSABLE: apagar una decoración era abrir la ficha
        // entera, bajar la palanca y guardar. Ahora se pulsa aquí.
        headerName: 'Activa',
        field: 'activo',
        cellStyle: { textAlign: 'center' },
        minWidth: 80,
        maxWidth: 80,
        sortable: false,
        filter: false,
        cellRenderer: (params: any) => this.casillaActivo(params),
      },
      {
        // CON EL TIRADOR DE ARRASTRE, y aquí el orden no es estética: si dos
        // decoraciones tocan el mismo día, gana la de orden más bajo.
        headerName: 'Nombre',
        field: 'nombre',
        cellStyle: { textAlign: 'left', fontWeight: '600' },
        minWidth: 200,
        maxWidth: 380,
        rowDrag: () => this.puedeEditar,
        filter: 'agTextColumnFilter',
      },
      {
        // Con su dibujo: «serpentinas» en texto no dice nada.
        headerName: 'Efecto',
        field: 'efecto',
        cellStyle: { textAlign: 'left' },
        minWidth: 150,
        maxWidth: 190,
        filter: 'agTextColumnFilter',
        cellRenderer: (params: any) => {
          const id = String(params.value ?? '');
          const icono = ICONOS_EFECTO[id] || 'fa-star';
          const nombre = (this.nombreEfecto(id) || id).replace(/</g, '&lt;');
          return `<span><i class="fa ${icono} me-1 text-secondary"></i>${nombre}</span>`;
        },
      },
      {
        headerName: 'Intensidad',
        field: 'intensidad',
        cellStyle: { textAlign: 'center' },
        minWidth: 110,
        maxWidth: 130,
        filter: 'agTextColumnFilter',
      },
      {
        // «28/12 al 02/01 · cada año». El año no se enseña en las anuales
        // porque ahí no significa nada.
        headerName: 'Cuándo',
        field: 'desde',
        cellStyle: { textAlign: 'left' },
        minWidth: 190,
        maxWidth: 240,
        filter: 'agTextColumnFilter',
        valueGetter: (p: any) => rangoDecoracion(p.data),
      },
      {
        headerName: 'Cómo aparece',
        field: 'segundos',
        cellStyle: { textAlign: 'left' },
        minWidth: 150,
        maxWidth: 190,
        filter: false,
        valueGetter: (p: any) => comoApareceDecoracion(p.data?.segundos),
      },
      {
        headerName: 'Dónde sale',
        field: 'alcance',
        cellStyle: { textAlign: 'left' },
        minWidth: 130,
        maxWidth: 160,
        filter: 'agTextColumnFilter',
        valueGetter: (p: any) => dondeSaleDecoracion(p.data?.alcance),
      },
      {
        // ESTADO Y «LE TOCA HOY» SON DOS PREGUNTAS: una apagada a la que le
        // tocan las fechas dice «Apagada» y además avisa de que le tocaría.
        // Y la que de verdad está saliendo ahora lleva un punto verde, porque
        // sólo se dibuja una aunque varias estén «en fecha».
        headerName: 'Estado',
        field: 'vigencia',
        cellStyle: { textAlign: 'center' },
        minWidth: 150,
        maxWidth: 190,
        filter: 'agTextColumnFilter',
        cellRenderer: (params: any) => {
          const v = String(params.value ?? '');
          const clase = CLASES_VIGENCIA[v] || 'bg-secondary';
          const texto = TEXTOS_VIGENCIA[v] || v;
          const punto = params.data?.es_la_de_hoy
            ? '<i class="fa fa-circle text-success ms-1" title="Es la que está saliendo ahora"></i>'
            : '';
          const nota = (v === 'apagada' && params.data?.toca_hoy)
            ? '<i class="fa fa-triangle-exclamation text-warning ms-1" title="Le tocan las fechas, pero está apagada"></i>'
            : '';
          return `<span class="badge ${clase}">${texto}</span>${punto}${nota}`;
        },
      },
      {
        headerName: 'Orden',
        field: 'orden',
        cellStyle: { textAlign: 'center' },
        minWidth: 80,
        maxWidth: 90,
        filter: false,
      },
      {
        headerName: 'Creado',
        field: 'created_at',
        cellStyle: { textAlign: 'center' },
        minWidth: 150,
        maxWidth: 180,
        filter: 'agTextColumnFilter',
      },
      {
        headerName: 'Actualizado',
        field: 'updated_at',
        cellStyle: { textAlign: 'center' },
        minWidth: 150,
        maxWidth: 180,
        filter: 'agTextColumnFilter',
      },
      {
        headerName: 'Creado por',
        field: 'created_by',
        cellStyle: { textAlign: 'left' },
        minWidth: 130,
        maxWidth: 200,
        sortable: false,
        filter: 'agTextColumnFilter',
      },
      {
        headerName: 'Actualizado por',
        field: 'updated_by',
        cellStyle: { textAlign: 'left' },
        minWidth: 130,
        maxWidth: 200,
        sortable: false,
        filter: 'agTextColumnFilter',
      },
      {
        headerName: 'ACCIONES',
        field: 'actions',
        cellStyle: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
        cellRenderer: ButtonAccionDecoracion,
        pinned: 'right',
        minWidth: AllDecoracionesComponent.ANCHO_ACCIONES_ABIERTA,
        maxWidth: AllDecoracionesComponent.ANCHO_ACCIONES_ABIERTA,
        suppressHeaderMenuButton: true,
        sortable: false,
        filter: false,
        resizable: false,
        headerComponentParams: {
          template: `
            <div style="display: flex; align-items: center; justify-content: center; gap: 5px;" title="Ocultar los botones de acción">
              <span>ACCIONES</span>
              <i class="fas fa-arrow-right"></i>
            </div>
          `,
        },
      },
    ];
  }

  onGridReady(params: GridReadyEvent): void {
    this.gridApi = params.api;
    this.gridApi.setGridOption('rowData', this.decoraciones);
    this.programar(() => this.montarListenersCabecera(), 500);
    this._appAgGridService.ajustarTamanoGrid(this.gridApi);
    this.ajustarAlturaGrid();
    this.refrescarPaginacion();
  }

  private montarListenersCabecera(): void {
    this.quitarListenersCabecera();
    this.headerElement = this.host.nativeElement.querySelector('.ag-header-cell[col-id="actions"]');
    if (!this.headerElement) { return; }
    this.headerElement.addEventListener('click', this.onHeaderClick);
    this.headerElement.addEventListener('touchstart', this.onHeaderTouchStart, { passive: true });
    this.headerElement.addEventListener('touchend', this.onHeaderTouchEnd);
  }

  private quitarListenersCabecera(): void {
    if (!this.headerElement) { return; }
    this.headerElement.removeEventListener('click', this.onHeaderClick);
    this.headerElement.removeEventListener('touchstart', this.onHeaderTouchStart);
    this.headerElement.removeEventListener('touchend', this.onHeaderTouchEnd);
    this.headerElement = null;
  }

  handleTouchStart(e: TouchEvent): void {
    this.touchStartTime = Date.now();
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
  }

  handleTouchEnd(e: TouchEvent): void {
    const duracion = Date.now() - this.touchStartTime;
    const distX = Math.abs(e.changedTouches[0].clientX - this.touchStartX);
    const distY = Math.abs(e.changedTouches[0].clientY - this.touchStartY);
    if (duracion < 300 && distX < 10 && distY < 10) {
      this.toggleActionsColumn();
      e.preventDefault();
    }
  }

  private static readonly ANCHO_ACCIONES_ABIERTA = 110;
  private static readonly ANCHO_ACCIONES_PLEGADA = 50;

  /** Pliega o despliega la columna ACCIONES (pulsando su cabecera). */
  toggleActionsColumn(): void {
    const columnDefs = this.gridApi.getColumnDefs() as any[];
    const actionsCol = columnDefs.find(col => col.field === 'actions');
    if (!actionsCol) { return; }

    const estabaPlegada = actionsCol.minWidth === AllDecoracionesComponent.ANCHO_ACCIONES_PLEGADA;
    this.accionesPlegadas = !estabaPlegada;

    const ancho = estabaPlegada
      ? AllDecoracionesComponent.ANCHO_ACCIONES_ABIERTA
      : AllDecoracionesComponent.ANCHO_ACCIONES_PLEGADA;
    actionsCol.minWidth = ancho;
    actionsCol.maxWidth = ancho;
    actionsCol.cellStyle = { display: 'flex', justifyContent: 'center', alignItems: 'center' };
    actionsCol.headerComponentParams = {
      template: estabaPlegada
        ? `<div style="display: flex; align-items: center; justify-content: center; gap: 5px;" title="Ocultar los botones de acción">
            <span>ACCIONES</span>
            <i class="fas fa-arrow-right"></i>
          </div>`
        : `<div style="display: flex; align-items: center; justify-content: center;" title="Mostrar los botones de acción">
            <i class="fas fa-bars"></i>
          </div>`,
    };

    this.gridApi.setGridOption('columnDefs', columnDefs);
    this.gridApi.sizeColumnsToFit();
    this.programar(() => {
      this.gridApi.sizeColumnsToFit();
      this.montarListenersCabecera();
    }, 100);
  }

  ajustarTamanoGrid(): void {
    if (!this.gridApi) { return; }
    if (this.resizeTimeoutId) { clearTimeout(this.resizeTimeoutId); }
    this.resizeTimeoutId = setTimeout(() => {
      this._appAgGridService.ajustarTamanoGrid(this.gridApi);
      this.ajustarAlturaGrid();
    }, 100);
  }

  /** La rejilla llega hasta el final de la ventana, menos la paginación. */
  ajustarAlturaGrid(): void {
    const grid = this.host.nativeElement.querySelector('.ag-theme-alpine') as HTMLElement | null;
    if (!grid || !this.gridApi) { return; }
    const MARGEN_INFERIOR = 60;
    const alto = window.innerHeight - grid.getBoundingClientRect().top - MARGEN_INFERIOR;
    grid.style.height = `${alto}px`;
    this.gridApi.sizeColumnsToFit();
  }

  /** ↑ / ↓ seleccionan la fila como un clic. */
  navegarConTeclado = this._appAgGridService.navegacionConFlechas(
    (fila: any) => this.selectedRow = fila);

  public rowClassRules = this._appAgGridService.reglasFilaInactiva('activo');

  // ================================================================
  // LA CASILLA DE «ACTIVO»
  // ================================================================

  private readonly activoEnVuelo = new Set<number>();

  /** Como se lee un efecto. Si no esta en el mapa, su id tal cual. */
  nombreEfecto(id: string): string {
    return NOMBRES_EFECTO[id] || id;
  }

  private casillaActivo(params: any): string {
    return this._appAgGridService.casillaActivo(params, {
      puede: this.puedeEditar,
      enVuelo: this.activoEnVuelo,
      que: 'decoración',
    });
  }

  /**
   * Activar o desactivar desde la casilla, sin abrir la ficha.
   *
   * Lo escribe una función del servidor que toca SÓLO esa columna. Guardar la
   * ficha entera para bajar una palanca revalidaría las fechas, y una
   * decoración guardada antes de que existiera alguna regla no se podría
   * apagar hasta arreglarle todo lo demás.
   */
  cambiarActivo(fila: DecoracionModel | null, nodo?: IRowNode | null): void {
    if (!fila || this._seguridadService.isexpired()) { return; }

    this._appAgGridService.alternarActivo({
      gridApi: this.gridApi,
      filas: this.decoraciones,
      fila, nodo,
      campo: 'activo',
      enVuelo: this.activoEnVuelo,
      puede: this.puedeEditar,
      que: 'decoración',
      llamar: (id: any, activo: boolean) => this._decoracionService.activarDecoracion(id, activo),
      nombre: (f: any) => f.nombre,
      hasta: this.unsubscribe$,
    });
  }

  onCellClicked(e: CellClickedEvent): void {
    this.selectedRow = e.data;

    const origen = e.event?.target as HTMLElement | null;
    if (origen?.closest('[data-accion="activo"]')) {
      this.cambiarActivo(e.data, e.node);
    }
  }

  // ================================================================
  // DATOS
  // ================================================================

  /** Todas de una vez: son unas pocas y no van a ser mil. */
  async cargar(): Promise<void> {
    try {
      this._loadingService.setLoading(true);

      const res: any = await firstValueFrom(this._decoracionService.allDecoraciones());
      if (res?.status !== 'success') {
        this._toastr.error(res?.message || 'No se pudo obtener el listado de páginas', 'Error');
        return;
      }

      this.decoraciones = res.data ?? [];
      this.totalRegistros = this.decoraciones.length;
      this.gridApi?.setGridOption('rowData', this.decoraciones);
      this.selectedRow = null;
      this.refrescarPaginacion();
      this.programar(() => this.ajustarAlturaGrid(), 0);

    } catch (error) {
      // El AuthInterceptor ya muestra el toast del error HTTP
      console.error('Error al cargar las decoraciones:', error);
    } finally {
      this._loadingService.setLoading(false);
    }
  }

  // ================================================================
  // EL ORDEN
  // ================================================================

  /**
   * Se soltó una fila: se coloca donde se soltó y el orden nuevo se guarda
   * entero.
   *
   * EL MOVIMIENTO LO HACEMOS NOSOTROS, no ag-Grid. El suyo —el «managed»— no
   * convive con la paginación y la deja sin tirador: lo dice él mismo por la
   * consola. Aquí se mueve el elemento en la lista y se vuelve a pintar, que
   * es lo que aquél haría.
   *
   * Se manda la lista COMPLETA y no sólo la que se movió, porque mover una
   * cambia la posición de todas las de debajo. El servidor las numera en el
   * orden en que llegan.
   *
   * NO SE PUEDE ARRASTRAR CON LA REJILLA ORDENADA POR UNA COLUMNA: lo que se
   * ve entonces no es el orden guardado, y soltar ahí guardaría un orden que
   * nadie pidió.
   */
  async alSoltarFila(evento: RowDragEndEvent): Promise<void> {
    this.finDelArrastre();
    if (!this.puedeEditar) { return; }

    const movida = evento.node?.data;
    const sobre  = evento.overNode?.data;
    if (!movida || !sobre || movida.id === sobre.id) { return; }

    const hayOrdenDeColumna = (this.gridApi.getColumnState() ?? []).some(c => !!c.sort);
    if (hayOrdenDeColumna) {
      this._toastr.info('Quite el orden de la columna para poder reordenar arrastrando', 'Orden');
      return;
    }

    const desde = this.decoraciones.findIndex(p => p.id === movida.id);
    const hasta = this.decoraciones.findIndex(p => p.id === sobre.id);
    if (desde < 0 || hasta < 0) { return; }

    const [fila] = this.decoraciones.splice(desde, 1);
    this.decoraciones.splice(hasta, 0, fila);
    this.gridApi.setGridOption('rowData', [...this.decoraciones]);

    const ids = this.decoraciones.map(p => p.id);
    if (!ids.length) { return; }

    try {
      await firstValueFrom(this._decoracionService.ordenarDecoraciones(ids));
      // Sin aviso de éxito: arrastrar y ver que se queda donde se soltó ya es
      // la confirmación, y un toast por movimiento es ruido.
      await this.cargar();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar el orden', 'Error',
                         { timeOut: 15000, closeButton: true });
      await this.cargar();
    }
  }

  // ---------- DÓNDE VA A CAER ----------
  // Las mismas marcas que «Menús»: una línea azul en el borde de la fila sobre
  // la que se está pasando. Allí hay además un resaltado para «dentro de», que
  // aquí no tiene sentido: una página no cuelga de otra, la lista es plana.
  //
  // LA LÍNEA VA DEL LADO AL QUE DE VERDAD CAE. Soltar sobre una fila es
  // ocupar su sitio, así que bajando se queda DEBAJO de ella y subiendo
  // ENCIMA. Se saca de las posiciones y no de dónde esté el cursor dentro de
  // la fila: así la línea no promete una cosa y el guardado hace otra.

  /** Las filas marcadas ahora mismo (son varias: la rejilla fija ACCIONES a la derecha). */
  private filasDestino: HTMLElement[] = [];

  /**
   * Hay una fila en el aire.
   *
   * MIENTRAS DURE NO SE SELECCIONA TEXTO. Esta rejilla deja seleccionar el
   * texto de las celdas (`enableCellTextSelection`), y arrastrar es también
   * apretar y mover: sin esto, al llevarse una fila se iba pintando de azul
   * media lista. En «Menús» no pasa porque allí esa opción no está puesta.
   */
  public arrastrando = false;

  alEntrarArrastre(): void {
    this.arrastrando = true;
    // Lo que se haya alcanzado a seleccionar antes de que entrara la clase
    window.getSelection()?.removeAllRanges();
  }

  alMoverFila(evento: RowDragMoveEvent): void {
    this.quitarFilaDestino();
    if (!this.puedeEditar) { return; }

    const movida = evento.node?.data;
    const sobre  = evento.overNode?.data;
    if (!movida || !sobre || movida.id === sobre.id) { return; }

    // Con la rejilla ordenada por una columna no se reordena: tampoco se
    // marca nada, que sería prometer un movimiento que no va a pasar
    if ((this.gridApi.getColumnState() ?? []).some(c => !!c.sort)) { return; }

    const desde = this.decoraciones.findIndex(p => p.id === movida.id);
    const hasta = this.decoraciones.findIndex(p => p.id === sobre.id);
    if (desde < 0 || hasta < 0) { return; }

    const indice = evento.overIndex;
    if (indice == null || indice < 0) { return; }

    const clase = hasta > desde ? 'fila-insertar-despues' : 'fila-insertar-antes';
    // Todas las partes de la fila: el centro y lo que esté fijado a los lados
    this.filasDestino = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>(`.ag-row[row-index="${indice}"]`));
    this.filasDestino.forEach(fila => fila.classList.add(clase));
  }

  /** Salió de la rejilla sin soltar. */
  alSalirDeLaRejilla(): void {
    this.finDelArrastre();
  }

  private quitarFilaDestino(): void {
    this.filasDestino.forEach(fila =>
      fila.classList.remove('fila-insertar-antes', 'fila-insertar-despues'));
    this.filasDestino = [];
  }

  /** Se acabó el arrastre, con o sin soltar: vuelve a poder seleccionarse texto. */
  private finDelArrastre(): void {
    this.arrastrando = false;
    this.quitarFilaDestino();
  }

  // ================================================================
  // BUSCADOR Y FILTROS
  // ================================================================

  onFilterTextBoxChanged(valor: string): void {
    this.searchTerm = valor ?? '';
    this.gridApi?.setGridOption('quickFilterText', this.searchTerm);
    this.refrescarPaginacion();
  }

  onFiltroColumna(): void {
    if (this.limpiando) { return; }
    this.filtrosColumna = this.gridApi?.getFilterModel() ?? {};
    this.refrescarPaginacion();
  }

  clearAllFilters(): void {
    if (!this.hayFiltro) { return; }

    const habiaColumnas = this.cuantasColumnasFiltradas > 0;

    this.limpiando = true;
    this.campoBusquedaPaginacion?.reset();
    this.searchTerm = '';
    this.filtrosColumna = {};
    this.gridApi?.setGridOption('quickFilterText', '');
    if (habiaColumnas) { this.gridApi?.setFilterModel(null); }

    this.programar(() => { this.limpiando = false; this.refrescarPaginacion(); }, 0);
  }

  // ================================================================
  // PAGINACIÓN (la hace la rejilla, los botones son los de la casa)
  // ================================================================

  /** Lo que dicen los botones de abajo, leído de la rejilla. */
  private refrescarPaginacion(): void {
    if (!this.gridApi) { return; }
    this.paginaActual  = this.gridApi.paginationGetCurrentPage() + 1;
    this.ultimaPagina  = Math.max(1, this.gridApi.paginationGetTotalPages());
    this.totalRegistros = this.gridApi.paginationGetRowCount();
  }

  onPaginationChanged(): void { this.refrescarPaginacion(); }

  get desde(): number {
    return this.totalRegistros === 0 ? 0 : (this.paginaActual - 1) * this.registrosPorPagina + 1;
  }

  get hasta(): number {
    return Math.min(this.paginaActual * this.registrosPorPagina, this.totalRegistros);
  }

  firstPage(): void { this.gridApi?.paginationGoToFirstPage(); }
  prevPage(): void { this.gridApi?.paginationGoToPreviousPage(); }
  nextPage(): void { this.gridApi?.paginationGoToNextPage(); }
  ultimaPagina2(): void { this.gridApi?.paginationGoToLastPage(); }

  // ================================================================
  // IMPRESIÓN Y EXPORTACIÓN
  // ================================================================

  private readonly CABECERAS_REPORTE =
    ['ID', 'Nombre', 'Efecto', 'Cuándo', 'Cómo aparece', 'Dónde sale', 'Orden', 'Estado'];

  private filasReporte(filas: any[]): any[][] {
    return (filas ?? []).map(d => [
      d.id,
      d.nombre,
      this.nombreEfecto(d.efecto) || d.efecto,
      rangoDecoracion(d),
      comoApareceDecoracion(d.segundos),
      dondeSaleDecoracion(d.alcance),
      d.orden,
      // Lo mismo que la columna «Estado», en texto: el punto verde de «sale
      // ahora» no se puede imprimir, así que se dice con palabras.
      (TEXTOS_VIGENCIA[d.vigencia] || d.vigencia) + (d.es_la_de_hoy ? ' (sale ahora)' : ''),
    ]);
  }

  private peticionDescarga(accion: AccionDescarga): PeticionDescarga<any> {
    return {
      accion,
      nombrePlural: 'páginas',
      tituloBase: 'Listado de Decoraciones',
      gridApi: this.gridApi,
      filasDePagina: this.decoraciones,
      total: this.totalRegistros,
      pagina: this.paginaActual,
      ultimaPagina: this.ultimaPagina,
      busqueda: this.searchTerm,
      filtrosColumna: this.filtrosColumna,
      columnDefs: this.columnDefs,
      // Ya están todas aquí: no hay segunda llamada que hacer
      traerTodo: async () => this.decoraciones,
    };
  }

  async printPdf(): Promise<void> {
    const salida = await this._appDescargaService.preparar(this.peticionDescarga('imprimir'));
    if (!salida) { return; }
    this._appPrintPdfService.generarReporte({
      tamanoPapel: 'A4',
      orientacion: 'p',
      title: 'Reporte de Decoraciones',
      titleTable: salida.titulo,
      headers: this.CABECERAS_REPORTE,
      data: this.filasReporte(salida.filas),
      piePagina: 'Pie de página - Mi Empresa en Desarrollo S.A....',
    });
  }

  async exportExcel(): Promise<void> {
    const salida = await this._appDescargaService.preparar(this.peticionDescarga('excel'));
    if (!salida) { return; }
    this._appExportExcelService.generarReporteExcel({
      tamanoPapel: 'A4',
      orientacion: 'p',
      title: 'Reporte de Decoraciones',
      titleTable: salida.titulo,
      headers: this.CABECERAS_REPORTE,
      data: this.filasReporte(salida.filas),
      piePagina: 'Pie de página - Mi Empresa en Desarrollo S.A....',
    });
  }

  async exportCsv(): Promise<void> {
    const salida = await this._appDescargaService.preparar(this.peticionDescarga('csv'));
    if (!salida) { return; }
    this._appExportCsvService.generarReporteCSV({
      headers: this.CABECERAS_REPORTE,
      data: this.filasReporte(salida.filas),
    });
  }

  // ================================================================
  // ACCIONES (modales)
  // ================================================================

  private abrirModal(registro: any, accion: 'add' | 'edit' | 'view'): NgbModalRef {
    const ref = this.modal.open(SaveDecoracionComponent, {
      centered: true,
      size: 'xl',
      backdrop: 'static',
      keyboard: accion === 'view',
    });
    ref.componentInstance.registro_selected = registro;
    ref.componentInstance.accion = accion;
    return ref;
  }

  addDecoracion(): void {
    if (this._seguridadService.isexpired() || !this.puedeCrear) { return; }
    this.abrirModal({}, 'add').result.then(() => this.cargar(), () => { /* se cerró sin guardar */ });
  }

  editDecoracion(registro: any): void {
    if (this._seguridadService.isexpired()) { return; }
    this.abrirModal(registro, this.puedeEditar ? 'edit' : 'view')
        .result.then(() => this.cargar(), () => { /* se cerró sin guardar */ });
  }

  viewDecoracion(registro: any): void {
    if (this._seguridadService.isexpired()) { return; }
    this.abrirModal(registro, 'view').result.then(() => { }, () => { });
  }

  async borrarDecoracion(registro: any): Promise<void> {
    if (this._seguridadService.isexpired() || !this.puedeEliminar) { return; }

    if (!confirm(`¿Enviar «${registro.nombre}» a la papelera?\n\n`
                 + 'Dejará de verse en la tienda. Se puede restaurar desde la papelera.')) {
      return;
    }

    try {
      this._loadingService.setLoading(true);
      const res: any = await firstValueFrom(this._decoracionService.deleteDecoracion(registro.id));
      this._toastr.success(res?.message ?? 'Enviada a la papelera', 'Listo');
      await this.cargar();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo eliminar la decoración', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this._loadingService.setLoading(false);
    }
  }

  abrirPapelera(): void {
    if (this._seguridadService.isexpired()) { return; }

    const ref = this.modal.open(PapeleraDecoracionesComponent, {
      size: 'lg', backdrop: 'static', centered: true,
    });
    ref.componentInstance.puedeVaciar = this.accesoModel?.vaciar === true;

    // Sólo se recarga si de verdad se restauró o se vació algo
    ref.result.then((hubo: boolean) => { if (hubo) { this.cargar(); } }, () => { /* cerrada */ });
  }

  /** Historial de auditoría de la fila marcada (tabla decoraciones). */
  auditoria(): void {
    if (!this.selectedRow || this._seguridadService.isexpired()) { return; }
    const ref = this.modal.open(AuditoriaModalComponent, {
      centered: true, size: 'xl', backdrop: 'static', keyboard: true,
    });
    ref.componentInstance.tablaNombre = 'decoraciones';
    ref.componentInstance.registroId = this.selectedRow.id;
  }

  // ================================================================
  // MENÚ DEL BOTÓN DERECHO
  // ================================================================

  public opcionesContextuales: OpcionContextual[] = [];
  private filaContextual: any = null;

  onContextMenuGrilla(e: MouseEvent): void {
    const celda = (e.target as HTMLElement)?.closest('.ag-row');
    if (!celda) { return; }

    const id = celda.getAttribute('row-id');
    const fila = this.decoraciones.find(p => String(p.id) === String(id));
    if (!fila) { return; }

    this.selectedRow = fila;
    this.filaContextual = fila;
    this.opcionesContextuales = this.opcionesPara(fila);
    this.menuCtx?.abrir(e);
  }

  /** Qué se puede hacer con esta decoración, según el perfil. */
  private opcionesPara(fila: any): OpcionContextual[] {
    const puedeVer     = this.accesoModel?.ver     === true;
    const puedeAuditar = this.accesoModel?.auditar === true;

    return [
      { id: 'ver',    texto: 'Ver',       icono: 'fa-eye', visible: puedeVer },
      { id: 'editar', texto: 'Modificar', icono: 'fa-pen', visible: this.puedeEditar },
      {
        id: 'activo', texto: fila?.activo ? 'Apagar' : 'Encender',
        icono: fila?.activo ? 'fa-toggle-off' : 'fa-toggle-on',
        separadorAntes: true, visible: this.puedeEditar,
        ayuda: fila?.activo ? 'Dejar de salir, sin borrarla' : 'Que vuelva a salir cuando le toque',
      },
      {
        id: 'auditoria', texto: 'Auditoría', icono: 'fa-user-secret',
        separadorAntes: true, visible: puedeAuditar,
      },
      {
        id: 'eliminar', texto: 'Enviar a la papelera', icono: 'fa-trash-can',
        visible: this.puedeEliminar,
      },
    ];
  }

  alElegirContextual(id: string): void {
    const fila = this.filaContextual;
    if (!fila) { return; }
    switch (id) {
      case 'ver':       this.viewDecoracion(fila); break;
      case 'editar':    this.editDecoracion(fila); break;
      case 'activo':    this.cambiarActivo(fila); break;
      case 'auditoria': this.auditoria(); break;
      case 'eliminar':  this.borrarDecoracion(fila); break;
    }
  }
}

// ============================================================
// EL RENDERER DE LA COLUMNA ACCIONES
// ============================================================
// Sólo delega en el componente de la pantalla: aquí no hay lógica, y así los
// botones son los mismos que en las demás rejillas de la casa.
@Component({
  selector: 'app-button-accion-decoracion',
  standalone: true,
  imports: [ActionButtonsComponent],
  template: `
    @if (parent.accionesPlegadas) {
      <button type="button"
              class="btn btn-sm btn-outline-primary acciones-desplegar"
              title="Mostrar los botones de acción"
              aria-label="Mostrar los botones de acción"
              (click)="parent.toggleActionsColumn()">
        <i class="fas fa-bars"></i>
      </button>
    } @else {
      <app-action-buttons
        [accesoModel]="parent.accesoModel"
        [buttonView]="true"
        [buttonEdit]="true"
        [buttonDelete]="true"
        (view)="parent.viewDecoracion(params.data)"
        (edit)="parent.editDecoracion(params.data)"
        (delete)="parent.borrarDecoracion(params.data)">
      </app-action-buttons>
    }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .acciones-desplegar {
      width: 28px;
      height: 24px;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: .25rem;
    }
  `],
})
export class ButtonAccionDecoracion implements ICellRendererAngularComp {
  public params: any;

  constructor(public parent: AllDecoracionesComponent) { }

  agInit(params: any): void { this.params = params; }

  refresh(params: any): boolean { this.params = params; return true; }
}
