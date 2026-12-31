// 직업 마을의 3D 세계: 건물·비행기·사람·자동차·구름을 전부 입체로 만들고 움직인다 (three.js)
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

// 간판 글씨체 (못 받으면 막대 글자로 대신)
const face = await Promise.race([fetch('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/fonts/helvetiker_bold.typeface.json').then(r => r.json()).then(j => new FontLoader().parse(j)), new Promise(r => setTimeout(r, 2500))]).catch(() => null);

const C = { mint: '#2BB5AE', mint2: '#7FD3CB', deep: '#0F7F7C', brick: '#D9886A', sand: '#DCC09A', sand2: '#EAD8BC', cream: '#F6EBD8', stone: '#E9DCC4', white: '#FBFAF5', wood: '#C98F56', wood2: '#E2B47E', grass: '#A3BF85', grass2: '#8DAE72', soil: '#C9A27A', rock: '#B58C66', road: '#D9CDB8', tar: '#BFC6C2', coral: '#F2735E', yellow: '#F6C761', dark: '#22484A', leaf: '#6C9F66', leaf2: '#578C5F', leaf3: '#8BB574', skin: '#F3C6A0' };
let seed = 7; const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed - 1) / 2147483646 * (b - a); };
const V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI;

// 움직이지 않는 물체는 색을 입혀 한 덩어리로 합친다 (빠르게 그리기 위해)
class Batch {
  constructor() { this.b = { solid: [], glass: [], glow: [] }; this.m = new T.Matrix4(); this.st = []; }
  at(x, y, z, ry, f) { const o = this.m.clone(); this.m.multiply(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry || 0, 0)), V(1, 1, 1))); f(this); this.m.copy(o); return this; }
  add(g, col, x = 0, y = 0, z = 0, r = [0, 0, 0], s = 1, kind = 'solid') {
    g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(...r)), typeof s === 'number' ? V(s, s, s) : V(...s))).applyMatrix4(this.m);
    const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new T.Color(col); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); this.b[kind].push(g); return this;
  }
  box(w, h, d, col, x, y, z, r = .08, kind, rot) { return this.add(r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new T.BoxGeometry(w, h, d), col, x, y + h / 2, z, rot, 1, kind); }
  cyl(r1, r2, h, col, x, y, z, seg = 20, kind, rot) { return this.add(new T.CylinderGeometry(r1, r2, h, seg), col, x, y + h / 2, z, rot, 1, kind); }
  ball(r, col, x, y, z, s = 1, kind) { return this.add(new T.SphereGeometry(r, 18, 14), col, x, y, z, [0, 0, 0], s, kind); }
  build(shadow = true) {
    const g = new T.Group(); for (const k in this.b) if (this.b[k].length) { const m = new T.Mesh(mergeGeometries(this.b[k]), MAT[k]); m.castShadow = shadow && k !== 'glow'; m.receiveShadow = shadow; g.add(m); } return g;
  }
}
// 물체가 맞닿는 곳의 그늘: 위에서 내려다본 그림자를 한 번만 구워 두고, 바닥과 벽 아래쪽을 어둡게 한다
const AO = { value: new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1) }; AO.value.needsUpdate = true;
const BLANK = AO.value;
const shade = m => { m.onBeforeCompile = q => { q.uniforms.aoT = AO; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nwP=(modelMatrix*wq).xyz;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;uniform sampler2D aoT;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat aK=texture2D(aoT,wP.xz/vec2(76.,56.)+.5).r;aK=mix(aK,1.,smoothstep(.05,3.4,wP.y));diffuseColor.rgb*=mix(vec3(.36,.33,.42),vec3(1.),aK);'); }; m.customProgramCacheKey = () => 'ao'; return m; };
const MAT = {
  solid: shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .74, metalness: 0 })),
  glass: new T.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: .35, envMapIntensity: 1.5 }),
  glow: new T.MeshBasicMaterial({ vertexColors: true })
};
const plain = (col, o) => shade(new T.MeshStandardMaterial(Object.assign({ color: col, roughness: .8 }, o)));

// ── 섬
const RX = 28.5, RZ = 19.5, edge = a => 1 + .035 * Math.sin(a * 5 + 1) + .025 * Math.sin(a * 9 + 2) + .015 * Math.sin(a * 17);
function island(b) {
  const N = 96, ring = [[1, 0], [1.008, -.12], [1.012, -.42], [1.03, -.5], [1.09, -.78], [1.16, -1.12], [1.26, -1.7], [1.3, -3]];
  const P = ring.map(([k, y], j) => Array.from({ length: N }, (_, i) => { const a = i / N * PI * 2, w = 1; return V(Math.cos(a) * RX * edge(a) * k * w, y, Math.sin(a) * RZ * edge(a) * k * w); }));
  const tri = (list, col) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap(v => [v.x, v.y, v.z]), 3)); g.computeVertexNormals(); b.add(g, col); };
  const top = []; for (let i = 0; i < N; i++) top.push(V(0, 0, 0), P[0][(i + 1) % N], P[0][i]); tri(top, C.grass);
  for (let j = 0; j < ring.length - 1; j++) for (let i = 0; i < N; i++) { const q = (i + 1) % N, A = P[j][i], B = P[j][q], D = P[j + 1][i], E = P[j + 1][q]; tri([A, B, D, B, E, D], j < 2 ? C.grass2 : new T.Color('#F0D9AE').lerp(new T.Color('#E3C48F'), j > 3 ? .7 : .1)); }
  for (let i = 0; i < 26; i++) { const a = R(0, PI * 2), k = Math.sqrt(R(0, .8)); b.add(new T.CircleGeometry(R(1.2, 3), 24), R() < .5 ? '#AEC890' : '#98B87A', Math.cos(a) * RX * k, .012 + i * .0006, Math.sin(a) * RZ * k, [-PI / 2, 0, 0]); }
}
const loop = p => new T.CatmullRomCurve3(p.map(q => V(q[0], 0, q[1])), true, 'catmullrom', .6);
const ROAD = loop([[-15, 6], [-11.5, 0], [-4, -3.6], [2, -5.2], [5, 0], [4.8, 7], [5.2, 13.2], [-1, 15.6], [-11, 12.8]]);
function ribbon(b, curve, w, col, y) {
  const n = 160, p = []; for (let i = 0; i < n; i++) { const f = t => { const c = curve.getPointAt(t % 1), g = curve.getTangentAt(t % 1); return [V(c.x - g.z * w / 2, y, c.z + g.x * w / 2), V(c.x + g.z * w / 2, y, c.z - g.x * w / 2)]; }, [a, c] = f(i / n), [d, e] = f((i + 1) / n); p.push(a, d, c, c, d, e); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.flatMap(v => [v.x, v.y, v.z]), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.flatMap(() => [0, 1, 0]), 3)); b.add(g, col);
}

