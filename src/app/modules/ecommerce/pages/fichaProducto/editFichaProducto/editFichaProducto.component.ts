import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbModal, NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';
import {
  CdkDrag, CdkDragDrop, CdkDragHandle, CdkDragPlaceholder, CdkDropList, moveItemInArray,
} from '@angular/cdk/drag-drop';

import { SeguridadService } from '../../../../seguridad/services/seguridad.service';
import { AccesoModel } from '../../../../seguridad/interfaces/accesoModel';
import { FichaProductoService } from '../../../services/fichaProducto.service';
import {
  BLOQUES, BloqueFicha, CampoDeColor, CintaFicha, DISPOSICIONES, DisenoDeLaLista, DisenoFicha,
  EstadoPie, FUENTES_TIENDA, FuenteTienda, IconoDeCinta, PiezaCinta, TOPES_FICHA, TipoBloque,
  definicionDe, resumenCinta, textoDeCinta,
} from '../../../interfaces/fichaProductoModel';
import { COLORES_SUGERIDOS, rangoDeFechas } from '../../../interfaces/pieModel';
import { cargarLetrasDeLaTienda } from '../../../interfaces/letrasTienda';

import { PanelComponent } from '../../../../../components/panel/panel.component';
import { TabPanelComponent, PestanaTab } from '../../../../../components/campos/tabPanel/tabPanel.component';
import { CampoColorComponent } from '../../../../../components/campos/campoColor/campoColor.component';
import { CampoIconoTiendaComponent } from '../../../../../components/campos/campoIconoTienda/campoIconoTienda.component';
import { AuditoriaModalComponent } from '../../../../../components/auditoria-modal/auditoria-modal.component';

import { VistaFichaComponent } from '../vistaFicha/vistaFicha.component';
import { PapeleraCintasComponent } from '../papeleraCintas/papeleraCintas.component';

/**
 * EL DISEÑO DE LA FICHA DEL PRODUCTO.
 *
 * LA PANTALLA ES LA DEL PIE Y LA DEL ENCABEZADO: a la izquierda la lista de
 * diseños (con su estrella, su palanca y quién manda hoy) y a la derecha el
 * que se está editando, con la vista previa siempre arriba. Son tres
 * pantallas que hacen lo mismo —varios, con fechas y uno de reserva—, y
 * verlas distintas obligaría a aprenderlas tres veces.
 *
 * DOS PESTAÑAS:
 *
 *   · BLOQUES. Los seis de la columna de compra. Se arrastran para cambiar el
 *     orden, se esconden con el ojo y se les abre la pinta. NO se crean ni se
 *     borran: cada uno pinta una cosa que la tienda sabe dibujar. El precio y
 *     los botones no se pueden esconder.
 *   · CINTAS. Las franjas de la columna. Cada una es un marco (fondo, borde,
 *     letra, quieta o desfilando) y dentro una o dos FILAS de piezas: frases
 *     con trozos en negrita y grupos de iconos.
 *
 * QUÉ SE GUARDA CUÁNDO: el nombre y las fechas con su botón; el orden, el ojo
 * y el borrado, AL MOMENTO; y la pinta de un bloque o de una cinta, con el
 * botón de ese bloque o esa cinta. Es lo mismo que hace el pie.
 */
@Component({
  selector: 'app-editFichaProducto',
  templateUrl: './editFichaProducto.component.html',
  styleUrls: ['./editFichaProducto.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule, RouterLink, ReactiveFormsModule, FormsModule, NgbDropdownModule,
    PanelComponent, TabPanelComponent, CampoColorComponent,
    CampoIconoTiendaComponent, VistaFichaComponent,
    CdkDropList, CdkDrag, CdkDragHandle, CdkDragPlaceholder,
  ],
})
export class EditFichaProductoComponent implements OnInit {

  public titulo = 'Ficha del producto';
  public accesoModel!: AccesoModel;

  public disenos: DisenoDeLaLista[] = [];
  public modelo: DisenoFicha | null = null;

  public cargando = true;
  public guardando = false;
  public trabajando = false;

  public listaPlegada = false;
  public previaPlegada = false;
  public verOcultos = true;
  public buscar = '';
  public nombreNuevo: string | null = null;

