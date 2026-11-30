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
import { VentanaEmergenteService } from '../../../services/ventanaEmergente.service';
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
  CLASES_VIGENCIA_VENTANA, ICONOS_PRESENTACION, ICONOS_TIPO_VENTANA, NOMBRES_PRESENTACION,
  NOMBRES_TIPO_VENTANA, TEXTOS_VIGENCIA_VENTANA, VentanaEmergenteModel,
  comoApareceVentana, dondeSaleVentana, ficheroDeVentana, rangoVentana,
} from '../../../interfaces/ventanaEmergenteModel';
import { AccesoModel } from '../../../../seguridad/interfaces/accesoModel';

///   COMPONENTES    ///
import { SaveVentanaEmergenteComponent } from '../saveVentanaEmergente/saveVentanaEmergente.component';
import { PapeleraVentanasEmergentesComponent } from '../papeleraVentanasEmergentes/papeleraVentanasEmergentes.component';
import { AuditoriaModalComponent } from '../../../../../components/auditoria-modal/auditoria-modal.component';
import { CampoBusquedaPaginacionComponent } from '../../../../../components/campos/campoBusquedaPaginacion/campoBusquedaPaginacion.component';
import { MenuContextualComponent, OpcionContextual } from '../../../../../components/menuContextual/menuContextual.component';
import { PanelComponent } from '../../../../../components/panel/panel.component';
import { ActionButtonsComponent } from '../../../../../components/botones/action-buttons/action-buttons.component';
import { FilasEstirablesDirective } from '../../../../../core/directives/filasEstirables.directive';

/**
 * Listado de las VENTANAS EMERGENTES de la tienda (ecommerce.ventanas_emergentes).
 *
 * La publicidad que salta al entrar. Se trajo de «Publicidad de inicio» del
 * proyecto de la oficina (crm) el 29/11/2026, con tres cosas que allá no se
 * pueden hacer: VÍDEOS además de imágenes, VARIAS una detrás de otra en el
 * orden de esta lista, y cada una eligiendo entre ventana centrada y toda la
 * pantalla.
 *
 * Mismo esquema que las decoraciones, de donde se copió esta pantalla: rejilla
 * ag-Grid, barra con buscador / nueva / papelera / auditoría, columna ACCIONES
 * plegable, menú del botón derecho y las tres exportaciones. El renderer de
 * ACCIONES (ButtonAccionVentana, al final del fichero) sólo delega.
 *
 * LO QUE HAY QUE ENTENDER DE ESTA PANTALLA:
 *
 *  · SALEN VARIAS, EN EL ORDEN DE ESTA LISTA, una detrás de otra: el cliente
 *    cierra la primera y aparece la segunda. En la oficina sale UNA, y por eso
 *    allá dos activas no pueden cruzar fechas; aquí cruzarse es lo normal.
 *
 *  · POR ESO EL ORDEN NO ES ESTÉTICA: arrastrar una fila cambia el orden en que
 *    el cliente las ve. El servidor tira la caché pública también al ordenar.
 *
 *  · LA COLUMNA «EN LA TIENDA» MARCA LAS QUE ESTÁN SALIENDO AHORA, con un punto
 *    verde, y eso NO se puede deducir del estado: una «Respaldo» sale sólo los
 *    días en que ninguna campaña está en fecha, así que la respuesta la da el
 *    servidor en `sale_hoy`.
 *
 *  · «ESTADO» Y «LE TOCA HOY» SON DOS PREGUNTAS. Una ventana apagada a la que
 *    le tocan las fechas dice estado «Apagada» y además lleva la nota de que le
 *    tocaría: así se ve de un vistazo por qué no está saliendo.
 *
 *  · NO PAGINA EN SERVIDOR. Son unas pocas y no van a ser mil: vienen todas de
 *    una vez y la rejilla pagina, filtra y ordena en el navegador.
 *
 *  · SE ARRASTRA PARA ORDENAR, y no se puede arrastrar con la rejilla ordenada
 *    por una columna: lo que se ve entonces no es el orden guardado.
 *
 * NO HAY «ABRIR EN LA TIENDA»: una ventana no tiene dirección propia, salta
 * encima de la página. Para verla antes de encenderla está la vista previa de
 * la ficha, que la dibuja como la va a enseñar la tienda.
 */
