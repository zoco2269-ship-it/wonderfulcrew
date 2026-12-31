// 직업 마을: 스크롤하면 카메라가 마을에서 일터 안까지 들어가 면접관을 만난다 (WebGL, 외부 라이브러리 없음)
(function () {
  var $ = function (i) { return document.getElementById(i); }, cv = $('view'), track = $('track'), body = document.body, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var A = '/images/village/', W0 = 1536, H0 = 864;
  // z: 다가갈 곳(그림 px), K: 얼마나 가까이, d: 통로를 걸어가는 거리
  var CREW = [{ n: 'town', z: [1010, 395], K: 3.4, len: 1.7 }, { n: 'apron', z: [585, 405], K: 4, len: 1.3 }, { n: 'door', z: [768, 335], K: 3.6, len: 1.3 }, { n: 'cabin', z: [768, 325], K: 2.9, d: .1, len: 1.75 }];
  var JOB = [
    { id: 'crew', name: '항공사 승무원', at: [1010, 205], path: CREW, cast: 'crew', bg: 'bg-openday', go: '/smalltalk', cta: '승무원 면접 시작하기' },
    { id: 'job1', name: '호텔 프런트', at: [370, 235], z: [440, 395], bg: 'bg-hotel', tab: 1 },
    { id: 'job2', name: '면세점 판매', at: [1030, 487], z: [985, 590], bg: 'bg-retail', tab: 2 },
    { id: 'job3', name: '병원 코디네이터', at: [530, 160], z: [560, 280], bg: 'bg-hospital', tab: 3 },
    { id: 'job4', name: '카페 매니저', at: [600, 445], z: [590, 575], bg: 'cafe', tab: 4 },
    { id: 'job5', name: '공공기관 민원', at: [748, 112], z: [752, 205], bg: 'bg-public', tab: 5 }];
  JOB.forEach(function (j) { if (!j.path) { j.path = [{ n: 'town', z: j.z, K: 5.5, len: 1.7 }]; j.cast = 'job'; j.go = '/job-interview?job=' + j.tab; } });
  var OV = .34, ROOM = .7, job = JOB[0], p = 0, W = 1, H = 1, D = 1, tex = {}, gl, U = {}, need = true, v3 = null, t0 = performance.now(), mist = $('mist'), room = null, roomJob = null, auto = 0, mx = 0, my = 0, sx = 0, sy = 0;

  // ── 이름표
  var nav = $('jobs'); JOB.forEach(function (j) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = j.name; b.dataset.id = j.id; var done = 0; try { done = localStorage.getItem('wc_village_' + j.id); } catch (e) { }
    if (done) { b.classList.add('done'); b.setAttribute('aria-label', j.name + ', 면접 연습을 마쳤습니다'); } b.onclick = function () { enter(j); }; j.b = b; nav.appendChild(b);
  });

  // ── 시간표
  function plan() { var s = 0; job.path.forEach(function (g) { g.s = s; g.e = s + g.len; s = g.e - OV; }); job.rs = s; job.end = s + ROOM; track.style.height = (job.end + 1) * 100 + 'vh'; }
  function choose(j) { job = j; plan(); if (roomJob !== j) { $('room').style.opacity = 0; } document.body.classList.toggle('crew', j === JOB[0]);  need = true; }
  // 승무원은 공항을 지나 객실까지, 다른 직업은 건물로 다가가며 바로 면접 화면으로 넘어간다
  var leaving = 0;
  function enter(j) { choose(j); if (j === JOB[0]) { load('cabin'); setTimeout(openRoom, 1500); travel('end'); return; } if (leaving) return; leaving = 1; body.classList.add('leave'); if (!still) travel('near'); setTimeout(function () { location.href = j.go; }, still ? 0 : 620); }
  addEventListener('pageshow', function (e) { if (e.persisted && leaving) { leaving = 0; body.classList.remove('leave'); scrollTo(0, 0); p = 0; need = true; } });
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

  // ── 그림
  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}', FS = 'precision highp float;uniform sampler2D ta,tb;uniform vec2 res,fa,ca,fb,cb;uniform vec2 ka,kb;uniform float m,lit,tw;' +
    // k.x 확대율(화면 px/그림 px), k.y 통로를 걸어 들어간 거리: 벽과 바닥이 가까울수록 빠르게 지나간다
    'vec3 pic(sampler2D t,vec2 g,vec2 f,vec2 c,vec2 k){vec2 q=(g-c)/k.x;if(k.y>0.){vec2 b=abs(q)/62.;float r=pow(pow(b.x,6.)+pow(b.y,6.),1./6.);q*=r<1./(1.-k.y)?1.-k.y:1./(1.+k.y*r);}vec2 u=(f+q)/vec2(1536.,864.);float y=clamp(u.y,.004,.996),o=max(-u.y,u.y-1.);vec3 e=texture2D(t,vec2(clamp(u.x,.001,.999),y)).rgb;if(o>-.03){vec3 a=(texture2D(t,vec2(.08,y)).rgb+texture2D(t,vec2(.3,y)).rgb+texture2D(t,vec2(.7,y)).rgb+texture2D(t,vec2(.92,y)).rgb)*.25;e=mix(e,a,smoothstep(-.03,.04,o)*step(.5,tw));}return e;}' +
    'float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
    'void main(){vec2 g=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);vec3 c=pic(ta,g,fa,ca,ka);if(m>0.){c=mix(c,pic(tb,g,fb,cb,kb),smoothstep(.25,.75,m));vec2 q=(g/res.y-vec2(res.x/res.y*.5,.5))/(1.+m*1.5);float w=n(q*4.+7.)*.6+n(q*9.+3.)*.4;c=mix(c,vec3(.97,1.,.985),smoothstep(.12,1.,sin(m*3.1416)*(.3+w*.85))*.94);}gl_FragColor=vec4(mix(c,vec3(1.,.985,.95),lit),1.);}';
  function start() {
    gl = cv.getContext('webgl', { antialias: false }); if (!gl) return false;
    var P = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(P, s); }); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return false; gl.useProgram(P);
    'ta tb res fa ca fb cb ka kb m lit tw'.split(' ').forEach(function (n) { U[n] = gl.getUniformLocation(P, n); }); gl.uniform1i(U.ta, 0); gl.uniform1i(U.tb, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); var l = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); return true;
  }
  function load(n) {
    if (tex[n]) return tex[n].p; var o = tex[n] = {}; return o.p = new Promise(function (ok, no) {
      var i = new Image(); i.onerror = no; i.onload = function () {
        var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i);
        [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k[0], k[1]); }); o.t = t; need = true; ok();
      }; i.src = A + n + '.webp';
    });
  }
  // 마을은 섬 전체가 보이게, 나머지는 화면을 꽉 채우게
  function cam(g, t) {
    var town = g.n === 'town', slim = W / H < 1.2, k0 = town ? (slim ? W / 1210 : Math.max(W / W0, H / H0)) : Math.max(W / W0, H / H0), k = k0 * Math.pow(g.K, t), e = g.K === 1 ? t : (1 - k0 / k) / (1 - 1 / g.K), mid = town ? [W * .5, H * (slim ? .42 : .5)] : [W * .5, H * .5], par = (1 - e) * 14;
    return { f: g.z, c: [mid[0] + (g.z[0] - W0 / 2) * k0 * (1 - e) - sx * par, mid[1] + (g.z[1] - H0 / 2) * k0 * (1 - e) - sy * par], k: k * (1 + par / W * (town && slim ? 0 : 2.2)), d: (g.d || 0) * t };
  }
  function layer(s, g, t, unit) { var c = cam(g, t); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex[g.n].t); gl.uniform2f(U['f' + s], g.z[0], g.z[1]); gl.uniform2f(U['c' + s], c.c[0] * D, c.c[1] * D); gl.uniform2f(U['k' + s], c.k * D, c.d); return c; }
  function draw() {
    var walk = v3 && job === JOB[0] && p > 3.2 && tex.cabin && tex.cabin.t; body.classList.toggle('walk', !!walk);
    if (v3 && !walk) {
      var L = v3.frame(Math.min(p, 3.2), job.id, job.rs, sx, sy, still ? 20 : (performance.now() - t0) / 1000);
      if (L) JOB.forEach(function (j) { j.b.style.setProperty('--x', L[j.id][0].toFixed(1) + 'px'); j.b.style.setProperty('--y', L[j.id][1].toFixed(1) + 'px'); });
      var g = job === JOB[0] ? 1 - Math.min(1, Math.abs(p - 3.2) / .2) : 0; mist.style.opacity = Math.max(g, ss(job.rs - .12, job.rs + .2, p)); return;
    }
    if (walk) mist.style.opacity = 1 - ss(3.2, 3.42, p);
    var i = 0, P = job.path; while (i < P.length - 1 && p >= P[i].e) i++;
    if (walk) i = 3; var a = P[i], b = P[i + 1], m = b && p > b.s ? (p - b.s) / OV : 0;
    if (!tex[a.n] || !tex[a.n].t) return; if (m && !(tex[b.n] && tex[b.n].t)) m = 0;
    gl.uniform2f(U.res, cv.width, cv.height); gl.uniform1f(U.m, Math.min(1, m)); gl.uniform1f(U.tw, i ? 0 : 1); gl.uniform1f(U.lit, ss(job.rs - .12, job.rs + .24, p));
    var c = layer('a', a, Math.max(0, Math.min(1, (p - a.s) / a.len)), 0); if (m) layer('b', b, (p - b.s) / b.len, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (i === 0) JOB.forEach(function (j) { j.b.style.setProperty('--x', (c.c[0] + (j.at[0] - a.z[0]) * c.k).toFixed(1) + 'px'); j.b.style.setProperty('--y', (c.c[1] + (j.at[1] - a.z[1]) * c.k).toFixed(1) + 'px'); });
  }

  // ── 방: 3D 면접관
  function openRoom() {
    if (roomJob === job) return; roomJob = job; if (room) { room.playing = false; } var old = $('rm'), c = old.cloneNode(false); old.replaceWith(c); var crew = job.cast === 'crew';
    c.setAttribute('aria-label', '일터에서 기다리는 3D 면접관');
    room = new BizCast(c, { cast: job.cast, bg: job.bg, scroll: 'live', layout: function (W, H) { var n = W < 760; return { bg: [n ? .35 : .5, .5], c: [.5, n ? Math.min(H * .66, W * 1.35) : Math.min(H * .9, W * .7)], s: null }; } });
    room.s.show = room.s.showT = 0; room.ready.catch(function () { $('room').classList.add('nogl'); });
  }
  // ── 움직임: 스크롤이 곧 카메라. 버튼은 스크롤을 대신 해 준다
  function travel(to) {
    if (window.VoicePlay) VoicePlay.unlock(); cancelAnimationFrame(auto); if (v3 && to === 'home') v3.zoomTo(0); var end = to === 'end' ? job.end : to === 'near' ? job.path[0].len * .8 : 0, from = scrollY / innerHeight, dist = Math.abs(end - from), ms = to === 'home' ? 1100 : to === 'near' ? 900 : 5800, t0 = 0;
    if (still) { scrollTo(0, end * innerHeight); return; }
    function f(t) { t0 = t0 || t; var x = Math.min(1, (t - t0) / ms), y = (from + (end - from) * (1 - Math.pow(1 - x, 2))); if (to === 'end') { var A = Math.max(0, 3.25 - from), k = A ? .27 : 0; y = x < k ? from + A * Math.pow(x / k, 1.4) : Math.max(from, 3.25) + (end - Math.max(from, 3.25)) * (function (u) { return u * (1.25 - .25 * u); })((x - k) / (1 - k)); } scrollTo(0, y * innerHeight); if (x < 1) auto = requestAnimationFrame(f); } auto = requestAnimationFrame(f);
  }
  ['wheel', 'touchstart', 'keydown'].forEach(function (e) { addEventListener(e, function (x) { if (e !== 'keydown' || /Arrow|Page|Home|End|^ $/.test(x.key)) cancelAnimationFrame(auto); }, { passive: true }); });
  $('home').onclick = function () { travel('home'); };
  addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && !still) { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  function size() { var r = cv.getBoundingClientRect(); W = r.width; H = r.height; D = Math.min(devicePixelRatio || 1, 1.75); cv.width = Math.round(W * D); cv.height = Math.round(H * D); gl.viewport(0, 0, cv.width, cv.height); if (v3) v3.size(W, H, Math.min(D, 1.3)); need = true; }
  var last = 0;
  function loop(now) {
    requestAnimationFrame(loop); if (document.hidden) return; var q = scrollY / innerHeight, dt = Math.min(250, (now || 0) - last); last = now || 0;
    p += (q - p) * (1 - Math.exp(-dt / 55)); if (Math.abs(q - p) < .0005) p = q; else need = true; sx += (mx - sx) * .06; sy += (my - sy) * .06; if (Math.abs(mx - sx) + Math.abs(my - sy) > .002 && p < job.path[0].e) need = true;
    if (v3 && !(roomJob === job && roomFade() > .99)) need = true;
    if (!need) return; need = false;
    var r = roomFade(), far = p > .25; body.classList.toggle('in', far); body.classList.toggle('end', r > .85);
    if (p > .15 && !v3) job.path.forEach(function (g) { load(g.n); }); if (job === JOB[0] && p > job.rs - .9) openRoom();
    $('room').style.opacity = roomJob === job ? r : 0; $('room').style.visibility = r > .01 && roomJob === job ? 'visible' : 'hidden'; $('done').inert = r < .85; nav.inert = far; draw();
  }
  function roomFade() { return ss(job.rs + .2, job.rs + ROOM - .12, p); }
  choose(JOB[0]); body.classList.add('en');
  [].forEach.call(document.querySelectorAll('#lang button'), function (b) { b.onclick = function () { body.classList.toggle('ko', b.dataset.l === 'ko'); body.classList.toggle('en', b.dataset.l === 'en'); [].forEach.call(b.parentNode.children, function (x) { x.setAttribute('aria-pressed', x === b); }); }; });
  var more = $('more'), all = $('all'); more.onclick = function () { all.showModal(); }; all.onclick = function (e) { if (e.target === all) all.close(); };
  if (!start()) { body.classList.add('nogl'); JOB.forEach(function (j) { j.b.onclick = function () { location.href = j.go; }; }); return; }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; scrollTo(0, 0);
  // 3D 마을을 먼저 준비하고, 안 되는 기기에서는 그림 마을을 보여 준다
  function flat() { load('town').then(function () { body.classList.add('ready'); CREW.forEach(function (g) { load(g.n); }); }, function () { body.classList.add('nogl'); }); }
  // 홈에서 승무원을 누르고 들어오면 마을을 기다리지 않고 바로 면접관을 만난다
  var go = (location.search.match(/[?&]go=(\w+)/) || [])[1], jb = JOB.filter(function (j) { return j.id === go; })[0];
  if (jb && jb !== JOB[0]) { location.replace(jb.go); return; }
  if (jb) { choose(jb); var g = CREW[3]; p = g.s + OV; scrollTo(0, p * innerHeight); body.classList.add('in'); load('cabin').then(function () { body.classList.add('ready'); need = true; setTimeout(openRoom, 80); setTimeout(function () { travel('end'); }, 420); }, function () { scrollTo(0, job.end * innerHeight); openRoom(); }); }
  var town3d = function () { import('/js/village3d.js?v=6').then(function (m) {
    var c3 = $('v3'); v3 = m.default(c3); v3.size(W, H, Math.min(D, 1.3)); draw(); body.classList.add('ready', 'three'); need = true;
    c3.addEventListener('webglcontextlost', function (e) { e.preventDefault(); v3 = null; body.classList.remove('three'); mist.style.opacity = 0; flat(); });
    // 마을에서는 휠·두 손가락·위아래로 끌기가 가까이/멀리, 좌우로 끌기가 돌려 보기
    var pt = {}, gap = 0, at = function (e) { return [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2]; }, town = function () { return v3 && scrollY < innerHeight * .1 && p < .3; };
    addEventListener('wheel', function (e) { if (!town()) return; e.preventDefault(); var a = at(e), d = e.deltaY * (e.deltaMode ? 30 : 1); v3.zoom(-Math.max(-160, Math.min(160, d)) * (e.ctrlKey ? .008 : .0016), a[0], a[1]); need = true; }, { passive: false });
    c3.addEventListener('pointerdown', function (e) { pt[e.pointerId] = e; gap = 0; });
    addEventListener('pointermove', function (e) { var o = pt[e.pointerId]; if (!o || !town()) return; var k = Object.keys(pt); pt[e.pointerId] = e; need = true; if (k.length > 1) { var a = pt[k[0]], b = pt[k[1]], g = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (gap) v3.zoom((g - gap) * .004, (a.clientX + b.clientX) / innerWidth - 1, 1 - (a.clientY + b.clientY) / innerHeight); gap = g; return; } v3.turn((o.clientX - e.clientX) * .0009); v3.zoom((e.clientY - o.clientY) * .0022); });
    ['pointerup', 'pointercancel'].forEach(function (n) { addEventListener(n, function (e) { delete pt[e.pointerId]; gap = 0; }); });
    addEventListener('keydown', function (e) { if (!town() || !/^(Arrow(Up|Down)|Page(Up|Down)|\+|=|-)$/.test(e.key)) return; e.preventDefault(); v3.zoom(/Up|\+|=/.test(e.key) ? .15 : -.15); need = true; });
  }).catch(function (e) { console.warn('[3d]', e && e.message); v3 = null; flat(); }); };
  if (jb) setTimeout(town3d, 7500); else town3d();
  new ResizeObserver(size).observe(cv); size(); loop();
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); body.classList.add('nogl'); });
})();
