// 직업 마을의 3D 세계: 건물·비행기·사람·자동차·구름을 전부 입체로 만들고 움직인다 (three.js)
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import makeInside from '/js/inside3d.js?v=2';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const C = { mint: '#00B8A9', mint2: '#35D0C0', deep: '#007F7B', brick: '#F4462A', sand: '#F7C36B', sand2: '#FFD98A', cream: '#FFF4DE', stone: '#FFF6E2', white: '#FFFFFF', wood: '#C8742C', wood2: '#F2A24A', grass: '#36A93A', grass2: '#2FA030', soil: '#D39C66', rock: '#B97E52', road: '#8FA3AE', tar: '#B9C6CC', coral: '#FF3D2B', yellow: '#FFB800', dark: '#16474C', leaf: '#1FA347', leaf2: '#0E8040', leaf3: '#5CC92F', skin: '#F8C39A' };
let seed = 7; const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed - 1) / 2147483646 * (b - a); };
const V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI;

// 움직이지 않는 물체는 색을 입혀 한 덩어리로 합친다 (빠르게 그리기 위해)
class Batch {
  constructor() { this.b = { solid: [], glass: [], glow: [] }; this.m = new T.Matrix4(); this.st = []; }
  at(x, y, z, ry, f, k = 1) { const o = this.m.clone(); this.m.multiply(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry || 0, 0)), V(k, k, k))); f(this); this.m.copy(o); return this; }
  add(g, col, x = 0, y = 0, z = 0, r = [0, 0, 0], s = 1, kind = 'solid') {
    g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(...r)), typeof s === 'number' ? V(s, s, s) : V(...s))).applyMatrix4(this.m);
    const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new T.Color(col); if (this.vivid) { const q = c.getHSL({}); c.setHSL(q.h, Math.min(1, q.s * 1.12), q.l); } for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); this.b[kind].push(g); return this;
  }
  box(w, h, d, col, x, y, z, r = .08, kind, rot) { return this.add(r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new T.BoxGeometry(w, h, d), col, x, y + h / 2, z, rot, 1, kind); }
  cyl(r1, r2, h, col, x, y, z, seg = 20, kind, rot) { return this.add(new T.CylinderGeometry(r1, r2, h, seg), col, x, y + h / 2, z, rot, 1, kind); }
  ball(r, col, x, y, z, s = 1, kind) { return this.add(new T.SphereGeometry(r, 18, 14), col, x, y, z, [0, 0, 0], s, kind); }
  build(shadow = true) {
    const g = new T.Group(); for (const k in this.b) if (this.b[k].length) { const m = new T.Mesh(mergeGeometries(this.b[k]), MAT[k]); m.castShadow = shadow && k !== 'glow'; m.receiveShadow = shadow; g.add(m); } return g;
  }
}
const MAT = {
  solid: new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0 }),
  glass: new T.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: .35, envMapIntensity: 1.5 }),
  glow: new T.MeshBasicMaterial({ vertexColors: true })
};
const plain = (col, o) => new T.MeshStandardMaterial(Object.assign({ color: col, roughness: .8 }, o));

// ── 섬
const RX = 28.5, RZ = 19.5, edge = a => 1 + .035 * Math.sin(a * 5 + 1) + .025 * Math.sin(a * 9 + 2) + .015 * Math.sin(a * 17);
function island(b) {
  const N = 96, ring = [[1, 0], [1.012, -.35], [1.0, -.9], [.93, -2.6], [.8, -4.4], [.6, -6.4], [.36, -8.2], [.12, -9.6], [0, -10]];
  const P = ring.map(([k, y], j) => Array.from({ length: N }, (_, i) => { const a = i / N * PI * 2, w = j > 2 ? 1 + R(-.07, .07) : 1; return V(Math.cos(a) * RX * edge(a) * k * w, y + (j > 2 ? R(-.35, .35) : 0), Math.sin(a) * RZ * edge(a) * k * w); }));
  const tri = (list, col) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap(v => [v.x, v.y, v.z]), 3)); g.computeVertexNormals(); b.add(g, col); };
  const top = []; for (let i = 0; i < N; i++) top.push(V(0, 0, 0), P[0][(i + 1) % N], P[0][i]); tri(top, C.grass);
  for (let j = 0; j < ring.length - 1; j++) for (let i = 0; i < N; i++) { const q = (i + 1) % N, A = P[j][i], B = P[j][q], D = P[j + 1][i], E = P[j + 1][q]; tri([A, B, D, B, E, D], j < 2 ? C.grass2 : new T.Color(C.soil).lerp(new T.Color(C.rock), R()).multiplyScalar(R(.92, 1.08))); }
  for (let i = 0; i < 26; i++) { const a = R(0, PI * 2), k = Math.sqrt(R(0, .8)); b.add(new T.CircleGeometry(R(1.2, 3), 24), R() < .5 ? '#AEC890' : '#98B87A', Math.cos(a) * RX * k, .012 + i * .0006, Math.sin(a) * RZ * k, [-PI / 2, 0, 0]); }
}
const loop = p => new T.CatmullRomCurve3(p.map(q => V(q[0], 0, q[1])), true, 'catmullrom', .6);
// BIG: 승무원 전용 페이지. 마을 대신 공항이 보인다 (/js/airport3d.js)
const BIG = (document.querySelector('#vhero') || { dataset: {} }).dataset.one === 'big';
const M = innerWidth / innerHeight < 1.2, MX = M ? -4 : BIG ? 5.5 : 0, MZ = M ? BIG ? 25 : 21 : 0, PK = M ? BIG ? 1.5 : 1.5 : BIG ? 1.75 : 1.08, PZ = M ? BIG ? 7 : 14.5 : BIG ? 7 : 11.6, CX = M ? 13.4 : 15.9;
const ROAD = loop(BIG ? [[-58, -4.4], [-20, -4.4], [20, -4.4], [58, -4.4], [74, -24], [58, -44], [-58, -44], [-74, -24]] : [[-46, 20], [-27, 10.2], [-16, 5.2], [-7.4, 2.4], [2.4, 1.4], [12.4, 2.3], [23, 5.4], [46, 15], [60, 30], [44, 62], [0, 64], [-44, 62], [-60, 20]]), WALK = loop([[-9.8, 6.8], [-3, 5.9], [3.4, 6.2], [4.4, 11], [3.2, 16.4], [-3, 17.2], [-9, 16.6], [-10, 12]].map(q => [q[0] + 18.5 + MX, q[1] + 1.2 + MZ]));
function ribbon(b, curve, w, col, y) {
  const n = 260, p = []; for (let i = 0; i < n; i++) { const f = t => { const c = curve.getPointAt(t % 1), g = curve.getTangentAt(t % 1); return [V(c.x - g.z * w / 2, y, c.z + g.x * w / 2), V(c.x + g.z * w / 2, y, c.z - g.x * w / 2)]; }, [a, c] = f(i / n), [d, e] = f((i + 1) / n); p.push(a, d, c, c, d, e); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.flatMap(v => [v.x, v.y, v.z]), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.flatMap(() => [0, 1, 0]), 3)); b.add(g, col);
}

