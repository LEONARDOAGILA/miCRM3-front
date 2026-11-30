// ===================================================================================================================
// EL MOTOR DE LAS DECORACIONES DE TEMPORADA: partículas sobre un <canvas>.
//
// ESTE FICHERO ESTÁ DUPLICADO A PROPÓSITO, Y HAY QUE CAMBIARLO EN LOS DOS SITIOS:
//
//     miCRM3-front/src/app/modules/ecommerce/interfaces/efectoDecoracion.ts   (la vista previa del CRM)
//     miEcommerce/src/app/shared/utils/efecto-decoracion.util.ts              (lo que ve el cliente)
//
// Son dos proyectos Angular distintos, sin librería común, así que no hay forma
// de compartirlo. Lo que sí tiene que pasar es que el CRM dibuje EXACTAMENTE lo
// que va a ver el cliente: si la vista previa mintiera, no serviría de nada.
// Los dos ficheros son byte a byte el mismo cuerpo; sólo cambia este encabezado.
//
// Viene del proyecto de la oficina (crm/web_frontend, efecto-decoracion.util.ts).
// LA ÚNICA DIFERENCIA CON ALLÁ: las claves de los efectos y las intensidades van
// en minúscula ('nieve', 'black_friday'), porque es lo que guarda y valida la
// base de aquí. En la oficina van en MAYÚSCULAS.
//
// LOS COLORES DE CADA EFECTO VIENEN FIJOS y no se configuran en el CRM: son
// parte de «qué es» cada efecto. Una nieve verde no es nieve.
// ===================================================================================================================

export interface OpcionesEfecto {
  /** nieve | confeti | corazones | flores | corbatas | halloween | serpentinas | destellos | black_friday */
  efecto: string;
  /** poca | normal | mucha */
  intensidad: string;
  /** null = todo el tiempo; N = deja de salir a los N segundos */
  segundos: number | null;
}

interface Particula {
  x: number;
  y: number;
  vy: number;
  vx: number;
  tamano: number;
  color: string;
  angulo: number;
  giro: number;
  fase: number;
  /** Variante dentro del efecto (halloween: 0 murciélago, 1 calabaza; black_friday: 0 etiqueta, 1 bolsa) */
  tipo: number;
}

type Pintor = (ctx: CanvasRenderingContext2D, p: Particula) => void;

interface Config {
  colores: string[];
  /** Cuántas hay en pantalla por cada 1000 px de ancho, con intensidad normal */
  cantidad: number;
  velocidad: [number, number];
  tamano: [number, number];
  /** Cuánto se mece de lado a lado */
  vaiven: number;
  /** Sube en vez de caer (destellos) */
  sube?: boolean;
  /** Al empezar todas salen de arriba, como si se lanzaran (confeti, serpentinas) */
  desdeArriba?: boolean;
  pintar: Pintor;
}

const MULTIPLICADOR: Record<string, number> = { poca: 0.5, normal: 1, mucha: 2 };

// ===== Cómo se dibuja cada uno =====

const nieve: Pintor = (ctx, p) => {
  // Blanca con una sombra suave, para que también se vea sobre fondo blanco
  ctx.shadowColor = 'rgba(30, 64, 120, 0.35)';
  ctx.shadowBlur = 3;
  ctx.beginPath();
  ctx.arc(0, 0, p.tamano, 0, Math.PI * 2);
  ctx.fill();
};

const confeti: Pintor = (ctx, p) => {
  // Tira que gira (se achica en un eje para parecer que da vueltas)
  ctx.rotate(p.angulo);
  ctx.scale(1, Math.abs(Math.cos(p.angulo * 1.5)) * 0.8 + 0.2);
  ctx.fillRect(-p.tamano / 2, -p.tamano / 4, p.tamano, p.tamano / 2);
};

