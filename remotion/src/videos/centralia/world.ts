// Centralia Mine Fire (1962): a landfill burn reached anthracite seams,
// smoke/CO, 1979 hot gasoline, 1981 sinkhole rescue, buyouts, graffiti
// highway, fire still burning.
// update(id,f,camera) poses all (pure). Bridge look values unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 165, el: 20 }, 2: { az: 162 }, 3: { az: 162 }, 4: { az: 162 }, 5: { az: 165, el: 20 },
  6: { az: 162 }, 7: { az: 162 }, 8: { az: 162 }, 9: { az: 162 }, 10: { az: 165, el: 20 },
  11: { az: 162 }, 12: { az: 162 }, 13: { az: 162 }, 14: { az: 162 }, 15: { az: 165, el: 18 },
};
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private town = new THREE.Group(); private mine = new THREE.Group();
  private pit = new THREE.Group(); private cutaway = new THREE.Group();
  private street = new THREE.Group(); private gas = new THREE.Group();
  private yard = new THREE.Group(); private bbq = new THREE.Group();
  private attempts = new THREE.Group(); private empty = new THREE.Group();
  private highway = new THREE.Group();
  private flames: THREE.Mesh[] = []; private smoke: THREE.Mesh[] = [];
  private seamGlow: THREE.Mesh[] = []; private drops: THREE.Mesh[] = [];
  private smokeSpots: [number, number, number][] = [];
  private thermoCol: THREE.Mesh | null = null;
  private sinkhole: THREE.Mesh | null = null; private sinkRim: THREE.Mesh | null = null;
  private holeGlow: THREE.Mesh | null = null;
  private diggerArm: THREE.Group | null = null; private movingTruck: THREE.Group | null = null;
  private soilCover: THREE.Mesh | null = null; private soilCover2: THREE.Mesh | null = null;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9"), glassDark = M("glassDark", "#243a4c");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a"), orange = M("safetyOrange", "#e8762a");
    const navy = M("airlineNavy", "#2c4a7c"), teal = M("seaTeal", "#2f7fa3");
    const brass = M("brass", "#b07a3a"), rubber = M("rubber", "#2a2a30");
    const asphalt = M("asphalt", "#4a4f58"), tarmac = M("tarmac", "#8a8f96");

    const earth = M("earthBrown", "#8a6544"), earthD = M("earthDark", "#5e4230"), coalM = M("coalBlack", "#23262e");
    const glowMat = new THREE.MeshBasicMaterial({ color: "#ff7a26" });
    const glowMat2 = new THREE.MeshBasicMaterial({ color: "#ffc23a" });
    const flameMat = new THREE.MeshBasicMaterial({ color: "#ff8a2a", transparent: true, opacity: 0.92 });
    const flameMat2 = new THREE.MeshBasicMaterial({ color: "#ffd76a", transparent: true, opacity: 0.95 });
    const addFlame = (G: THREE.Group, x: number, y: number, z: number, s = 1) => {
      const fl = mesh(new THREE.ConeGeometry(0.38 * s, 2.3 * s, 10), flameMat, x, y + 1.15 * s, z);
      const fl2 = mesh(new THREE.ConeGeometry(0.22 * s, 1.55 * s, 10), flameMat2, x, y + 0.78 * s, z + 0.08);
      fl.castShadow = fl2.castShadow = false; fl.layers.set(NOINK); fl2.layers.set(NOINK);
      fl.userData.baseY = y; fl.userData.s = s; fl2.userData.baseY = y; fl2.userData.s = s * 0.7;
      G.add(fl, fl2); this.flames.push(fl, fl2);
    };
    const groundTrees = (G: THREE.Group, zBack: number, n = 11, bare = false) => {
      for (const [hx, hr, hc] of [[-34, 24, "#5e8c4a"], [0, 30, "#6e9c5e"], [36, 25, "#4a7a42"]] as const) {
        const hill = sph(M("hill" + hc, hc), hr, hx, -hr * 0.30, zBack - 26, 1.25, 0.52, 0.7);
        hill.castShadow = false; G.add(hill);
      }
      const b = new Batch();
      for (let i = 0; i < n; i++) prop(b, kit, i % 3 ? "tree_oak" : "tree_cone", -30 + i * 6.0, 0, zBack - (i % 3) * 2.5, 6 + (i % 4));
      b.build(G, false);
      if (bare) for (let i = 0; i < 5; i++) { // dead trees: trunk + bare branches
        const tx = -18 + i * 9;
        G.add(cyl(earthD, 0.16, 0.3, 4.6, tx, 2.3, -13 - (i % 2) * 3, 8));
        G.add(cableBetween(earthD, V(tx, 4.2, -13 - (i % 2) * 3), V(tx - 1.6, 5.8, -13 - (i % 2) * 3), 0.09));
        G.add(cableBetween(earthD, V(tx, 4.5, -13 - (i % 2) * 3), V(tx + 1.7, 6.1, -13 - (i % 2) * 3), 0.09));
      }
    };
    const houseAt = (G: THREE.Group, x: number, z: number, col: string, h = 5.2, roofCol = "#a34a3a") => {
      const hg = new THREE.Group(); hg.position.set(x, 0, z);
      hg.add(bx(M("house" + col, col), -2.8, 0, -2.3, 2.8, h, 2.3));
      const rf = mesh(new THREE.ConeGeometry(4.0, 2.3, 4), lam("roof" + roofCol, () => ({ map: roofHD(roofCol, roofCol === "#8f97a8") })), 0, h + 1.15, 0);
      rf.rotation.y = Math.PI / 4; rf.scale.set(1.12, 1, 0.85); hg.add(rf);
      for (const wx of [-1.4, 1.4]) hg.add(bx(glassSolid, wx - 0.55, h * 0.42, 2.3, wx + 0.55, h * 0.42 + 1.4, 2.42));
      hg.add(bx(earthD, -0.5, 0, 2.3, 0.5, 2.2, 2.44)); // door
      hg.add(bx(stone, 1.7, h + 0.6, -0.4, 2.3, h + 2.0, 0.4)); // chimney
      G.add(hg); return hg;
    };
    const housesRow = (G: THREE.Group, z: number, xs: number[]) => {
      const cols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8", "#d8cfae", "#e0c8b0", "#e8d9b8"];
      xs.forEach((x, i) => houseAt(G, x, z - (i % 2) * 2, cols[i % cols.length], 4.6 + ((i * 41) % 3), i % 2 ? "#8f97a8" : "#a34a3a"));
    };
    const townBase = (G: THREE.Group, grassKey: string) => {
      const b = new Batch();
      b.add(quadUp(-160, 160, -130, 80, 90, 60, -0.06), lam(grassKey, () => ({ map: grassHD() })));
      b.add(quadUp(-34, 34, -3.2, 4.6, 22, 3, 0.0), asphalt); // main street
      b.build(G, false);
      for (let i = 0; i < 9; i++) G.add(bx(white, -28 + i * 7, 0.02, 0.45, -24.5 + i * 7, 0.1, 0.85));
      G.add(bx(stone, -34, 0.02, 4.6, 34, 0.14, 5.6)); // sidewalk
    };
    const cracks = (G: THREE.Group, n: number, glow = true, zBase = 0.7) => {
      for (let i = 0; i < n; i++) {
        let x = -16 + i * (32 / Math.max(1, n - 1)) + ((i * 37) % 5) - 2, z = zBase + ((i * 53) % 7) - 3;
        for (let sgm = 0; sgm < 4; sgm++) {
          const nx = x + 1.6 + ((i + sgm) % 3) * 0.5, nz = z + (((i * 7 + sgm * 3) % 5) - 2) * 0.55;
          const seg = cableBetween(coalM, V(x, 0.06, z), V(nx, 0.06, nz), 0.09);
          seg.scale.y = 0.35; G.add(seg);
          if (glow) { const gl = cableBetween(glowMat, V(x, 0.09, z), V(nx, 0.09, nz), 0.05); gl.scale.y = 0.4; gl.castShadow = false; gl.layers.set(NOINK); G.add(gl); }
          x = nx; z = nz;
        }
        this.smokeSpots.push([x - 3, 0.3, z]);
      }
    };
    // smoke puffs (global, repositioned per shot from smokeSpots of active set is complex:
    // instead puffs rise from fixed street crack points, visible in smoke shots)
    for (let i = 0; i < 30; i++) {
      const sm = sph(new THREE.MeshBasicMaterial({ color: "#8a9098", transparent: true, opacity: 0.5 }), 0.5, 0, 0, 0);
      sm.castShadow = false; sm.visible = false; sm.layers.set(NOINK); this.smoke.push(sm); R.add(sm);
    }
    // ---------- town (hook / unluckily / callback): street, houses, church, cracks ----------
    {
      const G = this.town; townBase(G, "townGrass");
      housesRow(G, -12, [-22, -13, -4, 5, 14, 23]);
      // church with steeple (right)
      const ch = new THREE.Group(); ch.position.set(19, 0, -20);
      ch.add(bx(white, -3, 0, -2.5, 3, 6.5, 2.5));
      const crf = mesh(new THREE.ConeGeometry(4.2, 2.6, 4), M("churchRoof", "#5e6a7a"), 0, 7.8, 0); crf.rotation.y = Math.PI / 4; crf.scale.set(1.1, 1, 0.85); ch.add(crf);
      ch.add(bx(white, -0.9, 6.5, 1.2, 0.9, 10.5, 2.6));
      const spire = mesh(new THREE.ConeGeometry(1.5, 3.2, 4), M("spire", "#3d5a6e"), 0, 12.1, 1.9); spire.rotation.y = Math.PI / 4; ch.add(spire);
      ch.add(bx(glassDark, -0.6, 2.4, 2.5, 0.6, 5.2, 2.62));
      G.add(ch);
      groundTrees(G, -19, 11, true);
      cracks(G, 6, true, 0.7);
      for (const px of [-10, 0, 10]) { G.add(cyl(steelD, 0.09, 0.11, 5.4, px, 2.7, 5.9, 8)); G.add(bx(steelD, px - 1.1, 5.0, 5.82, px + 1.1, 5.18, 5.98)); }
      R.add(G);
    }
    // ---------- mine town (setting): headframe, coal piles, carts ----------
    {
      const G = this.mine; townBase(G, "mineGrass");
      housesRow(G, -13, [-23, -14, 14, 23]);
      // headframe tower centre-back
      const hf = new THREE.Group(); hf.position.set(0, 0, -18);
      for (const [lx, lz] of [[-2.6, -1.6], [2.6, -1.6], [-2.6, 1.6], [2.6, 1.6]] as const)
        hf.add(cableBetween(steelD, V(lx, 0, lz), V(lx * 0.35, 11, lz * 0.35), 0.22));
      for (const hy of [3.2, 6.4, 9.4]) hf.add(bx(steelD, -2.4 + hy * 0.12, hy, -1.5 + hy * 0.08, 2.4 - hy * 0.12, hy + 0.35, 1.5 - hy * 0.08));
      const wheel = mesh(new THREE.TorusGeometry(1.35, 0.2, 10, 26), steelD, 0, 11.6, 0); hf.add(wheel);
      hf.add(cableBetween(steelD, V(0, 11.6, 0), V(0, 2.2, 0), 0.07));
      hf.add(bx(steel, -1.1, 0.4, -1.1, 1.1, 2.2, 1.1)); // cage
      G.add(hf);
      G.add(bx(cream, -6.5, 0, -21.5, 6.5, 2.7, -17.5)); G.add(bx(red, -6.8, 2.7, -21.8, 6.8, 3.25, -17.2)); // engine house behind
      for (const cx of [-9, 9.5]) { const pile = mesh(new THREE.ConeGeometry(3.4, 2.8, 14), coalM, cx, 1.4, -9); G.add(pile); }
      for (let i = 0; i < 3; i++) { // coal carts on rails
        const cart = new THREE.Group(); cart.position.set(-7 + i * 5.2, 0, -6.2);
        cart.add(bx(steelD, -1.5, 0.7, -0.9, 1.5, 1.9, 0.9));
        cart.add(sph(coalM, 1.25, 0, 1.95, 0, 1.15, 0.45, 0.7));
        for (const [wx, wz] of [[-1.0, 0.95], [1.0, 0.95], [-1.0, -0.95], [1.0, -0.95]] as const) {
          const wh = cyl(rubber, 0.42, 0.42, 0.22, wx, 0.42, wz, 14); wh.rotation.x = Math.PI / 2; cart.add(wh);
        }
        G.add(cart);
      }
      G.add(bx(steel, -14, 0.06, -7.15, 14, 0.16, -6.95)); G.add(bx(steel, -14, 0.06, -5.45, 14, 0.16, -5.25));
      groundTrees(G, -24);
      R.add(G);
    }
    // ---------- landfill pit (burn / seemed out): terraced pit, trash, cemetery, fire truck ----------
    {
      const G = this.pit, b = new Batch();
      b.add(quadUp(-160, 160, -130, 80, 90, 60, -0.06), lam("pitGrass", () => ({ map: grassHD() })));
      b.build(G, false);
      // terraced pit: stepped earth rings descending to centre
      G.add(bx(earth, -13, -0.4, -10, 13, 0.55, 7));
      G.add(bx(earthD, -10.5, 0.1, -8, 10.5, 0.95, 5));
      G.add(bx(M("pitFloor", "#6e5138"), -8, 0.55, -6, 8, 1.25, 3.2));
      const trashCols = ["#c9c2b0", "#9aa48e", "#b08a6a", "#7a8a9a", "#c2a878"];
      for (let i = 0; i < 16; i++) {
        const tx = -6.5 + ((i * 47) % 130) / 10, tz = -4.6 + ((i * 31) % 70) / 10;
        G.add(bx(M("trash" + (i % 5), trashCols[i % 5]), tx - 0.7, 1.25, tz - 0.5, tx + 0.7, 1.25 + 0.55 + (i % 3) * 0.3, tz + 0.5));
      }
      for (let i = 0; i < 7; i++) addFlame(G, -5.4 + i * 1.8, 1.7, -2.6 + (i % 3) * 1.5, 1.25);
      // cemetery right: headstones + fence
      for (let i = 0; i < 8; i++) {
        const hx = 14.5 + (i % 4) * 2.6, hz = -7 + Math.floor(i / 4) * 3.4;
        G.add(bx(stone, hx - 0.45, 0, hz - 0.14, hx + 0.45, 1.5 + (i % 3) * 0.25, hz + 0.14));
        G.add(sph(stone, 0.45, hx, 1.5 + (i % 3) * 0.25, hz, 1, 0.6, 0.32));
      }
      for (let i = 0; i < 9; i++) G.add(bx(steelD, 13.2 + i * 1.35, 0, -3.4, 13.34 + i * 1.35, 1.25, -3.26));
      G.add(bx(steelD, 13.2, 1.05, -3.36, 24.2, 1.2, -3.3));
      housesRow(G, -17, [-20, -11, 18]);
      groundTrees(G, -22);
      // fire truck left foreground
      const truck = new THREE.Group(); truck.position.set(-11.5, 0, 4.2); truck.rotation.y = 0.35;
      truck.add(bx(red, -2.6, 0.7, -1.05, 1.2, 2.5, 1.05));
      truck.add(bx(red, 1.2, 0.6, -0.95, 3.0, 1.9, 0.95));
      truck.add(bx(glassDark, 2.1, 1.25, -0.97, 2.95, 1.85, 0.97));
      truck.add(bx(steel, -2.4, 2.75, -0.4, 1.6, 3.0, 0.4)); // ladder
      truck.add(bx(white, -2.6, 1.55, 1.05, 1.2, 1.85, 1.12));
      for (const [wx, wz] of [[-1.7, 1.05], [2.0, 1.0], [-1.7, -1.05], [2.0, -1.0]] as const) {
        const wh = cyl(rubber, 0.62, 0.62, 0.34, wx, 0.62, wz, 16); wh.rotation.x = Math.PI / 2; truck.add(wh);
      }
      G.add(truck);
      R.add(G);
    }
    // ---------- cutaway (crept): strata diorama, glowing seam, tunnels ----------
    {
      const G = this.cutaway, b = new Batch();
      b.add(quadUp(-160, 160, -130, 80, 90, 60, -0.06), lam("cutGrass", () => ({ map: grassHD() })));
      b.build(G, false);
      const Z = -4;
      G.add(bx(M("topsoil", "#7a5c3e"), -17, 4.6, Z - 2.5, 17, 6.2, Z + 2.5));
      G.add(bx(M("rockLayer", "#9a8a76"), -17, 2.2, Z - 2.5, 17, 4.6, Z + 2.5));
      G.add(bx(coalM, -17, 0.4, Z - 2.5, 17, 2.2, Z + 2.5)); // anthracite seam
      G.add(bx(M("deepRock", "#6e5c4c"), -17, -1.6, Z - 2.5, 17, 0.4, Z + 2.5));
      // tunnel arches in the seam face
      for (const tx of [-11, -3.5, 4, 11.5]) {
        G.add(bx(black, tx - 1.5, 0.45, Z + 2.5, tx + 1.5, 2.15, Z + 2.72));
        G.add(sph(black, 1.5, tx, 2.15, Z + 2.6, 1, 0.55, 0.12));
        G.add(bx(wood, tx - 1.7, 0.45, Z + 2.62, tx - 1.42, 2.3, Z + 2.8));
        G.add(bx(wood, tx + 1.42, 0.45, Z + 2.62, tx + 1.7, 2.3, Z + 2.8));
      }
      // glowing fire front patches along seam (creep in update via scale/pos)
      for (let i = 0; i < 9; i++) {
        const gp = sph(i % 2 ? glowMat : glowMat2, 0.85, -14 + i * 3.4, 1.25, Z + 2.85, 1.5, 0.75, 0.3);
        gp.castShadow = false; gp.layers.set(NOINK); gp.userData.i = i; G.add(gp); this.seamGlow.push(gp);
      }
      for (let i = 0; i < 5; i++) addFlame(G, -12 + i * 5.5, 0.5, Z + 3.1, 0.95);
      // little houses on top of the strata
      for (const hx of [-12, -4, 4.5, 12.5]) {
        const hg = new THREE.Group(); hg.position.set(hx, 6.2, Z);
        hg.add(bx(cream, -1.9, 0, -1.5, 1.9, 3.0, 1.5));
        const rf = mesh(new THREE.ConeGeometry(2.8, 1.7, 4), M("cutRoof", "#a34a3a"), 0, 3.85, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.1, 1, 0.85); hg.add(rf);
        hg.add(bx(glassSolid, -1.1, 1.1, 1.5, -0.2, 2.2, 1.6)); hg.add(bx(glassSolid, 0.4, 1.1, 1.5, 1.3, 2.2, 1.6));
        G.add(hg);
      }
      groundTrees(G, -20);
      R.add(G);
    }
    // ---------- street smoke (basements hot): town + open glowing basement house ----------
    {
      const G = this.street; townBase(G, "streetGrass");
      housesRow(G, -13, [-21, -12, 12, 21]);
      const hg = new THREE.Group(); hg.position.set(0, 0, -11);
      hg.add(bx(M("hotHouse", "#e3c2a8"), -3.4, 1.5, -2.6, 3.4, 6.4, 2.6));
      const rf = mesh(new THREE.ConeGeometry(4.7, 2.6, 4), M("hotRoof", "#8f97a8"), 0, 7.7, 0);
      rf.rotation.y = Math.PI / 4; rf.scale.set(1.12, 1, 0.85); hg.add(rf);
      hg.add(bx(earthD, -3.4, 0, -2.6, 3.4, 1.5, 0.6)); // basement walls (front open)
      const basementGlow = bx(glowMat, -3.1, 0.15, 0.6, 3.1, 1.35, 0.78);
      basementGlow.castShadow = false; basementGlow.layers.set(NOINK); hg.add(basementGlow);
      for (const wx of [-1.9, 1.9]) hg.add(bx(glowMat2, wx - 0.6, 3.4, 2.6, wx + 0.6, 5.0, 2.72));
      G.add(hg);
      groundTrees(G, -20, 11, true);
      cracks(G, 7, true, 0.7);
      R.add(G);
    }
    // ---------- gas station (172F): canopy, pumps, underground tank, thermometer ----------
    {
      const G = this.gas, b = new Batch();
      b.add(quadUp(-160, 160, -130, 80, 90, 60, -0.06), lam("gasGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-26, 26, -12, 9, 18, 7, 0.0), tarmac);
      b.build(G, false);
      housesRow(G, -19, [-19, 19]);
      G.add(bx(cream, -6.5, 0, -13.5, 6.5, 4.6, -9.5)); // station building
      G.add(bx(red, -6.8, 4.6, -13.8, 6.8, 5.3, -9.2));
      for (let i = 0; i < 4; i++) G.add(bx(glassSolid, -5 + i * 3.3 - 1.1, 1.2, -9.5, -5 + i * 3.3 + 1.1, 3.6, -9.38));
      // canopy + pumps
      G.add(bx(white, -7.5, 5.6, -5.5, 7.5, 6.3, 1.5));
      G.add(bx(red, -7.5, 5.25, -5.5, 7.5, 5.6, 1.5));
      for (const px of [-6.5, 6.5]) G.add(cyl(steelD, 0.22, 0.22, 5.6, px, 2.8, -2, 10));
      for (const px of [-3.6, 0, 3.6]) {
        G.add(bx(red, px - 0.65, 0, -2.7, px + 0.65, 2.3, -1.7));
        G.add(bx(white, px - 0.45, 1.35, -1.7, px + 0.45, 2.05, -1.6));
        const globe = sph(glowMat2, 0.42, px, 2.75, -2.2); globe.castShadow = false; globe.layers.set(NOINK); G.add(globe);
      }
      // earth cutaway front-right with underground tank
      G.add(bx(earth, 2.2, -0.2, 3.4, 10.2, 1.7, 5.6));
      const tank = cyl(steel, 1.05, 1.05, 5.6, 6.1, 0.85, 5.75, 18); tank.rotation.z = Math.PI / 2; G.add(tank);
      G.add(bx(M("fuelAmber2", "#e8a33a"), 3.9, 0.35, 6.55, 8.3, 1.15, 6.75));
      // big thermometer left: tube + red column (scale.y animated) + bulb
      const th = new THREE.Group(); th.position.set(-3.4, 0, 3.2);
      th.add(bx(white, -0.85, 0.6, -0.18, 0.85, 6.6, 0.18));
      th.add(bx(glassSolid, -0.3, 1.3, 0.18, 0.3, 6.1, 0.34));
      const col = bx(new THREE.MeshBasicMaterial({ color: "#d92a2a" }), -0.2, 1.35, 0.34, 0.2, 6.0, 0.44);
      col.castShadow = false; col.layers.set(NOINK); th.add(col); this.thermoCol = col;
      const bulb = sph(new THREE.MeshBasicMaterial({ color: "#d92a2a" }), 0.62, 0, 0.95, 0.3);
      bulb.castShadow = false; bulb.layers.set(NOINK); th.add(bulb);
      for (let i = 0; i < 6; i++) th.add(bx(black, 0.36, 1.7 + i * 0.8, 0.18, 0.72, 1.82 + i * 0.8, 0.3));
      G.add(th);
      groundTrees(G, -23);
      R.add(G);
    }
    // ---------- backyard (sinkhole): house, fence, tree+root, hole ----------
    {
      const G = this.yard, b = new Batch();
      b.add(quadUp(-160, 160, -130, 80, 90, 60, -0.06), lam("yardGrass", () => ({ map: grassHD() })));
      b.build(G, false);
      houseAt(G, -7.5, -12, "#e8d9b8", 5.6); houseAt(G, 8.5, -13, "#c9d4dc", 5.0, "#8f97a8");
      // fence across
      for (let i = 0; i < 19; i++) G.add(bx(planks, -15 + i * 1.6, 0, -6.5, -13.55 + i * 1.6, 1.9 + (i % 2) * 0.18, -6.32));
      G.add(bx(wood, -15, 1.35, -6.42, 14.5, 1.55, -6.3));
      // big tree right with exposed root toward hole
      const tree = new THREE.Group(); tree.position.set(5.2, 0, -3.4);
      tree.add(cyl(earthD, 0.42, 0.7, 5.6, 0, 2.8, 0, 12));
      tree.add(sph(M("canopy", "#5e8c4a"), 3.1, 0, 7.4, 0, 1.15, 0.85, 1));
      tree.add(sph(M("canopy2", "#6e9c5e"), 2.2, -2.0, 6.2, 0.6, 1, 0.8, 1));
      tree.add(sph(M("canopy3", "#4a7a42"), 2.0, 2.1, 6.4, -0.4, 1, 0.8, 1));
      G.add(tree);
      G.add(cableBetween(earthD, V(4.7, 0.55, -2.6), V(1.2, 0.28, 0.6), 0.24)); // exposed root
      G.add(cableBetween(earthD, V(1.2, 0.28, 0.6), V(-0.4, 0.16, 1.3), 0.15));
      // sinkhole: black cone/disc + cracked rim (scale animated)
      const hole = mesh(new THREE.CylinderGeometry(2.5, 0.7, 1.6, 22), black, 0, -0.55, 1.2);
      hole.castShadow = false; G.add(hole); this.sinkhole = hole;
      const rim = mesh(new THREE.TorusGeometry(2.55, 0.34, 8, 24), earth, 0, 0.16, 1.2);
      rim.rotation.x = Math.PI / 2; rim.scale.set(1, 1, 0.45); G.add(rim); this.sinkRim = rim;
      const holeGlow = sph(glowMat, 1.15, 0, -0.5, 1.2, 1.4, 0.4, 1.4);
      holeGlow.castShadow = false; holeGlow.layers.set(NOINK); G.add(holeGlow); this.holeGlow = holeGlow;
      cracks(G, 3, false, 3.4);
      groundTrees(G, -24, 7);
      const bb = new Batch();
      prop(bb, kit, "plant_bushLarge", -11, 0, -4, 2.4); prop(bb, kit, "flower_redA", -4, 0, 4.6, 1.2);
      prop(bb, kit, "flower_yellowA", 8, 0, 4.2, 1.2); prop(bb, kit, "tree_oak", -15, 0, -14, 8);
      bb.build(G, false);
      R.add(G);
    }
    // ---------- barbecue analogy: floorboards, coals under, coal cellar ----------
    {
      const G = this.bbq, b = new Batch();
      b.add(quadUp(-160, 160, -130, 80, 90, 60, -0.06), lam("bbqGrass", () => ({ map: grassHD() })));
      b.build(G, false);
      housesRow(G, -18, [-18, 18]);
      // raised floorboard platform (cutaway front)
      for (let i = 0; i < 9; i++) G.add(bx(planks, -8 + i * 1.85, 3.1, -4.5, -6.35 + i * 1.85, 3.5, 3.5));
      for (const px of [-7.6, 7.6]) for (const pz of [-4, 3]) G.add(bx(wood, px - 0.3, 0, pz - 0.3, px + 0.3, 3.1, pz + 0.3));
      G.add(bx(cream, -8, 3.5, -5.2, 8, 8.6, -4.5)); // house wall behind
      G.add(bx(glassSolid, -5.6, 5.2, -4.5, -2.6, 7.6, -4.38)); G.add(bx(glassSolid, 2.6, 5.2, -4.5, 5.6, 7.6, -4.38));
      const rf = mesh(new THREE.ConeGeometry(10.5, 3.4, 4), M("bbqRoof", "#a34a3a"), 0, 10.3, -4.8);
      rf.rotation.y = Math.PI / 4; rf.scale.set(1.05, 1, 0.4); G.add(rf);
      // barbecue grill on the floorboards
      const grill = new THREE.Group(); grill.position.set(-3.4, 3.5, 0.6);
      grill.add(sph(black, 1.35, 0, 1.55, 0, 1, 0.62, 1));
      grill.add(sph(glowMat, 1.1, 0, 2.05, 0, 1, 0.32, 1));
      for (let i = 0; i < 3; i++) { const leg = cyl(steelD, 0.07, 0.07, 1.5, Math.cos(i * 2.1) * 0.85, 0.75, Math.sin(i * 2.1) * 0.85, 8); grill.add(leg); }
      G.add(grill);
      addFlame(G, -3.4, 5.55, 0.6, 1.0);
      // glowing coals under the floorboards + coal cellar pile
      for (let i = 0; i < 10; i++) {
        const cg = sph(i % 2 ? glowMat : coalM, 0.3, -5.6 + i * 1.2, 0.35, 1.3 + (i % 3) * 0.45, 1.1, 1.0, 1);
        if (i % 2) { cg.castShadow = false; cg.layers.set(NOINK); }
        G.add(cg);
      }
      for (let i = 0; i < 5; i++) addFlame(G, -4.6 + i * 2.3, 0.6, 1.7, 0.6);
      const cellar = mesh(new THREE.ConeGeometry(3.6, 2.9, 14), coalM, 6.8, 1.45, -1.6); G.add(cellar);
      G.add(bx(wood, 4.6, 0, 1.9, 9.2, 0.5, 2.3)); // cellar hatch frame
      groundTrees(G, -22);
      R.add(G);
    }
    // ---------- attempts + buyouts: digger, hose, dirt, moving truck ----------
    {
      const G = this.attempts; townBase(G, "attemptGrass");
      housesRow(G, -13, [-21, -12, 13, 22]);
      // excavator left
      const ex = new THREE.Group(); ex.position.set(-6.8, 0, -2.5); ex.scale.setScalar(0.9); ex.rotation.y = 0.5;
      ex.add(bx(steelD, -2.2, 0.15, -1.15, 2.2, 0.85, 1.15)); // tracks
      ex.add(bx(yellow, -1.9, 0.85, -1.25, 1.7, 2.5, 1.25));
      ex.add(bx(glassDark, 0.5, 1.5, 0.55, 1.65, 2.45, 1.28));
      const arm = new THREE.Group(); arm.position.set(1.6, 2.3, 0);
      arm.add(bx(yellow, 0, -0.32, -0.3, 4.6, 0.32, 0.3));
      const fore = bx(yellow, 4.3, -2.6, -0.26, 4.9, 0.2, 0.26); arm.add(fore);
      arm.add(bx(steelD, 4.05, -3.35, -0.75, 5.35, -2.55, 0.75)); // bucket
      ex.add(arm); this.diggerArm = arm;
      G.add(ex);
      const dirt = mesh(new THREE.ConeGeometry(2.0, 1.6, 14), earth, -1.8, 0.8, 1.6); G.add(dirt);
      cracks(G, 4, true, 0.7);
      // hose arc droplets (animated in update)
      for (let i = 0; i < 16; i++) {
        const dr = sph(new THREE.MeshBasicMaterial({ color: "#7fc4e8" }), 0.17, 0, 0, 0);
        dr.castShadow = false; dr.visible = false; dr.layers.set(NOINK); this.drops.push(dr); R.add(dr);
      }
      // moving truck right (rolls in update)
      const mt = new THREE.Group();
      mt.add(bx(white, -3.4, 0.9, -1.35, 1.4, 3.9, 1.35));
      mt.add(bx(M("truckBlue", "#2c6aa8"), 1.4, 0.75, -1.2, 3.6, 2.6, 1.2));
      mt.add(bx(glassDark, 2.7, 1.7, -1.22, 3.55, 2.5, 1.22));
      mt.add(bx(orange, -3.4, 2.2, 1.35, 1.4, 2.75, 1.44));
      for (const [wx, wz] of [[-2.2, 1.35], [2.5, 1.2], [-2.2, -1.35], [2.5, -1.2]] as const) {
        const wh = cyl(rubber, 0.68, 0.68, 0.36, wx, 0.68, wz, 16); wh.rotation.x = Math.PI / 2; mt.add(wh);
      }
      // furniture on the back: sofa + boxes
      mt.add(bx(M("sofa", "#7a9a5e"), -4.6, 1.0, -0.9, -3.5, 2.1, 0.9));
      mt.add(bx(M("crate", "#c9a35e"), -4.5, 2.1, -0.7, -3.6, 3.0, 0.7));
      G.add(mt); this.movingTruck = mt;
      groundTrees(G, -20, 11, true);
      R.add(G);
    }
    // ---------- empty lots (demolished): foundations, few houses ----------
    {
      const G = this.empty; townBase(G, "emptyGrass");
      housesRow(G, -13, [-20, 20]);
      for (const fx of [-11, -2, 7]) { // foundation outlines + rubble
        G.add(bx(stone, fx - 3.4, 0, -13.5, fx + 3.4, 0.55, -12.9));
        G.add(bx(stone, fx - 3.4, 0, -8.6, fx + 3.4, 0.55, -8.0));
        G.add(bx(stone, fx - 3.4, 0, -13.5, fx - 2.8, 0.55, -8.0));
        G.add(bx(stone, fx + 2.8, 0, -13.5, fx + 3.4, 0.55, -8.0));
        for (let i = 0; i < 5; i++) G.add(bx(M("rubble" + i, ["#b8ab94", "#9a8a76", "#c2b49a"][i % 3]),
          fx - 2.4 + ((i * 37) % 48) / 10, 0, -12.4 + ((i * 29) % 36) / 10, fx - 1.5 + ((i * 37) % 48) / 10, 0.5 + (i % 3) * 0.3, -11.6 + ((i * 29) % 36) / 10));
        const weeds = new Batch(); prop(weeds, kit, "grass_large", fx, 0, -10.5, 1.6); weeds.build(G, false);
      }
      // one remaining house centre-right with warm windows
      const keep = houseAt(G, 12.5, -11, "#e8d9b8", 5.4);
      keep.add(bx(glowMat2, -1.95, 2.27, 2.42, -0.85, 3.67, 2.54));
      groundTrees(G, -20, 11, true);
      cracks(G, 5, true, 0.7);
      R.add(G);
    }
    // ---------- graffiti highway: cracked road, colour patches, soil cover ----------
    {
      const G = this.highway, b = new Batch();
      b.add(quadUp(-160, 160, -130, 80, 90, 60, -0.06), lam("hwyGrass", () => ({ map: grassHD() })));
      b.build(G, false);
      const road = new THREE.Group(); road.rotation.y = -0.16; G.add(road);
      road.add(bx(asphalt, -30, -0.05, -4.6, 30, 0.22, 4.6));
      for (const lz of [-3.9, 3.9]) road.add(bx(white, -30, 0.22, lz - 0.16, 30, 0.3, lz + 0.16));
      for (let i = 0; i < 10; i++) road.add(bx(yellow, -27 + i * 6, 0.22, -0.18, -23.8 + i * 6, 0.3, 0.18));
      // buckled slabs
      for (let i = 0; i < 6; i++) {
        const slab = bx(M("slab" + i, "#5a5f68"), -14 + i * 5.4, 0.22, -2.6 + (i % 3) * 2.2, -10.2 + i * 5.4, 0.52, -0.4 + (i % 3) * 2.2);
        slab.rotation.z = (i % 2 ? 1 : -1) * 0.055; slab.rotation.x = (i % 3 - 1) * 0.04; road.add(slab);
      }
      // graffiti: colourful flat shapes (no text) on the asphalt
      const grafCols = ["#e83a7a", "#2ac4c9", "#ffd23a", "#7a4ae8", "#3ec95e", "#ff7a26", "#2a7ae8", "#e83a3a"];
      for (let i = 0; i < 26; i++) {
        const gx = -17 + ((i * 53) % 340) / 10, gz = -3.6 + ((i * 37) % 72) / 10;
        const gm = new THREE.MeshBasicMaterial({ color: grafCols[i % grafCols.length] });
        let shape: THREE.Mesh;
        if (i % 3 === 0) { shape = sph(gm, 0.85, gx, 0.34, gz, 1.5, 0.12, 0.9); }
        else if (i % 3 === 1) { shape = bx(gm, gx - 1.1, 0.3, gz - 0.32, gx + 1.1, 0.4, gz + 0.32); shape.rotation.y = (i % 5) * 0.35; }
        else { shape = mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.1, 5), gm, gx, 0.34, gz); }
        shape.castShadow = false; shape.layers.set(NOINK); road.add(shape);
      }
      // soil cover mound (grows in update)
      const soil = sph(earth, 4.2, 9, -0.6, 0.5, 1.7, 0.42, 1.05);
      road.add(soil); this.soilCover = soil;
      const soil2 = sph(earthD, 3.0, 3.5, -0.7, -1.6, 1.5, 0.4, 1.0);
      road.add(soil2); this.soilCover2 = soil2;
      // barriers + dead trees + distant houses
      for (const bxX of [-13, 13]) {
        G.add(bx(orange, bxX - 2.2, 0.9, 5.6, bxX + 2.2, 1.5, 5.85));
        G.add(bx(white, bxX - 2.2, 1.12, 5.85, bxX + 2.2, 1.32, 5.92));
        for (const lx of [-1.8, 1.8]) G.add(bx(steelD, bxX + lx - 0.12, 0, 5.62, bxX + lx + 0.12, 0.95, 5.86));
      }
      housesRow(G, -18, [-19, 19]);
      groundTrees(G, -15, 11, true);
      R.add(G);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }


  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 135, 160);
    if (s.light === "golden") Rr = Math.max(Rr, 72);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = this.fog.color;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = id !== 5 && id !== 11;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.town.visible = id === 1 || id === 10 || id === 15;
    this.mine.visible = id === 2;
    this.pit.visible = id === 3 || id === 4;
    this.cutaway.visible = id === 5;
    this.street.visible = id === 6;
    this.gas.visible = id === 7;
    this.yard.visible = id === 8 || id === 9;
    this.bbq.visible = id === 11;
    this.attempts.visible = id === 12;
    this.empty.visible = id === 13;
    this.highway.visible = id === 14;
    // flames: landfill blazes then dies to embers; cutaway/bbq flames steady
    const flameK = id === 3 ? smooth((tau - 10.412) / 1.2) : id === 4 ? Math.max(0.12, 1 - smooth((tau - 13.771) / 2.2) * 0.88) : 1;
    this.flames.forEach((fl, i) => {
      const parentVisible = (fl.parent as THREE.Group)?.visible;
      fl.visible = !!parentVisible;
      if (!fl.visible) return;
      const flick = 0.86 + 0.22 * Math.sin(tau * 11 + i * 1.7) + 0.1 * Math.sin(tau * 23 + i);
      const s = fl.userData.s as number;
      fl.scale.set(flameK * (2 - flick) * 0.9 + 0.1, Math.max(0.05, flameK * flick), flameK);
      fl.position.y = (fl.userData.baseY as number) + 1.15 * s * Math.max(0.05, flameK * flick) * (s > 0.8 ? 1 : 0.68);
      fl.rotation.y = tau * 2 + i;
    });
    // seam glow creeps along the coal (shot 5)
    const creep = id === 5 ? smooth((tau - 18.677) / 3.4) : 1;
    this.seamGlow.forEach((gp) => {
      const on = creep * 9.5 > (gp.userData.i as number);
      gp.visible = id === 5 && on;
      const pulse = 0.9 + 0.18 * Math.sin(tau * 6 + (gp.userData.i as number) * 1.3);
      gp.scale.set(1.5 * pulse, 0.75 * pulse, 0.3);
    });
    // thermometer column rises to 172F (shot 7)
    if (this.thermoCol) {
      const rise = id === 7 ? 0.25 + smooth((tau - 29.368) / 2.2) * 0.75 : 1;
      this.thermoCol.scale.y = rise;
      this.thermoCol.position.y = -2.325 * (1 - rise);
    }
    // sinkhole opens (shot 8) and steams (8-9)
    const openK = id === 8 ? smooth((tau - 34.536) / 0.85) : 1;
    if (this.sinkhole) { this.sinkhole.scale.set(Math.max(0.04, openK * 0.62), 1, Math.max(0.04, openK * 0.62)); this.sinkhole.visible = openK > 0.03; }
    if (this.sinkRim) { this.sinkRim.scale.set(Math.max(0.04, openK * 0.62), Math.max(0.04, openK * 0.62), 0.45); this.sinkRim.visible = openK > 0.03; }
    if (this.holeGlow) { this.holeGlow.visible = openK > 0.4; this.holeGlow.scale.set(0.9 * openK, 0.4, 0.9 * openK); }
    // digger arm + hose + moving truck (shot 12)
    if (this.diggerArm) this.diggerArm.rotation.z = id === 12 ? Math.sin(tau * 1.5) * 0.16 - smooth((tau - 51.809) / 1.0) * 0.22 : 0;
    if (this.movingTruck) {
      const roll = id === 12 ? smooth((tau - 52.0) / 1.6) : 0;
      this.movingTruck.position.set(15.5 - roll * 8.3, 0, 0.6);
      this.movingTruck.rotation.y = Math.PI;
    }
    this.drops.forEach((dr, i) => {
      dr.visible = id === 12 && tau > 50.416 && tau < 52.2;
      if (!dr.visible) return;
      const age = ((tau * 1.15 + i / 16) % 1);
      dr.position.set(3.8 - age * 6.4, 3.4 + Math.sin(age * Math.PI) * 2.0 - age * age * 1.6, 2.6 + Math.sin(i * 2.9) * 0.35);
      dr.scale.setScalar(1.15 - age * 0.4);
    });
    // soil covers graffiti highway (shot 14)
    const soilK = id === 14 ? 0.18 + smooth((tau - 62.369) / 0.9) * 0.82 : 1;
    if (this.soilCover) this.soilCover.scale.set(1.7 * soilK, 0.42 * soilK, 1.05 * soilK);
    if (this.soilCover2) this.soilCover2.scale.set(1.5 * soilK, 0.4 * soilK, 1.0 * soilK);
    // smoke puffs rising from street cracks / hole / pit
    const smokeShots = [1, 4, 6, 8, 9, 10, 13, 15];
    const smokeOn = smokeShots.includes(id) && !(id === 8 && tau < 34.536);
    const spots: [number, number, number][] = (id === 8 || id === 9)
      ? [[0, 0.4, 1.2], [0.7, 0.4, 0.6], [-0.7, 0.4, 1.8]]
      : id === 4 ? [[-3, 2.2, -2], [1.5, 2.2, -1], [4.5, 2.2, -3]]
      : [[-11, 0.3, 0.6], [-4.5, 0.3, -0.6], [2, 0.3, 0.9], [8.5, 0.3, -0.4], [14, 0.3, 0.7], [-7.5, 0.3, 2.6]];
    this.smoke.forEach((sm, i) => {
      sm.visible = smokeOn;
      if (!smokeOn) return;
      const spot = spots[i % spots.length];
      const age = ((tau * 0.16 + i / 30) % 1);
      sm.position.set(spot[0] + Math.sin(age * 5 + i) * 0.55 + age * 1.6, spot[1] + age * 4.6, spot[2] + Math.cos(age * 4 + i) * 0.3);
      sm.scale.setScalar(0.28 + age * 0.95);
      (sm.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - age * 0.6);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