// ── 건물 (정면은 +z)
const GL = '#2FB5E8', GD = '#1187BD', LIT = '#FFD04A';
function windows(b, w, h, nx, ny, y0, z, o = {}) { const gx = w / nx, gy = h / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = -w / 2 + gx * (i + .5), y = y0 + gy * j + gy * .18; b.box(gx * .66, gy * .66, .08, o.frame || C.white, x, y, z, .03); b.box(gx * .54, gy * .54, .1, R() < .3 ? LIT : GL, x, y + gy * .06, z + .01, .02, R() < .3 ? 'solid' : 'glass'); if (o.sill) b.box(gx * .74, .09, .24, o.sill, x, y - .05, z + .08, .02); } }
function sideWindows(b, w, d, h, n, ny, y0, o) { [1, -1].forEach(s => b.at(s * w / 2, 0, 0, s * PI / 2, () => windows(b, d, h, n, ny, y0, .02, o))); }
function bush(b, x, z, s = .5) { b.ball(s, C.leaf, x, s * .7, z, [1, .85, 1]); b.ball(s * .7, C.leaf3, x + s * .6, s * .55, z + s * .2); }
function pot(b, x, z, y = 0) { b.cyl(.24, .17, .34, C.white, x, y, z, 14); b.ball(.32, C.leaf2, x, y + .58, z, [1, 1.15, 1]); }
function door(b, w, h, z, col = C.wood) { b.add(archG(w + .34, h + .36, .1, .05), col, 0, 0, z - .06); b.add(archG(w, h + .16, .06, .02), SKYG, 0, 0, z + .06); b.box(.07, h + .1, .1, col, 0, 0, z + .13, .03);[-.14, .14].forEach(x => b.box(.07, .5, .1, C.yellow, x, h * .35, z + .2, .035)); }
// ── 둥근 만화풍 부품: 모서리가 둥근 몸통과 지붕, 아치 창문, 통통한 입체 글씨
const SKYG = '#8EDBF5', WARM = '#FFE08A';
function loft(b, w, d, r, prof, col, x = 0, y = 0, z = 0, shade = .9) {
  const n = 8, N = 4 * (n + 1), v = [], ix = [], ring = i => { const a = w / 2 - i, c = d / 2 - i, q = Math.max(.04, Math.min(r - i * .6, a, c)), o = []; for (let k = 0; k < 4; k++) for (let j = 0; j <= n; j++) { const t = (k + j / n) * PI / 2; o.push([Math.cos(t) * q + [1, -1, -1, 1][k] * (a - q), Math.sin(t) * q + [1, 1, -1, -1][k] * (c - q)]); } return o; };
  prof.forEach(([h, i]) => ring(i).forEach(p => v.push(p[0], h, p[1]))); for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) { const q = (i + 1) % N, A = j * N + i, B = j * N + q; ix.push(A, A + N, B, B, A + N, B + N); }
  const L = prof[prof.length - 1], c0 = v.length / 3; ring(L[1]).forEach(p => v.push(p[0], L[0], p[1])); v.push(0, L[0], 0); for (let i = 0; i < N; i++) ix.push(c0 + N, c0 + (i + 1) % N, c0 + i);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); b.add(g, col, x, y, z);
  const o = b.b.solid[b.b.solid.length - 1].attributes, top = L[0] || 1, cc = o.color, src = g.toNonIndexed().attributes.position; for (let i = 0; i < cc.count; i++) { const k = shade + (1 - shade) * Math.min(1, src.getY(i) / top * 1.6); cc.setXYZ(i, cc.getX(i) * k, cc.getY(i) * k, cc.getZ(i) * k); }
}
const body = (b, w, h, d, r, col, x, y, z, e = .2) => loft(b, w, d, r, [[0, 0], [h - e, 0], [h - e * .62, e * .08], [h - e * .3, e * .3], [h - e * .08, e * .62], [h, e]], col, x, y, z);
const slab = (b, w, h, d, r, col, x, y, z) => loft(b, w, d, r, [[0, h * .3], [h * .12, h * .1], [h * .3, 0], [h * .7, 0], [h * .88, h * .1], [h, h * .3]], col, x, y, z, 1);
const bell = (b, w, h, d, r, col, x, y, z, k = 1) => loft(b, w, d, r, [[0, .1], [h * .06, 0], [h * .14, .02], [h * .3, .26 * k], [h * .5, .5 * k], [h * .74, .72 * k], [h * .9, .92 * k], [h * .97, 1.1 * k], [h, 1.35 * k]], col, x, y, z, .94);
function archG(w, h, dp, bv = .03) { const r = w / 2, p = new T.Shape(); p.moveTo(-r, 0); p.lineTo(r, 0); p.lineTo(r, h - r); p.absarc(0, h - r, r, 0, PI, false); p.lineTo(-r, 0); return new T.ExtrudeGeometry(p, { depth: dp, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelSegments: 2, curveSegments: 10 }); }
// 아치 창문: 통통한 창틀, 하늘빛 유리, 반짝이는 빛줄기, 꽃 상자
function win(b, w, h, x, y, z, o = {}) {
  b.add(archG(w + .2, h + .1, .08), o.frame || C.white, x, y - .1, z - .04); b.add(archG(w, h - .04, .05, .01), o.lit ? WARM : SKYG, x, y, z + .05); b.box(.05, h - .1, .05, o.frame || C.white, x, y, z + .13, .02); b.box(w, .05, .05, o.frame || C.white, x, y + h * .42, z + .13, .02);
  if (!o.lit) b.box(.07, h * .34, .02, C.white, x - w * .27, y + h * .47, z + .12, .01, 'solid', [0, 0, -.35]);
  if (o.box) { b.box(w + .3, .2, .3, o.box, x, y - .26, z + .2, .09); for (let i = 0; i < 4; i++) { const q = x - w * .42 + i * w * .28; b.add(new T.SphereGeometry(.13, 8, 6), i % 2 ? C.leaf3 : C.leaf, q, y - .03, z + .24); b.add(new T.SphereGeometry(.07, 8, 6), i % 2 ? C.coral : C.yellow, q + .03, y + .07, z + .3); } } else b.box(w + .3, .1, .2, o.frame || C.white, x, y - .17, z + .1, .05);
}
const wins = (b, xs, ys, w, h, z, o) => ys.forEach((y, j) => xs.forEach((x, i) => win(b, w, h, x, y, z, Object.assign({}, o, { lit: (i * 2 + j * 3) % 5 === 1 }))));
const sides = (b, half, z, f) => [1, -1].forEach(q => b.at(q * half, 0, z, q * PI / 2, f));
// 줄무늬 차양: 끝이 물결처럼 둥글다
function awning(b, w, n, x, y, z, c1, c2, out = 1.1) { const u = w / n; for (let i = 0; i < n; i++) { const q = x - w / 2 + u * (i + .5), c = i % 2 ? c1 : c2; b.box(u * 1.01, .09, out, c, q, y, z + out / 2, .03, 'solid', [.38, 0, 0]); b.add(new T.CylinderGeometry(u / 2, u / 2, .08, 16), c, q, y - out * .2, z + out * .97, [PI / 2, 0, 0]); } }
// 통통한 입체 글씨: 획을 따라 둥근 관을 놓는다
const arcP = (cx, cy, rx, ry, a, z, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (z - a) * i / n; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; });
const GLY = { H: [[[0, 0], [0, 1]], [[.62, 0], [.62, 1]], [[0, .5], [.62, .5]]], O: [arcP(.36, .5, .36, .5, 0, PI * 2, 20)], T: [[[0, 1], [.66, 1]], [[.33, 1], [.33, 0]]], E: [[[0, 0], [0, 1]], [[0, 1], [.5, 1]], [[0, .52], [.42, .52]], [[0, 0], [.5, 0]]], L: [[[0, 1], [0, 0]], [[0, 0], [.5, 0]]], D: [[[0, 0], [0, 1]], [[0, 1], ...arcP(.16, .5, .46, .5, PI / 2, -PI / 2), [0, 0]]], U: [[[0, 1], [0, .5], ...arcP(.32, .34, .32, .34, PI, PI * 2), [.64, .5], [.64, 1]]], Y: [[[0, 1], [.33, .5]], [[.66, 1], [.33, .5]], [[.33, .5], [.33, 0]]], C: [arcP(.38, .5, .38, .5, PI * .28, PI * 1.72, 16)], A: [[[0, 0], [.35, 1]], [[.35, 1], [.7, 0]], [[.13, .33], [.57, .33]]], F: [[[0, 0], [0, 1]], [[0, 1], [.5, 1]], [[0, .52], [.42, .52]]] };
const GW = { H: .62, O: .72, T: .66, E: .5, L: .5, D: .62, U: .64, Y: .66, C: .66, A: .7, F: .5 };
function puffy(b, text, x, y, z, k, col = C.white, r = .125) {
  const gap = .36, W = [...text].reduce((a, c) => a + GW[c] + gap, -gap); let q = x - W * k / 2; for (const c of text) { for (const st of GLY[c]) { const P = st.map(p => V(q + p[0] * k, y + p[1] * k, z)), cv = P.length === 2 ? new T.LineCurve3(P[0], P[1]) : new T.CatmullRomCurve3(P); b.add(new T.TubeGeometry(cv, P.length === 2 ? 1 : P.length * 2, r * k, 10), col); [P[0], P[P.length - 1]].forEach(p => b.add(new T.SphereGeometry(r * k, 10, 8), col, p.x, p.y, p.z)); } q += (GW[c] + gap) * k; }
}
function sign(b, text, x, y, z, k, w, col = C.deep, ink = C.white) { const pill = (W2, h) => { const r = h / 2, p = new T.Shape(); p.moveTo(-W2 / 2 + r, -r); p.lineTo(W2 / 2 - r, -r); p.absarc(W2 / 2 - r, 0, r, -PI / 2, PI / 2, false); p.lineTo(-W2 / 2 + r, r); p.absarc(-W2 / 2 + r, 0, r, PI / 2, PI * 1.5, false); return p; }; b.add(new T.ExtrudeGeometry(pill(w + .34, k + .8), { depth: .1, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 3, curveSegments: 14 }), C.white, x, y + k / 2, z - .1); b.add(new T.ExtrudeGeometry((() => { const h = k + .46, r = h / 2, p = new T.Shape(); p.moveTo(-w / 2 + r, -r); p.lineTo(w / 2 - r, -r); p.absarc(w / 2 - r, 0, r, -PI / 2, PI / 2, false); p.lineTo(-w / 2 + r, r); p.absarc(-w / 2 + r, 0, r, PI / 2, PI * 1.5, false); return p; })(), { depth: .12, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 3, curveSegments: 14 }), col, x, y + k / 2, z + .02); puffy(b, text, x, y, z + .24, k, ink); }
function hotel(b) {
  slab(b, 8.2, .32, 7.2, 1.5, C.stone, 0, 0, 0); body(b, 6.6, 7.8, 5, 1, '#FF8A2B', 0, .2, -.3); loft(b, 6.9, 5.3, 1.1, [[0, 0], [1.55, 0], [1.72, -.08], [1.84, -.06], [1.92, .1]], C.cream, 0, .2, -.3);
  slab(b, 7.3, .42, 5.7, 1.3, C.cream, 0, 7.75, -.3); body(b, 5.4, 1.9, 4.1, .9, C.cream, 0, 8, -.45); slab(b, 6.2, .34, 4.9, 1.1, C.white, 0, 9.6, -.45); bell(b, 5.9, 1.75, 4.6, 1, C.brick, 0, 9.85, -.45); b.ball(.24, C.yellow, 0, 11.75, -.45);
  wins(b, [-1.95, -.65, .65, 1.95], [2.5, 4.25, 6], .72, 1.15, 2.2, { box: C.wood }); wins(b, [-1.65, -.55, .55, 1.65], [8.35], .62, .95, 1.6, {}); [-2.35, 2.35].forEach(x => win(b, .8, 1.05, x, .62, 2.4, { lit: true }));
  sides(b, 3.3, -.3, () => wins(b, [-1.25, 0, 1.25], [2.5, 4.25, 6], .72, 1.15, 0, {}));
  door(b, 1.7, 1.5, 2.4); slab(b, 3.5, .26, 2, .7, C.mint, 0, 1.72, 3.2); awning(b, 3.3, 9, 0, 1.78, 3.55, C.white, C.mint, .5);[-1.45, 1.45].forEach(x => { b.cyl(.08, .08, 1.6, C.yellow, x, .2, 3.9, 14); pot(b, x * 1.4, 3.5, .3); }); b.box(1.6, .03, 2.2, C.coral, 0, .32, 3.5, 0);
  sign(b, 'HOTEL', 0, 10.35, 1.95, .86, 4.9);
}
// 간판 글자: 작은 막대로 만든다
const FONT = { H: ['101', '101', '111', '101', '101'], O: ['111', '101', '101', '101', '111'], T: ['111', '010', '010', '010', '010'], E: ['111', '100', '110', '100', '111'], L: ['100', '100', '100', '100', '111'], C: ['111', '100', '100', '100', '111'], A: ['010', '101', '111', '101', '101'], F: ['111', '100', '110', '100', '100'], D: ['110', '101', '101', '101', '110'], U: ['101', '101', '101', '101', '111'], Y: ['101', '101', '010', '010', '010'], R: ['110', '101', '110', '101', '101'], I: ['111', '010', '010', '010', '111'], P: ['110', '101', '110', '100', '100'] };
function letter(b, c, x, y, z, s = .1, col = C.white) { (FONT[c] || []).forEach((r, j) => [...r].forEach((v, i) => +v && b.box(s * 1.04, s * 1.04, .08, col, x + (i - 1) * s, y + (4 - j) * s, z, 0))); }
const word = (b, t, y, z, s = .1, col) => [...t].forEach((c, i) => letter(b, c, (i - (t.length - 1) / 2) * s * 4.5, y, z, s, col));
function hospital(b) {
  slab(b, 8.8, .32, 6.6, 1.4, C.stone, 0, 0, 0); body(b, 7, 5.5, 4.6, .9, C.white, 0, .2, -.4); slab(b, 7.4, .4, 5, 1.05, C.sand2, 0, 5.5, -.4); body(b, 3.4, 7.1, 4.9, .95, '#FFF1D0', -1.8, .2, -.4); slab(b, 3.8, .38, 5.3, 1.1, C.white, -1.8, 7.1, -.4); bell(b, 3.5, 1.05, 4.9, .95, C.sand, -1.8, 7.35, -.4, .8);
  wins(b, [.55, 1.6, 2.65], [2.25, 3.95], .64, 1.05, 1.93, { frame: C.mint2 }); wins(b, [-2.45, -1.15], [1, 2.7], .68, 1.1, 2.08, { frame: C.mint2 }); sides(b, 3.5, -.4, () => wins(b, [-1.1, .1, 1.25], [1.1, 2.6, 4.1], .62, 1, 0, { frame: C.mint2 }));
  b.cyl(1.02, 1.02, .2, C.mint2, -1.8, 5.45, 2.1, 40, 'solid', [PI / 2, 0, 0]); b.cyl(.88, .88, .2, C.white, -1.8, 5.45, 2.18, 40, 'solid', [PI / 2, 0, 0]); b.box(.4, 1.2, .22, C.coral, -1.8, 4.95, 2.34, .11); b.box(1.2, .4, .22, C.coral, -1.8, 5.35, 2.34, .11);
  b.at(1.2, 0, 0, 0, () => { door(b, 1.8, 1.45, 1.95, C.mint); slab(b, 3.3, .28, 2, .7, C.mint, 0, 1.68, 2.75);[-1.35, 1.35].forEach(x => b.cyl(.08, .08, 1.5, C.white, x, .2, 3.4, 14)); });
  pot(b, -3.5, 2.6, .3); pot(b, -.5, 2.7, .3); body(b, 1.6, .6, 1.1, .4, C.mint2, 2, 5.8, -1); b.at(3.3, .3, 3.8, .2, () => car(b, C.white, true));
}
function office(b) {
  for (let i = 0; i < 4; i++) slab(b, 9 - i * .4, .24, 6.8 - i * .5, .9, C.stone, 0, i * .22, .2 - i * .05); body(b, 7.2, 3.9, 4.3, .7, C.cream, 0, .88, -.5);
  for (let i = 0; i < 6; i++) { const x = -3 + i * 1.2; b.add(new T.LatheGeometry([[.34, 0], [.36, .08], [.27, .2], [.245, .6], [.25, 1.6], [.215, 2.7], [.22, 2.95], [.34, 3.15], [.36, 3.3], [.3, 3.4]].map(q => new T.Vector2(...q)), 20), C.white, x, .9, 2.3); }
  slab(b, 7.9, .56, 5.7, .5, C.white, 0, 4.3, 0); const tri = (w, h, r) => { const p = new T.Shape(); p.moveTo(-w + r, 0); p.lineTo(w - r, 0); p.quadraticCurveTo(w + .1, 0, w - r * 1.1, r * .5); p.lineTo(r, h - r * .3); p.quadraticCurveTo(0, h, -r, h - r * .3); p.lineTo(-w + r * 1.1, r * .5); p.quadraticCurveTo(-w - .1, 0, -w + r, 0); return p; };
  b.add(new T.ExtrudeGeometry(tri(4, 1.75, .6), { depth: 5.3, bevelEnabled: true, bevelSize: .16, bevelThickness: .16, bevelSegments: 4, curveSegments: 10 }), C.brick, 0, 4.95, -2.6); b.add(new T.ExtrudeGeometry(tri(3.1, 1.3, .5), { depth: .04, bevelEnabled: true, bevelSize: .06, bevelThickness: .05, bevelSegments: 2, curveSegments: 10 }), C.cream, 0, 5.05, 2.84); b.cyl(.4, .4, .14, C.yellow, 0, 5.45, 2.95, 30, 'solid', [PI / 2, 0, 0]); b.ball(.2, C.white, 0, 5.52, 3.05, [1, 1, .5]);
  b.add(new T.LatheGeometry([[1.45, 0], [1.5, .12], [1.3, .24], [1.25, .95], [1.42, 1.05], [1.44, 1.2], [1.3, 1.3], [1.24, 1.6], [1.02, 2.05], [.66, 2.38], [.28, 2.54], [.2, 2.6], [.2, 2.85], [0, 2.95]].map(q => new T.Vector2(...q)), 36), C.white, 0, 5.75, -.6); b.add(new T.SphereGeometry(1.34, 36, 18, 0, PI * 2, 0, PI / 2), C.brick, 0, 7.02, -.6, [0, 0, 0], [1, 1.05, 1]); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; b.at(Math.sin(a) * 1.22, 0, -.6 + Math.cos(a) * 1.22, a, () => b.add(archG(.36, .6, .06), SKYG, 0, 6.05, 0)); } b.ball(.2, C.yellow, 0, 8.55, -.6); b.cyl(.04, .05, .7, C.yellow, 0, 8.6, -.6, 10);
  b.at(0, .88, 0, 0, () => { door(b, 1.5, 2.2, 1.7, C.deep); wins(b, [-2.4, 2.4], [.9], .95, 1.7, 1.66, {}); }); sides(b, 3.6, -.5, () => wins(b, [-1.1, 0, 1.1], [1.9], .62, 1.5, 0, {})); bush(b, -4.4, 3.4); bush(b, 4.4, 3.4);
}
function duty(b) {
  slab(b, 9.2, .32, 6.2, 1.2, C.stone, 0, 0, 0); b.box(7.8, .12, 4.8, C.cream, 0, .3, -.2, .05); b.box(7.8, 3, .3, C.white, 0, .3, -2.5, .14);[-3.85, 3.85].forEach(x => [2.1, -.2, -2.45].forEach(z => b.cyl(.15, .17, 3.1, C.wood2, x, .3, z, 18)));[-1.35, 1.35].forEach(x => b.cyl(.11, .13, 3, C.wood2, x, .3, 2.15, 16));
  slab(b, 8.7, .5, 5.7, 1, C.white, 0, 3.2, -.2); bell(b, 8.8, 1.25, 5.8, 1.1, C.yellow, 0, 3.58, -.2, .9); awning(b, 8.2, 16, 0, 3.3, 2.3, C.white, C.coral, .95); sign(b, 'DUTY', 0, 4.15, 2.75, .95, 4.3);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = -3.1 + i * 1.55, y = .5 + j * .8; b.box(1.35, .07, .4, C.wood2, x, y, -2.15, .03); for (let k = 0; k < 4; k++) { const h = R(.25, .5); b.cyl(k % 2 ? .07 : .11, .11, h, [C.coral, C.yellow, C.mint, C.white, '#FFB800', C.deep][Math.floor(R(0, 6))], x - .48 + k * .32, y + .07, -2.15, 12); } }
  [-2.2, 0, 2.2].forEach((x, i) => { body(b, 1.4, .8, .85, .25, C.wood2, x, .42, .1, .1); b.box(1.3, .32, .74, SKYG, x, 1.2, .1, .14); b.box(.34, .34, .26, [C.coral, C.yellow, C.mint][i], x, 1.5, .1, .1); }); for (let i = 0; i < 3; i++) b.box(.7, .06, 1.4, LIT, -2.4 + i * 2.4, 3.15, -.2, 0, 'glow');
  bush(b, -4.4, 2.8, .4); bush(b, 4.4, 2.8, .4);
}
function cafe(b) {
  slab(b, 9.6, .26, 7.2, 1.2, C.wood2, 0, 0, .7); body(b, 6.4, 3.1, 4.2, .8, C.cream, 0, .2, -.8); slab(b, 7, .42, 4.8, 1, C.wood, 0, 3.15, -.8); bell(b, 6.5, 1.15, 4.3, .95, C.leaf3, 0, 3.48, -.8, .8);
  b.box(3.1, 1.6, .16, C.wood, -1.4, .9, 1.3, .08); b.box(2.8, 1.32, .18, WARM, -1.4, 1.04, 1.33, .09); for (let i = 0; i < 2; i++) b.box(.07, 1.3, .22, C.wood, -1.87 + i * .94, 1.05, 1.33, .03); b.at(1.7, .24, 0, 0, () => door(b, 1.05, 2, 1.3)); sides(b, 3.2, -.8, () => wins(b, [-.9, .7], [1.1], .8, 1.3, 0, { frame: C.wood }));
  awning(b, 6.7, 13, 0, 2.8, 1.3, C.white, C.mint, 1.25);
  [[-3.2, 3.1], [-.4, 3.4], [2.7, 3.1]].forEach(([x, z], i) => { b.cyl(.6, .6, .1, C.white, x, 1, z, 30); b.cyl(.06, .1, .8, C.dark, x, .24, z, 12); b.cyl(.04, .04, 2.3, C.wood, x, .9, z, 10); for (let k = 0; k < 8; k++) { const a = k * PI / 4, c = k % 2 ? C.white : i % 2 ? C.coral : C.mint; b.add(new T.SphereGeometry(1.4, 6, 8, a, PI / 4, 0, PI * .36), c, x, 2.35, z, [0, 0, 0], [1, .82, 1]); b.add(new T.SphereGeometry(.2, 8, 6), c, x - Math.cos(a + PI / 8) * 1.2, 2.82, z + Math.sin(a + PI / 8) * 1.2, [0, 0, 0], [1, .6, 1]); } b.ball(.1, C.yellow, x, 3.52, z);[-.95, .95].forEach(d => { b.cyl(.27, .25, .12, C.wood, x + d, .66, z, 20); b.box(.12, .62, .5, C.wood, x + d * 1.24, .75, z, .06); b.cyl(.05, .06, .46, C.wood, x + d, .24, z, 10); }); b.cyl(.09, .07, .13, C.coral, x + .2, 1.1, z + .1, 14); });
  sign(b, 'CAFE', -1.4, 3.75, 1.5, .62, 2.9);
}
function airport(b) {
  b.box(15, .3, 7, C.stone, 0, 0, 0, .1); b.box(13.4, 3.4, 4.6, C.white, 0, .3, -.6, .1); for (let i = 0; i < 12; i++) { b.box(.98, 2.5, .1, GD, -5.94 + i * 1.08, .75, 1.72, .03, 'glass'); b.box(.1, 3, .22, C.wood2, -6.48 + i * 1.08, .4, 1.75, .02); } b.box(13.4, .14, .3, C.wood2, 0, 1.9, 1.78, .02);
  const s = new T.Shape(); s.moveTo(-7.4, 0); s.quadraticCurveTo(0, 2.6, 7.4, 0); s.lineTo(7.4, .34); s.quadraticCurveTo(0, 3, -7.4, .34); b.add(new T.ExtrudeGeometry(s, { depth: 6.4, bevelEnabled: false, curveSegments: 30 }), C.sand2, 0, 3.55, -3.5); const g = new T.Shape(); g.moveTo(-6.6, 0); g.quadraticCurveTo(0, 2.35, 6.6, 0); b.add(new T.ExtrudeGeometry(g, { depth: 4.4, bevelEnabled: false, curveSegments: 30 }), GL, 0, 3.6, -2.8, [0, 0, 0], 1, 'glass');
  word(b, 'AIRPORT', 2.3, 1.84, .15, C.white); b.at(-3.4, .3, 0, 0, () => { b.box(3.4, .18, 1.9, C.mint, 0, 2.05, 2.5, .05); door(b, 1.8, 1.7, 1.78);[-1.5, 1.5].forEach(x => b.cyl(.08, .08, 2.1, C.white, x, 0, 3.2, 10)); });
  tower(b); }