  public readonly pestanas: PestanaTab[] = [
    { id: 'bloques', texto: 'Bloques', icono: 'fa-solid fa-layer-group' },
    { id: 'cintas',  texto: 'Cintas',  icono: 'fa-solid fa-ribbon' },
  ];
  public pestana: 'bloques' | 'cintas' = 'bloques';

  /** Nombre y fechas del diseño. */
  public datosForm!: FormGroup;

  /** Qué bloque y qué cinta están abiertos (uno a la vez, como un acordeón). */
  public bloqueAbierto: number | null = null;
  public cintaAbierta: number | null = null;

  public readonly definicionDe = definicionDe;
  public readonly resumenCinta = resumenCinta;
  public readonly textoDeCinta = textoDeCinta;
  public readonly disposiciones = DISPOSICIONES;
  public readonly fuentes = FUENTES_TIENDA;
  public readonly paleta = COLORES_SUGERIDOS;
  public readonly topes = TOPES_FICHA;

  private _ficha = inject(FichaProductoService);
  private _seguridadService = inject(SeguridadService);
  private _toastr = inject(ToastrService);
  private modal = inject(NgbModal);
  private fb = inject(FormBuilder);
  private activeRoute = inject(ActivatedRoute);

  get puedeEditar(): boolean { return this.accesoModel?.editar === true; }
  get puedeCrear(): boolean { return this.accesoModel?.crear === true; }
  get puedeEliminar(): boolean { return this.accesoModel?.eliminar === true; }
  get puedeVaciar(): boolean { return this.accesoModel?.vaciar === true; }

  get bloques(): BloqueFicha[] {
    return (this.modelo?.bloques ?? []).slice().sort((a, b) => a.orden - b.orden || a.id - b.id);
  }

  get cintas(): CintaFicha[] {
    return (this.modelo?.cintas ?? []).slice().sort((a, b) => a.orden - b.orden || a.id - b.id);
  }

  get disenosFiltrados(): DisenoDeLaLista[] {
    const q = this.buscar.trim().toLowerCase();
    return q ? this.disenos.filter(d => d.nombre.toLowerCase().includes(q)) : this.disenos;
  }

  get hayCambios(): boolean { return this.datosForm?.dirty === true; }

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