const corazon: Pintor = (ctx, p) => {
  ctx.rotate(Math.sin(p.fase) * 0.3);
  ctx.globalAlpha = 0.85;
  const s = p.tamano / 16;
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-8, -2, -6, -10, 0, -5);
  ctx.bezierCurveTo(6, -10, 8, -2, 0, 5);
  ctx.fill();
};

const flor: Pintor = (ctx, p) => {
  // Cinco pétalos alrededor de un centro amarillo, girando despacio
  ctx.rotate(p.angulo);
  ctx.globalAlpha = 0.9;
  const r = p.tamano / 2;
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.55, r * 0.35, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fcd34d';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
};

const corbata: Pintor = (ctx, p) => {
  // Nudo y hoja de la corbata, meciéndose
  ctx.rotate(Math.sin(p.fase) * 0.35);
  const s = p.tamano / 20;
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(-3, -10);
  ctx.lineTo(3, -10);
  ctx.lineTo(2, -6);
  ctx.lineTo(-2, -6);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2, -6);
  ctx.lineTo(2, -6);
  ctx.lineTo(4.5, 7);
  ctx.lineTo(0, 11);
  ctx.lineTo(-4.5, 7);
  ctx.closePath();
  ctx.fill();
  // Una raya diagonal más clara
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-3, 0);
  ctx.lineTo(3, -3);
  ctx.moveTo(-3.8, 5);
  ctx.lineTo(3.8, 2);
  ctx.stroke();
};

