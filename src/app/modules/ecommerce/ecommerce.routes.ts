import { Routes } from '@angular/router';

import { AuthGuard } from '../../core/guards/auth.guard';
import { AccessResolver } from '../../core/resolvers/access.resolver';

import { EcommerceHomeComponent } from './pages/home/home.component';
import { AllPaginasInformativasComponent } from './pages/paginasInformativas/allPaginasInformativas/allPaginasInformativas.component';
import { EditEncabezadoComponent } from './pages/encabezado/editEncabezado/editEncabezado.component';
import { EditPieComponent } from './pages/pie/editPie/editPie.component';
import { EditFichaProductoComponent } from './pages/fichaProducto/editFichaProducto/editFichaProducto.component';
import { AllCategoriasWebComponent } from './pages/categorias/allCategoriasWeb/allCategoriasWeb.component';
import { AllMarcasWebComponent } from './pages/marcas/allMarcasWeb/allMarcasWeb.component';
import { CuerpoPrincipalComponent } from './pages/cuerpo/cuerpo-principal/cuerpo-principal.component';
import { ModeladoComponent } from './pages/modelado/modelado.component';
import { GrupoProductosComponent } from './pages/grupo-productos/grupo-productos.component';
import { AllDecoracionesComponent } from './pages/decoraciones/allDecoraciones/allDecoraciones.component';
import { AllVentanasEmergentesComponent } from './pages/ventanas-emergentes/allVentanasEmergentes/allVentanasEmergentes.component';
import { AllProductos360Component } from './pages/productos360/allProductos360/allProductos360.component';

// ============================================================================
// MÓDULO ECOMMERCE: la administración de la página web.
//
// SIN NgModule, como core, contabilidad e inventarios: todas las clases son
// standalone, así que un módulo aquí sólo serviría para envolver estas rutas.
// `loadChildren` carga el array tal cual y el trozo sigue siendo perezoso.
//
// OJO: TODO componente de estas rutas tiene que ser standalone. Si uno no lo
// es, revienta con NG04014 al navegar —no al compilar— y la url se queda
// quieta sin decir por qué.
//
// EL `path` TIENE QUE COINCIDIR CON LA URL DEL MENÚ (seguridad.menus.url).
// El programa sale del segundo tramo —ecommerce/allPaginasInformativas da
// ALLPAGINASINFORMATIVAS— y así lo busca findByProgramProfile: si no
// coinciden, el resolver manda a /access-deny y parece un fallo del
// componente. Esta pantalla necesita su menú creado o no se abre.
//
// Este módulo se traslada por pantallas desde el CRM viejo
// (crm-front/src/app/pagina_web). De las quince, aquí están las páginas
// informativas; las demás se van añadiendo a este mismo array.
// ============================================================================
export const ECOMMERCE_ROUTES: Routes = [
  {
    path: '',
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },

      // La portada del módulo: las áreas de la tienda con lo que hay en cada una
      {
        path: 'home',
        component: EcommerceHomeComponent,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      {
        path: 'allPaginasInformativas',
        component: AllPaginasInformativasComponent,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      // El encabezado es UNA sola configuración, no un listado: por eso la
      // ruta es «edit…» y no «all…», y por eso no lleva id.
      {
        path: 'editEncabezado',
        component: EditEncabezadoComponent,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      // El pie tambien es una sola configuracion: «edit...» y sin id
      {
        path: 'editPie',
        component: EditPieComponent,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      // Como se ve la ficha del producto: varios disenos con sus fechas, sus
      // seis bloques y sus cintas. Sin id, como el pie: cual se edita se
      // elige en la lista de la pantalla
      {
        path: 'editFichaProducto',
        component: EditFichaProductoComponent,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      // Las categorias de la tienda: el arbol es de Inventarios, aqui solo
      // se decide que sale y con que nombre.
      {
        path: 'allCategoriasWeb',
        component: AllCategoriasWebComponent,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      // La portada de la tienda: la lista de secciones en su orden.
      // El `path` se queda en editInicio aunque la carpeta sea
      // cuerpo/cuerpo-principal: es la url del menú, y vive en la base.
      {
        path: 'editInicio',
        component: CuerpoPrincipalComponent,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      // LA TIENDA (/shop). Es la MISMA pantalla que «Cuerpo», abierta ya en la
      // página de la tienda en vez de en la de entrada.
      //
      // Tiene ruta propia y no `editInicio?ruta=shop` porque el menú pinta sus
      // enlaces con `[routerLink]="menu.url"` y un string con «?» no se parte
      // en dirección y parámetros: se escapa entero y la ruta no existe.
      //
      // Por tener ruta propia necesita su programa (EDITTIENDA) en
      // `seguridad.menus` y su fila en `accesos`, o el guard la manda al 404
      // aunque el componente esté perfecto.
      {
        path: 'editTienda',
        component: CuerpoPrincipalComponent,
        data: { ruta: 'shop' },
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      // La misma portada, vista por fuera: dibujada a escala, para arrastrar
      // las secciones y estirarlas
      {
        path: 'modelado',
        component: ModeladoComponent,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      // Secciones de productos: secciones de productos armadas a mano. Tres columnas —las
      // secciones, el catálogo con casillas, y los filtros para meter de golpe
      // todo lo que cumple uno—.
      //
      // El `path` lleva guiones y no camelCase como los de arriba: el programa
      // sale de este tramo tal cual (PRODUCTO-POR-SECCION), y el menú tiene que
      // decir exactamente lo mismo.
      {
        path: 'grupo-productos',
        component: GrupoProductosComponent,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      // Las marcas de la tienda: igual que las categorías, con lista en vez de árbol
      {
        path: 'allMarcasWeb',
        component: AllMarcasWebComponent,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      // Las decoraciones de temporada: nieve en diciembre, corazones en
      // febrero. Traídas del proyecto de la oficina el 29/11/2026.
      //
      // SÓLO SALE UNA en la tienda aunque varias estén en fecha, y lo decide la
      // base: por eso la lista marca cuál está saliendo ahora y por eso el
      // orden de las filas no es estética.
      {
        path: 'allDecoraciones',
        component: AllDecoracionesComponent,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      // Las ventanas emergentes: la publicidad que salta al entrar. Traída de
      // «Publicidad de inicio» del proyecto de la oficina el 29/11/2026.
      //
      // SALEN VARIAS, una detrás de otra y en el orden de la lista, y cada una
      // elige si se enseña centrada o a toda la pantalla. Allá sale UNA sola.
      //
      // El `path` lleva guiones y no camelCase como la mayoría: el programa
      // sale de este tramo tal cual (VENTANAS-EMERGENTES), y el menú tiene que
      // decir exactamente lo mismo.
      {
        path: 'ventanas-emergentes',
        component: AllVentanasEmergentesComponent,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      // Los giros 360° de los productos: las 36 fotos que hacen girar un
      // producto en la tienda.
      //
      // SON DEL PRODUCTO, NO DE LA SECCIÓN. En el CRM de la oficina son 36
      // elementos de la sección: el mismo producto en dos páginas son 72
      // subidas y dos juegos que se pueden desincronizar. Por eso aquí tienen
      // pantalla propia.
      //
      // El `path` lleva guiones, como ventanas-emergentes: el programa sale de
      // este tramo tal cual (PRODUCTOS-360) y el menú tiene que decir lo mismo.
      {
        path: 'productos-360',
        component: AllProductos360Component,
        canActivate: [AuthGuard],
        resolve: { access: AccessResolver },
      },

      { path: '**', redirectTo: 'home' },
    ],
  },
];