// ── 건물 (정면은 +z)
const GL = '#8FD0D3', GD = '#5FB2B8', LIT = '#FFE3A6';
function windows(b, w, h, nx, ny, y0, z, o = {}) { const gx = w / nx, gy = h / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = -w / 2 + gx * (i + .5), y = y0 + gy * j + gy * .18; b.box(gx * .66, gy * .66, .08, o.frame || C.white, x, y, z, .03); b.box(gx * .54, gy * .54, .1, R() < .3 ? LIT : GL, x, y + gy * .06, z + .01, .02, R() < .3 ? 'solid' : 'glass'); if (o.sill) b.box(gx * .74, .09, .24, o.sill, x, y - .05, z + .08, .02); } }
function sideWindows(b, w, d, h, n, ny, y0, o) { [1, -1].forEach(s => b.at(s * w / 2, 0, 0, s * PI / 2, () => windows(b, d, h, n, ny, y0, .02, o))); }
function bush(b, x, z, s = .5) { b.ball(s, C.leaf, x, s * .7, z, [1, .85, 1]); b.ball(s * .7, C.leaf3, x + s * .6, s * .55, z + s * .2); }
function pot(b, x, z, y = 0) { b.cyl(.24, .17, .34, C.white, x, y, z, 14); b.ball(.32, C.leaf2, x, y + .58, z, [1, 1.15, 1]); }
function door(b, w, h, z, col = C.wood) { b.box(w + .3, h + .18, .16, col, 0, 0, z, .04); b.box(w, h, .2, GD, 0, 0, z + .02, .03, 'glass'); b.box(.05, h, .24, col, 0, 0, z + .02, .01);[-.12, .12].forEach(x => b.box(.05, .5, .3, C.yellow, x, h * .35, z + .03, .02)); }
function hotel(b) {
  b.box(8, .3, 7, C.stone, 0, 0, 0, .1); b.box(6.6, 7.6, 5, C.wood2, 0, .3, -.3, .14); b.box(5.2, 2, 4, C.cream, 0, 7.9, -.4, .12); b.box(7.1, .35, 5.5, C.cream, 0, 7.75, -.3, .1); b.box(5.7, .3, 4.5, C.brick, 0, 9.85, -.4, .1);
  for (let f = 0; f < 4; f++) { b.box(6.8, .16, 5.2, C.cream, 0, 1.95 + f * 1.45, -.3, .04); for (let i = 0; i < 4; i++) { const x = -2.4 + i * 1.6, y = 2.1 + f * 1.45; b.box(1.05, 1.05, .1, C.white, x, y, 2.2, .04); b.box(.88, .92, .12, (i * 3 + f) % 4 ? GL : LIT, x, y + .03, 2.22, .03, (i * 3 + f) % 4 ? 'glass' : 'solid'); b.box(1.3, .1, .6, C.cream, x, y - .1, 2.5, .03); b.box(1.3, .4, .06, C.wood, x, y, 2.78, .02); if ((i + f) % 2) b.ball(.17, C.leaf3, x + .3, y + .48, 2.7); } }
  sideWindows(b, 6.6, 5, 5.8, 3, 4, 2, { frame: C.cream }); windows(b, 4.6, 1.5, 4, 1, 8.1, 1.63);
  door(b, 1.7, 1.45, 2.25); b.box(3.4, .16, 1.9, C.mint, 0, 1.7, 3.1, .06);[-1.5, 1.5].forEach(x => { b.cyl(.07, .07, 1.7, C.yellow, x, 0, 3.9, 10); pot(b, x * 1.35, 3.4, .3); }); b.box(1.6, .03, 2.2, C.coral, 0, .3, 3.4, 0);
  b.box(2.6, .7, .16, C.deep, 0, 10.35, 1.1, .1); word(b, 'HOTEL', 10.43, 1.2, .1);
}
// 간판 글자: 작은 막대로 만든다
const FONT = { H: ['101', '101', '111', '101', '101'], O: ['111', '101', '101', '101', '111'], T: ['111', '010', '010', '010', '010'], E: ['111', '100', '110', '100', '111'], L: ['100', '100', '100', '100', '111'], C: ['111', '100', '100', '100', '111'], A: ['010', '101', '111', '101', '101'], F: ['111', '100', '110', '100', '100'], D: ['110', '101', '101', '101', '110'], U: ['101', '101', '101', '101', '111'], Y: ['101', '101', '010', '010', '010'], R: ['110', '101', '110', '101', '101'], I: ['111', '010', '010', '010', '111'], P: ['110', '101', '110', '100', '100'] };
function letter(b, c, x, y, z, s = .1, col = C.white) { (FONT[c] || []).forEach((r, j) => [...r].forEach((v, i) => +v && b.box(s * 1.04, s * 1.04, .08, col, x + (i - 1) * s, y + (4 - j) * s, z, 0))); }
const word = (b, t, y, z, s = .1, col = C.white) => { if (!face) return word0(b, t, y, z, s, col); const g = new TextGeometry(t, { font: face, size: s * 5.4, depth: .12, curveSegments: 5, bevelEnabled: true, bevelThickness: .02, bevelSize: .015, bevelSegments: 2 }); g.computeBoundingBox(); g.translate(-(g.boundingBox.max.x + g.boundingBox.min.x) / 2, 0, 0); b.add(g, col, 0, y, z - .04); };
const word0 = (b, t, y, z, s = .1, col) => [...t].forEach((c, i) => letter(b, c, (i - (t.length - 1) / 2) * s * 4.5, y, z, s, col));
function hospital(b) {
  b.box(8.6, .3, 6.4, C.stone, 0, 0, 0, .1); b.box(7, 5.4, 4.6, C.white, 0, .3, -.4, .16); b.box(3, 6.9, 4.9, '#F6EFE2', -1.8, .3, -.4, .14); b.box(7.3, .3, 4.9, C.sand2, 0, 5.6, -.4, .08); b.box(3.2, .3, 5.1, C.sand, -1.8, 7.1, -.4, .08);
  b.at(1.6, 0, 0, 0, () => windows(b, 3.4, 4, 4, 3, 1.7, 1.93, { frame: C.mint2 })); b.at(-1.8, 0, 0, 0, () => windows(b, 2.6, 3, 2, 2, 1.9, 2.08, { frame: C.mint2 })); sideWindows(b, 7, 4.6, 4, 3, 3, 1.6, { frame: C.mint2 });
  b.cyl(.85, .85, .16, C.white, -1.8, 5.95, 2.12, 30, 'solid', [PI / 2, 0, 0]); b.box(.32, 1.05, .14, C.coral, -1.8, 5.5, 2.25, .04); b.box(1.05, .32, .14, C.coral, -1.8, 5.87, 2.25, .04);
  b.at(1.2, 0, 0, 0, () => { door(b, 1.8, 1.3, 1.95, C.mint); b.box(3.2, .18, 1.9, C.mint, 0, 1.6, 2.7, .06);[-1.4, 1.4].forEach(x => b.cyl(.08, .08, 1.6, C.white, x, 0, 3.4, 10)); });
  pot(b, -3.4, 2.4, .3); pot(b, -.4, 2.5, .3); b.box(1.6, .5, 1, C.mint2, 2, 5.9, -1, .1); b.at(3.3, .3, 3.8, .2, () => car(b, C.white, true));
}
function office(b) {
  for (let i = 0; i < 4; i++) b.box(9 - i * .4, .22, 6.8 - i * .5, C.stone, 0, i * .22, .2 - i * .05, .04); b.box(7.2, 3.9, 4.3, C.cream, 0, .88, -.5, .08);
  for (let i = 0; i < 6; i++) { const x = -3 + i * 1.2; b.cyl(.2, .24, 3.2, C.white, x, 1.05, 2.3, 16); b.box(.62, .18, .62, C.white, x, .88, 2.3, .03); b.box(.62, .2, .62, C.white, x, 4.2, 2.3, .03); }
  b.box(7.7, .5, 5.6, C.white, 0, 4.4, 0, .05); const s = new T.Shape([new T.Vector2(-4, 0), new T.Vector2(4, 0), new T.Vector2(0, 1.6)]); b.add(new T.ExtrudeGeometry(s, { depth: 5.7, bevelEnabled: false }), C.brick, 0, 4.9, -2.85); const s2 = new T.Shape([new T.Vector2(-3.2, .16), new T.Vector2(3.2, .16), new T.Vector2(0, 1.36)]); b.add(new T.ExtrudeGeometry(s2, { depth: .06, bevelEnabled: false }), C.cream, 0, 4.9, 2.85); b.cyl(.34, .34, .1, C.yellow, 0, 5.35, 2.95, 24, 'solid', [PI / 2, 0, 0]);
  b.cyl(1.15, 1.25, 1, C.white, 0, 5.8, -.6, 26); b.add(new T.SphereGeometry(1.15, 26, 14, 0, PI * 2, 0, PI / 2), C.brick, 0, 6.8, -.6); b.cyl(.04, .06, 1, C.yellow, 0, 7.9, -.6, 8);
  b.at(0, .88, 0, 0, () => { door(b, 1.5, 2, 1.7, C.deep);[-2.4, 2.4].forEach(x => b.at(x, 0, 0, 0, () => windows(b, 1.8, 3, 2, 2, .3, 1.68))); }); sideWindows(b, 7.2, 4.3, 3, 3, 2, 1.3, {}); bush(b, -4.4, 3.4); bush(b, 4.4, 3.4);
}
function duty(b) {
  b.box(9, .3, 6, C.stone, 0, 0, 0, .1); b.box(7.8, .12, 4.8, C.cream, 0, .3, -.2, 0); b.box(7.8, 3, .2, C.white, 0, .3, -2.5, .03);[-3.9, 3.9].forEach(x => [2.2, -.2, -2.5].forEach(z => b.box(.2, 3, .2, C.wood2, x, .3, z, .03)));[-1.3, 1.3].forEach(x => b.box(.14, 3, .14, C.wood2, x, .3, 2.2, .02));
  b.box(8.5, .42, 5.5, C.white, 0, 3.3, -.2, .1); b.box(8.6, .2, 5.6, C.yellow, 0, 3.7, -.2, .06); b.box(4.6, .3, 2.6, GL, 0, 3.85, -.4, .06, 'glass'); b.box(4.2, .9, .2, C.deep, 0, 3.9, 2.45, .1); word(b, 'DUTY', 4.05, 2.57, .13);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = -3.1 + i * 1.55, y = .5 + j * .8; b.box(1.35, .07, .4, C.wood2, x, y, -2.15, 0); for (let k = 0; k < 4; k++) b.box(.2, R(.25, .5), .2, [C.coral, C.yellow, C.mint, C.white, '#E99AAE', C.deep][Math.floor(R(0, 6))], x - .48 + k * .32, y + .07, -2.15, .03); }
  [-2.2, 0, 2.2].forEach((x, i) => { b.box(1.4, .75, .8, C.wood2, x, .42, .1, .06); b.box(1.3, .3, .7, GL, x, 1.17, .1, .04, 'glass'); b.box(.3, .3, .22, [C.coral, C.yellow, C.mint][i], x, 1.47, .1, .05); }); for (let i = 0; i < 3; i++) b.box(.7, .06, 1.4, LIT, -2.4 + i * 2.4, 3.2, -.2, 0, 'glow');
  bush(b, -4.4, 2.8, .4); bush(b, 4.4, 2.8, .4);
}
function cafe(b) {
  b.box(9.4, .24, 7, C.wood2, 0, 0, .7, .06); b.box(6.4, 3, 4.2, C.cream, 0, .24, -.8, .1); b.box(6.8, .3, 4.6, C.wood, 0, 3.24, -.8, .08); b.box(5.9, .5, 3.7, C.leaf3, 0, 3.4, -.8, .2);
  b.box(3, 1.5, .1, C.wood, -1.4, .95, 1.3, .04); b.box(2.8, 1.3, .14, LIT, -1.4, 1.05, 1.31, .03); for (let i = 0; i < 3; i++) b.box(.05, 1.3, .18, C.wood, -2.1 + i * .7, 1.05, 1.31, 0); b.at(1.7, .24, 0, 0, () => door(b, 1.05, 1.9, 1.3)); sideWindows(b, 6.4, 4.2, 1.6, 2, 1, 1, { frame: C.wood });
  for (let i = 0; i < 14; i++) b.box(.49, .1, 1.5, i % 2 ? C.white : C.mint, -3.18 + i * .49, 2.55, 1.95, .02, 'solid', [.42, 0, 0]);
  [[-3.2, 3.1], [-.4, 3.4], [2.7, 3.1]].forEach(([x, z], i) => { b.cyl(.6, .6, .08, C.white, x, 1, z, 24); b.cyl(.06, .06, .8, C.dark, x, .24, z, 8); b.cyl(.04, .04, 2.2, C.wood, x, .9, z, 8); b.add(new T.ConeGeometry(1.35, .55, 8), i % 2 ? C.coral : C.mint, x, 3.2, z);[-.95, .95].forEach(d => { b.box(.5, .1, .5, C.wood, x + d, .7, z, .04); b.box(.1, .6, .5, C.wood, x + d * 1.24, .75, z, .03); b.cyl(.05, .05, .46, C.wood, x + d, .24, z, 6); }); b.cyl(.09, .07, .13, C.coral, x + .2, 1.08, z + .1, 10); });
  b.box(2.2, .6, .14, C.deep, -1.4, 3.6, 1.55, .08); b.at(-1.4, 0, 0, 0, () => word(b, 'CAFE', 3.68, 1.65, .085));
}
function airport(b) {
  b.box(15, .3, 7, C.stone, 0, 0, 0, .1); b.box(13.4, 3.4, 4.6, C.white, 0, .3, -.6, .1); for (let i = 0; i < 12; i++) { b.box(.98, 2.5, .1, GD, -5.94 + i * 1.08, .75, 1.72, .03, 'glass'); b.box(.1, 3, .22, C.wood2, -6.48 + i * 1.08, .4, 1.75, .02); } b.box(13.5, .14, .3, C.wood2, 0, 1.9, 1.78, .02);
  const s = new T.Shape(); s.moveTo(-7.4, 0); s.quadraticCurveTo(0, 2.6, 7.4, 0); s.lineTo(7.4, .34); s.quadraticCurveTo(0, 3, -7.4, .34); b.add(new T.ExtrudeGeometry(s, { depth: 6.4, bevelEnabled: false, curveSegments: 30 }), C.sand2, 0, 3.55, -3.5); const g = new T.Shape(); g.moveTo(-6.6, 0); g.quadraticCurveTo(0, 2.35, 6.6, 0); b.add(new T.ExtrudeGeometry(g, { depth: 4.4, bevelEnabled: false, curveSegments: 30 }), GL, 0, 3.6, -2.8, [0, 0, 0], 1, 'glass');
  b.box(5.4, 1.15, .16, C.white, 0, 3.62, 3, .1); word(b, 'AIRPORT', 3.86, 3.1, .125, C.deep); b.at(-3.4, .3, 0, 0, () => { b.box(3.4, .18, 1.9, C.mint, 0, 2.05, 2.5, .05); door(b, 1.8, 1.7, 1.78);[-1.5, 1.5].forEach(x => b.cyl(.08, .08, 2.1, C.white, x, 0, 3.2, 10)); });
  b.at(7.6, 0, -1.6, 0, () => { b.cyl(.85, 1.15, 7.6, C.cream, 0, .2, 0, 24); for (let i = 0; i < 4; i++) b.cyl(.93 - i * .04, .96 - i * .04, .14, C.wood2, 0, 2 + i * 1.5, 0, 24); b.cyl(1.7, 1.15, .7, C.white, 0, 7.6, 0, 24); b.cyl(1.85, 1.5, 1.15, GD, 0, 8.3, 0, 10, 'glass'); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; b.box(.07, 1.15, .07, C.white, Math.sin(a) * 1.7, 8.3, Math.cos(a) * 1.7, 0); } b.cyl(1.5, 2, .4, C.mint, 0, 9.4, 0, 24); b.cyl(.04, .04, 1.3, C.dark, 0, 9.8, 0, 6); });
}
function car(b, col, amb) { b.box(1.5, .38, .75, col, 0, .16, 0, .12); b.box(.85, .34, .66, amb ? col : GD, -.06, .5, 0, .1, amb ? 'solid' : 'glass'); b.box(.7, .06, .6, col, -.06, .82, 0, .03);[-.45, .45].forEach(x => [-.36, .36].forEach(z => b.cyl(.17, .17, .12, C.dark, x, .11, z, 14, 'solid', [PI / 2, 0, 0]))); b.box(.05, .1, .5, LIT, .75, .3, 0, 0, 'glow'); if (amb) { b.box(.1, .34, .7, C.coral, -.3, .45, 0, .02); b.box(.2, .1, .3, C.coral, .1, .88, 0, .03); } }
function bus(b) { b.box(2.7, 1.05, .95, C.mint, 0, .2, 0, .16); b.box(2.72, .22, .97, C.white, 0, .36, 0, .05); for (let i = 0; i < 5; i++) b.box(.4, .36, 1, GD, -1 + i * .5, .72, 0, .04, 'glass'); b.box(.06, .5, .8, GL, 1.34, .62, 0, .02, 'glass');[-.85, .85].forEach(x => [-.45, .45].forEach(z => b.cyl(.2, .2, .14, C.dark, x, .12, z, 14, 'solid', [PI / 2, 0, 0]))); }