@Component({
  selector: 'app-allVentanasEmergentes',
  templateUrl: './allVentanasEmergentes.component.html',
  styleUrls: ['./allVentanasEmergentes.component.css'],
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
export class AllVentanasEmergentesComponent implements OnInit, OnDestroy {

  // ---------- Estado ----------
  /** Permisos del perfil sobre esta pantalla, del resolver de la ruta. */
  public accesoModel!: AccesoModel;
  /** TODAS las páginas: la rejilla se encarga de paginar y filtrar. */
  public ventanas: VentanaEmergenteModel[] = [];
  /** Fila marcada en la rejilla; habilita el botón de auditoría. */
  public selectedRow: VentanaEmergenteModel | null = null;
  /** true mientras la columna ACCIONES está plegada. */
  public accionesPlegadas = false;

  public titulo = 'Ventanas emergentes';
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

  private readonly _ventanaService = inject(VentanaEmergenteService);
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
        // Segunda columna y PULSABLE: apagar una ventana era abrir la ficha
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
        // CON EL TIRADOR DE ARRASTRE, y aquí el orden es lo que ve el cliente:
        // el orden en que se le van enseñando las ventanas, una tras otra.
        headerName: 'Nombre',
        field: 'nombre',
        cellStyle: { textAlign: 'left', fontWeight: '600' },
        minWidth: 200,
        maxWidth: 380,
        rowDrag: () => this.puedeEditar,
        filter: 'agTextColumnFilter',
      },
      {
        // LA MINIATURA. De un vídeo no se puede sacar una sin reproducirlo, así
        // que ahí va su icono: lo que importa en la lista es distinguir de un
        // vistazo cuál es cuál, y para verlo está la ficha.
        headerName: 'Vista',
        colId: 'vista',
        cellStyle: { textAlign: 'center' },
        minWidth: 80,
        maxWidth: 80,
        sortable: false,
        filter: false,
        cellRenderer: (params: any) => {
          const fila = params.data;
          const url = ficheroDeVentana(fila);
          if (fila?.tipo === 'video') {
            return `<span class="lista-foto--vacia" title="${this.escapar(url || 'Vídeo')}">`
                 + '<i class="fa fa-film"></i></span>';
          }
          return url
            ? `<img src="${this.escapar(url)}" alt="" class="lista-foto" loading="lazy">`
            : '<span class="lista-foto--vacia" title="Sin fichero"><i class="fa fa-ban"></i></span>';
        },
      },
      {
        headerName: 'Tipo',
        field: 'tipo',
        cellStyle: { textAlign: 'left' },
        minWidth: 110,
        maxWidth: 140,
        filter: 'agTextColumnFilter',
        cellRenderer: (params: any) => {
          const id = String(params.value ?? '');
          const icono = ICONOS_TIPO_VENTANA[id] || 'fa-file';
          const nombre = this.escapar(NOMBRES_TIPO_VENTANA[id] || id);
          return `<span><i class="fa ${icono} me-1 text-secondary"></i>${nombre}</span>`;
        },
      },
      {
        // Lo que pidió Leonardo y la oficina no tiene: cada una elige si se
        // enseña como una cajita centrada o a toda la pantalla.
        headerName: 'Cómo se enseña',
        field: 'presentacion',
        cellStyle: { textAlign: 'left' },
        minWidth: 160,
        maxWidth: 200,
        filter: 'agTextColumnFilter',
        cellRenderer: (params: any) => {
          const id = String(params.value ?? '');
          const icono = ICONOS_PRESENTACION[id] || 'fa-window-restore';
          const nombre = this.escapar(NOMBRES_PRESENTACION[id] || id);
          return `<span><i class="fa ${icono} me-1 text-secondary"></i>${nombre}</span>`;
        },
      },
      {
        // «01/12/2026 al 26/12/2026», o «Cuando ninguna está en fecha» si es
        // el respaldo (la predeterminada no lleva fechas).
        headerName: 'Cuándo',
        field: 'desde',
        cellStyle: { textAlign: 'left' },
        minWidth: 200,
        maxWidth: 250,
        filter: 'agTextColumnFilter',
        valueGetter: (p: any) => rangoVentana(p.data),
        cellRenderer: (params: any) => (params.data?.predeterminada
          ? `<i class="fa fa-star text-warning me-1" title="Es el respaldo"></i>${this.escapar(params.value)}`
          : this.escapar(params.value)),
      },
      {
        headerName: 'Cómo se cierra',
        field: 'segundos',
        cellStyle: { textAlign: 'left' },
        minWidth: 160,
        maxWidth: 200,
        filter: false,
        valueGetter: (p: any) => comoApareceVentana(p.data?.segundos),
      },
      {
        headerName: 'Dónde sale',
        field: 'alcance',
        cellStyle: { textAlign: 'left' },
        minWidth: 130,
        maxWidth: 160,
        filter: 'agTextColumnFilter',
        valueGetter: (p: any) => dondeSaleVentana(p.data?.alcance),
      },
      {
        // ESTADO Y «SALE AHORA» SON DOS PREGUNTAS, y aquí más que en ninguna
        // otra lista: una «Respaldo» no se está viendo mientras haya una
        // campaña en fecha, así que el punto verde no se puede deducir del
        // estado — lo dice el servidor en `sale_hoy`.
        //
        // Y una apagada a la que le tocan las fechas dice «Apagada» y además
        // avisa de que le tocaría: así se ve de un vistazo por qué no sale.
        headerName: 'Estado',
        field: 'vigencia',
        cellStyle: { textAlign: 'center' },
        minWidth: 150,
        maxWidth: 190,
        filter: 'agTextColumnFilter',
        cellRenderer: (params: any) => {
          const v = String(params.value ?? '');
          const clase = CLASES_VIGENCIA_VENTANA[v] || 'bg-secondary';
          const texto = this.escapar(TEXTOS_VIGENCIA_VENTANA[v] || v);
          const punto = params.data?.sale_hoy
            ? '<i class="fa fa-circle text-success ms-1" title="Está saliendo ahora en la tienda"></i>'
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
        cellRenderer: ButtonAccionVentana,
        pinned: 'right',
        minWidth: AllVentanasEmergentesComponent.ANCHO_ACCIONES_ABIERTA,
        maxWidth: AllVentanasEmergentesComponent.ANCHO_ACCIONES_ABIERTA,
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
    this.gridApi.setGridOption('rowData', this.ventanas);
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

    const estabaPlegada = actionsCol.minWidth === AllVentanasEmergentesComponent.ANCHO_ACCIONES_PLEGADA;
    this.accionesPlegadas = !estabaPlegada;

    const ancho = estabaPlegada
      ? AllVentanasEmergentesComponent.ANCHO_ACCIONES_ABIERTA
      : AllVentanasEmergentesComponent.ANCHO_ACCIONES_PLEGADA;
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

  /**
   * Lo que va a un atributo o a una celda de la rejilla.
   *
   * HACE FALTA porque estas celdas se dibujan con HTML a mano, fuera de
   * Angular: una dirección de fichero con una comilla cerraría el `src` y lo
   * que viniera detrás sería marcado. Los nombres los pone el servidor, pero el
   * escape no se pone «donde haga falta», se pone siempre.
   */
  private escapar(texto: any): string {
    return String(texto ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  private casillaActivo(params: any): string {
    return this._appAgGridService.casillaActivo(params, {
      puede: this.puedeEditar,
      enVuelo: this.activoEnVuelo,
      que: 'ventana',
    });
  }

  /**
   * Activar o desactivar desde la casilla, sin abrir la ficha.
   *
   * Lo escribe una función del servidor que toca SÓLO esa columna. Guardar la
   * ficha entera para bajar una palanca revalidaría todo, y una ventana
   * guardada antes de que existiera alguna regla no se podría apagar hasta
   * arreglarle lo demás.
   *
   * ENCENDER SÍ PUEDE FALLAR, y es a propósito: una ventana sin fechas y sin
   * ser el respaldo no saldría nunca, así que el servidor lo dice en vez de
   * encenderla para nada. La casilla vuelve a su sitio y sale el mensaje.
   */
  cambiarActivo(fila: VentanaEmergenteModel | null, nodo?: IRowNode | null): void {
    if (!fila || this._seguridadService.isexpired()) { return; }

    this._appAgGridService.alternarActivo({
      gridApi: this.gridApi,
      filas: this.ventanas,
      fila, nodo,
      campo: 'activo',
      enVuelo: this.activoEnVuelo,
      puede: this.puedeEditar,
      que: 'ventana',
      llamar: (id: any, activo: boolean) => this._ventanaService.activarVentana(id, activo),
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

      const res: any = await firstValueFrom(this._ventanaService.allVentanas());
      if (res?.status !== 'success') {
        this._toastr.error(res?.message || 'No se pudo obtener el listado de ventanas emergentes', 'Error');
        return;
      }

      this.ventanas = res.data ?? [];
      this.totalRegistros = this.ventanas.length;
      this.gridApi?.setGridOption('rowData', this.ventanas);
      this.selectedRow = null;
      this.refrescarPaginacion();
      this.programar(() => this.ajustarAlturaGrid(), 0);

    } catch (error) {
      // El AuthInterceptor ya muestra el toast del error HTTP
      console.error('Error al cargar las ventanas emergentes:', error);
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

    const desde = this.ventanas.findIndex(p => p.id === movida.id);
    const hasta = this.ventanas.findIndex(p => p.id === sobre.id);
    if (desde < 0 || hasta < 0) { return; }

    const [fila] = this.ventanas.splice(desde, 1);
    this.ventanas.splice(hasta, 0, fila);
    this.gridApi.setGridOption('rowData', [...this.ventanas]);

    const ids = this.ventanas.map(p => p.id);
    if (!ids.length) { return; }

    try {
      await firstValueFrom(this._ventanaService.ordenarVentanas(ids));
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

    const desde = this.ventanas.findIndex(p => p.id === movida.id);
    const hasta = this.ventanas.findIndex(p => p.id === sobre.id);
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
    ['ID', 'Nombre', 'Tipo', 'Cómo se enseña', 'Cuándo', 'Cómo se cierra',
     'Dónde sale', 'Orden', 'Estado'];

  private filasReporte(filas: any[]): any[][] {
    return (filas ?? []).map(d => [
      d.id,
      d.nombre,
      NOMBRES_TIPO_VENTANA[d.tipo] || d.tipo,
      NOMBRES_PRESENTACION[d.presentacion] || d.presentacion,
      rangoVentana(d),
      comoApareceVentana(d.segundos),
      dondeSaleVentana(d.alcance),
      d.orden,
      // Lo mismo que la columna «Estado», en texto: el punto verde de «sale
      // ahora» no se puede imprimir, así que se dice con palabras.
      (TEXTOS_VIGENCIA_VENTANA[d.vigencia] || d.vigencia) + (d.sale_hoy ? ' (sale ahora)' : ''),
    ]);
  }

  private peticionDescarga(accion: AccionDescarga): PeticionDescarga<any> {
    return {
      accion,
      nombrePlural: 'ventanas',
      tituloBase: 'Listado de Ventanas emergentes',
      gridApi: this.gridApi,
      filasDePagina: this.ventanas,
      total: this.totalRegistros,
      pagina: this.paginaActual,
      ultimaPagina: this.ultimaPagina,
      busqueda: this.searchTerm,
      filtrosColumna: this.filtrosColumna,
      columnDefs: this.columnDefs,
      // Ya están todas aquí: no hay segunda llamada que hacer
      traerTodo: async () => this.ventanas,
    };
  }

  async printPdf(): Promise<void> {
    const salida = await this._appDescargaService.preparar(this.peticionDescarga('imprimir'));
    if (!salida) { return; }
    this._appPrintPdfService.generarReporte({
      tamanoPapel: 'A4',
      orientacion: 'p',
      title: 'Reporte de Ventanas emergentes',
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
      title: 'Reporte de Ventanas emergentes',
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
    const ref = this.modal.open(SaveVentanaEmergenteComponent, {
      centered: true,
      size: 'xl',
      backdrop: 'static',
      keyboard: accion === 'view',
    });
    ref.componentInstance.registro_selected = registro;
    ref.componentInstance.accion = accion;
    return ref;
  }

  addVentana(): void {
    if (this._seguridadService.isexpired() || !this.puedeCrear) { return; }
    this.abrirModal({}, 'add').result.then(() => this.cargar(), () => { /* se cerró sin guardar */ });
  }

  editVentana(registro: any): void {
    if (this._seguridadService.isexpired()) { return; }
    this.abrirModal(registro, this.puedeEditar ? 'edit' : 'view')
        .result.then(() => this.cargar(), () => { /* se cerró sin guardar */ });
  }

  viewVentana(registro: any): void {
    if (this._seguridadService.isexpired()) { return; }
    this.abrirModal(registro, 'view').result.then(() => { }, () => { });
  }

  async borrarVentana(registro: any): Promise<void> {
    if (this._seguridadService.isexpired() || !this.puedeEliminar) { return; }

    if (!confirm(`¿Enviar «${registro.nombre}» a la papelera?\n\n`
                 + 'Dejará de verse en la tienda. Se puede restaurar desde la papelera.')) {
      return;
    }

    try {
      this._loadingService.setLoading(true);
      const res: any = await firstValueFrom(this._ventanaService.deleteVentana(registro.id));
      this._toastr.success(res?.message ?? 'Enviada a la papelera', 'Listo');
      await this.cargar();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo eliminar la ventana', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this._loadingService.setLoading(false);
    }
  }

  abrirPapelera(): void {
    if (this._seguridadService.isexpired()) { return; }

    const ref = this.modal.open(PapeleraVentanasEmergentesComponent, {
      size: 'lg', backdrop: 'static', centered: true,
    });
    ref.componentInstance.puedeVaciar = this.accesoModel?.vaciar === true;

    // Sólo se recarga si de verdad se restauró o se vació algo
    ref.result.then((hubo: boolean) => { if (hubo) { this.cargar(); } }, () => { /* cerrada */ });
  }

  /** Historial de auditoría de la fila marcada (tabla ventanas_emergentes). */
  auditoria(): void {
    if (!this.selectedRow || this._seguridadService.isexpired()) { return; }
    const ref = this.modal.open(AuditoriaModalComponent, {
      centered: true, size: 'xl', backdrop: 'static', keyboard: true,
    });
    ref.componentInstance.tablaNombre = 'ventanas_emergentes';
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
    const fila = this.ventanas.find(p => String(p.id) === String(id));
    if (!fila) { return; }

    this.selectedRow = fila;
    this.filaContextual = fila;
    this.opcionesContextuales = this.opcionesPara(fila);
    this.menuCtx?.abrir(e);
  }

  /** Qué se puede hacer con esta ventana, según el perfil. */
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
      case 'ver':       this.viewVentana(fila); break;
      case 'editar':    this.editVentana(fila); break;
      case 'activo':    this.cambiarActivo(fila); break;
      case 'auditoria': this.auditoria(); break;
      case 'eliminar':  this.borrarVentana(fila); break;
    }
  }
}

// ============================================================
// EL RENDERER DE LA COLUMNA ACCIONES
// ============================================================
// Sólo delega en el componente de la pantalla: aquí no hay lógica, y así los
// botones son los mismos que en las demás rejillas de la casa.
@Component({
  selector: 'app-button-accion-ventana',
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
        (view)="parent.viewVentana(params.data)"
        (edit)="parent.editVentana(params.data)"
        (delete)="parent.borrarVentana(params.data)">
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
export class ButtonAccionVentana implements ICellRendererAngularComp {
  public params: any;

  constructor(public parent: AllVentanasEmergentesComponent) { }

  agInit(params: any): void { this.params = params; }

  refresh(params: any): boolean { this.params = params; return true; }
}