function tower(b) { b.at(0, 0, 0, 0, () => { b.add(new T.LatheGeometry([[1.5, 0], [1.52, .25], [1.2, .6], [1, 2], [.86, 4.5], [.84, 6.6], [1, 7.3], [1.6, 7.9], [1.78, 8.2], [1.7, 8.34]].map(q => new T.Vector2(...q)), 36), C.cream); for (let i = 0; i < 3; i++) b.cyl(.99 - i * .05, 1.02 - i * .05, .2, C.mint2, 0, 2.2 + i * 1.7, 0, 32); b.cyl(1.95, 1.6, 1.15, SKYG, 0, 8.3, 0, 36); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; b.cyl(.045, .045, 1.18, C.white, Math.sin(a) * 1.8, 8.3, Math.cos(a) * 1.8, 8, 'solid', [Math.cos(a) * .28, 0, -Math.sin(a) * .28]); } b.add(new T.LatheGeometry([[2.05, 0], [2.2, .12], [2.16, .26], [1.8, .46], [1.1, .72], [.4, .86], [0, .9]].map(q => new T.Vector2(...q)), 36), C.mint, 0, 9.42, 0); b.cyl(.05, .06, 1.2, C.white, 0, 10.2, 0, 10); b.ball(.14, C.coral, 0, 11.4, 0); }); }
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

