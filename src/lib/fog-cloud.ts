/**
 * FogCloud — nube de partículas 3D con física de gas/niebla (Canvas2D).
 * Portado de legacy/prototype.html. Fuerzas por partícula:
 *   F_restore = -k_s · (p - home_rotado)                  resorte a su "home" en una esfera que rota
 *   F_repel   =  k_r · exp(-r/σ) · n̂                      el cursor empuja la niebla
 *   F_vortex  =  k_v · (|v_mouse|/25) · exp(-r/σ) · t̂     remolino si el cursor se mueve
 *   F_turb    =  ε · ruido pseudo-curl(κ·p, t)             turbulencia
 * y luego drag γ, límite de velocidad e integración de Euler.
 *
 * Mejoras respecto al prototipo: número de partículas según área, buffers reutilizados
 * (sin objetos por frame), pausa con la pestaña oculta, modo estático y destroy() que
 * quita todos los listeners.
 */

const PALETTE: ReadonlyArray<readonly [number, number, number]> = [
  [56, 189, 248], // cyan   (accent)
  [129, 140, 248], // indigo (accent-2)
  [244, 114, 182], // pink
  [52, 211, 153], // green  (accent-3)
];

const P = {
  fov: 900,
  camZ: 1400,
  k_s: 0.018,
  k_r: 12,
  sigma: 200,
  gamma: 0.9,
  eps: 0.5,
  kappa: 0.008,
  omega: 0.0006,
  lambda: 260,
  k_vortex: 1.2,
  maxVel: 22,
} as const;

export interface FogCloudOptions {
  /** Dibuja un solo frame y no anima (prefers-reduced-motion). */
  static?: boolean;
  /** Elemento que recibe el puntero (por defecto window). */
  pointerTarget?: HTMLElement | Window;
}

export class FogCloud {
  private ctx: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private n = 0;
  // Struct-of-arrays: posición, velocidad y home por partícula
  private px = new Float32Array(0);
  private py = new Float32Array(0);
  private pz = new Float32Array(0);
  private vx = new Float32Array(0);
  private vy = new Float32Array(0);
  private vz = new Float32Array(0);
  private hx = new Float32Array(0);
  private hy = new Float32Array(0);
  private hz = new Float32Array(0);
  private color = new Uint8Array(0);
  private baseR = new Float32Array(0);
  private order = new Uint32Array(0);
  private depth = new Float32Array(0);
  private sprites: HTMLCanvasElement[] = [];

