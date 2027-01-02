// 승무원 첫 화면: 공항 청사, 계류장, 그리고 앞을 걸어 지나가는 승무원들
export default function (T, { Batch, C, GLY, GW, sign, tower, plane, mk, M, PK, PZ, R }) {
  const PI = Math.PI, b = new Batch(), FZ = -13, box = (...a) => b.box(...a);
  Object.assign(GLY, { I: [[[.1, 0], [.1, 1]]], R: [[[0, 0], [0, 1]], [[0, 1], [.36, 1], [.58, .88], [.6, .74], [.5, .56], [.34, .5], [0, .5]], [[.3, .5], [.6, 0]]], P: [[[0, 0], [0, 1]], [[0, 1], [.36, 1], [.58, .88], [.6, .72], [.5, .54], [.34, .47], [0, .47]]] }); Object.assign(GW, { I: .2, R: .6, P: .6 });

  // ── 청사: 물결치는 흰 지붕과 통유리
  const top = x => 6.6 + 6.2 * Math.exp(-((x / 13) ** 2)) + 1.5 * Math.cos(x * .21) * Math.min(1, Math.abs(x) / 14), HW = 40, N = 120;
  const wave = (w, lo, hi) => { const s = new T.Shape(); for (let i = 0; i <= N; i++) { const x = -w + 2 * w * i / N; s[i ? 'lineTo' : 'moveTo'](x, lo(x)); } for (let i = N; i >= 0; i--) { const x = -w + 2 * w * i / N; s.lineTo(x, hi(x)); } return s; }, ex = (s, d, col, z, k) => b.add(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 }), col, 0, 0, z, [0, 0, 0], 1, k);
  box(HW * 2 + 6, .35, 12, C.stone, 0, 0, FZ - 2, .1);
  ex(wave(HW, () => .35, top), .3, '#9FE0F2', FZ, 'solid');
  // 유리 너머 환한 실내: 층마다 따뜻한 빛과 사람 그림자 대신 기둥·가게 불빛
  for (let x = -HW + 1; x < HW; x += 2) { const h = top(x); box(1.78, 1.9, .06, (Math.round(x) * 7 + 90) % 5 < 2 ? '#FFE9AE' : '#D8F5FB', x, .55, FZ + .32, .05); for (let y = 2.95, k = 0; y + 1.5 < h - .2; y += 1.75, k++) box(1.78, 1.55, .06, ['#BDEBF8', '#A9E3F5', '#CFF2FA', '#FFF0C4'][(Math.round(x * 3) + k * 5 + 200) % 9 > 7 ? 3 : (Math.round(x) + k + 90) % 3], x, y, FZ + .32, .05); box(.12, h - .3, .34, C.white, x - 1, .35, FZ + .36, .03); b.box(.16, h * .35, .03, C.white, x + .35, h * .42, FZ + .38, .01, 'solid', [0, 0, -.3]); }
  box(HW * 2, .34, .8, C.white, 0, 2.56, FZ + .5, .08); box(HW * 2, .1, .1, C.mint, 0, 2.68, FZ + .92, .03);
  ex(wave(HW + 2.5, x => top(x) + .1, x => top(x) + .95), 7.4, C.white, FZ - 2.6); ex(wave(HW + 2.5, x => top(x) - .02, x => top(x) + .1), 7.2, '#F4C98E', FZ - 2.5); ex(wave(HW + 2.6, x => top(x) + .36, x => top(x) + .62), .08, C.mint, FZ + 4.82);
  // 지붕을 받치는 나뭇가지 모양 기둥
  for (let x = -36; x <= 36; x += 8) { const h = top(x) * .55; b.cyl(.2, .28, h, C.white, x, .35, FZ + 3.4, 18); for (const d of [-1, 1]) { const q = x + d * 2.4, y = top(q), L = Math.hypot(2.4, y - h - .2); b.cyl(.1, .17, L, C.white, x + d * 1.2, (h + y) / 2 - L / 2 + .2, FZ + 3.4, 12, 'solid', [0, 0, -d * Math.atan2(2.4, y - h - .2)]); } }
  sign(b, 'AIRPORT', 0, M ? 8.1 : 8.2, FZ + 3.9, 1.5, 12.4, C.deep, C.white);
  [-20, -10, 10, 20].forEach(x => { box(3, .2, 2, C.mint, x, 2.5, FZ + 1.5, .08); box(2.2, 2, .1, '#FFF4CF', x, .36, FZ + .42, .06); box(.1, 2, .16, C.white, x, .36, FZ + .46, .02); });
  for (let x = -38; x <= 38; x += 4) { if (Math.abs(x % 8) === 2) continue; b.cyl(.55, .42, .7, C.white, x, .3, FZ + 5.2, 20); b.ball(.7, C.leaf2, x, 1.5, FZ + 5.2, [1, 1.1, 1]); b.ball(.42, C.leaf3, x + .3, 1.95, FZ + 5.4); }
  b.at(M ? 11.5 : 24, 0, M ? -11 : -8, 0, tower, M ? 1.55 : 1.6);

  // ── 계류장: 유도선, 주차 구역, 건널목, 원뿔 표지
  const Y = '#FFC21A', line = (w, d, x, z, col = Y, r = 0) => b.box(w, .012, d, col, x, .012, z, 0, 'solid', [0, r, 0]), nose = -.6 - 8 * PK;
  b.box(150, .02, 7, '#AFC0C8', 0, -.008, -4.4, 0); for (let x = -60; x <= 60; x += 4) line(2, .16, x, -4.4, C.white); line(150, .14, 0, -.7, C.white); line(150, .14, 0, -8, C.white);
  line(150, .22, 0, PZ + (M ? 9.5 : 9)); line(18 * PK, .2, 0, PZ); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([p, q]) => { line(4, .16, -.6 + p * 9 * PK - p * 2, PZ + q * 6.2 * PK, '#F4462A'); });
  const ZZ = PZ + (M ? 9.5 : 9) + 2.2; for (let i = -16; i <= 16; i++) line(.95, 3, i * 2, ZZ + 1.4, C.white);
  const cone = (x, z) => { b.cyl(.34, .34, .07, C.coral, x, 0, z, 18); b.cyl(.06, .25, .78, C.coral, x, .05, z, 18); b.cyl(.13, .18, .18, C.white, x, .34, z, 18); };
  [[2.5 * PK, 6.3 * PK], [-9 * PK, 1.5], [-9 * PK, -1.5]].forEach(q => cone(q[0], PZ + q[1])); cone(-.6 + 8.6 * PK, PZ + 2.4);
  // 짐 수레와 가방
  b.at(.6 * PK + 2.4, 0, PZ + 3.1 * PK, .12, () => { for (let i = 0; i < 2; i++) { const x = i * 2.9; b.box(2.4, .16, 1.3, C.mint, x, .32, 0, .05); [[-.8, .5], [.8, .5], [-.8, -.5], [.8, -.5]].forEach(q => b.cyl(.2, .2, .14, C.dark, x + q[0], .12, q[1], 16, 'solid', [PI / 2, 0, 0])); [[C.coral, .9], [C.yellow, .7], [C.white, 1]].forEach(([c, h], k) => b.box(.62, h, .9, c, x - .74 + k * .74, .48, 0, .12)); } });
  const g = new T.Group(); g.add(b.build());

  // 다른 비행기 두 대가 청사 앞에 서 있다
  const keep = C.mint; [[C.coral, M ? -14.5 : -25, 1.05], [C.yellow, M ? 15.5 : 27, 1.05]].forEach(([c, x, s], i) => { C.mint = c; const p = plane(false); C.mint = keep; p.scale.setScalar(s); p.position.set(x, .25, M ? -4.5 : -2.5); p.rotation.y = PI / 2 + (i ? -.38 : .38); g.add(p); });
  C.mint = keep;

  // ── 승무원: 제복, 모자, 쪽진 머리, 바퀴 가방. 무릎과 팔꿈치가 따로 움직인다
  const part = f => { const q = new Batch(); f(q); const o = q.build(); o.traverse(m => { m.receiveShadow = false; }); return o; }, lathe = (q, p, col, x = 0, y = 0, z = 0, s = 1) => q.add(new T.LatheGeometry(p.map(a => new T.Vector2(...a)), 32), col, x, y, z, [0, 0, 0], s), cap = (q, r, l, col, x, y, z, rot) => q.add(new T.CapsuleGeometry(r, l, 8, 18), col, x, y, z, rot);
  const SUIT = '#0B8F8A', SUIT2 = '#067571', IVORY = '#FFF8EA', GOLD = '#FFC53D';
  function person(o) {
    const P = new T.Group(), hip = new T.Group(); P.add(hip); hip.position.y = .86; const skin = o.skin, man = o.man;
    const torso = part(q => {
      if (!man) lathe(q, [[0, -.36], [.158, -.36], [.172, -.34], [.186, -.16], [.184, -.04], [.15, .12], [.148, .15]], SUIT2, 0, 0, 0, [1, 1, .8]); else lathe(q, [[0, -.1], [.15, -.1], [.17, 0], [.165, .12]], SUIT2, 0, 0, 0, [1, 1, .8]);
      lathe(q, man ? [[.186, -.1], [.192, -.08], [.18, .14], [.205, .36], [.2, .45], [.13, .53], [.06, .56]] : [[.192, -.07], [.196, -.05], [.146, .13], [.172, .32], [.168, .42], [.11, .5], [.055, .53]], SUIT, 0, 0, 0, [1, 1, .76]);
      // 흰 블라우스, 깃, 단추, 이름표, 날개 배지
      const fz = man ? .148 : .125, v = new T.Shape(); v.moveTo(-.07, .18); v.lineTo(.07, .18); v.lineTo(0, 0); q.add(new T.ExtrudeGeometry(v, { depth: .02, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2 }), IVORY, 0, .32, fz - .018, [-.16, 0, 0]);
      [-1, 1].forEach(s => { q.box(.035, .2, .02, SUIT2, s * .052, .31, fz + .004, .009, 'solid', [-.16, 0, s * -.36]); cap(q, .012, .028, GOLD, s * (man ? .2 : .172), .43, 0, [0, 0, PI / 2]); });
      [.2, .12, .04].forEach((y, i) => q.ball(.012, GOLD, 0, y, [.117, .115, .134][i] + (man ? .03 : 0), [1, 1, .6])); q.box(.066, .02, .012, GOLD, .085, .36, fz - .01, .005, 'solid', [-.1, .4, 0]); if (man) q.box(.03, .17, .014, C.coral, 0, .33, fz + .014, .008, 'solid', [-.14, 0, 0]);
      q.cyl(.05, .056, .12, skin, 0, .49, 0, 18);
    }); hip.add(torso);
    const head = new T.Group(); head.position.y = .6; hip.add(head); head.add(part(q => {
      const H = o.hair, hy = .15; q.add(new T.SphereGeometry(.165, 32, 24), skin, 0, hy, 0, [0, 0, 0], [.96, 1.04, .96]); [-1, 1].forEach(s => { q.ball(.034, skin, s * .158, hy - .012, 0, [.5, 1, .8]); });
      q.add(new T.SphereGeometry(.176, 32, 20, 0, PI * 2, 0, PI * .5), H, 0, hy + .016, -.014, [man ? -.52 : -.44, 0, 0], [1, 1.04, 1]); q.add(new T.SphereGeometry(.174, 32, 20, PI * 1.04, PI * .92, 0, PI * .74), H, 0, hy + .006, -.012);
      if (!man) { q.ball(.078, H, 0, hy - .005, -.2, [1, 1, .85]); q.add(new T.TorusGeometry(.062, .014, 10, 24), SUIT2, 0, hy - .005, -.168); [-1, 1].forEach(s => q.ball(.011, '#FFFDF2', s * .162, hy - .055, .012)); }
      // 모자
      if (!man) { lathe(q, [[0, .0], [.126, 0], [.132, .012], [.125, .085], [.11, .1], [0, .104]], SUIT, 0, hy + .125, -.02); lathe(q, [[.131, .008], [.136, .014], [.134, .032], [.128, .036]], IVORY, 0, hy + .125, -.02); q.ball(.018, GOLD, 0, hy + .195, .104, [1, 1, .5]); }
      // 얼굴: 큰 눈, 눈썹, 볼, 웃는 입
      [-1, 1].forEach(s => { q.add(new T.SphereGeometry(.0245, 18, 14), '#2B2320', s * .058, hy + .008, .144, [0, s * .36, 0], [.86, 1.22, .42]); q.ball(.0075, '#FFFFFF', s * .058 + .007, hy + .021, .1545, [1, 1, .6]); q.add(new T.TorusGeometry(.03, .0052, 8, 14, PI * .7), H, s * .06, hy + .038, .142, [-.12, s * .36, PI * .15]); q.ball(.026, '#F79C8C', s * .088, hy - .042, .123, [1, .62, .32]); if (!man) q.add(new T.TorusGeometry(.0265, .0045, 8, 12, PI * .8), '#2B2320', s * .0595, hy + .014, .146, [0, s * .36, PI * .1]); });
      q.ball(.013, skin, 0, hy - .022, .162, [.9, .8, .7]); const m = new T.Shape(); m.moveTo(-.042, 0); m.quadraticCurveTo(0, -.012, .042, 0); m.quadraticCurveTo(0, -.062, -.042, 0); q.add(new T.ExtrudeGeometry(m, { depth: .004, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 2, curveSegments: 12 }), man ? '#C9544C' : '#E4473F', 0, hy - .056, .147, [.22, 0, 0]); q.box(.05, .0085, .008, '#FFFFFF', 0, hy - .067, .1535, .003, 'solid', [.22, 0, 0]);
    }));
    const limb = (x, y, up, low, L) => { const a = new T.Group(), k = new T.Group(); a.position.set(x, y, 0); a.add(part(up)); k.position.y = -L; k.add(part(low)); a.add(k); hip.add(a); return [a, k]; }, legC = man ? SUIT2 : skin, r0 = man ? .068 : .052;
    const leg = s => limb(s * .078, -.04, q => cap(q, man ? .076 : .066, .3, legC, 0, -.19, 0), q => { cap(q, r0, .27, legC, 0, -.18, 0); if (man) q.cyl(.066, .076, .34, legC, 0, -.38, 0, 18); q.add(new T.SphereGeometry(.062, 18, 12), '#123F42', 0, -.395, .045, [.1, 0, 0], [.74, .52, 1.5]); if (!man) q.cyl(.018, .012, .07, '#123F42', 0, -.43, -.032, 10); }, .4);
    const arm = s => limb(s * (man ? .222 : .186), .42, q => { q.ball(man ? .064 : .055, SUIT, 0, -.008, 0); cap(q, man ? .054 : .045, .19, SUIT, 0, -.12, 0); }, q => { cap(q, man ? .047 : .039, .16, SUIT, 0, -.09, 0); q.cyl(.041, .041, .018, GOLD, 0, -.182, 0, 16); q.add(new T.SphereGeometry(.041, 16, 12), skin, 0, -.228, .004, [0, 0, 0], [.72, 1.2, .9]); q.ball(.016, skin, 0, -.215, .036, [.9, 1.5, .9]); }, .23);
    const bag = part(q => { q.box(.32, .46, .2, o.bag, 0, .07, 0, .05); [-.09, 0, .09].forEach(x => q.box(.014, .38, .012, '#FFFFFF', x, .11, .1, .004)); q.box(.1, .03, .05, C.dark, 0, .53, 0, .012); [-.07, .07].forEach(x => q.cyl(.007, .007, .36, '#DDE6E8', x, .54, -.02, 8)); q.box(.17, .025, .03, C.dark, 0, .89, -.02, .01); [[-.12, .07], [.12, .07], [-.12, -.07], [.12, -.07]].forEach(w => q.cyl(.035, .035, .03, C.dark, w[0], .02, w[1], 14, 'solid', [0, 0, PI / 2])); });
    bag.position.set(-.27, 0, -.36); bag.rotation.x = -.2; P.add(bag); P.scale.setScalar(o.size); g.add(P);
    return { P, hip, head, l: leg(-1), r: leg(1), a: arm(-1), c: arm(1), o };
  }
  const SIZE = M ? 2.05 : 2.15, team = [
    { skin: '#F9CDA8', hair: '#3A2620', bag: '#FF6A4D', size: SIZE, off: [0, 0] },
    { skin: '#E9B184', hair: '#211B1A', bag: '#FFC53D', size: SIZE * 1.05, off: [1, 0], man: 1 },
    { skin: '#B97B52', hair: '#1F1715', bag: '#FFF8EA', size: SIZE * .99, off: [2, 0] },
    { skin: '#FAD3B4', hair: '#7A4A2A', bag: '#35D0C0', size: SIZE * .98, off: [3, 0] }
  ].map(person);
  // 앞쪽 길을 크게 돌며 걷는다: 카메라 앞을 지나갈 때 가장 크게 보인다
  const way = new T.CatmullRomCurve3((M ? [[-4, 24.5], [-4.2, 28], [-1.8, 30.6], [2, 30.4], [4.2, 27.6], [3.9, 23.8], [.2, 22.4]] : [[-10, 25], [-10.4, 28.4], [-5.6, 30.6], [2.4, 31], [9.6, 29.8], [11.2, 26], [6.4, 23.4], [-3.6, 23]]).map(q => new T.Vector3(q[0], 0, q[1] - 1.7)), true, 'centripetal'), LEN = way.getLength(), to = new T.Vector3();
  function pose(f, x, z, ry, ph, cam, stop, t) {
    const s = Math.sin(ph), k = stop ? 0 : 1, man = f.o.man, st = man ? .52 : .38; f.P.position.set(x, 0, z); f.P.rotation.y = ry; f.hip.position.y = .86 + k * (Math.cos(ph * 2) * .012 - .008); f.hip.rotation.set(0, k * s * .06, k * Math.cos(ph) * .018);
    f.l[0].rotation.x = -s * st * k; f.r[0].rotation.x = s * st * k; f.l[1].rotation.x = k * Math.max(0, Math.cos(ph)) * .85; f.r[1].rotation.x = k * Math.max(0, -Math.cos(ph)) * .85;
    // 한 손은 가방, 다른 손은 걸음에 맞춰 흔들거나 반갑게 흔든다
    f.a[0].rotation.set(.5, 0, -.1); f.a[1].rotation.x = -.12;
    to.copy(cam.position).sub(f.P.position); let d = Math.atan2(to.x, to.z) - ry; d = Math.atan2(Math.sin(d), Math.cos(d)); const see = Math.abs(d) < 2, lk = see ? Math.max(-.95, Math.min(.95, d)) * .8 : 0; f.look = (f.look || 0) + (lk - (f.look || 0)) * .06; f.head.rotation.set(-.03 + Math.sin(t * .9 + ph * .01) * .02, f.look - f.hip.rotation.y, 0);
    const hi = see && Math.abs(d) < 1.3 && Math.sin(t * .5 + f.o.off[0] * 1.9) > .55 ? 1 : 0; f.hi = (f.hi || 0) + (hi - (f.hi || 0)) * .07; const w = f.hi; f.c[0].rotation.set((1 - w) * (-s * .5 * k) - w * .25, 0, (1 - w) * .1 + w * 2.35); f.c[1].rotation.set((1 - w) * (-.28 - Math.max(0, s) * .25 * k), 0, w * (.35 + Math.sin(t * 7) * .32));
  }
  return {
    g, team: team.map(f => f.P), tick(t, cam) { const v = M ? 1.55 : 1.9; team.forEach((f, i) => { const u = ((t * v / LEN + i / team.length + [0, .02, -.02, 0][i]) % 1 + 1) % 1, p = way.getPointAt(u), q = way.getTangentAt(u); pose(f, p.x, p.z, Math.atan2(q.x, q.z), t * v / SIZE * 4.3 + i * 1.7, cam, 0, t); }); }
  };
}