    cargarLetrasDeLaTienda();
    this.cargar();
  }

  async cargar(disenoId?: number | null): Promise<void> {
    this.cargando = true;
    try {
      const [lista, uno]: any[] = await Promise.all([
        firstValueFrom(this._ficha.disenos()),
        firstValueFrom(this._ficha.getDiseno(disenoId ?? this.modelo?.id ?? null)),
      ]);
      this.disenos = lista?.data ?? [];
      this.pintar(uno?.data);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo cargar el diseño', 'Error',
                         { timeOut: 15000, closeButton: true });
    } finally {
      this.cargando = false;
    }
  }

  private async recargarLista(): Promise<void> {
    try {
      const lista: any = await firstValueFrom(this._ficha.disenos());
      this.disenos = lista?.data ?? [];
    } catch { /* la lista se queda como estaba */ }
  }

  /**
   * Pinta lo que llega del servidor.
   *
   * EL MODELO SE REEMPLAZA ENTERO y no se parchea: cualquier cambio puede
   * haber movido el orden de otra cosa, y el servidor devuelve el diseño
   * completo justo para no tener que adivinarlo.
   */
  private pintar(data: DisenoFicha | null | undefined): void {
    if (!data) { return; }
    this.modelo = data;

    this.datosForm.setValue({
      nombre: data.nombre ?? '',
      desde:  data.desde ?? '',
      hasta:  data.hasta ?? '',
    });
    this.datosForm.markAsPristine();

    if (!this.puedeEditar) { this.datosForm.disable(); }
  }

  // ================================================================
  // LOS DISEÑOS
  // ================================================================

  cuandoSeVe(d: DisenoDeLaLista | DisenoFicha | null): string {
    if (!d) { return ''; }
    if (d.principal) { return 'Vale siempre (es el de reserva)'; }
    return rangoDeFechas(d.desde, d.hasta);
  }

  esElQueEdito(d: DisenoDeLaLista): boolean { return this.modelo?.id === d.id; }

  textoEstado(estado: EstadoPie): string {
    switch (estado) {
      case 'oculto':     return 'Oculto';
      case 'programado': return 'Programado';
      case 'terminado':  return 'Terminado';
      default:           return 'Se ve';
    }
  }

  async elegirDiseno(d: DisenoDeLaLista): Promise<void> {
    if (this.esElQueEdito(d)) { return; }
    if (this.hayCambios && !confirm(
      'Hay cambios sin guardar en el nombre o las fechas.\n\nSi cambias de diseño se pierden. ¿Seguir?')) {
      return;
    }
    this.bloqueAbierto = null;
    this.cintaAbierta = null;
    await this.cargar(d.id);
  }

  async crearDiseno(): Promise<void> {
    const nombre = (this.nombreNuevo ?? '').trim();
    if (!nombre || this.trabajando) { return; }

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._ficha.addDiseno(nombre, this.modelo?.id ?? null));
      this._toastr.success(res?.message ?? 'Diseño creado', 'Listo',
                           { timeOut: 15000, closeButton: true });
      this.nombreNuevo = null;
      await this.cargar(res?.data?.id ?? null);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo crear el diseño', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  async guardarDatos(): Promise<void> {
    if (!this.puedeEditar || !this.modelo || this.guardando) { return; }

    this.datosForm.markAllAsTouched();
    if (this.datosForm.invalid) {
      this._toastr.error('El diseño necesita un nombre.', 'No se puede guardar',
                         { timeOut: 15000, closeButton: true });
      return;
    }

    const v = this.datosForm.getRawValue();
    this.guardando = true;
    try {
      const res: any = await firstValueFrom(this._ficha.saveDiseno(this.modelo.id, {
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

  async alternarDiseno(d: DisenoDeLaLista): Promise<void> {
    if (!this.puedeEditar || this.trabajando) { return; }
    await this.accion(() => this._ficha.activarDiseno(d.id));
  }

  async hacerPredeterminado(d: DisenoDeLaLista): Promise<void> {
    if (!this.puedeEditar || this.trabajando || d.principal) { return; }
    if (!confirm(`«${d.nombre}» será el diseño de reserva: el que sale cuando ninguna campaña `
                 + 'está en fecha.\n\nSe le quitan las fechas y se enciende. ¿Seguir?')) {
      return;
    }
    await this.accion(() => this._ficha.principalDiseno(d.id));
  }

  async borrarDiseno(d: DisenoDeLaLista): Promise<void> {
    if (this._seguridadService.isexpired() || !this.puedeEliminar || this.trabajando) { return; }

    if (!confirm(`Se borrará «${d.nombre}» con sus seis bloques y sus ${d.cintas} cinta(s).\n\n`
                 + 'Esto NO va a la papelera y no se puede deshacer. ¿Seguir?')) {
      return;
    }

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._ficha.deleteDiseno(d.id));
      this._toastr.success(res?.message ?? 'Diseño borrado', 'Listo');
      this.pintar(res?.data);
      await this.recargarLista();
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo borrar el diseño', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  // ================================================================
  // LOS BLOQUES
  // ================================================================

  abrirBloque(b: BloqueFicha): void {
    this.bloqueAbierto = this.bloqueAbierto === b.id ? null : b.id;
  }

  /** Los colores de un bloque, agrupados por su subtítulo. */
  gruposDeColor(tipo: TipoBloque): { grupo: string; campos: CampoDeColor[] }[] {
    const salida: { grupo: string; campos: CampoDeColor[] }[] = [];

    for (const campo of definicionDe(tipo).colores) {
      const grupo = campo.grupo ?? '';
      const ultimo = salida[salida.length - 1];
      if (ultimo && ultimo.grupo === grupo) { ultimo.campos.push(campo); }
      else { salida.push({ grupo, campos: [campo] }); }
    }

    return salida;
  }

  /** Lo que hay guardado en un campo del bloque. */
  valor(b: BloqueFicha, campo: keyof BloqueFicha): any { return b[campo]; }

  colorDe(b: BloqueFicha, campo: keyof BloqueFicha): string {
    return (b[campo] as string) || '#ffffff';
  }

  hayColor(b: BloqueFicha, campo: keyof BloqueFicha): boolean { return !!b[campo]; }

  /**
   * Cambia un campo del bloque EN LA PANTALLA.
   *
   * No guarda: así se pueden tocar cuatro colores y mirar la previa antes de
   * mandar nada. El botón «Guardar bloque» es el que escribe.
   */
  ponerCampo(b: BloqueFicha, campo: keyof BloqueFicha, valor: any): void {
    if (!this.puedeEditar) { return; }
    (b as any)[campo] = valor === '' ? null : valor;
    // El modelo se reemplaza para que la previa, que es OnPush, se entere
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  async guardarBloque(b: BloqueFicha): Promise<void> {
    if (!this.puedeEditar || this.guardando) { return; }

    const def = definicionDe(b.tipo);
    const datos: any = {};

    for (const c of def.colores) { datos[c.campo] = b[c.campo] ?? null; }
    for (const n of def.numeros ?? []) { datos[n.campo] = Number(b[n.campo]) || null; }
    for (const c of def.casillas ?? []) { datos[c.campo] = b[c.campo] === true; }
    if (b.tipo === 'botones') { datos['disposicion'] = b.disposicion ?? null; }

    this.guardando = true;
    try {
      const res: any = await firstValueFrom(this._ficha.saveBloque(b.id, datos));
      this._toastr.success(res?.message ?? 'Bloque guardado', 'Listo');
      this.pintar(res?.data);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar el bloque', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.guardando = false;
    }
  }

  async alternarBloque(b: BloqueFicha): Promise<void> {
    if (!this.puedeEditar || this.trabajando) { return; }
    await this.accion(() => this._ficha.activarBloque(b.id), false);
  }

  async soltarBloque(evento: CdkDragDrop<BloqueFicha[]>): Promise<void> {
    if (!this.puedeEditar || evento.previousIndex === evento.currentIndex) { return; }

    const lista = this.bloques;
    moveItemInArray(lista, evento.previousIndex, evento.currentIndex);
    await this.guardarOrden(() => this._ficha.ordenarBloques(lista.map(b => b.id)));
  }

  // ================================================================
  // LAS CINTAS
  // ================================================================

  abrirCinta(c: CintaFicha): void {
    this.cintaAbierta = this.cintaAbierta === c.id ? null : c.id;
  }

  async nuevaCinta(): Promise<void> {
    if (this._seguridadService.isexpired() || !this.puedeCrear || this.trabajando) { return; }

    if (this.cintas.length >= TOPES_FICHA.cintas) {
      this._toastr.info(`El diseño ya tiene ${TOPES_FICHA.cintas} cintas, que es el tope.`,
                        'No caben más');
      return;
    }

    // NACE CON UNA FRASE DENTRO: una cinta vacía no se pinta en la tienda, y
    // una fila con un hueco es más fácil de entender que una caja en blanco
    await this.accion(() => this._ficha.addCinta({
      diseno_id: this.modelo?.id ?? null,
      filas: [[{ tipo: 'frase', tamano: 18, trozos: [{ texto: 'Escribe aquí', negrita: false }] }]],
    }), false);

    // Y se abre la última, que es la recién creada
    const ultima = this.cintas[this.cintas.length - 1];
    if (ultima) { this.cintaAbierta = ultima.id; }
  }

  /** Cambia algo del marco de la cinta en la pantalla (no guarda). */
  ponerEnCinta(c: CintaFicha, campo: keyof CintaFicha, valor: any): void {
    if (!this.puedeEditar) { return; }
    (c as any)[campo] = valor === '' ? null : valor;
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  colorCinta(c: CintaFicha, campo: keyof CintaFicha): string {
    return (c[campo] as string) || '#ffffff';
  }

  hayColorCinta(c: CintaFicha, campo: keyof CintaFicha): boolean { return !!c[campo]; }

  // ---------- Las filas y las piezas ----------

  /** La segunda fila. Se crea vacía y se quita cuando se queda sin piezas. */
  anadirFila(c: CintaFicha): void {
    if (!this.puedeEditar) { return; }
    if ((c.filas?.length ?? 0) >= TOPES_FICHA.filas) {
      this._toastr.info('Una cinta admite dos filas como mucho.', 'No caben más');
      return;
    }
    c.filas = [...(c.filas ?? []), []];
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  quitarFila(c: CintaFicha, indice: number): void {
    if (!this.puedeEditar) { return; }
    if ((c.filas?.length ?? 0) <= 1) {
      this._toastr.info('La cinta necesita al menos una fila.', 'No se puede quitar');
      return;
    }
    c.filas = c.filas.filter((_, i) => i !== indice);
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  anadirFrase(c: CintaFicha, fila: PiezaCinta[]): void {
    if (!this.puedeEditar || !this.cabenPiezas(fila)) { return; }
    fila.push({ tipo: 'frase', tamano: 18, color: null, trozos: [{ texto: '', negrita: false }] });
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  anadirIconos(c: CintaFicha, fila: PiezaCinta[]): void {
    if (!this.puedeEditar || !this.cabenPiezas(fila)) { return; }
    fila.push({ tipo: 'iconos', alto: 24, iconos: [{ icono: 'etiqueta', color: null }] });
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  private cabenPiezas(fila: PiezaCinta[]): boolean {
    if (fila.length >= TOPES_FICHA.piezas) {
      this._toastr.info(`Una fila admite ${TOPES_FICHA.piezas} piezas como mucho.`, 'No caben más');
      return false;
    }
    return true;
  }

  quitarPieza(fila: PiezaCinta[], indice: number): void {
    if (!this.puedeEditar) { return; }
    fila.splice(indice, 1);
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  /** Arrastrar una pieza: dentro de su fila o a la otra fila. */
  soltarPieza(evento: CdkDragDrop<PiezaCinta[]>): void {
    if (!this.puedeEditar) { return; }

    if (evento.previousContainer === evento.container) {
      moveItemInArray(evento.container.data, evento.previousIndex, evento.currentIndex);
    } else {
      const pieza = evento.previousContainer.data[evento.previousIndex];
      if (evento.container.data.length >= TOPES_FICHA.piezas) {
        this._toastr.info(`Una fila admite ${TOPES_FICHA.piezas} piezas como mucho.`, 'No caben más');
        return;
      }
      evento.previousContainer.data.splice(evento.previousIndex, 1);
      evento.container.data.splice(evento.currentIndex, 0, pieza);
    }
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  // ---------- Los trozos de una frase ----------

  anadirTrozo(pieza: PiezaCinta): void {
    if (!this.puedeEditar || pieza.tipo !== 'frase') { return; }
    pieza.trozos.push({ texto: '', negrita: !pieza.trozos[pieza.trozos.length - 1]?.negrita });
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  quitarTrozo(pieza: PiezaCinta, indice: number): void {
    if (!this.puedeEditar || pieza.tipo !== 'frase') { return; }
    if (pieza.trozos.length <= 1) {
      this._toastr.info('La frase necesita al menos un trozo.', 'No se puede quitar');
      return;
    }
    pieza.trozos.splice(indice, 1);
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  // ---------- Los iconos de un grupo ----------

  anadirIcono(pieza: PiezaCinta): void {
    if (!this.puedeEditar || pieza.tipo !== 'iconos') { return; }
    if (pieza.iconos.length >= TOPES_FICHA.iconos) {
      this._toastr.info(`Un grupo admite ${TOPES_FICHA.iconos} iconos como mucho.`, 'No caben más');
      return;
    }
    pieza.iconos.push({ icono: 'etiqueta', color: null });
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  quitarIcono(pieza: PiezaCinta, indice: number): void {
    if (!this.puedeEditar || pieza.tipo !== 'iconos') { return; }
    pieza.iconos.splice(indice, 1);
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  /**
   * Sube un logo y lo pone en ese icono.
   *
   * SÓLO SUBE EL FICHERO: un icono vive dentro del jsonb de la cinta y no
   * tiene id propio, así que el nombre se mete aquí y se escribe en la base
   * al guardar la cinta.
   */
  async subirLogo(icono: IconoDeCinta, evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    // Se limpia siempre: sin esto, elegir DOS VECES el mismo fichero no
    // dispara el evento y parece que la pantalla se quedó colgada
    entrada.value = '';
    if (!archivo || this.trabajando) { return; }

    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(this._ficha.subirLogo(archivo));
      icono.imagen = res?.data?.archivo ?? null;
      icono.imagen_url = res?.data?.url ?? null;
      icono.icono = null;
      this.modelo = this.modelo ? { ...this.modelo } : null;
      this._toastr.info('Logo subido. Guarda la cinta para dejarlo puesto.', 'Falta guardar');
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo subir el logo', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.trabajando = false;
    }
  }

  /** Vuelve a un dibujo de la tienda en vez del logo subido. */
  quitarLogo(icono: IconoDeCinta): void {
    if (!this.puedeEditar) { return; }
    icono.imagen = null;
    icono.imagen_url = null;
    icono.icono = 'etiqueta';
    this.modelo = this.modelo ? { ...this.modelo } : null;
  }

  // ---------- Guardar y borrar una cinta ----------

  async guardarCinta(c: CintaFicha): Promise<void> {
    if (!this.puedeEditar || this.guardando) { return; }

    // Las filas van LIMPIAS: lo que está a medio escribir se queda fuera, y
    // la base vuelve a comprobarlo todo de cualquier modo
    const filas = (c.filas ?? []).map(fila => fila.map(pieza => pieza.tipo === 'frase'
      ? {
          tipo: 'frase',
          tamano: Number(pieza.tamano) || 18,
          color: pieza.color || null,
          trozos: pieza.trozos
            .filter(t => (t.texto ?? '').trim())
            .map(t => ({ texto: t.texto.trim(), negrita: t.negrita === true })),
        }
      : {
          tipo: 'iconos',
          alto: Number(pieza.alto) || 24,
          iconos: pieza.iconos
            .filter(i => i.imagen || (i.icono ?? '').trim())
            .map(i => i.imagen ? { imagen: i.imagen } : { icono: i.icono, color: i.color || null }),
        }));

    this.guardando = true;
    try {
      const res: any = await firstValueFrom(this._ficha.saveCinta(c.id, {
        visible:      c.visible,
        movimiento:   c.movimiento,
        velocidad:    Number(c.velocidad) || null,
        fondo:        c.fondo || null,
        borde_color:  c.borde_color || null,
        borde_grosor: Number(c.borde_grosor) || null,
        relleno:      c.relleno != null && c.relleno !== ('' as any) ? Number(c.relleno) : null,
        fuente:       c.fuente || null,
        filas,
      }));
      this._toastr.success(res?.message ?? 'Cinta guardada', 'Listo');
      this.pintar(res?.data);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar la cinta', 'Error',
                         { timeOut: 20000, closeButton: true });
    } finally {
      this.guardando = false;
    }
  }

  async borrarCinta(c: CintaFicha): Promise<void> {
    if (this._seguridadService.isexpired() || !this.puedeEliminar || this.trabajando) { return; }
    if (!confirm(`¿Enviar «${textoDeCinta(c)}» a la papelera?`)) { return; }
    await this.accion(() => this._ficha.deleteCinta(c.id), false);
  }

  async soltarCinta(evento: CdkDragDrop<CintaFicha[]>): Promise<void> {
    if (!this.puedeEditar || evento.previousIndex === evento.currentIndex) { return; }

    const lista = this.cintas;
    moveItemInArray(lista, evento.previousIndex, evento.currentIndex);
    await this.guardarOrden(() => this._ficha.ordenarCintas(lista.map(c => c.id)));
  }

  // ================================================================
  // LO QUE COMPARTEN TODAS LAS ACCIONES
  // ================================================================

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

  /** Sin aviso: ver que se queda donde se soltó ya lo confirma. */
  private async guardarOrden(llamada: () => any): Promise<void> {
    this.trabajando = true;
    try {
      const res: any = await firstValueFrom(llamada());
      this.pintar(res?.data);
    } catch (e: any) {
      this._toastr.error(e?.error?.message ?? 'No se pudo guardar el orden', 'Error',
                         { timeOut: 15000, closeButton: true });
      await this.cargar();
    } finally {
      this.trabajando = false;
    }
  }

  // ================================================================
  // PAPELERA Y AUDITORÍA
  // ================================================================

  abrirPapelera(): void {
    if (this._seguridadService.isexpired()) { return; }

    const ref = this.modal.open(PapeleraCintasComponent,
      { size: 'lg', backdrop: 'static', centered: true, scrollable: true });
    ref.componentInstance.puedeVaciar = this.puedeVaciar;
    ref.componentInstance.disenoId = this.modelo?.id ?? null;
    ref.componentInstance.disenoNombre = this.modelo?.nombre ?? '';
    ref.result.then((hubo: boolean) => { if (hubo) { this.cargar(); } }, () => { /* cerrada */ });
  }

  verAuditoria(tabla: 'detalle_producto' | 'detalle_producto_bloques' | 'detalle_producto_cintas',
               id: number): void {
    if (this._seguridadService.isexpired()) { return; }

    const ref = this.modal.open(AuditoriaModalComponent,
      { size: 'xl', backdrop: 'static', centered: true, scrollable: true });
    ref.componentInstance.tablaNombre = tabla;
    ref.componentInstance.registroId = id;
  }
}