// ── 비행기 (기수는 -x, 문은 +z 쪽 앞)
const DX = -4.7, PY = 2.15, PR = 1.12;
function plane(parked) {
  const b = new Batch(), pr = [[0, 8], [.16, 7.92], [.42, 7.6], [.7, 7.05], [.93, 6.3], [1.07, 5.4], [PR, 4.4], [PR, -2.6], [1.02, -4.2], [.76, -6], [.42, -7.6], [.16, -8.4], [0, -8.5]], hull = (a, r) => { const g = new T.LatheGeometry(a.map(q => new T.Vector2(q[0] * r, q[1])).reverse(), 40); g.rotateZ(PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (x > 2.6) p.setY(i, p.getY(i) + (x - 2.6) ** 2 * .021); } g.computeVertexNormals(); return g; };
  b.add(hull(pr, 1), C.white, 0, PY, 0);
  for (let i = 0; i < 17; i++) [1, -1].forEach(s => { const x = -3.3 + i * .44; b.box(.19, .27, .06, '#3E7F88', x, PY + .2, s * (PR - .025), .08, 'glass'); });[1, -1].forEach(s => b.box(8.2, .1, .05, C.mint, .05, PY - .22, s * (PR - .01), .02));
  [[-7.02, .5, .3, .42], [-7.02, .5, -.3, -.42]].forEach(q => b.box(.1, .3, .46, C.dark, q[0], PY + q[1] - .15, q[2], .05, 'glass', [0, q[3] * .9, -.75]));[1, -1].forEach(s => b.box(.4, .28, .08, C.dark, -6.62, PY + .32, s * .74, .05, 'glass', [0, s * .5, 0]));
  const wing = (pts, d, col, x, y, z, r) => b.add(new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: d, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }), col, x, y, z, r);
  [1, -1].forEach(s => { wing([[-1.6, 0], [1.3, 0], [2.9, 5.6 * s], [2.1, 5.6 * s]], .1, C.white, 0, PY - .5, 0, [PI / 2, 0, 0]); b.box(.8, .75, .08, C.mint, 2.52, PY - .62, s * 5.65, .03); b.cyl(.44, .36, 1.7, C.tar, -.55, PY - 1.92, s * 2.35, 24, 'solid', [0, 0, PI / 2]); b.cyl(.36, .36, .06, C.dark, -1.41, PY - 1.1, s * 2.35, 24, 'solid', [0, 0, PI / 2]); b.ball(.12, C.white, -1.45, PY - 1.07, s * 2.35); wing([[5.7, 0], [7, 0], [7.9, 2.3 * s], [7.3, 2.3 * s]], .07, C.white, 0, PY + .62, 0, [PI / 2, 0, 0]); });
  wing([[5.2, 0], [7.4, 0], [8.5, 2.7], [7.5, 2.7]], .12, C.mint, 0, PY + .82, -.06, [0, 0, 0]);
  if (parked) {
    b.box(1, 1.62, .12, C.sand, DX, PY - .62, PR - .1, .12); b.box(.8, 1.44, .14, '#FFE9C2', DX, PY - .55, PR - .03, .06, 'glow'); b.box(.8, 1.4, .1, C.white, DX - .95, PY - .55, PR + .12, .1); b.box(.24, .3, .05, GD, DX - .95, PY + .3, PR + .18, .06, 'glass');
    [[-5.4, 0, .22], [.6, .95, .3], [.6, -.95, .3]].forEach(q => { b.cyl(.07, .07, 1, C.tar, q[0], .3, q[1], 8);[-.14, .14].forEach(d => b.cyl(q[2], q[2], .16, C.dark, q[0], q[2] - .08, q[1] + d, 18, 'solid', [PI / 2, 0, 0])); });
    const N = 9, y0 = PY - .62; for (let i = 0; i < N; i++) { const k = i / (N - 1); b.box(1.05, .1, .42, C.sand2, DX, y0 * (1 - k) + .02, PR + .55 + i * .36, .02); } b.box(1.15, .1, .6, C.white, DX, y0 - .02, PR + .3, .03); const L = N * .36, an = Math.atan2(y0, L);[-.58, .58].forEach(x => { b.box(.07, .07, Math.hypot(L, y0) + .1, C.wood2, DX + x, y0 / 2 + .78, PR + .5 + L / 2, .03, 'solid', [an, 0, 0]); b.box(.07, .28, Math.hypot(L, y0), C.white, DX + x, y0 / 2 - .16, PR + .5 + L / 2, .03, 'solid', [an, 0, 0]); for (let i = 0; i < 4; i++) { const k = i / 3; b.cyl(.03, .03, .85, C.wood2, DX + x, y0 * (1 - k), PR + .55 + k * (L - .4), 8); } });
  }
  return b.build();
}