const halloween: Pintor = (ctx, p) => {
  const s = p.tamano / 20;
  if (p.tipo === 0) {
    // Murciélago: el cuerpo y las alas que aletean
    ctx.fillStyle = '#1f1235';
    ctx.scale(s, s);
    const aleteo = 0.55 + Math.abs(Math.sin(p.fase * 6)) * 0.45;
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const lado of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(lado * 6, -8 * aleteo, lado * 12, -3 * aleteo);
      ctx.quadraticCurveTo(lado * 9, -1, lado * 8, 2 * aleteo);
      ctx.quadraticCurveTo(lado * 5, 0, lado * 3, 3);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Calabaza: naranja con gajos y el tallo verde
    ctx.rotate(Math.sin(p.fase) * 0.25);
    ctx.scale(s, s);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 1, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(124, 45, 18, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 1, 3.5, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#3f6212';
    ctx.fillRect(-1, -8, 2, 3.5);
  }
};

const serpentina: Pintor = (ctx, p) => {
  // Tira ondulada que gira
  ctx.rotate(p.angulo);
  ctx.strokeStyle = p.color;
  ctx.lineWidth = Math.max(2, p.tamano / 10);
  ctx.lineCap = 'round';
  const largo = p.tamano;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const x = -largo / 2 + (largo * i) / 12;
    const y = Math.sin(i / 2 + p.fase * 3) * (largo / 8);
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
};

const destello: Pintor = (ctx, p) => {
  // Luz dorada suave que titila mientras sube
  ctx.globalAlpha = 0.35 + Math.abs(Math.sin(p.fase * 1.5)) * 0.55;
  const brillo = ctx.createRadialGradient(0, 0, 0, 0, 0, p.tamano);
  brillo.addColorStop(0, p.color);
  brillo.addColorStop(1, 'rgba(252, 211, 77, 0)');
  ctx.fillStyle = brillo;
  ctx.beginPath();
  ctx.arc(0, 0, p.tamano, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, p.tamano * 0.18, 0, Math.PI * 2);
  ctx.fill();
};

const blackFriday: Pintor = (ctx, p) => {
  // Etiqueta de precio negra con «%» o bolsa de compras negra, con un detalle
  // dorado o rojo, meciéndose
  ctx.rotate(Math.sin(p.fase) * 0.35);
  const s = p.tamano / 24;
  ctx.scale(s, s);
  if (p.tipo === 0) {
    // Etiqueta: punta a la derecha con su agujero, borde de color y el % en blanco
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.moveTo(-12, -7);
    ctx.lineTo(7, -7);
    ctx.lineTo(13, 0);
    ctx.lineTo(7, 7);
    ctx.lineTo(-12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(8, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('%', -3, 0.5);
  } else {
    // Bolsa: el asa y una franja de color
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -6, 4, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#111111';
    ctx.fillRect(-8, -6, 16, 15);
    ctx.fillStyle = p.color;
    ctx.fillRect(-8, -1, 16, 2.5);
  }
};

const EFECTOS: Record<string, Config> = {
  nieve: { colores: ['#ffffff'], cantidad: 55, velocidad: [0.4, 1.2], tamano: [1.5, 4.5], vaiven: 0.4, pintar: nieve },
  confeti: {
    colores: ['#e30613', '#ffcc00', '#1d4ed8', '#16a34a', '#f97316', '#db2777'],
    cantidad: 70, velocidad: [1.2, 2.8], tamano: [5, 10], vaiven: 0.6, desdeArriba: true, pintar: confeti,
  },
  corazones: {
    colores: ['#e11d48', '#f43f5e', '#fb7185', '#f9a8d4'],
    cantidad: 18, velocidad: [0.5, 1.2], tamano: [8, 16], vaiven: 0.4, pintar: corazon,
  },
  flores: {
    colores: ['#f472b6', '#ec4899', '#f9a8d4', '#c084fc', '#e879f9'],
    cantidad: 20, velocidad: [0.5, 1.1], tamano: [12, 20], vaiven: 0.5, pintar: flor,
  },
  corbatas: {
    colores: ['#1e3a8a', '#1d4ed8', '#0ea5e9', '#334155', '#0f766e'],
    cantidad: 16, velocidad: [0.6, 1.2], tamano: [16, 24], vaiven: 0.4, pintar: corbata,
  },
  halloween: {
    colores: ['#f97316', '#ea580c', '#fb923c'],
    cantidad: 16, velocidad: [0.6, 1.3], tamano: [18, 28], vaiven: 0.9, pintar: halloween,
  },
  serpentinas: {
    colores: ['#e30613', '#ffcc00', '#1d4ed8', '#16a34a', '#f97316', '#db2777', '#06b6d4'],
    cantidad: 32, velocidad: [1, 2.2], tamano: [24, 40], vaiven: 0.6, desdeArriba: true, pintar: serpentina,
  },
  destellos: {
    colores: ['#fcd34d', '#fbbf24', '#fde68a', '#fef3c7'],
    cantidad: 30, velocidad: [0.3, 0.8], tamano: [4, 9], vaiven: 0.3, sube: true, pintar: destello,
  },
  black_friday: {
    colores: ['#fbbf24', '#f59e0b', '#e30613'],
    cantidad: 16, velocidad: [0.6, 1.3], tamano: [20, 30], vaiven: 0.5, pintar: blackFriday,
  },
};

const entre = ([min, max]: [number, number]) => min + Math.random() * (max - min);

export class EfectoDecoracionCanvas {

  private ctx: CanvasRenderingContext2D | null = null;
  private particulas: Particula[] = [];
  private cuadro = 0;
  private ancho = 0;
  private alto = 0;
  /** Tiempo que lleva corriendo sin contar las pausas, para los «N segundos al entrar» */
  private transcurrido = 0;
  private ultimo = 0;
  private pausado = false;
  private observador: ResizeObserver | null = null;
  private readonly config: Config;

  /** alTerminar: cuando ya no queda nada en pantalla (sólo pasa si hay segundos). */
  constructor(
    private canvas: HTMLCanvasElement,
    private opciones: OpcionesEfecto,
    private alTerminar: () => void = () => undefined,
  ) {
    this.config = EFECTOS[opciones.efecto] ?? EFECTOS['confeti'];
  }

  iniciar(): void {
    this.detener();
    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) {
      return;
    }
    this.medir();
    this.observador = new ResizeObserver(() => this.medir());
    this.observador.observe(this.canvas);

    // Al empezar ya hay partículas repartidas por toda la altura, menos las que
    // se lanzan desde arriba
    const total = Math.max(
      6,
      Math.round(this.config.cantidad * (this.ancho / 1000) * (MULTIPLICADOR[this.opciones.intensidad] ?? 1)),
    );
    for (let i = 0; i < total; i++) {
      this.particulas.push(this.nueva(this.config.desdeArriba ? -Math.random() * this.alto : Math.random() * this.alto));
    }

    this.transcurrido = 0;
    this.pausado = false;
    this.ultimo = performance.now();
    this.cuadro = requestAnimationFrame(t => this.paso(t));
  }

  /** La pestaña no está a la vista: no se dibuja, no gasta batería. */
  pausar(): void {
    if (this.pausado) {
      return;
    }
    this.pausado = true;
    cancelAnimationFrame(this.cuadro);
  }

  reanudar(): void {
    if (!this.pausado || !this.ctx) {
      return;
    }
    this.pausado = false;
    this.ultimo = performance.now();
    this.cuadro = requestAnimationFrame(t => this.paso(t));
  }

  detener(): void {
    cancelAnimationFrame(this.cuadro);
    this.observador?.disconnect();
    this.observador = null;
    this.particulas = [];
    this.ctx?.clearRect(0, 0, this.ancho, this.alto);
  }

  private paso(t: number): void {
    // Velocidad pareja aunque la pantalla sea de 60 o de 120 Hz (1 = un cuadro
    // de 60 Hz; con tope, por si el navegador se trabó)
    const factor = Math.min((t - this.ultimo) / (1000 / 60), 3);
    this.transcurrido += t - this.ultimo;
    this.ultimo = t;
    this.dibujar(factor);

    if (this.particulas.length) {
      this.cuadro = requestAnimationFrame(s => this.paso(s));
    } else {
      this.detener();
      this.alTerminar();
    }
  }

  private medir(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.ancho = this.canvas.clientWidth;
    this.alto = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.ancho * dpr);
    this.canvas.height = Math.round(this.alto * dpr);
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** y: dónde aparece. Las que suben, al revés: se cuenta desde abajo. */
  private nueva(y: number): Particula {
    const c = this.config;
    const velocidad = entre(c.velocidad);
    return {
      x: Math.random() * this.ancho,
      y: c.sube ? this.alto - y : y,
      vy: c.sube ? -velocidad : velocidad,
      vx: c.desdeArriba ? (Math.random() - 0.5) * 1.2 : 0,
      tamano: entre(c.tamano),
      color: c.colores[Math.floor(Math.random() * c.colores.length)],
      angulo: Math.random() * Math.PI * 2,
      giro: (Math.random() - 0.5) * (this.opciones.efecto === 'flores' ? 0.04 : 0.2),
      fase: Math.random() * Math.PI * 2,
      tipo: Math.random() < 0.6 ? 0 : 1,
    };
  }

  private dibujar(factor: number): void {
    const ctx = this.ctx;
    if (!ctx) {
      return;
    }

    // Con segundos: pasado ese tiempo ya no salen nuevas, y las que están
    // terminan su recorrido. Así no desaparece todo de golpe.
    const sigue = !this.opciones.segundos || this.transcurrido < this.opciones.segundos * 1000;

    ctx.clearRect(0, 0, this.ancho, this.alto);
    const quedan: Particula[] = [];

    for (const p of this.particulas) {
      p.fase += 0.02 * factor;
      p.y += p.vy * factor;
      p.x += (p.vx + Math.sin(p.fase) * this.config.vaiven) * factor;
      p.angulo += p.giro * factor;

      const salio = this.config.sube ? p.y + p.tamano < 0 : p.y - p.tamano > this.alto;
      if (salio) {
        if (sigue) {
          quedan.push(this.nueva(-p.tamano * 2));
        }
        continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = p.color;
      this.config.pintar(ctx, p);
      ctx.restore();
      quedan.push(p);
    }

    this.particulas = quedan;
  }
}
