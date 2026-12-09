// Centralia Mine Fire. Timed to words.json (217 words, 69.498 s).
export const FPS = 30;
export const TOTAL = 2085;
export const D0 = 0.0;
export const PARK: V3 = [150, D0, -150];
export const POND_AT: V3 = [150, D0, -150];
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const BURN = 0.631; // set fire
export const GROUND = 2.218; // ground has burned
export const LANDFILL = 11.454; // burned the landfill
export const SEEMED_OUT = 15.487; // seemed out
export const CREPT = 20.437; // crept through tunnels
export const SMOKE = 22.727; // smoke rose
export const GASOLINE = 29.368; // underground gasoline
export const HOT = 31.058; // seventy-two (172F)
export const OPENED = 34.536; // ground opened (kick)
export const LUCKY = 38.109; // Luckily
export const ROOT = 39.289; // tree root
export const PULLED = 40.212; // cousin pulled him
export const UNLUCKY = 41.684; // Unluckily
export const FURNACE = 44.69; // furnace (kick)
export const BARBECUE = 46.14; // barbecue coals
export const FAILED = 51.809; // attempts failed
export const MOVED = 53.86; // moved away
export const DEMOLISHED = 56.4; // demolished
export const GRAFFITI = 61.262; // graffiti
export const COVERED = 62.369; // covered with soil
export const CALLBACK = 66.094; // Underground, still burning
export type Light = "day" | "golden";
export type Crowd = "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 129, light: "golden", crowd: "none", tau: (t) => t },
  { id: 2, a: 129, b: 284, light: "day", crowd: "none", tau: (t) => t },
  { id: 3, a: 284, b: 413, light: "day", crowd: "none", tau: (t) => t },
  { id: 4, a: 413, b: 506, light: "day", crowd: "none", tau: (t) => t },
  { id: 5, a: 506, b: 663, light: "golden", crowd: "none", tau: (t) => t },
  { id: 6, a: 663, b: 826, light: "day", crowd: "none", tau: (t) => t },
  { id: 7, a: 826, b: 976, light: "day", crowd: "none", tau: (t) => t },
  { id: 8, a: 976, b: 1143, light: "day", crowd: "none", tau: (t) => t },
  { id: 9, a: 1143, b: 1250, light: "day", crowd: "none", tau: (t) => t },
  { id: 10, a: 1250, b: 1353, light: "golden", crowd: "none", tau: (t) => t },
  { id: 11, a: 1353, b: 1486, light: "day", crowd: "none", tau: (t) => t },
  { id: 12, a: 1486, b: 1633, light: "day", crowd: "none", tau: (t) => t },
  { id: 13, a: 1633, b: 1764, light: "day", crowd: "none", tau: (t) => t },
  { id: 14, a: 1764, b: 1897, light: "day", crowd: "none", tau: (t) => t },
  { id: 15, a: 1897, b: 2085, light: "golden", crowd: "none", tau: (t) => t },
];
export const XFADE: Record<number, number> = { 5: 8, 11: 8, 14: 8, 15: 8 };
export const FLASH_AT = 129;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const S1a=(f:number)=>dolly([10.8, 5.5, 21.6],[0, 2.6, 0],pushK(f,0,0.0017),{fov:45,roll:0});
const S1b=(f:number)=>dolly([-9.7, 5.1, 20.5],[0, 2.6, 0],pushK(f,64,0.0017),{fov:43,roll:0.035});
const S2a=(f:number)=>dolly([11.9, 6.2, 22.7],[0, 2.6, 0],pushK(f,129,0.0017),{fov:45,roll:0});
const S2b=(f:number)=>dolly([-10.7, 5.9, 21.5],[0, 2.6, 0],pushK(f,206,0.0017),{fov:43,roll:-0.035});
const S3a=(f:number)=>dolly([7.9, 4.8, 16.2],[0, 2.0, 0],pushK(f,284,0.0017),{fov:45,roll:0});
const S3b=(f:number)=>dolly([-7.1, 4.5, 15.4],[0, 2.0, 0],pushK(f,348,0.0017),{fov:43,roll:0.035});
const S4a=(f:number)=>dolly([7.9, 4.8, 16.2],[0, 2.0, 0],pushK(f,413,0.0017),{fov:45,roll:0});
const S4b=(f:number)=>dolly([-7.1, 4.5, 15.4],[0, 2.0, 0],pushK(f,459,0.0017),{fov:43,roll:-0.035});
const S5a=(f:number)=>dolly([13.0, 6.4, 25.8],[0, 3.0, 0],pushK(f,506,0.0017),{fov:45,roll:0});
const S5b=(f:number)=>dolly([-11.6, 6.0, 24.6],[0, 2.4, 0],pushK(f,584,0.0017),{fov:43,roll:0.035});
const S6a=(f:number)=>dolly([10.4, 5.7, 20.9],[0, 2.6, 0],pushK(f,663,0.0017),{fov:45,roll:0});
const S6b=(f:number)=>dolly([-9.4, 5.4, 19.8],[0, 2.6, 0],pushK(f,744,0.0017),{fov:43,roll:-0.035});
const S7a=(f:number)=>dolly([9.0, 5.1, 18.4],[0, 2.1, 0],pushK(f,826,0.0017),{fov:45,roll:0});
const S7b=(f:number)=>dolly([-8.0, 4.6, 17.5],[0, 2.1, 0],pushK(f,901,0.0017),{fov:43,roll:0.035});
const S8a=(f:number)=>dolly([9.9, 5.5, 20.4],[0, 2.0, 0],pushK(f,976,0.0017),{fov:45,roll:0});
const S8b=(f:number)=>dolly([-9.0, 5.1, 19.3],[0, 2.0, 0],pushK(f,1059,0.0017),{fov:43,roll:-0.035});
const S9a=(f:number)=>dolly([8.1, 4.8, 16.8],[0, 1.9, 0],pushK(f,1143,0.0017),{fov:45,roll:0});
const S9b=(f:number)=>dolly([-7.3, 4.4, 16.0],[0, 1.9, 0],pushK(f,1196,0.0017),{fov:43,roll:0.035});
const S10a=(f:number)=>dolly([10.8, 5.5, 21.6],[0, 2.6, 0],pushK(f,1250,0.0017),{fov:45,roll:0});
const S10b=(f:number)=>dolly([-9.7, 5.1, 20.5],[0, 2.6, 0],pushK(f,1301,0.0017),{fov:43,roll:-0.035});
const S11a=(f:number)=>dolly([9.4, 5.2, 19.3],[0, 2.0, 0],pushK(f,1353,0.0017),{fov:45,roll:0});
const S11b=(f:number)=>dolly([-8.6, 4.9, 18.4],[0, 2.0, 0],pushK(f,1419,0.0017),{fov:43,roll:0.035});
const S12a=(f:number)=>dolly([13.4, 6.9, 27.3],[0, 2.4, 0],pushK(f,1486,0.0017),{fov:45,roll:0});
const S12b=(f:number)=>dolly([-12.1, 6.4, 25.9],[0, 2.4, 0],pushK(f,1559,0.0017),{fov:43,roll:-0.035});
const S13a=(f:number)=>dolly([10.4, 5.7, 20.9],[0, 2.4, 0],pushK(f,1633,0.0017),{fov:45,roll:0});
const S13b=(f:number)=>dolly([-9.4, 5.4, 19.8],[0, 2.4, 0],pushK(f,1698,0.0017),{fov:43,roll:0.035});
const S14a=(f:number)=>dolly([9.1, 5.1, 18.8],[0, 2.2, 0],pushK(f,1764,0.0017),{fov:45,roll:0});
const S14b=(f:number)=>dolly([-8.1, 4.8, 17.9],[0, 2.2, 0],pushK(f,1830,0.0017),{fov:43,roll:-0.035});
const S15a=(f:number)=>dolly([9.7, 5.5, 19.8],[0, 2.5, 0],pushK(f,1897,0.0017),{fov:45,roll:0});
const S15b=(f:number)=>dolly([-8.8, 5.1, 18.8],[0, 2.5, 0],pushK(f,1991,0.0017),{fov:43,roll:0.035});
const CAMS: Record<number, Key[]> = {
 1:[{f:0,s:S1a},{f:64,dur:26,s:S1b}],
 2:[{f:129,s:S2a},{f:206,dur:26,s:S2b}],
 3:[{f:284,s:S3a},{f:348,dur:26,s:S3b}],
 4:[{f:413,s:S4a},{f:459,dur:26,s:S4b}],
 5:[{f:506,s:S5a},{f:584,dur:26,s:S5b}],
 6:[{f:663,s:S6a},{f:744,dur:26,s:S6b}],
 7:[{f:826,s:S7a},{f:901,dur:26,s:S7b}],
 8:[{f:976,s:S8a},{f:1059,dur:26,s:S8b}],
 9:[{f:1143,s:S9a},{f:1196,dur:26,s:S9b}],
 10:[{f:1250,s:S10a},{f:1301,dur:26,s:S10b}],
 11:[{f:1353,s:S11a},{f:1419,dur:26,s:S11b}],
 12:[{f:1486,s:S12a},{f:1559,dur:26,s:S12b}],
 13:[{f:1633,s:S13a},{f:1698,dur:26,s:S13b}],
 14:[{f:1764,s:S14a},{f:1830,dur:26,s:S14b}],
 15:[{f:1897,s:S15a},{f:1991,dur:26,s:S15b}],
};
const KICKS: [number, number][] = [[OPENED, 0.7], [FURNACE, 0.45]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(SHOTS[id - 1].tau(T(f)));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
{f:0,cInf:5,focus:()=>[0,2.6,0]}, {f:129,cInf:5,focus:()=>[0,2.6,0]}, {f:284,cInf:3,focus:()=>[0,2.0,0]}, {f:413,cInf:3,focus:()=>[0,2.0,0]}, {f:506,cInf:5,focus:()=>[0,2.4,0]}, {f:663,cInf:5,focus:()=>[0,2.6,0]}, {f:826,cInf:8,focus:()=>[0,2.1,0]}, {f:976,cInf:7,focus:()=>[0,2.0,0]}, {f:1143,cInf:8,focus:()=>[0,1.9,0]}, {f:1250,cInf:5,focus:()=>[0,2.6,0]}, {f:1353,cInf:7,focus:()=>[0,2.0,0]}, {f:1486,cInf:6,focus:()=>[0,2.4,0]}, {f:1633,cInf:5,focus:()=>[0,2.4,0]}, {f:1764,cInf:6,focus:()=>[0,2.2,0]}, {f:1897,cInf:6,focus:()=>[0,2.5,0]},
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