// ── 사람들: 몸·머리·머리카락·다리를 한꺼번에 그리고, 걸을 때 다리가 움직인다
const SHIRT = [C.mint, C.coral, C.yellow, C.white, C.deep, '#FFB800', '#2E86E0', C.cream], HAIR = ['#3B2A22', '#22201F', '#6B432B', '#8C5A34'];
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

// ── 크루즈선: 물이 담긴 작은 섬에 떠 있다 (뱃머리는 +x)
function lagoon(b) { const disc = (r, h, c, y, k) => b.add(new T.CylinderGeometry(r, r, h, 64), c, 0, y, 0, [0, 0, 0], [1, 1, .58], k); disc(9.7, .16, '#FFF4DE', .02); disc(9.1, .1, '#12B5E6', .08); }
function cruise(b) {
  const deck = (x0, x1, w, n) => { const s = new T.Shape(); s.moveTo(x0, -w * .8); s.quadraticCurveTo(x0 - .3, 0, x0, w * .8); s.lineTo(x1 - n, w); s.quadraticCurveTo(x1 - n * .25, w * .72, x1, 0); s.quadraticCurveTo(x1 - n * .25, -w * .72, x1 - n, -w); s.closePath(); return s; };
  const slab = (x0, x1, w, n, h, y, c, bev = .05) => b.add(new T.ExtrudeGeometry(deck(x0, x1, w, n), { depth: h, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 20 }), c, 0, y + h, 0, [PI / 2, 0, 0]);
  slab(-6, 6.1, 1.42, 4.2, .5, -.3, C.mint); slab(-6.1, 6.6, 1.52, 4.4, 1.15, .28, C.white); slab(-6.1, 6.7, 1.56, 4.4, .07, 1.44, C.wood2, .02); [1, -1].forEach(s => b.box(8.2, .1, .05, C.coral, -1.8, .55, s * 1.56, .02));
  for (let i = 0; i < 17; i++) [1, -1].forEach(s => b.cyl(.11, .11, .06, '#3E7F88', -5.5 + i * .46, .98, s * 1.57, 14, 'glass', [PI / 2, 0, 0]));
  [[-5.4, 3.4, 1.3], [-5.2, 2.9, 1.2], [-4.9, 2.3, 1.08]].forEach((q, k) => { const y = 1.56 + k * .74; slab(q[0], q[1], q[2], 1.3, .6, y, C.white); slab(q[0] - .12, q[1] + .14, q[2] + .1, 1.4, .05, y + .66, k === 2 ? C.wood2 : C.cream, .02); const n = Math.floor((q[1] - q[0] - 1.4) / .5); for (let i = 0; i < n; i++) [1, -1].forEach(s => b.box(.34, .34, .05, i % 4 === 1 ? LIT : '#5FA7AE', q[0] + .5 + i * .5, y + .14, s * (q[2] + .04), .04, i % 4 === 1 ? 'solid' : 'glass')); });
  b.at(-1, 0, 0, 0, () => { b.add(archG(1, 1.2, .06), C.mint, 0, .28, 1.5); b.add(archG(.8, 1.06, .06, .01), WARM, 0, .3, 1.58); });
  b.box(1.5, .6, 1.9, C.white, 1.1, 3.82, 0, .14); b.box(.1, .3, 1.7, '#3E7F88', 1.86, 4, 0, .04, 'glass'); b.cyl(.04, .05, 1.3, C.white, .9, 4.4, 0, 8); b.ball(.16, C.white, .9, 5.15, 0); b.box(.08, .1, 1, C.coral, .9, 5.3, 0, .02);
  [[-2.6, 1], [-3.9, .84]].forEach(q => { b.cyl(.44 * q[1], .56 * q[1], 1.5 * q[1], C.mint, q[0], 3.8, 0, 28); b.cyl(.47 * q[1], .49 * q[1], .24 * q[1], C.white, q[0], 3.8 + .86 * q[1], 0, 28); b.cyl(.38 * q[1], .44 * q[1], .14, C.dark, q[0], 3.8 + 1.48 * q[1], 0, 28); });
  b.box(1.5, .1, 1, C.white, -.7, 3.82, 0, .05); b.box(1.3, .06, .8, '#79CDD3', -.7, 3.88, 0, .03, 'glass'); [1, -1].forEach(s => { for (let i = 0; i < 4; i++) { b.add(new T.CapsuleGeometry(.14, .5, 4, 10), C.coral, -4.3 + i * 1.5, 2.26, s * 1.52, [0, 0, PI / 2]); b.box(.5, .1, .2, C.white, -4.3 + i * 1.5, 2.34, s * 1.52, .04); } });
  for (let i = 0; i < 3; i++) { b.cyl(.02, .02, .5, C.wood, 4 + i * .5, 1.5, i % 2 ? .35 : -.35, 6); b.add(new T.ConeGeometry(.3, .18, 12), [C.coral, C.yellow, C.mint][i], 4 + i * .5, 2.06, i % 2 ? .35 : -.35); }
}