// ── 바다: 얕은 곳은 밝고, 물가에는 거품이 밀려오고, 햇빛이 반짝인다
function sea(sun) {
  const g = new T.PlaneGeometry(700, 700); g.rotateX(-PI / 2); const m = new T.ShaderMaterial({ uniforms: { t: { value: 0 }, sun: { value: sun.clone().normalize() }, fogC: { value: new T.Color('#CFE6F2') } }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: 'varying vec3 w;uniform float t;uniform vec3 sun,fogC;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
      'float wave(vec2 p){return n(p*.55+t*vec2(.25,.12))*.55+n(p*1.3-t*vec2(.18,.3))*.3+n(p*3.1+t*vec2(.4,-.2))*.15;}' +
      'void main(){vec2 p=w.xz;float a=atan(p.y/19.5,p.x/28.5),e=1.+.035*sin(a*5.+1.)+.025*sin(a*9.+2.)+.015*sin(a*17.),d=length(p/vec2(28.5,19.5))/e;float dist=distance(w,cameraPosition),k=1./(1.+dist*.012);float c=wave(p),dx=wave(p+vec2(.12,0.))-c,dz=wave(p+vec2(0.,.12))-c;vec3 N=normalize(vec3(-dx*3.2*k,1.,-dz*3.2*k)),V=normalize(cameraPosition-w);' +
      'vec3 col=mix(vec3(.42,.78,.80),vec3(.09,.40,.62),smoothstep(1.14,1.75,d));col=mix(col,vec3(.05,.27,.50),smoothstep(1.7,3.6,d));col*=.82+.36*c;float fr=pow(1.-max(dot(N,V),0.),4.);col=mix(col,vec3(.72,.86,.95),fr*.65);' +
      'vec2 s=(p-vec2(5.5,-5.))/vec2(33.,23.5);col*=1.-.3*(1.-smoothstep(.82,1.06,length(s)))*step(1.,d);float sp=pow(max(dot(N,normalize(sun+V)),0.),220.);col+=vec3(1.,.93,.78)*sp*1.3;' +
      'float r=d+(n(p*.9)-.5)*.03,f1=1.155+.022*sin(t*.8),f2=1.235+.03*sin(t*.55+1.);float foam=(1.-smoothstep(0.,.02,abs(r-f1)))*.95+(1.-smoothstep(0.,.014,abs(r-f2)))*.5*step(.35,n(p*1.6+t*.2));col=mix(col,vec3(1.),clamp(foam,0.,1.));' +
      'col=mix(col,fogC,smoothstep(90.,300.,dist));gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const x = new T.Mesh(g, m); x.position.y = -1.12; return x;
}
// 먼 섬: 뒤로 갈수록 흐려져 거리가 느껴진다
function far(b) { [[-62, -70, 15, 9], [-40, -96, 20, 14], [58, -84, 22, 13], [84, -48, 13, 7], [-92, -30, 14, 8], [6, -128, 26, 15]].forEach(q => { for (let i = 0; i < 4; i++) { const s = 1 - i * .2, g = new T.IcosahedronGeometry(1, 3); b.add(g, i % 2 ? '#8FB383' : '#7FA678', q[0] + (i - 1.5) * q[2] * .52, -1.6, q[1] + (i % 2) * 3, [0, i, 0], [q[2] * .5 * s, q[3] * s, q[2] * .42 * s]); } b.add(new T.CylinderGeometry(q[2] * .95, q[2] * 1.05, .7, 40), '#EBD5AC', q[0], -1.05, q[1], [0, 0, 0], [1.25, 1, .62]); }); }
function boat(b, c) { b.add(new T.CapsuleGeometry(.62, 2.2, 6, 16), C.white, 0, .1, 0, [0, 0, PI / 2], [1, 1, .9]); b.box(2.7, .12, 1.05, C.wood, 0, .42, 0, .05); b.cyl(.05, .06, 4.2, C.wood2, .2, .5, 0, 8); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([.1, .9, 0, .1, 4.6, 0, -1.7, 1, .35, .1, 4.6, 0, .1, .9, 0, -1.7, 1, .35, .35, 1, 0, 1.7, 1, .25, .35, 4.1, 0, .35, 1, 0, .35, 4.1, 0, 1.7, 1, .25], 3)); g.computeVertexNormals(); b.add(g, c); }

// ── 사람들: 몸·머리·머리카락·다리를 한꺼번에 그리고, 걸을 때 다리가 움직인다
const SHIRT = [C.mint, C.coral, C.yellow, C.white, C.deep, '#E99AAE', '#7FA8D8', C.cream], HAIR = ['#3B2A22', '#22201F', '#6B432B', '#8C5A34'];
class People {
  constructor(n, walk) {
    const M = (g, m) => { const x = new T.InstancedMesh(g, m || plain('#fff'), n); x.castShadow = true; x.frustumCulled = false; return x; }, eye = mergeGeometries([-.055, .055].map(x => new T.SphereGeometry(.018, 8, 6).translate(x, .012, .148)));
    const hair = mergeGeometries([new T.SphereGeometry(.172, 18, 12, 0, PI * 2, 0, PI * .5).translate(0, .012, -.018), new T.SphereGeometry(.165, 18, 12, PI * 1.02, PI * .96, 0, PI * .72).translate(0, .012, -.018)]);
    this.g = new T.Group(); this.p = { body: M(new T.CapsuleGeometry(.155, .3, 6, 14).translate(0, .66, 0)), head: M(new T.SphereGeometry(.16, 18, 14)), hair: M(hair), eye: M(eye, plain('#2A2422')), l: M(new T.CapsuleGeometry(.065, .3, 4, 8).translate(0, -.2, 0)), r: M(new T.CapsuleGeometry(.065, .3, 4, 8).translate(0, -.2, 0)), a: M(new T.CapsuleGeometry(.045, .27, 4, 8).translate(0, -.16, 0)), c: M(new T.CapsuleGeometry(.045, .27, 4, 8).translate(0, -.16, 0)) }; for (const k in this.p) this.g.add(this.p[k]);
    this.a = Array.from({ length: n }, (_, i) => ({ t: R(), v: R(.75, 1.15) * (i % 2 ? 1 : -1), off: R(1.35, 1.9) * (i % 2 ? 1 : -1), ph: R(0, 6), s: R(.92, 1.08) })); const c = new T.Color(); this.a.forEach((o, i) => { const s = c.set(SHIRT[i % SHIRT.length]); this.p.body.setColorAt(i, s); this.p.a.setColorAt(i, s); this.p.c.setColorAt(i, s); this.p.head.setColorAt(i, c.set(C.skin).multiplyScalar(R(.86, 1.04))); this.p.hair.setColorAt(i, c.set(HAIR[i % 4])); c.set(i % 3 ? C.dark : C.wood); this.p.l.setColorAt(i, c); this.p.r.setColorAt(i, c); });
    this.o = new T.Object3D(); this.q = new T.Object3D(); this.o.add(this.q);
  }
  put(i, x, y, z, ry, sw, s = 1, sit, look = 0) {
    const { o, q, p } = this; o.position.set(x, y + (sit ? 0 : Math.abs(Math.cos(sw)) * .035), z); o.rotation.set(0, ry, 0); o.scale.setScalar(s); const set = (k, px, py, pz, rx = 0, rz = 0, r2 = 0) => { q.position.set(px, py, pz); q.rotation.set(rx, r2, rz); o.updateMatrixWorld(true); p[k].setMatrixAt(i, q.matrixWorld); }, w = sit ? 0 : Math.sin(sw) * .55;
    set('body', 0, 0, 0); set('head', 0, 1.13, 0, 0, 0, look); set('hair', 0, 1.14, 0, 0, 0, look); set('eye', 0, 1.13, 0, 0, 0, look); set('l', -.08, .44, 0, sit ? -1.45 : w); set('r', .08, .44, 0, sit ? -1.45 : -w); set('a', -.19, .86, 0, sit ? -.6 : -w * .9, -.12); set('c', .19, .86, 0, sit ? -.6 : w * .9, .12);
  }
  done() { for (const k in this.p) this.p[k].instanceMatrix.needsUpdate = true; }
}

export default function (cv) {
  const gl = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false; let odd = 0; gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1;
  const env = new T.PMREMGenerator(gl).fromScene(new RoomEnvironment(), .04).texture, town = new T.Scene(), cab = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .05, 400);
  town.background = new T.Color('#CFE6F2'); town.fog = new T.Fog('#CFE6F2', 95, 290); town.environment = cab.environment = env; town.environmentIntensity = .3; cab.environmentIntensity = .5; cab.background = new T.Color('#FFF6E6');
  town.add(new T.HemisphereLight('#BFD9FF', '#B08E60', .75)); const sun = new T.DirectionalLight('#FFE6C4', 3.3); sun.position.set(-34, 31, 25); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 30, bottom: -30, near: 5, far: 110 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; sun.shadow.radius = 3.2; town.add(sun);

  // 마을 짓기
  const water = sea(sun.position); town.add(water); const fb = new Batch(); far(fb); town.add(fb.build(false));
  const b = new Batch(); island(b); ribbon(b, ROAD, 3.9, C.stone, .03); ribbon(b, ROAD, 2, C.road, .045); for (let i = 0; i < 46; i++) { const p = ROAD.getPointAt(i / 46), g = ROAD.getTangentAt(i / 46); b.box(.6, .01, .08, C.white, p.x, .05, p.z, 0, 'solid', [0, Math.atan2(-g.z, g.x), 0]); }
  b.box(20.5, .05, 12.4, C.tar, 14.6, 0, -1.7, .02); for (let i = 0; i < 9; i++) b.box(1, .02, .14, C.yellow, 6 + i * 2, .05, 3.6, 0); b.box(9, .02, .12, C.white, 13, .05, 0, 0);
  const B = { crew: [12.6, -12.2, airport, 9.6], job1: [-20.2, .6, hotel, 11.6], job2: [13.4, 10.6, duty, 5.2], job3: [-11.8, -8.4, hospital, 8], job4: [-4.6, 9.4, cafe, 4.8], job5: [-.4, -12.4, office, 8.4] }; const RY = { job1: .5, job3: .18, job2: -.12 };
  for (const k in B) b.at(B[k][0], 0, B[k][1], RY[k] || 0, B[k][2]); [[-20.2, .6, .5, 5.4], [-11.8, -8.4, .18, 5], [-.4, -12.4, 0, 5.5]].forEach(q => b.at(q[0], 0, q[1], q[2], () => b.box(1.8, .03, q[3], C.stone, 0, .015, 3 + q[3] / 2, 0)));
  // 광장 분수
  b.cyl(3.1, 3.1, .08, C.stone, -3.6, 0, 2.2, 40); b.cyl(1.7, 1.8, .5, C.white, -3.6, .05, 2.2, 36); b.cyl(1.5, 1.5, .06, '#7CCFD6', -3.6, .5, 2.2, 36, 'glass'); b.cyl(.14, .22, 1.2, C.white, -3.6, .4, 2.2, 14); b.cyl(.7, .25, .22, C.white, -3.6, 1.5, 2.2, 28); [[-6.4, 3.4, .9], [-.9, 3.6, -.9], [-3.4, -1, 0]].forEach(q => b.at(q[0], 0, q[1], q[2], () => { b.box(1.5, .1, .45, C.wood, 0, .4, 0, .03); b.box(1.5, .4, .08, C.wood, 0, .55, -.22, .03);[-.55, .55].forEach(x => b.box(.1, .4, .4, C.dark, x, 0, 0, .02)); }));
  for (let i = 0; i < 14; i++) { const t = i / 14, p = ROAD.getPointAt(t), g = ROAD.getTangentAt(t), s = i % 2 ? 2.15 : -2.15; b.cyl(.05, .07, 1.9, C.dark, p.x - g.z * s, 0, p.z + g.x * s, 8); b.ball(.17, '#FFF0C9', p.x - g.z * s, 2, p.z + g.x * s, 1, 'glow'); }
  for (let i = 0; i < 90; i++) { const a = R(0, PI * 2), k = R(.82, .95), x = Math.cos(a) * RX * k, z = Math.sin(a) * RZ * k; if (R() < .4) bush(b, x, z, R(.25, .5)); else b.ball(R(.07, .12), [C.coral, C.yellow, '#FFFFFF', '#E99AAE'][i % 4], x, .12, z); } for (let i = 0; i < 9; i++) { const a = R(0, 6.3); b.add(new T.DodecahedronGeometry(R(.3, .6)), '#D7CBB6', Math.cos(a) * RX * .93, .15, Math.sin(a) * RZ * .93, [R(), R(), R()]); } town.add(b.build());

  // 나무 (바람에 흔들림)
  const spot = [], free = (x, z) => { for (const k in B) if (Math.abs(x - B[k][0]) < (k === 'crew' ? 9.6 : 5.6) && Math.abs(z - B[k][1]) < 5) return false; if (x > 4.4 && x < 25 && z > -8 && z < 5.4) return false; if (x > 2 && x < 10.5 && z > 3 && z < 15) return false; if (Math.hypot(x + 3.6, z - 2.2) < 3.7) return false; for (let i = 0; i < 80; i++) { const p = ROAD.getPointAt(i / 80); if (Math.hypot(p.x - x, p.z - z) < 2.7) return false; } return !spot.some(s => Math.hypot(s[0] - x, s[1] - z) < 1.7); };
  for (let i = 0; i < 1500 && spot.length < 72; i++) { const a = R(0, PI * 2), k = Math.sqrt(R(.02, .86)), x = Math.cos(a) * RX * k, z = Math.sin(a) * RZ * k; if (free(x, z)) spot.push([x, z, R(.75, 1.25), R(0, 6), i % 3]); }
  const crown = [mergeGeometries([[0, 2.1, 0, .92], [.62, 1.72, .32, .56], [-.6, 1.8, -.22, .6], [.05, 2.85, -.05, .6], [-.3, 1.6, .58, .5], [.35, 2.45, .5, .52], [-.55, 2.45, .25, .5], [.25, 1.65, -.6, .52]].map(q => { const g = new T.IcosahedronGeometry(q[3], 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .07 * Math.sin(x * 13 + q[0] * 9) * Math.sin(y * 12 + 1) * Math.sin(z * 13 + q[1] * 5); p.setXYZ(i, x * k, y * k, z * k); } return g.translate(q[0], q[1], q[2]); })), mergeGeometries([[1.05, 1.5, 1.5], [.84, 1.35, 2.35], [.58, 1.15, 3.1]].map(q => new T.ConeGeometry(q[0], q[1], 14).translate(0, q[2], 0)))], fir = spot.filter(s => s[4] === 2), leafy = spot.filter(s => s[4] !== 2), mk = (g, m, n) => { const x = new T.InstancedMesh(g, m, n); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; town.add(x); return x; }, trunk = mk(new T.CylinderGeometry(.11, .17, 1.4, 8).translate(0, .7, 0), plain(C.wood), spot.length), round = mk(crown[0], plain('#fff'), leafy.length), pine = mk(crown[1], plain('#fff'), fir.length), O = new T.Object3D(), col = new T.Color(); [[round, leafy], [pine, fir]].forEach(([m, a]) => a.forEach((s, i) => m.setColorAt(i, col.set([C.leaf, C.leaf3, C.leaf2][s[4]]).multiplyScalar(R(.92, 1.1)))));

  // 풀: 잔디밭이 납작해 보이지 않게
  { const G = 2600, tuft = mergeGeometries([[0, 0, 0], [.09, .5, .05], [-.08, -.45, .04]].map(q => new T.ConeGeometry(.035, .3, 4).translate(0, .15, 0).rotateZ(q[1]).translate(q[0], 0, q[2]))), gr = new T.InstancedMesh(tuft, plain('#fff'), G); let n = 0; for (let i = 0; i < 9000 && n < G; i++) { const a = R(0, PI * 2), k = Math.sqrt(R(0, .93)), x = Math.cos(a) * RX * k, z = Math.sin(a) * RZ * k; if (!free(x, z)) continue; O.position.set(x, 0, z); O.rotation.set(0, R(0, 6), 0); O.scale.setScalar(R(.6, 1.35)); O.updateMatrix(); gr.setMatrixAt(n, O.matrix); gr.setColorAt(n++, col.set([C.grass, C.grass2, C.leaf3][i % 3]).multiplyScalar(R(.85, 1.12))); } gr.count = n; gr.receiveShadow = true; town.add(gr); }

  // 움직이는 것들
  const boats = [[C.coral, 40, 21, 0], [C.white, -39, 17, 2], [C.yellow, 30, -31, 4]].map(q => { const o = new Batch(); boat(o, q[0]); const g = o.build(); g.userData = q; town.add(g); return g; });
  const parked = plane(true); parked.position.set(13.2, .05, -.6); town.add(parked); const jet = plane(false); jet.scale.setScalar(.8); town.add(jet); const sky = new T.CatmullRomCurve3([V(44, 13, 4), V(20, 17, -26), V(-16, 19, -30), V(-46, 17, -6), V(-30, 15.5, 21), V(4, 15, 24), V(34, 13, 22)], true);
  const folk = new People(30); town.add(folk.g); const crew = new People(3); town.add(crew.g); const mkc = f => { const q = new Batch(); f(q); const g = q.build(); town.add(g); return g; }, cars = [mkc(bus), mkc(q => car(q, C.coral)), mkc(q => car(q, C.yellow)), mkc(q => car(q, C.white))]; const cart = mkc(q => { car(q, C.mint); for (let i = 1; i < 3; i++) { q.box(1.1, .1, .7, C.dark, -.4 - i * 1.4, .2, 0, .03);[C.coral, C.wood, C.yellow].forEach((c, k) => q.box(.32, .4, .5, c, -.75 - i * 1.4 + k * .35, .3, 0, .05)); } });
  const cloudM = plain('#fff', { roughness: 1, emissive: '#EAF4F0', emissiveIntensity: .38 }), clouds = Array.from({ length: 13 }, (_, i) => { const g = new T.Mesh(mergeGeometries([[0, 0, 0, 1.6], [1.7, -.2, .2, 1.15], [-1.7, -.25, .1, 1.2], [.7, .7, -.2, 1.1], [-.8, .5, .3, 1], [2.8, -.5, 0, .7], [-2.8, -.5, 0, .75]].map(q => new T.SphereGeometry(q[3], 18, 14).scale(1, .8, 1).translate(q[0], q[1], q[2]))), cloudM); g.userData = { x: R(-60, 60), y: R(15, 21), z: R(-52, -24), v: R(.5, 1.1), s: R(.8, 1.7) }; g.scale.setScalar(g.userData.s); town.add(g); return g; });
  const balloon = mkc(q => { q.ball(2, C.coral, 0, 4.2, 0, [1, 1.12, 1]); for (let i = 0; i < 6; i++) q.add(new T.SphereGeometry(2.03, 6, 20, i * PI / 3, PI / 6), C.white, 0, 4.2, 0, [0, 0, 0], [1, 1.12, 1]); q.box(.9, .7, .9, C.wood, 0, .2, 0, .1);[[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]].forEach(p => q.cyl(.02, .02, 1.5, C.dark, p[0], .85, p[1], 5)); });
  const wingG = new T.BufferGeometry(); wingG.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.12, 0, 0, .16, .75, 0, 0], 3)); wingG.computeVertexNormals(); const birds = Array.from({ length: 7 }, (_, i) => { const g = new T.Group(), m = new T.MeshBasicMaterial({ color: '#FFFFFF', side: 2 }), l = new T.Mesh(wingG, m), r = new T.Mesh(wingG, m); r.scale.x = -1; g.add(l, r); g.userData = { l, r, i }; town.add(g); return g; });
  const drop = new T.InstancedMesh(new T.SphereGeometry(.055, 8, 6), plain('#CFF3F6', { roughness: .1, emissive: '#9ADDE2', emissiveIntensity: .4 }), 90); drop.frustumCulled = false; town.add(drop); const beacon = new T.Mesh(new T.SphereGeometry(.16, 12, 10), new T.MeshBasicMaterial({ color: C.coral })); beacon.position.set(20.2, 11.2, -13.8); town.add(beacon);
  const flag = new T.Mesh(new T.PlaneGeometry(1.5, .85, 14, 4), plain(C.coral, { side: 2 })), fp = flag.geometry.attributes.position; flag.position.set(4.75, 5.3, -8.6); flag.castShadow = true; town.add(flag); const pole = new Batch(); pole.cyl(.05, .06, 5.9, C.white, 4, 0, -8.6, 8); town.add(pole.build());
  const cup = mkc(q => { q.cyl(.5, .36, .8, C.white, 0, 0, 0, 24); q.cyl(.45, .45, .05, C.wood, 0, .77, 0, 24); q.add(new T.TorusGeometry(.24, .07, 10, 20), C.white, .55, .42, 0); q.cyl(.7, .7, .07, C.mint, 0, -.07, 0, 24); }); cup.position.set(-2.6, 4.05, 8.6); const steam = Array.from({ length: 4 }, () => { const m = new T.Mesh(new T.SphereGeometry(.15, 10, 8), new T.MeshBasicMaterial({ color: '#fff', transparent: true })); town.add(m); return m; });

  // 비행기 안
  const ci = new Batch(), LEN = 21; ci.box(LEN + 4, .1, 3.9, '#B9A98F', LEN / 2 - 1.4, -.1, 0, 0); ci.box(LEN + 3, .02, .74, '#C9B08C', LEN / 2 - 1, 0, 0, 0);[-.37, .37].forEach(z => ci.box(LEN, .025, .03, '#FFF3CF', LEN / 2 + 1, 0, z, 0, 'glow'));
  const wall = new T.Shape(); wall.absarc(0, .75, 1.95, -.42, PI + .42, false); const hole = new T.Path(); hole.absarc(0, .75, 1.88, PI + .42, -.42, true); const arc = []; for (let i = 0; i <= 28; i++) { const a = -.42 + (PI + .84) * i / 28; arc.push([Math.cos(a) * 1.92, .75 + Math.sin(a) * 1.56]); } const tri = []; for (let i = 0; i < 28; i++) { const [z1, y1] = arc[i], [z2, y2] = arc[i + 1]; tri.push(-3, y1, z1, LEN + 1, y1, z1, -3, y2, z2, LEN + 1, y1, z1, LEN + 1, y2, z2, -3, y2, z2); } const tube = new T.BufferGeometry(); tube.setAttribute('position', new T.Float32BufferAttribute(tri, 3)); tube.computeVertexNormals(); const shell = new T.Mesh(tube, plain('#FBF6EC', { side: 2, roughness: .6 })); shell.receiveShadow = true; cab.add(shell);
  [1, -1].forEach(s => { for (let i = 0; i < 19; i++) { const x = 2.1 + i; ci.box(.46, .56, .12, C.white, x, 1.02, s * 1.86, .1); ci.box(.32, .42, .14, '#BFE3F2', x, 1.09, s * 1.845, .1, 'glow'); ci.box(.97, .42, .72, '#FFFDF6', x, 1.72, s * 1.22, .14); ci.box(.2, .04, .03, C.tar, x, 1.76, s * .855, .01); } ci.box(LEN - 1, .03, .05, '#FFE8B8', LEN / 2 + 1, 1.68, s * .9, .01, 'glow'); ci.box(LEN - 1, .03, .09, '#FFF2D2', LEN / 2 + 1, 2.2, s * .6, .01, 'glow'); });
  ci.box(.12, 2.3, 1.35, C.wood2, 21, 0, -1.2, .03); ci.box(.12, 2.3, 1.35, C.wood2, 21, 0, 1.2, .03); ci.box(.1, .5, 1.2, C.wood2, 21, 1.95, 0, .02); ci.box(.06, 2, 1.1, C.mint, 21.3, 0, 0, .02); for (let i = 0; i < 9; i++) ci.cyl(.07, .07, 1.95, i % 2 ? C.mint : C.deep, 21.2, 0, -.5 + i * .125, 10); ci.box(.1, 2.4, 1.4, C.wood2, 1.15, 0, -1.2, .03); ci.box(.1, 2.4, 1.4, C.wood2, 1.15, 0, 1.2, .03);
  ci.box(1.6, .95, .6, C.white, -.1, 0, -1.4, .05); ci.box(1.7, .06, .7, C.wood, -.1, .95, -1.4, .02); for (let i = 0; i < 4; i++) { ci.box(.36, .5, .5, C.tar, -.72 + i * .4, 1.3, -1.45, .04); ci.box(.12, .03, .04, C.dark, -.72 + i * .4, 1.72, -1.19, 0); } ci.cyl(.1, .08, .3, C.coral, -.5, 1.01, -1.35, 14); ci.cyl(.05, .04, .1, C.white, .1, 1.01, -1.3, 12); ci.cyl(.05, .04, .1, C.white, .3, 1.01, -1.35, 12); ci.box(.1, 2.4, 3.6, C.cream, -1.9, 0, 0, .02); cab.add(ci.build(false));
  const sb = new Batch(); sb.box(.52, .16, .5, C.sand, 0, .36, 0, .06); sb.box(.15, .82, .5, C.sand, .27, .42, 0, .07, 'solid', [0, 0, -.13]); sb.box(.1, .24, .42, C.mint, .24, 1.0, 0, .05, 'solid', [0, 0, -.13]);[-.27, .27].forEach(z => sb.box(.42, .07, .07, C.wood2, .02, .6, z, .03)); sb.box(.4, .36, .08, '#8E9A98', 0, 0, 0, .02); const sg = sb.b.solid, seatG = mergeGeometries(sg), rows = 18, seats = new T.InstancedMesh(seatG, MAT.solid, rows * 4); const SP = []; for (let r = 0; r < rows; r++)[-1.42, -.76, .76, 1.42].forEach(z => SP.push([2.2 + r, z])); SP.forEach((p, i) => { O.position.set(p[0], 0, p[1]); O.rotation.set(0, 0, 0); O.scale.setScalar(1); O.updateMatrix(); seats.setMatrixAt(i, O.matrix); }); seats.castShadow = seats.receiveShadow = true; seats.frustumCulled = false; cab.add(seats);
  const who = SP.map((p, i) => [p, i]).filter(q => (q[1] * 7 + 3) % 10 < 6 && !(q[0][0] < 3 && Math.abs(q[0][1]) < 1)), fly = new People(who.length); cab.add(fly.g); const att = new People(1); cab.add(att.g); att.p.body.setColorAt(0, col.set(C.mint)); att.p.a.setColorAt(0, col); att.p.c.setColorAt(0, col);
  cab.add(new T.HemisphereLight('#FFFDF5', '#D9C7A6', 1.7)); const cl = new T.DirectionalLight('#FFF1D6', 1.3); cl.position.set(-4, 7, 3); cab.add(cl); const outs = Array.from({ length: 14 }, (_, i) => { const m = new T.Mesh(new T.SphereGeometry(.16, 10, 8), new T.MeshBasicMaterial({ color: '#fff' })); m.scale.set(1.2, .5, .1); m.userData = { x: R(2, 20), z: i % 2 ? 1.8 : -1.8, y: R(1.08, 1.36) }; return m; });

  // ── 카메라 길
  const doorW = V(13.2 + DX, .05 + PY + .16, -.6 + PR), smooth = x => x * x * (3 - 2 * x);
  const KEYS = [[0], [.85, V(-2, 11, 26), V(9, 2, -1)], [1.55, V(5.6, 3.4, 12.6), V(8.8, 2.2, .5)], [2.25, V(doorW.x - .2, 1.75, 6.6), V(doorW.x, 2.2, 1)], [2.8, V(doorW.x, 2.75, 3), V(doorW.x, 2.4, 0)], [3.2, V(doorW.x, 2.45, 1.1), V(doorW.x, 2.35, -1.4)]];
  const CAB = [[3.2, V(.1, 1.5, 1.35), V(.1, 1.25, -1.6)], [3.55, V(.1, 1.52, .5), V(1.4, 1.35, -.9)], [3.9, V(.7, 1.52, .02), V(5, 1.3, 0)], [4.4, V(3.4, 1.5, 0), V(9, 1.22, 0)], [5.5, V(8.6, 1.48, 0), V(15, 1.2, 0)]];
  const cr = (a, b2, c, d, t, o) => o.set(...['x', 'y', 'z'].map(k => .5 * (2 * b2[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b2[k] + 4 * c[k] - d[k]) * t * t + (3 * b2[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
  const pos = V(0, 0, 0), aim = V(0, 0, 0), tmp = V(0, 0, 0); function follow(K, p) { let i = 0; while (i < K.length - 2 && p >= K[i + 1][0]) i++; const t = Math.max(0, Math.min(1, (p - K[i][0]) / (K[i + 1][0] - K[i][0]))), g = n => K[Math.max(0, Math.min(K.length - 1, n))]; cr(g(i - 1)[1], g(i)[1], g(i + 1)[1], g(i + 2)[1], t, pos); cr(g(i - 1)[2], g(i)[2], g(i + 1)[2], g(i + 2)[2], t, aim); }
  let W = 1, H = 1, last = 0, yaw = 0, vy = 0, zt = 0, zm = 0; const ft = V(0, 0, 0), fo = V(0, 0, 0), ray = new T.Raycaster(), floor = new T.Plane(V(0, 1, 0), 0);
  // ── 그늘 굽기: 위에서 본 물체 자리를 흐리게 번지게 한다
  function bake() {
    const w = 456, h = 336, rt = new T.WebGLRenderTarget(w, h), top = new T.OrthographicCamera(-38, 38, 28, -28, 1, 59.7), px = new Uint8Array(w * h * 4), old = town.background; top.position.set(0, 60, 0); top.up.set(0, 0, -1); top.lookAt(0, 0, 0);
    const hide = [folk.g, crew.g, jet, balloon, cart, drop, ...cars, ...clouds, ...birds, ...boats, ...steam]; hide.forEach(o => { o.visible = false; }); town.background = new T.Color('#fff'); town.overrideMaterial = new T.MeshBasicMaterial({ color: '#000' }); const tm = gl.toneMapping, fog = town.fog; town.fog = null; gl.toneMapping = T.NoToneMapping; gl.setRenderTarget(rt); gl.clear(); gl.render(town, top); gl.readRenderTargetPixels(rt, 0, 0, w, h, px); gl.setRenderTarget(null); town.overrideMaterial = null; town.background = old; town.fog = fog; gl.toneMapping = tm; hide.forEach(o => { o.visible = true; }); rt.dispose();
    let v = new Float32Array(w * h); for (let i = 0; i < v.length; i++) v[i] = px[i * 4] / 255; const blur = (src, r) => { let a = src; for (let k = 0; k < 2; k++) { const b1 = new Float32Array(w * h), b2 = new Float32Array(w * h); for (let y = 0; y < h; y++) { let q = 0; for (let x = -r; x < w; x++) { q += x + r < w ? a[y * w + x + r] : 1; if (x - r - 1 >= 0) q -= a[y * w + x - r - 1]; else if (x > -r) q -= 0; if (x >= 0) b1[y * w + x] = q / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1 + Math.max(0, x + r - w + 1)); } } for (let x = 0; x < w; x++) { let q = 0; for (let y = -r; y < h; y++) { q += y + r < h ? b1[(y + r) * w + x] : 1; if (y - r - 1 >= 0) q -= b1[(y - r - 1) * w + x]; if (y >= 0) b2[y * w + x] = q / (Math.min(h - 1, y + r) - Math.max(0, y - r) + 1 + Math.max(0, y + r - h + 1)); } } a = b2; } return a; };
    const n = blur(v, 3), m = blur(v, 11), d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, k = Math.round(255 * Math.min(1, .12 + .5 * n[i] + .42 * m[i])), o = ((h - 1 - y) * w + x) * 4; d[o] = d[o + 1] = d[o + 2] = k; d[o + 3] = 255; }
    const x = new T.DataTexture(d, w, h); x.minFilter = x.magFilter = T.LinearFilter; x.needsUpdate = true; return x;
  }
  let baked = 0; const paint = (scene) => { if (scene === town && !baked) { baked = 1; const x = bake(); AO.value = x; town.userData.ao = x; } AO.value = scene === town ? town.userData.ao : BLANK; gl.toneMapping = scene === town ? T.NeutralToneMapping : T.NoToneMapping; gl.render(scene, cam); };
  const api = {
    gl, town, cab, cam,
    turn(d) { vy += d; },
    // 가까이·멀리: d>0 이면 (x, y)가 가리키는 곳으로 다가간다. 화면 좌표는 -1~1
    zoom(d, x = 0, y = 0) { const z = Math.max(0, Math.min(1, zt + d)); if (z > zt) { ray.setFromCamera(new T.Vector2(x, y), cam); const g = ray.ray.intersectPlane(floor, V(0, 0, 0)); if (g) { g.x = Math.max(-21, Math.min(21, g.x)); g.z = Math.max(-13, Math.min(13, g.z)); ft.lerp(g, zt < .02 ? 1 : Math.min(1, (z - zt) * 2)); } } zt = z; return z; },
    zoomTo(z) { zt = Math.max(0, Math.min(1, z)); if (!zt) ft.set(0, 0, 0); },
    size(w, h, d) { W = w; H = h; gl.setPixelRatio(d); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    // p: 스크롤 위치, id: 고른 직업, mx·my: 마우스, t: 초. 이름표 자리를 돌려준다
    frame(p, id, rs, mx, my, t) {
      const dt = Math.min(.05, Math.max(0, t - last)); last = t; const slim = W / H < 1.2, far = slim ? 62 / Math.max(.42, W / H) * .98 : Math.max(74, 128 / Math.max(1.2, W / H)); yaw += vy; vy *= .9; yaw = Math.max(-1.1, Math.min(1.1, yaw)); zm += (zt - zm) * Math.min(1, dt * 6); fo.lerp(ft, Math.min(1, dt * 6)); const near = Math.max(0, 1 - p / .7), ya = (yaw + Math.sin(t * .16) * .1) * smooth(near) + mx * .05 * near, el = .53 - my * .03 * near - zm * .1;
      const base = V(Math.sin(ya) * Math.cos(el) * far, Math.sin(el) * far, Math.cos(ya) * Math.cos(el) * far), look = slim ? V(0, -far * .055, 0) : V(0, 2.2, 0); if (zm > .001) { base.multiplyScalar(1 - .68 * zm); look.lerp(V(fo.x, 1.6, fo.z), Math.min(1, zm * 1.5)); base.add(V(fo.x, 0, fo.z).multiplyScalar(Math.min(1, zm * 1.5))); } KEYS[0] = [0, base, look]; const inside = id === 'crew' && p > 3.2;
      if (inside) { follow(CAB, p); pos.y += Math.sin(t * 1.4) * .008; cam.fov = slim ? 74 : 58; cam.near = .05; }
      else { if (id === 'crew') follow(KEYS, p); else { const q = B[id], a = RY[id] || 0, k = V(Math.sin(a), 0, Math.cos(a)), e = V(q[0], 0, q[1]), A = [[0, base, look], [rs * .55, tmp.copy(e).addScaledVector(k, 17).add(V(0, 7, 0)).clone(), e.clone().add(V(0, q[3] * .42, 0))], [rs + .3, e.clone().addScaledVector(k, 5.4).add(V(0, 1.5, 0)), e.clone().add(V(0, 1.3, 0))]]; follow(A, p); } cam.fov = 32 + 14 * smooth(Math.min(1, p / 1.4)); cam.near = .15; }
      cam.updateProjectionMatrix(); cam.position.copy(pos); cam.lookAt(aim); cam.position.x += inside ? 0 : mx * near * .8;
      if (inside) {
        who.forEach(([s], i) => fly.put(i, s[0] - .02, -.02 + Math.sin(t * 1.3 + i) * .004, s[1], -PI / 2, 0, .98, true, Math.sin(t * .5 + i * 2.1) * .5 + (s[1] > 0 ? -.2 : .2))); fly.done(); const ax = 14.5 + Math.sin(t * .22) * 3, dir = Math.cos(t * .22) > 0; att.put(0, ax, 0, 0, dir ? PI / 2 : -PI / 2, t * 5, 1.18); att.done(); paint(cab); return null;
      }
      // 살아 있는 마을
      if (odd % 2 === 0) { let a = 0, b = 0; spot.forEach((s, i) => { O.position.set(s[0], 0, s[1]); O.scale.setScalar(s[2]); const w = Math.sin(t * 1.3 + s[0] * .4 + s[3]) * .03; O.rotation.set(w, s[3], w); O.updateMatrix(); trunk.setMatrixAt(i, O.matrix); if (s[4] === 2) pine.setMatrixAt(a++, O.matrix); else round.setMatrixAt(b++, O.matrix); });[trunk, round, pine].forEach(m => m.instanceMatrix.needsUpdate = true); }
      const LN = ROAD.getLength(); folk.a.forEach((o, i) => { const k = (((o.t + t * o.v / LN) % 1) + 1) % 1, c = ROAD.getPointAt(k), g = ROAD.getTangentAt(k); folk.put(i, c.x - g.z * o.off, .04, c.z + g.x * o.off, Math.atan2(g.x, g.z) + (o.v < 0 ? PI : 0), t * 5.5 * Math.abs(o.v) + o.ph, o.s); }); folk.done();
      [0, .33, .52, .8].forEach((k, i) => { const u = (k + t * .021) % 1, c = ROAD.getPointAt(u), g = ROAD.getTangentAt(u); cars[i].position.set(c.x + g.z * .45, .05, c.z - g.x * .45); cars[i].rotation.y = Math.atan2(-g.z, g.x); });
      crew.put(0, doorW.x - 1.5, .05, 4.4, .3, 0, 1.05); crew.put(1, doorW.x + 1.3, .05, 5 + Math.sin(t * .4) * .3, -.5, 0, 1.05); const cw = (t * .05) % 1; crew.put(2, 6 + Math.sin(t * .2) * 1.4, .05, -5.6, Math.cos(t * .2) > 0 ? PI / 2 : -PI / 2, t * 5, 1); crew.done(); const ca = t * .22; cart.position.set(16 + Math.cos(ca) * 5.6, .05, -4.9 + Math.sin(ca) * .9 - .4); cart.rotation.y = Math.atan2(-Math.cos(ca) * .9, -Math.sin(ca) * 5.6);
      const ju = (t * .026 + .72) % 1, jp = sky.getPointAt(ju), jt = sky.getTangentAt(ju), jn = sky.getTangentAt((ju + .02) % 1); jet.position.copy(jp); jet.rotation.set(0, Math.atan2(jt.z, -jt.x), 0, 'YZX'); jet.rotation.z = -Math.asin(jt.y); jet.rotation.x = Math.max(-.5, Math.min(.5, (jt.x * jn.z - jt.z * jn.x) * -3)); jet.visible = p < 1.8;
      clouds.forEach(c => { const u = c.userData; c.position.set(((u.x + t * u.v + 65) % 130 + 130) % 130 - 65, u.y + Math.sin(t * .3 + u.x) * .3, u.z); }); balloon.position.set(-25 + Math.sin(t * .1) * 2.5, 8.4 + Math.sin(t * .45) * .6, -13); balloon.rotation.y = t * .08;
      birds.forEach(g => { const u = g.userData, a = t * .28 + (u.i % 2 ? 1 : -1) * Math.ceil(u.i / 2) * .055, r = 20 + Math.ceil(u.i / 2) * .7; g.position.set(Math.cos(a) * r, 13 + Math.sin(t * .7 + u.i) * .4, Math.sin(a) * r * .7); g.rotation.y = -a; const f = Math.sin(t * 7 + u.i) * .6; u.l.rotation.z = f; u.r.rotation.z = -f; });
      for (let i = 0; i < 90; i++) { const k = (i / 90 * 7 + t * .85 + (i % 7) * .13) % 1, a = i * 2.4, r = k * 1.15; O.position.set(-3.6 + Math.cos(a) * r, 1.75 + k * 1.9 - k * k * 3.1, 2.2 + Math.sin(a) * r); O.rotation.set(0, 0, 0); O.scale.setScalar(1.2 - k * .5); O.updateMatrix(); drop.setMatrixAt(i, O.matrix); } drop.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < fp.count; i++) { const x = fp.getX(i) + .75; fp.setZ(i, Math.sin(x * 4 - t * 5) * .14 * x); } fp.needsUpdate = true; flag.geometry.computeVertexNormals(); cup.rotation.y = t * .5; steam.forEach((s, i) => { const k = (t * .35 + i / 4) % 1; s.position.set(-2.6 + Math.sin(t + i) * .15, 5 + k * 1.6, 8.6); s.scale.setScalar(.6 + k * 1.3); s.material.opacity = (1 - k) * .75; }); beacon.material.color.set(Math.sin(t * 3) > .2 ? '#FF6A52' : '#8F4A40');
      if (!(odd++ % 5)) gl.shadowMap.needsUpdate = true; water.material.uniforms.t.value = t; boats.forEach((g, i) => { const u = g.userData; g.position.set(u[1] + Math.sin(t * .05 + i) * 5, -1 + Math.sin(t * 1.1 + i) * .07, u[2]); g.rotation.set(Math.sin(t * .9 + i) * .05, Math.cos(t * .05 + i) > 0 ? 0 : PI, Math.sin(t * .7 + i) * .04); }); paint(town); if (p > .8) return null; const out = {}; for (const k in B) { tmp.set(B[k][0], B[k][3], B[k][1] + (k === 'crew' ? 1 : 0)).project(cam); out[k] = [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * H]; } return out;
    }
  };
  return api;
}