  private mouse = { x: 99999, y: 99999 };
  private mouseVel = { x: 0, y: 0 };
  private lastMouse = { x: 0, y: 0 };
  private rot = 0;
  private time = 0;
  private lastT = 0;
  private raf = 0;
  private running = false;
  private readonly isStatic: boolean;
  private readonly target: HTMLElement | Window;
  private resizeTimer = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    opts: FogCloudOptions = {},
  ) {
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) throw new Error("Canvas 2D no disponible");
    this.ctx = ctx;
    this.isStatic = !!opts.static;
    this.target = opts.pointerTarget ?? window;
    this.sprites = PALETTE.map((rgb) => makeSprite(rgb));
    this.resize();
    this.seed();
    this.bind();
    if (this.isStatic) {
      // Unos pasos para que la turbulencia "asiente" la nube y un solo render
      for (let i = 0; i < 30; i++) this.update(1);
      this.render();
    } else {
      this.start();
    }
  }

  start() {
    if (this.running || this.isStatic) return;
    this.running = true;
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.stop();
    window.clearTimeout(this.resizeTimer);
    this.target.removeEventListener("pointermove", this.onPointer as EventListener);
    this.target.removeEventListener("pointerleave", this.onLeave as EventListener);
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("visibilitychange", this.onVisibility);
  }

  // ---------- setup ----------
  private resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = this.canvas.clientWidth || window.innerWidth;
    this.H = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private seed() {
    // ~1200 partículas en 1920×1080, mínimo 450 en móviles
    const n = Math.round(Math.min(1300, Math.max(450, (this.W * this.H) / 1700)));
    this.n = n;
    this.px = new Float32Array(n);
    this.py = new Float32Array(n);
    this.pz = new Float32Array(n);
    this.vx = new Float32Array(n);
    this.vy = new Float32Array(n);
    this.vz = new Float32Array(n);
    this.hx = new Float32Array(n);
    this.hy = new Float32Array(n);
    this.hz = new Float32Array(n);
    this.color = new Uint8Array(n);
    this.baseR = new Float32Array(n);
    this.order = new Uint32Array(n);
    this.depth = new Float32Array(n);

    const R = Math.min(this.W, this.H) * 0.42;
    const golden = Math.PI * (1 + Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      // Distribución de Fibonacci sobre la esfera + 20 % de partículas "atmosféricas"
      const phi = Math.acos(1 - (2 * (i + 0.5)) / n);
      const theta = golden * i;
      let r = R * (0.88 + Math.random() * 0.24);
      if (Math.random() < 0.2) r = R * (1.15 + Math.random() * 0.35);
      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.sin(phi) * Math.sin(theta);
      const z = r * Math.cos(phi);
      this.px[i] = this.hx[i] = x;
      this.py[i] = this.hy[i] = y;
      this.pz[i] = this.hz[i] = z;
      const c = Math.random();
      this.color[i] = c < 0.55 ? 0 : c < 0.8 ? 1 : c < 0.93 ? 2 : 3;
      this.baseR[i] = Math.random() + 0.6;
      this.order[i] = i;
    }
  }

  private bind() {
    this.target.addEventListener("pointermove", this.onPointer as EventListener, { passive: true });
    this.target.addEventListener("pointerleave", this.onLeave as EventListener);
    window.addEventListener("resize", this.onResize);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  private onPointer = (e: PointerEvent) => {
    const s0 = P.fov / P.camZ;
    this.mouse.x = (e.clientX - this.W / 2) / s0;
    this.mouse.y = (e.clientY - this.H / 2) / s0;
    this.mouseVel.x = e.clientX - this.lastMouse.x;
    this.mouseVel.y = e.clientY - this.lastMouse.y;
    this.lastMouse.x = e.clientX;
    this.lastMouse.y = e.clientY;
  };

  private onLeave = () => {
    this.mouse.x = this.mouse.y = 99999;
  };

  private onResize = () => {
    window.clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => {
      this.resize();
      this.seed();
      if (this.isStatic) {
        for (let i = 0; i < 30; i++) this.update(1);
        this.render();
      }
    }, 150);
  };

  private onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.raf);
    } else if (this.running) {
      this.lastT = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  };

  // ---------- simulación ----------
  private update(dt: number) {
    this.time += dt * 0.016;
    this.rot += P.omega * dt;
    const t = this.time;
    const cosA = Math.cos(this.rot);
    const sinA = Math.sin(this.rot);

    const mvx = this.mouseVel.x;
    const mvy = this.mouseVel.y;
    const mv = Math.hypot(mvx, mvy);
    this.mouseVel.x *= 0.82;
    this.mouseVel.y *= 0.82;

    const { k_s, k_r, sigma, gamma, eps, kappa, maxVel, k_vortex } = P;
    const maxV2 = maxVel * maxVel;
    const near = sigma * 4;
    const mx = this.mouse.x;
    const my = this.mouse.y;

    for (let i = 0; i < this.n; i++) {
      let x = this.px[i], y = this.py[i], z = this.pz[i];
      let vx = this.vx[i], vy = this.vy[i], vz = this.vz[i];

      // 1) resorte hacia el home rotado alrededor del eje Y
      const hx = this.hx[i] * cosA - this.hz[i] * sinA;
      const hz = this.hx[i] * sinA + this.hz[i] * cosA;
      vx -= k_s * (x - hx);
      vy -= k_s * (y - this.hy[i]);
      vz -= k_s * (z - hz);

      // 2) repulsión exponencial del cursor (plano z = 0) y 4) vórtice
      const dx = x - mx, dy = y - my, dz = z;
      const r = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.001;
      if (r < near) {
        const fall = Math.exp(-r / sigma);
        const inv = (k_r * fall) / r;
        vx += dx * inv;
        vy += dy * inv;
        vz += dz * inv;
        if (mv > 1.5) {
          const vort = k_vortex * (mv / 25) * fall;
          vx += (-dy / r) * vort * (mvx / (mv + 0.1));
          vy += (dx / r) * vort * (mvy / (mv + 0.1));
        }
      }

      // 3) turbulencia pseudo-curl
      vx += Math.sin(y * kappa + t * 0.7) * Math.cos(z * kappa + t * 0.4) * eps;
      vy += Math.sin(z * kappa + t * 0.6) * Math.cos(x * kappa + t * 0.5) * eps;
      vz += Math.sin(x * kappa + t * 0.8) * Math.cos(y * kappa + t * 0.3) * eps;

      // drag + límite de velocidad + Euler
      vx *= gamma; vy *= gamma; vz *= gamma;
      const sp2 = vx * vx + vy * vy + vz * vz;
      if (sp2 > maxV2) {
        const s = maxVel / Math.sqrt(sp2);
        vx *= s; vy *= s; vz *= s;
      }
      x += vx * dt; y += vy * dt; z += vz * dt;

      this.px[i] = x; this.py[i] = y; this.pz[i] = z;
      this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    }
  }

  private render() {
    const { ctx, W, H, n } = this;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";

    for (let i = 0; i < n; i++) this.depth[i] = Math.max(0, Math.min(1, (this.pz[i] + 600) / 1200));
    // Pintor: lejos primero. El orden cambia poco entre frames → el sort casi ordenado es barato.
    const depth = this.depth;
    this.order.sort((a, b) => depth[a] - depth[b]);

    for (let k = 0; k < n; k++) {
      const i = this.order[k];
      const scale = P.fov / (P.camZ + this.pz[i]);
      const sx = W / 2 + this.px[i] * scale;
      const sy = H / 2 + this.py[i] * scale;
      const dx = this.px[i] - this.mouse.x, dy = this.py[i] - this.mouse.y, dz = this.pz[i];
      const exc = Math.exp(-Math.sqrt(dx * dx + dy * dy + dz * dz) / P.lambda);
      const size = scale * (this.baseR[i] * 26 + 8) + exc * 14;
      if (sx < -size || sx > W + size || sy < -size || sy > H + size) continue;

      ctx.globalAlpha = Math.max(0.05, Math.min(0.85, depth[i] * 0.55 + 0.08 + exc * 0.4));
      ctx.drawImage(this.sprites[this.color[i]], sx - size / 2, sy - size / 2, size, size);

      if (exc > 0.35) {
        const [r, g, b] = PALETTE[this.color[i]];
        ctx.globalAlpha = 0.6 * exc;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.6, size * 0.08), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  private loop = (now: number) => {
    if (!this.running) return;
    const dt = Math.min((now - this.lastT) / 16.667, 2.5);
    this.lastT = now;
    this.update(dt);
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };
}

/** Sprite radial pre-renderizado: mucho más barato que crear gradientes por frame. */
function makeSprite([r, g, b]: readonly [number, number, number]) {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const cx = c.getContext("2d")!;
  const grad = cx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
  grad.addColorStop(0.15, `rgba(${r},${g},${b},0.75)`);
  grad.addColorStop(0.4, `rgba(${r},${g},${b},0.25)`);
  grad.addColorStop(0.7, `rgba(${r},${g},${b},0.06)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  cx.fillStyle = grad;
  cx.fillRect(0, 0, size, size);
  return c;
}