// solo: 승무원 전용 페이지. 다른 건물 없이 나무와 꽃 사이에 비행기만 크게 보여 준다
// 한꺼번에 지으면 그동안 누르기가 먹히지 않아, 조금씩 짓고 사이마다 화면에 차례를 넘긴다
const nap = () => new Promise(r => setTimeout(r));
export default async function (cv, solo) {
  await nap();
  const gl = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false; let fresh = 2; gl.toneMapping = T.NoToneMapping;
  await nap();
  const env = new T.PMREMGenerator(gl).fromScene(new RoomEnvironment(), .04).texture, town = new T.Scene(), cab = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .05, 400);
  const paint = (w, h, f) => { const k = document.createElement('canvas'); k.width = w; k.height = h; f(k.getContext('2d')); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; return t; };
  await nap();
  town.background = paint(4, 512, q => { const l = q.createLinearGradient(0, 0, 0, 512); l.addColorStop(0, '#0B8FEA'); l.addColorStop(.3, '#4FC3F7'); l.addColorStop(.5, '#B5ECFB'); q.fillStyle = l; q.fillRect(0, 0, 4, 512); });
  // 평평한 땅: 앞과 옆으로 끝없이 이어지고, 건물 바로 뒤에서 하늘로 스며든다
  { const G = 260, tile = paint(256, 256, q => { q.fillStyle = solo ? '#BFE6A4' : BIG ? '#D3E3E6' : '#C3E6E1'; q.fillRect(0, 0, 256, 256); q.strokeStyle = solo ? '#B9E19D' : BIG ? '#C3D6DA' : '#B2DCD6'; q.lineWidth = 3; q.strokeRect(0, 0, 256, 256); }), soft = paint(4, 1024, q => { const l = q.createLinearGradient(0, 0, 0, 1024), at = z => (z + G / 2) / G; l.addColorStop(0, '#000'); l.addColorStop(at(-31), '#000'); l.addColorStop(at(-21), '#fff'); l.addColorStop(1, '#fff'); q.fillStyle = l; q.fillRect(0, 0, 4, 1024); }), lawn = new T.Mesh(new T.PlaneGeometry(G, G).rotateX(-PI / 2), plain('#fff', { map: tile, alphaMap: soft, transparent: true, roughness: 1 })); tile.wrapS = tile.wrapT = T.RepeatWrapping; tile.repeat.set(G / (BIG ? 6 : 3), G / (BIG ? 6 : 3)); tile.anisotropy = 8; lawn.position.y = -.01; lawn.receiveShadow = true; town.add(lawn); } town.environment = cab.environment = env; town.environmentIntensity = .3; cab.environmentIntensity = .5; cab.background = new T.Color('#FFF6E6');
  town.add(new T.HemisphereLight('#FFFFFF', '#E4F0CF', 1.15)); const sun = new T.DirectionalLight('#FFF3DC', 2.1); sun.position.set(-24, 40, 26); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -46, right: 40, top: 34, bottom: -30, near: 5, far: 110 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; sun.shadow.radius = 5; town.add(sun);

  await nap();
  // 마을 짓기
  const b = new Batch(); if (!BIG) { ribbon(b, ROAD, 7.4, '#FFF6E2', .018); ribbon(b, ROAD, 3.6, '#EFD9B4', .032); ribbon(b, ROAD, 2, C.road, .045); } for (let i = 0; i < (BIG ? 0 : 150); i++) { const p = ROAD.getPointAt(i / 150), g = ROAD.getTangentAt(i / 150); b.box(.6, .01, .08, C.white, p.x, .05, p.z, 0, 'solid', [0, Math.atan2(-g.z, g.x), 0]); }
  const B = { crew: [M ? 2.4 : 23.8, M ? -13 : -4, tower, 12], job1: [-20, -.8, hotel, 14.6], job2: [1.8, -6, duty, 6.6], job3: [-9.3, -6, hospital, 10.6], job4: [15.5 + MX, 11.2 + MZ, cafe, 5.8], job5: [13.8, -6.4, office, 11] }, SC = { crew: 1.25, job1: 1.27, job2: 1.24, job3: 1.3, job4: 1.16, job5: 1.28 }; const RY = { job1: .55, job3: .22, job4: -.15, job2: 0, job5: -.2 };
  const EMPTY = solo || BIG; if (!EMPTY) for (const k in B) { await nap(); b.at(B[k][0], 0, B[k][1], RY[k] || 0, B[k][2], SC[k]); } await nap(); [].forEach(q => b.at(q[0], 0, q[1], q[2], () => b.box(1.8, .03, q[3], C.stone, 0, .015, 4 + q[3] / 2, 0)));
  // 건물 사이를 잇는 울타리, 횡단보도, 카페 마당, 부두, 탑승로, 벤치
  if (!BIG) { const hedge = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0); b.box(L, .8, .7, C.leaf2, (x0 + x1) / 2, 0, (z0 + z1) / 2, .25, 'solid', [0, Math.atan2(z0 - z1, x1 - x0), 0]); }; hedge(-16.4, -4.2, -13.8, -5.4); hedge(-4.6, -7.6, -2.6, -8); hedge(19.8, -4.6, 22.2, -4); hedge(25.4, -3, 30, -.6); hedge(-31, 5.4, -25.6, 2.2);
  const cross = (x, z) => { for (let i = 0; i < 6; i++) b.box(.34, .012, 1.9, C.white, x - 1.3 + i * .52, .055, z, 0); }; cross(-4.4, 1.9); if (!solo) cross(CX, M ? 2.6 : 3);
  if (solo) { b.add(new T.CylinderGeometry(1, 1, .05, 72), '#FFF6E2', 0, .01, PZ + 1, [0, 0, 0], [13.4 * PK, 1, 8.6]); b.add(new T.CylinderGeometry(1, 1, .05, 72), '#F3E3C4', 0, .025, PZ + 1, [0, 0, 0], [12.6 * PK, 1, 7.9]); } else b.add(new T.CylinderGeometry(1, 1, .05, 64), '#FFF6E2', 15.5 + MX, .01, 12.2 + MZ, [0, 0, 0], [8.6, 1, 7.6]); if (!solo) b.box(3.4, .05, M ? 24 : 5, '#FFF6E2', CX, 0, M ? 16 : 5.8, .02); if (!solo) b.box(2.6, .05, M ? 29 : 12, '#FFF6E2', M ? -6.2 : -4.4, 0, M ? 18.5 : 10, .02); if (solo) ; else if (M) b.box(11, .16, 2.4, C.wood2, 0, 0, 32.6, .05); else { b.box(14, .05, 2.6, '#FFF6E2', 1.4, 0, 15.6, .02); b.box(7, .16, 1.9, C.wood2, -9.2, 0, 15.6, .05); }
  [[-13, -.2, .35], [-3.6, -2.4, .1], [7.9, -2.3, -.1], [9.2 + MX, 10.8 + MZ, 1.5], [22.1 + MX, 10.8 + MZ, -1.5]].slice(0, solo ? 3 : 5).forEach(q => b.at(q[0], 0, q[1], q[2], () => { b.box(1.7, .1, .5, C.wood, 0, .42, 0, .03); b.box(1.7, .42, .08, C.wood, 0, .58, -.24, .03); [-.6, .6].forEach(x => b.box(.1, .42, .42, C.dark, x, 0, 0, .02)); }));
  for (let i = 0; i < 40; i++) { const t = i / 40, p = ROAD.getPointAt(t), g = ROAD.getTangentAt(t), s = i % 2 ? 2.15 : -2.15; b.cyl(.05, .07, 1.9, C.dark, p.x - g.z * s, 0, p.z + g.x * s, 8); b.ball(.17, '#FFF0C9', p.x - g.z * s, 2, p.z + g.x * s, 1, 'glow'); }
  // 둥근 꽃밭
  (M ? [[20.6, .4, 1, 1], [-20.4, 11.4, 1.8, 1], [-15.6, 17.4, 1.6, 0], [18, 10, 1.8, 0], [18.8, 19.6, 1.6, 1], [2.6, 27, 1.8, 0], [1.6, 39.4, 1.9, 1]] : [[20.6, .4, 1, 1], [-26.4, 3.6, 1.2, 1], [-7.4, 18.6, 1.3, 1], [6.6, 18.6, 1.3, 0], [8.2, 7.4, 1, 1], [-10.6, 7.4, 1, 0], [23.4, 18, 1.1, 0]]).forEach(([x, z, r, k]) => { b.cyl(r, r * 1.05, .22, C.white, x, 0, z, 36); b.cyl(r * .9, r * .9, .12, C.leaf2, x, .16, z, 36); for (let i = 0; i < 26; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / 26) * r * .8; b.ball(.17, C.leaf, x + Math.cos(a) * q, .3, z + Math.sin(a) * q); b.ball(.12, i % 3 ? [C.coral, C.yellow][k] : C.white, x + Math.cos(a) * q, .47, z + Math.sin(a) * q); } }); } town.add(b.build());
  const air = BIG ? (await import('/js/airport3d.js?v=2')).default(T, { Batch, C, GLY, GW, sign, tower, plane, M, PK, PZ, R }) : null; if (air) town.add(air.g);

  await nap();
  // 나무 (바람에 흔들림)
  const spot = [], free = solo ? (x, z) => { if (z < -19 || z > 30 || (Math.abs(x) < 15.5 * PK && z > 4) || (z > 14 && Math.abs(x) < 24)) return false; for (let i = 0; i < 80; i++) { const p = ROAD.getPointAt(i / 80); if (Math.hypot(p.x - x, p.z - z) < 4.6) return false; } return !spot.some(s => Math.hypot(s[0] - x, s[1] - z) < 2.5); } : (x, z) => { for (const k in B) if (Math.abs(x - B[k][0]) < (k === 'crew' ? 9.6 : 5.6) && Math.abs(z - B[k][1]) < 5) return false; if (x > 4.4 && x < 25 && z > -8 && z < 5.4) return false; if (x > 2 && x < 10.5 && z > 3 && z < 15) return false; if (Math.hypot(x + 3.6, z - 2.2) < 3.7) return false; for (let i = 0; i < 80; i++) { const p = ROAD.getPointAt(i / 80); if (Math.hypot(p.x - x, p.z - z) < 2.7) return false; } return !spot.some(s => Math.hypot(s[0] - x, s[1] - z) < 1.7); };
  for (let i = 0; i < 1500 && spot.length < (solo ? 95 : 0); i++) { const a = R(0, PI * 2), k = Math.sqrt(R(.02, .86)), x = solo ? R(-46, 46) : Math.cos(a) * RX * k, z = solo ? R(-19, 30) : Math.sin(a) * RZ * k; if (free(x, z)) spot.push([x, z, solo ? R(1.15, 1.9) : R(.75, 1.25), R(0, 6), i % 3]); }
  const crown = [mergeGeometries([[0, 2.1, 0, 1], [.55, 1.75, .3, .68], [-.5, 1.8, -.2, .72], [.05, 2.75, -.05, .66]].map(q => new T.IcosahedronGeometry(q[3], 2).translate(q[0], q[1], q[2]))), mergeGeometries([[1.05, 1.5, 1.5], [.84, 1.35, 2.35], [.58, 1.15, 3.1]].map(q => new T.ConeGeometry(q[0], q[1], 14).translate(0, q[2], 0)))], nT = Math.max(1, spot.length), mk = (g, m) => { const x = new T.InstancedMesh(g, m, nT); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; town.add(x); return x; }, trunk = mk(new T.CylinderGeometry(.11, .17, 1.4, 8).translate(0, .7, 0), plain(C.wood)), round = mk(crown[0], plain('#fff')), pine = mk(crown[1], plain('#fff')), O = new T.Object3D(), zero = new T.Matrix4().makeScale(0, 0, 0), col = new T.Color(); spot.forEach((s, i) => { col.set([C.leaf, C.leaf3, C.leaf2][s[4]]).multiplyScalar(R(.92, 1.1)); round.setColorAt(i, col); pine.setColorAt(i, col); });

  await nap();
  // 움직이는 것들
  const parked = plane(true); parked.scale.setScalar(PK); parked.position.set(-.6, .05, PZ); town.add(parked); const jet = plane(false); jet.scale.setScalar(.8); town.add(jet); const sky = new T.CatmullRomCurve3([V(44, 13, 4), V(20, 17, -26), V(-16, 19, -30), V(-46, 17, -6), V(-30, 15.5, 21), V(4, 15, 24), V(34, 13, 22)], true);
  await nap();
  [trunk, round, pine].forEach(m => { m.visible = !!solo; }); const folk = new People(104); town.add(folk.g); const crew = new People(3); town.add(crew.g); const mkc = f => { const q = new Batch(); f(q); const g = q.build(); town.add(g); return g; }, cars = [mkc(bus), mkc(q => car(q, C.coral)), mkc(q => car(q, C.yellow)), mkc(q => car(q, C.white))]; cars.push(...[1, 2, 0, 3, 2, 1].map(i => { const c = cars[i].clone(); town.add(c); return c; })); const cart = mkc(q => { car(q, C.mint); for (let i = 1; i < 3; i++) { q.box(1.1, .1, .7, C.dark, -.4 - i * 1.4, .2, 0, .03);[C.coral, C.wood, C.yellow].forEach((c, k) => q.box(.32, .4, .5, c, -.75 - i * 1.4 + k * .35, .3, 0, .05)); } });
  await nap();
  const cloudM = plain('#fff', { roughness: 1, emissive: '#EAF4F0', emissiveIntensity: .38 }), clouds = Array.from({ length: 3 }, (_, i) => { const g = new T.Mesh(mergeGeometries([[0, 0, 0, 1.6], [1.7, -.2, .2, 1.15], [-1.7, -.25, .1, 1.2], [.7, .7, -.2, 1.1], [-.8, .5, .3, 1], [2.8, -.5, 0, .7], [-2.8, -.5, 0, .75]].map(q => new T.SphereGeometry(q[3], 18, 14).scale(1, .8, 1).translate(q[0], q[1], q[2]))), cloudM); g.userData = { x: -52 + i * 44, y: [13, 17, 12][i], z: -44, v: .35, s: [1.5, 1.2, 1.6][i] }; g.scale.setScalar(g.userData.s); town.add(g); return g; });
  const balloon = mkc(q => { q.ball(2, C.coral, 0, 4.2, 0, [1, 1.12, 1]); for (let i = 0; i < 6; i++) q.add(new T.SphereGeometry(2.03, 6, 20, i * PI / 3, PI / 6), C.white, 0, 4.2, 0, [0, 0, 0], [1, 1.12, 1]); q.box(.9, .7, .9, C.wood, 0, .2, 0, .1);[[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]].forEach(p => q.cyl(.02, .02, 1.5, C.dark, p[0], .85, p[1], 5)); });
  const wingG = new T.BufferGeometry(); wingG.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.12, 0, 0, .16, .75, 0, 0], 3)); wingG.computeVertexNormals(); const birds = Array.from({ length: 0 }, (_, i) => { const g = new T.Group(), m = new T.MeshBasicMaterial({ color: '#FFFFFF', side: 2 }), l = new T.Mesh(wingG, m), r = new T.Mesh(wingG, m); r.scale.x = -1; g.add(l, r); g.userData = { l, r, i }; town.add(g); return g; });
  const drop = new T.InstancedMesh(new T.SphereGeometry(.055, 8, 6), plain('#CFF3F6', { roughness: .1, emissive: '#9ADDE2', emissiveIntensity: .4 }), 90); drop.frustumCulled = false; drop.visible = false; town.add(drop); const beacon = new T.Mesh(new T.SphereGeometry(.16, 12, 10), new T.MeshBasicMaterial({ color: C.coral })); beacon.position.set(B.crew[0], 14, B.crew[1]); town.add(beacon);
  const flag = new T.Mesh(new T.PlaneGeometry(1.5, .85, 14, 4), plain(C.coral, { side: 2 })), fp = flag.geometry.attributes.position; flag.position.set(8.35, 5.3, -2.2); flag.castShadow = true; town.add(flag); const pole = new Batch(); pole.cyl(.05, .06, 5.9, C.white, 7.6, 0, -2.2, 8); if (!EMPTY) town.add(pole.build());
  const cup = mkc(q => { q.cyl(.5, .36, .8, C.white, 0, 0, 0, 24); q.cyl(.45, .45, .05, C.wood, 0, .77, 0, 24); q.add(new T.TorusGeometry(.24, .07, 10, 20), C.white, .55, .42, 0); q.cyl(.7, .7, .07, C.mint, 0, -.07, 0, 24); }); cup.scale.setScalar(1.16); cup.position.set(17.9 + MX, 4.7, 10.8 + MZ); const steam = Array.from({ length: 4 }, () => { const m = new T.Mesh(new T.SphereGeometry(.15, 10, 8), new T.MeshBasicMaterial({ color: '#fff', transparent: true })); town.add(m); return m; });

  await nap();
  // 크루즈선
  B.job9 = [-34.5, -2, null, 5.6]; RY.job9 = 1; const sea = new Batch(); lagoon(sea); const isle = sea.build(), ship = mkc(cruise); ship.removeFromParent(); ship.scale.setScalar(1.15); isle.add(ship); isle.rotation.y = RY.job9; town.add(isle); if (EMPTY) [isle, flag, cup, beacon, ...steam, ...(BIG ? [balloon, cart] : [])].forEach(g => { g.visible = false; }); const moor = () => { const n = W / H < 1.55; B.job9[0] = M ? -12.6 : BIG ? -24 : n ? -10.5 : -17.2; B.job9[1] = M ? BIG ? 35.5 : 31.5 : BIG ? 17 : n ? 24 : 14.4; isle.position.set(B.job9[0], 0, B.job9[1]); isle.scale.setScalar(M ? 1.08 : n ? .8 : .7); };

  await nap();
  // 비행기 안
  const ci = new Batch(), LEN = 21; ci.box(LEN + 4, .1, 3.9, '#B9A98F', LEN / 2 - 1.4, -.1, 0, 0); ci.box(LEN + 3, .02, .74, '#C9B08C', LEN / 2 - 1, 0, 0, 0);[-.37, .37].forEach(z => ci.box(LEN, .025, .03, '#FFF3CF', LEN / 2 + 1, 0, z, 0, 'glow'));
  const wall = new T.Shape(); wall.absarc(0, .75, 1.95, -.42, PI + .42, false); const hole = new T.Path(); hole.absarc(0, .75, 1.88, PI + .42, -.42, true); const arc = []; for (let i = 0; i <= 28; i++) { const a = -.42 + (PI + .84) * i / 28; arc.push([Math.cos(a) * 1.92, .75 + Math.sin(a) * 1.56]); } const tri = []; for (let i = 0; i < 28; i++) { const [z1, y1] = arc[i], [z2, y2] = arc[i + 1]; tri.push(-3, y1, z1, LEN + 1, y1, z1, -3, y2, z2, LEN + 1, y1, z1, LEN + 1, y2, z2, -3, y2, z2); } const tube = new T.BufferGeometry(); tube.setAttribute('position', new T.Float32BufferAttribute(tri, 3)); tube.computeVertexNormals(); const shell = new T.Mesh(tube, plain('#FBF6EC', { side: 2, roughness: .6 })); shell.receiveShadow = true; cab.add(shell);
  [1, -1].forEach(s => { for (let i = 0; i < 19; i++) { const x = 2.1 + i; ci.box(.46, .56, .12, C.white, x, 1.02, s * 1.86, .1); ci.box(.32, .42, .14, '#BFE3F2', x, 1.09, s * 1.845, .1, 'glow'); ci.box(.97, .42, .72, '#FFFDF6', x, 1.72, s * 1.22, .14); ci.box(.2, .04, .03, C.tar, x, 1.76, s * .855, .01); } ci.box(LEN - 1, .03, .05, '#FFE8B8', LEN / 2 + 1, 1.68, s * .9, .01, 'glow'); ci.box(LEN - 1, .03, .09, '#FFF2D2', LEN / 2 + 1, 2.2, s * .6, .01, 'glow'); });
  ci.box(.12, 2.3, 1.35, C.wood2, 21, 0, -1.2, .03); ci.box(.12, 2.3, 1.35, C.wood2, 21, 0, 1.2, .03); ci.box(.1, .5, 1.2, C.wood2, 21, 1.95, 0, .02); ci.box(.06, 2, 1.1, C.mint, 21.3, 0, 0, .02); for (let i = 0; i < 9; i++) ci.cyl(.07, .07, 1.95, i % 2 ? C.mint : C.deep, 21.2, 0, -.5 + i * .125, 10); ci.box(.1, 2.4, 1.4, C.wood2, 1.15, 0, -1.2, .03); ci.box(.1, 2.4, 1.4, C.wood2, 1.15, 0, 1.2, .03);
  ci.box(1.6, .95, .6, C.white, -.1, 0, -1.4, .05); ci.box(1.7, .06, .7, C.wood, -.1, .95, -1.4, .02); for (let i = 0; i < 4; i++) { ci.box(.36, .5, .5, C.tar, -.72 + i * .4, 1.3, -1.45, .04); ci.box(.12, .03, .04, C.dark, -.72 + i * .4, 1.72, -1.19, 0); } ci.cyl(.1, .08, .3, C.coral, -.5, 1.01, -1.35, 14); ci.cyl(.05, .04, .1, C.white, .1, 1.01, -1.3, 12); ci.cyl(.05, .04, .1, C.white, .3, 1.01, -1.35, 12); ci.box(.1, 2.4, 3.6, C.cream, -1.9, 0, 0, .02); cab.add(ci.build(false));
  await nap();
  const sb = new Batch(); sb.box(.52, .16, .5, C.sand, 0, .36, 0, .06); sb.box(.15, .82, .5, C.sand, .27, .42, 0, .07, 'solid', [0, 0, -.13]); sb.box(.1, .24, .42, C.mint, .24, 1.0, 0, .05, 'solid', [0, 0, -.13]);[-.27, .27].forEach(z => sb.box(.42, .07, .07, C.wood2, .02, .6, z, .03)); sb.box(.4, .36, .08, '#8E9A98', 0, 0, 0, .02); const sg = sb.b.solid, seatG = mergeGeometries(sg), rows = 18, seats = new T.InstancedMesh(seatG, MAT.solid, rows * 4); const SP = []; for (let r = 0; r < rows; r++)[-1.42, -.76, .76, 1.42].forEach(z => SP.push([2.2 + r, z])); SP.forEach((p, i) => { O.position.set(p[0], 0, p[1]); O.rotation.set(0, 0, 0); O.scale.setScalar(1); O.updateMatrix(); seats.setMatrixAt(i, O.matrix); }); seats.castShadow = seats.receiveShadow = true; seats.frustumCulled = false; cab.add(seats);
  await nap();
  const who = SP.map((p, i) => [p, i]).filter(q => (q[1] * 7 + 3) % 10 < 6 && !(q[0][0] < 3 && Math.abs(q[0][1]) < 1)), fly = new People(who.length); cab.add(fly.g); const att = new People(1); cab.add(att.g); att.p.body.setColorAt(0, col.set(C.mint)); att.p.a.setColorAt(0, col); att.p.c.setColorAt(0, col);
  cab.add(new T.HemisphereLight('#FFFDF5', '#D9C7A6', 1.7)); const cl = new T.DirectionalLight('#FFF1D6', 1.3); cl.position.set(-4, 7, 3); cab.add(cl); const outs = Array.from({ length: 14 }, (_, i) => { const m = new T.Mesh(new T.SphereGeometry(.16, 10, 8), new T.MeshBasicMaterial({ color: '#fff' })); m.scale.set(1.2, .5, .1); m.userData = { x: R(2, 20), z: i % 2 ? 1.8 : -1.8, y: R(1.08, 1.36) }; return m; });

  await nap();
  // 다른 일터의 안쪽
  const inn = makeInside(T, { Batch, People, C, plain, env }), DOOR = 1.75;

  // ── 카메라 길
  const doorW = V(-.6 + DX * PK, .05 + PY * PK + .16, PZ + PR * PK), smooth = x => x * x * (3 - 2 * x);
  const CAB = [[DOOR, V(1, 1.5, 0), V(7, 1.24, 0)], [3.9, V(5.6, 1.49, 0), V(11.6, 1.22, 0)]]; // 통로를 따라 곧게 걷는다
  // 지점마다 시간 간격이 달라도 빠르기가 툭 바뀌지 않는 곡선 (지점에서의 속도를 앞뒤 간격으로 맞춘다)
  const cr = (K, i, n, t, o) => { const q = j => K[Math.max(0, Math.min(K.length - 1, j))], a = q(i - 1), b2 = q(i), c = q(i + 1), d = q(i + 2), h = c[0] - b2[0], s = (u, w, k) => w[0] > u[0] ? (w[n][k] - u[n][k]) / (w[0] - u[0]) * h : 0, t2 = t * t, t3 = t2 * t; o.set(...['x', 'y', 'z'].map(k => (2 * t3 - 3 * t2 + 1) * b2[n][k] + (t3 - 2 * t2 + t) * s(a, c, k) + (3 * t2 - 2 * t3) * c[n][k] + (t3 - t2) * s(b2, d, k))); };
  const pos = V(0, 0, 0), aim = V(0, 0, 0), tmp = V(0, 0, 0); function follow(K, p) { let i = 0; while (i < K.length - 2 && p >= K[i + 1][0]) i++; const t = Math.max(0, Math.min(1, (p - K[i][0]) / (K[i + 1][0] - K[i][0]))); cr(K, i, 1, t, pos); cr(K, i, 2, t, aim); }
  // 일터마다 문 앞까지 낮게 이어지는 길: [문에서 떨어진 거리, 눈높이]
  const GO = { job1: [0, 0, 2.4, 2.6], job3: [1.2, 0, 1.95, -1], job5: [0, .88, 1.7, M ? -5 : 0], job4: [1.7, .24, 1.3, -.8], job2: [0, .3, 1.6, 0] };
  const road = id => {
    let D, a, side = 0; if (id === 'crew') { D = V(doorW.x, doorW.y, doorW.z); a = 0; } else if (id === 'job9') { const k = isle.scale.x * 1.15; a = RY.job9; D = V(B.job9[0] - Math.cos(a) * k + Math.sin(a) * 1.6 * k, 1.05, B.job9[1] + Math.sin(a) * k + Math.cos(a) * 1.6 * k); } else { const g = GO[id], k = SC[id]; a = RY[id] || 0; D = V(B[id][0] + (Math.cos(a) * g[0] + Math.sin(a) * g[2]) * k, (g[1] + .95) * k, B[id][1] + (-Math.sin(a) * g[0] + Math.cos(a) * g[2]) * k); side = g[3]; }
    const open = id === 'crew' || id === 'job9' || id === 'job4', at = (d, h, q) => V(D.x + Math.sin(a) * d + Math.cos(a) * side * q, Math.max(D.y, h), D.z + Math.cos(a) * d - Math.sin(a) * side * q), far = M && open ? id === 'crew' ? [[15, 7], [9.5, 3.6], [5.6, 2.1]] : id === 'job9' ? [[21, 9], [12, 4.6], [6.5, 2]] : [[24, 7], [13, 3.4], [6.5, 2]] : open ? [[24, 5.4], [13, 3.1], [6.5, 2]] : M ? [[24, 15], [14, 7.4], [7, 2.9]] : [[26, 8], [14.6, 5], [7, 2.5]], q = id === 'job4' ? [1, 1, 1, .8] : [1, 1, .55, 0];
    return [[0, hold[0], hold[1]], [.66, at(far[0][0], far[0][1], q[0]), V(D.x, D.y + .8, D.z)], [1.02, at(far[1][0], far[1][1], q[1]), V(D.x, D.y + .4, D.z)], [1.34, at(far[2][0], far[2][1], q[2]), D], [1.58, at(2.9, D.y + .25, q[3]), D], [DOOR, at(1.1, D.y + .1, 0), at(-3, D.y, 0)], [2, at(.1, D.y, 0), at(-4, D.y, 0)]];
  };
  let W = 1, H = 1, hold = null, last = 0, yaw = 0, vy = 0, zt = 0, zm = 0; const ft2 = V(0, 0, 0), ft = V(0, 0, 0), fo = V(0, 0, 0), ray = new T.Raycaster(), floor = new T.Plane(V(0, 1, 0), 0);
  const api = {
    // 기내를 미리 준비해 두어 들어가는 순간 멈추지 않게 한다
    warm() { return gl.compileAsync(cab, cam).then(() => { gl.render(cab, cam); gl.render(town, cam); }); },
    // 다른 일터 안쪽도 한 곳씩 미리 지어 둔다
    inside(id, now) { const r = inn.make(id); return gl.compileAsync(r.s, cam).then(() => { if (hold && !now) return; r.tick(0); gl.render(r.s, cam); gl.render(town, cam); }); }, rooms: inn.ids,
    // 가까이·멀리: d>0 이면 (x, y)가 가리키는 곳으로 다가간다. 화면 좌표는 -1~1
    zoom(d, x = 0, y = 0) { const z = Math.max(0, Math.min(1, zt + d)); if (z > zt) { ray.setFromCamera(new T.Vector2(x, y), cam); const g = ray.ray.intersectPlane(floor, V(0, 0, 0)); if (g) { g.x = Math.max(-21, Math.min(21, g.x)); g.z = Math.max(-13, Math.min(13, g.z)); ft.lerp(g, zt < .02 ? 1 : Math.min(1, (z - zt) * 2)); } } zt = z; return z; },
    zoomTo(z) { zt = Math.max(0, Math.min(1, z)); if (!zt) ft.set(0, 0, 0); },
    turn(d) { vy += d; },
    // 화면 전체를 쓰되 마을 그림은 첫 화면의 그 자리(top, h)에서 이어진다
    view(w, full, top, h) { W = w; H = h; cam.aspect = w / h; cam.setViewOffset(w, h, 0, -top, w, full); },
    size(w, h, d) { W = w; H = h; cam.clearViewOffset(); if (!hold) moor(); fresh = 2; gl.setPixelRatio(d); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    // p: 스크롤 위치, id: 고른 직업, mx·my: 마우스, t: 초. 이름표 자리를 돌려준다
    frame(p, id, rs, mx, my, t) {
      const dt = Math.min(.05, Math.max(0, t - last)); last = t; const slim = M || W / H < 1.2; let far = (slim ? 62 / Math.max(.42, Math.min(.91, W / H)) * 1.66 : Math.max(68, 120 / Math.max(1.2, W / H))) * .86 * (solo ? slim ? .68 : .6 : 1); yaw += vy; vy *= .9; if (Math.abs(vy) < .0004) yaw *= 1 - dt * .35; yaw = Math.max(-1.1, Math.min(1.1, yaw)); zm += (zt - zm) * Math.min(1, dt * 6); fo.lerp(ft, Math.min(1, dt * 6)); const near = Math.max(0, 1 - p / .7), ya = (yaw + Math.sin(t * (BIG ? .32 : .16)) * (BIG ? slim ? .06 : .09 : slim ? .04 : .1)) * smooth(near) + mx * .05 * near; let el = (solo ? slim ? .3 : .27 : slim ? .34 : .25) - my * .03 * near - zm * .1;
      if (BIG) { far = slim ? 52 / Math.max(.6, Math.min(1, W / H)) : Math.max(50, 88 / Math.max(1.2, W / H)); el = (slim ? .15 : .13) - my * .02 * near; }
      const base = V(Math.sin(ya) * Math.cos(el) * far, Math.sin(el) * far, Math.cos(ya) * Math.cos(el) * far), look = solo ? V(0, slim ? 4.2 : 3.6, PZ - 2) : BIG ? slim ? V(0, 5.6, 4) : V(0, 5, 4) : slim ? V(-1.8, 6.5, 8) : V(.4, 5.4, 3); if (zm > .001) { base.multiplyScalar(1 - .68 * zm); look.lerp(V(fo.x, 1.6, fo.z), Math.min(1, zm * 1.5)); base.add(V(fo.x, 0, fo.z).multiplyScalar(Math.min(1, zm * 1.5))); } if (p < .001) hold = null; else if (!hold) hold = [base.clone(), look.clone()]; if (hold) { base.copy(hold[0]); look.copy(hold[1]); } const crewIn = id === 'crew', inside = p > DOOR;
      if (inside) { follow(crewIn ? CAB : inn.path(DOOR, rs + .6), p); pos.y += Math.sin(t * 1.4) * .008; cam.fov = slim ? 74 : 58; cam.near = .05; }
      else {
        // 첫 화면의 구도 그대로, 먼저 사람 눈높이까지 낮아진 뒤 거의 수평으로 문을 향해 다가간다
        const u = Math.min(1, p / DOOR); if (hold) { if (!hold[2] || hold[3] !== id) { hold[2] = road(id); hold[3] = id; } follow(hold[2], Math.min(p, DOOR)); } else { pos.copy(base); aim.copy(look); } cam.fov = 32 + 16 * smooth(u); cam.near = .15;
      }
      cam.updateProjectionMatrix(); cam.position.copy(pos); cam.lookAt(aim); cam.position.x += inside ? 0 : mx * near * .8;
      if (inside && !crewIn) { const r = inn.make(id); r.tick(t); gl.render(r.s, cam); return null; }
      if (inside) {
        who.forEach(([s], i) => fly.put(i, s[0] - .02, -.02 + Math.sin(t * 1.3 + i) * .004, s[1], -PI / 2, 0, .98, true, Math.sin(t * .5 + i * 2.1) * .5 + (s[1] > 0 ? -.2 : .2))); fly.done(); const ax = 14.5 + Math.sin(t * .22) * 3, dir = Math.cos(t * .22) > 0; att.put(0, ax, 0, 0, dir ? PI / 2 : -PI / 2, t * 5, 1.18); att.done(); gl.render(cab, cam); return null;
      }
      // 살아 있는 마을
      spot.forEach((s, i) => { O.position.set(s[0], 0, s[1]); O.scale.setScalar(s[2]); const w = Math.sin(t * 1.3 + s[0] * .4 + s[3]) * .03; O.rotation.set(w, s[3], w); O.updateMatrix(); trunk.setMatrixAt(i, O.matrix); round.setMatrixAt(i, s[4] === 2 ? zero : O.matrix); pine.setMatrixAt(i, s[4] === 2 ? O.matrix : zero); });[trunk, round, pine].forEach(m => m.instanceMatrix.needsUpdate = true);
      const LN = ROAD.getLength(); folk.a.forEach((o, i) => { if (BIG) { const k = (((o.t + t * o.v / 60) % 1) + 1) % 1, on = i < 34; folk.put(i, on ? -34 + 68 * k : 0, on ? .3 : -50, on ? -7.2 - (i % 3) * .7 : 0, o.v < 0 ? -PI / 2 : PI / 2, t * 5.5 * Math.abs(o.v) + o.ph, on ? o.s * 1.45 : .001); return; } const near = i >= 92, Q = near ? WALK : ROAD, k = (((o.t + t * o.v / (near ? 46 : LN)) % 1) + 1) % 1, c = Q.getPointAt(k), g = Q.getTangentAt(k), w = near ? o.off * .3 : o.off; folk.put(i, c.x - g.z * w, .04, c.z + g.x * w, Math.atan2(g.x, g.z) + (o.v < 0 ? PI : 0), t * 5.5 * Math.abs(o.v) + o.ph, o.s); }); folk.done();
      cars.forEach((_, i) => { const u = (i / 10 + t * (BIG ? .012 : .007)) % 1, c = ROAD.getPointAt(u), g = ROAD.getTangentAt(u); cars[i].position.set(c.x + g.z * .45, .05, c.z - g.x * .45); if (BIG) { cars[i].scale.setScalar(1.35); cars[i].visible = c.z > -9; } cars[i].rotation.y = Math.atan2(-g.z, g.x); });
      crew.put(0, doorW.x - 1.6, .05, PZ + 3.5 * PK, .3, 0, BIG ? 1.5 : 1.05); crew.put(1, doorW.x + 1.5, .05, PZ + 3.9 * PK + Math.sin(t * .4) * .3, -.5, 0, BIG ? 1.5 : 1.05); const cw = (t * .05) % 1; if (air) air.tick(t, cam); crew.put(2, 1 + Math.sin(t * .2) * 1.4, .05, BIG ? -60 : 15.6, Math.cos(t * .2) > 0 ? PI / 2 : -PI / 2, t * 5, 1); crew.done(); const ca = t * .22; cart.position.set(2 + Math.cos(ca) * 5.6, .05, 6.6 + Math.sin(ca) * .9 - .4); cart.rotation.y = Math.atan2(-Math.cos(ca) * .9, -Math.sin(ca) * 5.6);
      // 먼 하늘: 작은 비행기는 왼쪽에서 천천히 날아오고, 풍선은 어느 화면 크기에서도 잘리지 않는 자리에 떠 있다
      if (p < .001) { const wide = W / H >= 1.2, put = (g, x, y, d, k) => { tmp.set(x, y, .5).unproject(cam).sub(cam.position).normalize().multiplyScalar(d).add(cam.position); g.position.copy(tmp); g.scale.setScalar(d * Math.tan(cam.fov * PI / 360) * 2 * k); }, far2 = cam.position.length() + 60, u = (t / 46 + .06) % 1; cam.updateMatrixWorld(); put(jet, -1.25 + 2.5 * u, (wide ? .8 : .84) + u * .08, far2, (wide ? .075 : .055) / 16); jet.rotation.set(0, PI - .12, -.07 + Math.sin(t * .6) * .015); put(balloon, (M && wide ? .66 : wide ? solo ? .52 : .15 : -.2) + Math.sin(t * .1) * .012, (M && wide ? .72 : wide ? .5 : .6) + Math.sin(t * .45) * .012, far2 - 24, (wide ? .115 : .12) / 6.6); }
      clouds.forEach(c => { const u = c.userData; c.position.set(((u.x + t * u.v + 65) % 130 + 130) % 130 - 65, u.y + Math.sin(t * .3 + u.x) * .3, u.z); }); balloon.rotation.y = t * .08;
      birds.forEach(g => { const u = g.userData, a = t * .28 + (u.i % 2 ? 1 : -1) * Math.ceil(u.i / 2) * .055, r = 20 + Math.ceil(u.i / 2) * .7; g.position.set(Math.cos(a) * r, 13 + Math.sin(t * .7 + u.i) * .4, Math.sin(a) * r * .7); g.rotation.y = -a; const f = Math.sin(t * 7 + u.i) * .6; u.l.rotation.z = f; u.r.rotation.z = -f; });
      for (let i = 0; i < 90; i++) { const k = (i / 90 * 7 + t * .85 + (i % 7) * .13) % 1, a = i * 2.4, r = k * 1.15; O.position.set(-3.6 + Math.cos(a) * r, 1.75 + k * 1.9 - k * k * 3.1, 2.2 + Math.sin(a) * r); O.rotation.set(0, 0, 0); O.scale.setScalar(1.2 - k * .5); O.updateMatrix(); drop.setMatrixAt(i, O.matrix); } drop.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < fp.count; i++) { const x = fp.getX(i) + .75; fp.setZ(i, Math.sin(x * 4 - t * 5) * .14 * x); } fp.needsUpdate = true; flag.geometry.computeVertexNormals(); cup.rotation.y = t * .5; steam.forEach((s, i) => { const k = (t * .35 + i / 4) % 1; s.position.set(17.9 + MX + Math.sin(t + i) * .15, 5.8 + k * 1.6, 10.8 + MZ); s.scale.setScalar(.6 + k * 1.3); s.material.opacity = (1 - k) * .75; }); beacon.material.color.set(Math.sin(t * 3) > .2 ? '#FF6A52' : '#8F4A40');
      ship.position.y = Math.sin(t * .9) * .07; ship.rotation.z = Math.sin(t * .7) * .008; blobs(); if (fresh > 0) { fresh--; gl.shadowMap.needsUpdate = true; } gl.render(town, cam); if (p > .8) return null; const out = {}; for (const k in B) { (k === 'crew' ? solo ? tmp.set(0, 7.1 * PK, PZ) : BIG ? tmp.set(0, 15.6, -10) : tmp.set(.6, 4.6, 11.6) : tmp.set(B[k][0], B[k][3], B[k][1])).project(cam); out[k] = [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * H]; } return out;
    }
  };
  // 그림자: 건물과 나무 것은 한 번만 그려 두고, 움직이는 것은 발밑의 옅은 둥근 그림자로 대신한다 (매 순간 그리는 양이 늘 같아 화면이 덜컹거리지 않는다)
  [folk.g, crew.g, cart, balloon, flag, cup, ship, ...cars, ...clouds, ...(air ? air.team : [])].forEach(g => g.traverse(m => { m.castShadow = false; }));
  const spotM = new T.MeshBasicMaterial({ map: paint(64, 64, q => { const l = q.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, 'rgba(38,72,70,.5)'); l.addColorStop(.55, 'rgba(38,72,70,.3)'); l.addColorStop(1, 'rgba(38,72,70,0)'); q.fillStyle = l; q.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false }), NP = folk.a.length, dots = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), spotM, NP + 3 + cars.length + 1 + (air ? air.team.length : 0)); dots.frustumCulled = false; dots.renderOrder = 1; town.add(dots);
  const mt = new T.Matrix4(), blobs = () => {
    const put = (i, x, z, sx, sz, ry) => { O.position.set(x, .075, z); O.rotation.set(0, ry || 0, 0); O.scale.set(sx, 1, sz); O.updateMatrix(); dots.setMatrixAt(i, O.matrix); };
    [[folk, NP, 0], [crew, 3, NP]].forEach(([c, n, at]) => { for (let i = 0; i < n; i++) { c.p.body.getMatrixAt(i, mt); const e = mt.elements, s = Math.hypot(e[0], e[1], e[2]); put(at + i, e[12] + .08, e[14] - .08, s * .85, s * .85); } });
    cars.concat(cart).forEach((g, i) => { const s = g.visible ? g.scale.x : 0, w = i === cars.length ? 5 : i === 0 || i === 6 ? 3.4 : 2.2; put(NP + 3 + i, g.position.x, g.position.z, w * s + .0001, 1.5 * s + .0001, g.rotation.y); }); if (air) air.team.forEach((g, i) => { const s = g.scale.x; put(NP + 4 + cars.length + i, g.position.x, g.position.z, s * 1.05, s * 1.05); }); dots.instanceMatrix.needsUpdate = true;
  };
  await nap(); await gl.compileAsync(town, cam).catch(() => { }); await nap();
  return api;
}
