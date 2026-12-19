import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  NormalBlending,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from "three";
import { PALETTES, ShapeName, getShape, mulberry32 } from "./shapes";

/**
 * ParticleEngine - derived from the "Particle Sphere" component (cursor repulsion, click scatter,
 * additive glowing particles, spring-back physics) but instead of a sphere the particles morph between
 * diagram shapes. `setAssemble(0..1)` drives how much the particles are gathered into the current shape
 * (0 = free-floating cloud, 1 = fully formed). Changing the shape first disperses, swaps, then re-forms.
 */
export interface EngineOptions {
  host: HTMLElement;
  count: number;
  shape: ShapeName;
  additive?: boolean;
  fov?: number;
  pointSize?: number;
  opacity?: number;
  scale?: number;
  interactive?: boolean;
  cloud?: { x: number; y: number; z: number };
  darken?: number;
}

const VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSeed;
  uniform float uSize;
  uniform float uScale;
  uniform float uBeam;
  uniform float uBeamOn;
  uniform float uPixel;
  varying vec3 vColor;
  varying float vGlow;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = abs(position.y - uBeam);
    float glow = uBeamOn * (1.0 - smoothstep(0.0, 0.2, d));
    vColor = aColor + glow * vec3(0.9, 0.9, 0.9);
    vGlow = glow;
    gl_PointSize = uSize * uScale * uPixel * (1.0 + glow * 1.4) * (0.75 + aSeed * 0.5) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vGlow;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float a = 1.0 - smoothstep(0.05, 0.5, d);
    gl_FragColor = vec4(vColor, a * uOpacity * (1.0 + vGlow * 0.4));
  }
`;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class ParticleEngine {
  private host: HTMLElement;
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera: PerspectiveCamera;
  private group = new Group();
  private points: Points;
  private geometry = new BufferGeometry();
  private material: ShaderMaterial;
  private n: number;

  private posAttr: BufferAttribute;
  private colorAttr: BufferAttribute;
  private target: Float32Array;
  private scatter: Float32Array;
  private disp: Float32Array;
  private vel: Float32Array;
  private handleContextLost = (e: Event) => {
  e.preventDefault();
};

private handleContextRestored = () => {
  const rect = this.host.getBoundingClientRect();
  const w = Math.max(rect.width, 10);
  const h = Math.max(rect.height, 10);
  this.renderer.setSize(w, h, false);
};
  private delay: Float32Array;
  private seed: Float32Array;

  private shape: ShapeName;
  private pending: ShapeName | null = null;
  private aTarget = 0;
  private aShown = 0;
  private scale: number;
  private offFrac = { x: 0, y: 0 };
  private offShown = { x: 0, y: 0 };
  private visW = 8;
  private visH = 4.6;
  private fov: number;
  private darken: number;
  private additive: boolean;

  private mouse: { x: number; y: number } | null = null;
  private tilt = { x: 0, y: 0 };
  private interactive: boolean;
  private raf = 0;
  private last = performance.now() / 1000;
  private beamOn = 0;
  private beamTarget = 0;
  private disposed = false;
  private ro: ResizeObserver;

  /** Called once per frame before rendering (used by scroll wrappers). */
  onFrame?: (t: number) => void;

  constructor(opts: EngineOptions) {
    this.host = opts.host;
    this.n = opts.count;
    this.shape = opts.shape;
    this.scale = opts.scale ?? 1.4;
    this.fov = opts.fov ?? 50;
    this.interactive = opts.interactive ?? true;
    this.darken = opts.darken ?? 1;
    this.additive = opts.additive ?? true;

    const rect = this.host.getBoundingClientRect();
    const w = Math.max(rect.width, 10);
    const h = Math.max(rect.height, 10);

    this.renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: "default" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.renderer.setClearColor(0x000000, 0);
    const canvas = this.renderer.domElement;
    canvas.addEventListener("webglcontextlost", this.handleContextLost, false);
    canvas.addEventListener("webglcontextrestored", this.handleContextRestored, false);
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
    this.host.appendChild(canvas);

    this.camera = new PerspectiveCamera(this.fov, w / h, 0.1, 100);
    this.camera.position.z = 5;

    const n = this.n;
    const rng = mulberry32(2024);
    const cloud = opts.cloud ?? { x: 3.4, y: 2.0, z: 1.6 };
    this.scatter = new Float32Array(n * 3);
    this.target = new Float32Array(n * 3);
    this.disp = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.delay = new Float32Array(n);
    this.seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      // flattened spherical cloud with a few far-flung stragglers
      const u = rng() * 2 - 1;
      const a = rng() * Math.PI * 2;
      const rad = Math.cbrt(rng()) * (rng() < 0.1 ? 1.4 : 1);
      const s = Math.sqrt(1 - u * u);
      this.scatter[i * 3] = Math.cos(a) * s * rad * cloud.x;
      this.scatter[i * 3 + 1] = u * rad * cloud.y;
      this.scatter[i * 3 + 2] = Math.sin(a) * s * rad * cloud.z;
      this.delay[i] = rng();
      this.seed[i] = rng();
    }

    this.posAttr = new BufferAttribute(new Float32Array(n * 3), 3);
    this.posAttr.setUsage(35048); // DynamicDrawUsage
    this.colorAttr = new BufferAttribute(new Float32Array(n * 3), 3);
    this.geometry.setAttribute("position", this.posAttr);
    this.geometry.setAttribute("aColor", this.colorAttr);
    this.geometry.setAttribute("aSeed", new BufferAttribute(this.seed, 1));

    this.material = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: this.additive ? AdditiveBlending : NormalBlending,
      uniforms: {
        uSize: { value: opts.pointSize ?? 0.02 },
        uScale: { value: 1 },
        uPixel: { value: this.renderer.getPixelRatio() },
        uBeam: { value: 0 },
        uBeamOn: { value: 0 },
        uOpacity: { value: opts.opacity ?? 0.9 },
      },
    });
    this.points = new Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.group.add(this.points);
    this.group.scale.setScalar(this.scale);
    this.scene.add(this.group);

    this.applyShape(this.shape);
    this.resize();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.host);
    if (this.interactive) {
      window.addEventListener("pointermove", this.onMove, { passive: true });
      window.addEventListener("pointerdown", this.onDown, { passive: true });
    }
    this.raf = requestAnimationFrame(this.frame);
  }

  // ---------------------------------------------------------------- public API
  setShape(name: ShapeName) {
    if (name !== this.shape) this.pending = name;
    else this.pending = null;
  }
  setAssemble(a: number) {
    this.aTarget = clamp01(a);
  }
  /** Offset as a fraction of the visible width / height (e.g. 0.22 = shift right by 22% of the screen). */
  setOffset(fx: number, fy: number) {
    this.offFrac.x = fx;
    this.offFrac.y = fy;
  }
  setScale(s: number) {
    this.scale = s;
    this.group.scale.setScalar(s);
  }
  setOpacity(o: number) {
    this.material.uniforms.uOpacity.value = o;
  }
  setBeam(on: boolean) {
    this.beamTarget = on ? 1 : 0;
  }
  get currentShape() {
    return this.shape;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerdown", this.onDown);
    this.geometry.dispose();
    this.material.dispose();
    this.renderer.domElement.removeEventListener("webglcontextlost", this.handleContextLost);
    this.renderer.domElement.removeEventListener("webglcontextrestored", this.handleContextRestored);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ---------------------------------------------------------------- internals
  private applyShape(name: ShapeName) {
    const data = getShape(name, this.n);
    this.target.set(data.pos);
    const pal = PALETTES[name];
    const base = new Color(pal.base);
    const accent = new Color(pal.accent);
    const alert = new Color(pal.alert);
    const tmp = new Color();
    const colors = this.colorAttr.array as Float32Array;
    for (let i = 0; i < this.n; i++) {
      const a = data.accent[i];
      if (a > 1.5) tmp.copy(alert);
      else tmp.copy(base).lerp(accent, clamp01(a));
      const v = (0.72 + this.seed[i] * 0.4) * this.darken;
      colors[i * 3] = tmp.r * v;
      colors[i * 3 + 1] = tmp.g * v;
      colors[i * 3 + 2] = tmp.b * v;
    }
    this.colorAttr.needsUpdate = true;
    this.shape = name;
  }

  private resize() {
    if (this.disposed) return;
    const rect = this.host.getBoundingClientRect();
    const w = Math.max(rect.width, 10);
    const h = Math.max(rect.height, 10);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.visH = 2 * Math.tan((this.fov * Math.PI) / 360) * this.camera.position.z;
    this.visW = this.visH * this.camera.aspect;
    this.material.uniforms.uScale.value = h / (2 * Math.tan((this.fov * Math.PI) / 360));
  }

  private toLocal(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
    if (Math.abs(nx) > 1.02 || Math.abs(ny) > 1.02) return null;
    return { nx, ny, x: nx * (this.visW / 2), y: ny * (this.visH / 2) };
  }

  private onMove = (e: PointerEvent) => {
    const p = this.toLocal(e.clientX, e.clientY);
    if (!p) {
      this.mouse = null;
      this.tilt.x *= 0.9;
      this.tilt.y *= 0.9;
      return;
    }
    this.mouse = { x: p.x, y: p.y };
    this.tilt.x = p.nx * 0.25;
    this.tilt.y = -p.ny * 0.12;
  };

  private onDown = (e: PointerEvent) => {
    const p = this.toLocal(e.clientX, e.clientY);
    if (!p || this.aShown < 0.05) return;
    const lx = (p.x - this.group.position.x) / this.scale;
    const ly = (p.y - this.group.position.y) / this.scale;
    const R = 0.9;
    const pos = this.posAttr.array as Float32Array;
    for (let i = 0; i < this.n; i++) {
      const dx = pos[i * 3] - lx;
      const dy = pos[i * 3 + 1] - ly;
      const d = Math.hypot(dx, dy);
      if (d < R && d > 0.0001) {
        const f = (1 - d / R) * 0.14;
        this.vel[i * 3] += (dx / d) * f;
        this.vel[i * 3 + 1] += (dy / d) * f;
        this.vel[i * 3 + 2] += (this.seed[i] - 0.5) * f * 2.2;
      }
    }
  };

  private frame = (nowMs: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    const t = nowMs / 1000;
    const dt = Math.min(0.05, Math.max(0.001, t - this.last));
    this.last = t;
    this.onFrame?.(t);

    // shape swap: disperse -> swap -> re-form
    let want = this.aTarget;
    if (this.pending) {
      want = 0;
      if (this.aShown < 0.03) {
        this.applyShape(this.pending);
        this.pending = null;
      }
    }
    const k = 1 - Math.pow(0.001, dt);
    this.aShown += (want - this.aShown) * k;
    this.offShown.x += (this.offFrac.x - this.offShown.x) * (1 - Math.pow(0.002, dt));
    this.offShown.y += (this.offFrac.y - this.offShown.y) * (1 - Math.pow(0.002, dt));
    this.beamOn += (this.beamTarget - this.beamOn) * k;

    this.group.position.set(this.offShown.x * this.visW, this.offShown.y * this.visH, 0);
    this.group.rotation.y += ((Math.sin(t * 0.28) * 0.32 + this.tilt.x) - this.group.rotation.y) * 0.06;
    this.group.rotation.x += ((Math.sin(t * 0.21) * 0.06 + this.tilt.y) - this.group.rotation.x) * 0.06;

    const a = this.aShown;
    const pos = this.posAttr.array as Float32Array;
    const { target, scatter, disp, vel, delay, seed } = this;
    const lx = this.mouse ? (this.mouse.x - this.group.position.x) / this.scale : 0;
    const ly = this.mouse ? (this.mouse.y - this.group.position.y) / this.scale : 0;
    const hasMouse = !!this.mouse && a > 0.05;
    const R = 0.42;
    const R2 = R * R;
    const drift = 0.5 * (1 - a) + 0.04;

    for (let i = 0; i < this.n; i++) {
      const ix = i * 3;
      let l = (a - delay[i] * 0.42) / 0.58;
      l = l < 0 ? 0 : l > 1 ? 1 : l;
      const e = l * l * (3 - 2 * l);
      const s = seed[i] * 6.2831;
      const dx = Math.sin(t * 0.35 + s) * 0.18 * drift;
      const dy = Math.cos(t * 0.31 + s * 1.7) * 0.18 * drift;
      const dz = Math.sin(t * 0.27 + s * 2.3) * 0.18 * drift;
      const x = (scatter[ix] + dx) * (1 - e) + target[ix] * e + disp[ix];
      const y = (scatter[ix + 1] + dy) * (1 - e) + target[ix + 1] * e + disp[ix + 1];
      const z = (scatter[ix + 2] + dz) * (1 - e) + target[ix + 2] * e + disp[ix + 2];

      if (hasMouse) {
        const mx = x - lx;
        const my = y - ly;
        const d2 = mx * mx + my * my;
        if (d2 < R2 && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const f = (1 - d / R) * 0.018;
          vel[ix] += (mx / d) * f;
          vel[ix + 1] += (my / d) * f;
          vel[ix + 2] += (seed[i] - 0.3) * f;
        }
      }
      // spring-back physics (friction + return force), as in the original sphere component
      vel[ix] *= 0.9;
      vel[ix + 1] *= 0.9;
      vel[ix + 2] *= 0.9;
      disp[ix] = (disp[ix] + vel[ix]) * 0.94;
      disp[ix + 1] = (disp[ix + 1] + vel[ix + 1]) * 0.94;
      disp[ix + 2] = (disp[ix + 2] + vel[ix + 2]) * 0.94;

      pos[ix] = x;
      pos[ix + 1] = y;
      pos[ix + 2] = z;
    }
    this.posAttr.needsUpdate = true;

    this.material.uniforms.uBeamOn.value = this.beamOn * a;
    this.material.uniforms.uBeam.value = Math.sin(t * 1.1) * 0.85;
    this.renderer.render(this.scene, this.camera);
  };
}
