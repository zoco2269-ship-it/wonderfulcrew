// 기업 페이지 첫 화면: 3D 캐릭터 두 명이 대화하는 장면 (WebGL, 외부 라이브러리 없음)
(function () {
  var hero = document.getElementById('hero'), cv = document.getElementById('stage');
  if (!hero || !cv) return;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var B = '/images/biz3d/', names = ['cafe', 'customer-upset', 'customer-happy', 'staff-listen', 'staff-speak'];
  var bubC = document.getElementById('sayC'), bubS = document.getElementById('sayS'), pause = document.getElementById('pause'), meter = document.getElementById('meter');
  // [시작초, 고객 표정(0 화남/1 만족), 직원(0 듣기/1 말하기), 고객 말, 직원 말, 분노 지수]
  var SCENES = [
    [0, 0, 0, '주문한 지 25분이나 지났는데 음식이 다 식어서 나왔어요!', '', 80],
    [4.6, 0, 1, '', '오래 기다리시게 해 정말 죄송합니다. 즉시 주방에 확인하겠습니다.', 55],
    [9.2, 1, 1, '네, 그렇게 해 주세요. 감사합니다.', '', 32]
  ], LOOP = 13.4;
  var cur = -1;
  function scene(i) {
    if (i === cur) return; cur = i; var s = SCENES[i];
    [[bubC, s[3]], [bubS, s[4]]].forEach(function (b) { if (b[1]) b[0].lastElementChild.textContent = b[1]; b[0].classList.toggle('on', !!b[1]); });
    meter.style.setProperty('--v', s[5] / 100); meter.querySelector('b').textContent = s[5];
  }
  function fallback() { hero.classList.add('nogl'); scene(1); if (pause) pause.hidden = true; }
  var gl = cv.getContext('webgl', { alpha: false, antialias: true });
  if (!gl) return fallback();

  var VS = 'attribute vec2 p;uniform vec4 box;varying vec2 v;void main(){v=vec2(p.x,1.-p.y);gl_Position=vec4(box.xy+p*box.zw,0.,1.);}';
  var FS = 'precision highp float;varying vec2 v;uniform sampler2D a,b;uniform float mixv,t,kind,talk,zoom;uniform vec2 m,head;' +
    'void main(){vec2 u=v;' +
    'if(kind<.5){vec2 c=vec2(.73,.42);vec2 d=u-c;float z=clamp(length(d*vec2(1.,1.3))*.85,0.,1.);' +
    'u=c+d*(1.-zoom*(.35+z*.65)-.03);u-=m*vec2(.02,.012)*(z-.25);gl_FragColor=vec4(texture2D(a,u).rgb,1.);return;}' +
    'vec2 h=(u-head)/vec2(.2,.2);float g=exp(-dot(h,h)*.9);float body=smoothstep(.3,.75,u.y)*exp(-pow((u.x-head.x)/.42,2.));' +
    'float br=sin(t*1.7+kind)*.0035;' +
    'u.x+=-m.x*(g*.034+body*.014)+sin(t*.8+kind*2.)*.004*g;' +
    'u.y+=-m.y*(g*.02+body*.007)+br*(1.-u.y)*1.6+talk*g*sin(t*7.)*.0032;' +
    'if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)discard;' +
    'vec4 c=mix(texture2D(a,u),texture2D(b,u),mixv);gl_FragColor=c;}';
  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; }
  var P, U = {};
  try {
    P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw Error('link');
  } catch (e) { return fallback(); }
  gl.useProgram(P);
  ['box', 'a', 'b', 'mixv', 't', 'kind', 'talk', 'zoom', 'm', 'head'].forEach(function (n) { U[n] = gl.getUniformLocation(P, n); });
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.uniform1i(U.a, 0); gl.uniform1i(U.b, 1);

  function tex(img) {
    var x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k[0], k[1]); });
    return x;
  }
  var W, H, T, mx = 0, my = 0, tx = 0, ty = 0, moved = 0, clock = 0, last = 0, playing = !still, visible = true, raf = 0, mc = 0, ms = 0;
  function size() {
    var r = hero.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); gl.viewport(0, 0, cv.width, cv.height);
  }
  // 화면 px (왼쪽 위 기준) → 클립 좌표
  function box(x, y, w, h) { gl.uniform4f(U.box, x / W * 2 - 1, 1 - (y + h) / H * 2, w / W * 2, h / H * 2); }
  function layer(kind, a, b, mixv, talk, hx, hy) {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b);
    gl.uniform1f(U.kind, kind); gl.uniform1f(U.mixv, mixv); gl.uniform1f(U.talk, talk); gl.uniform2f(U.head, hx, hy); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function draw() {
    var s = SCENES[cur], sc = Math.min(1, Math.max(0, scrollY / H));
    gl.uniform1f(U.t, clock); gl.uniform2f(U.m, mx, my); gl.uniform1f(U.zoom, .03 + Math.sin(clock * .23) * .015 + sc * .22);
    var k = Math.max(W / 1536, H / 864), bw = 1536 * k, bh = 864 * k, narrow = W < 860;
    box((W - bw) * (narrow ? .3 : .5), (H - bh) * .5, bw, bh); layer(0, T[0], T[0], 0, 0, .5, .5);
    var h = narrow ? Math.min(H * .47, W * .72) : Math.min(H * .76, W * .44), w = h * 768 / 864, grow = 1 + sc * .12; h *= grow; w *= grow;
    var cx = narrow ? .25 : .565, sx = narrow ? .75 : .845, px = narrow ? 10 : 22;
    box(W * cx - w * .46 + mx * px, H - h + sc * 30 + 6, w, h); layer(1, T[1], T[2], mc, s[3] ? 1 : 0, .35, .22);
    var sw = h * 848 / 864;
    box(W * sx - sw * .529 + mx * px * 1.35, H - h + sc * 30 + 6, sw, h); layer(2, T[3], T[4], ms, s[4] ? 1 : 0, .457, .22);
  }
  function ease(v, to, dt) { return v + (to - v) * Math.min(1, dt * 9); }
  function tick(now) {
    raf = 0; var dt = Math.min(.05, (now - last) / 1000 || 0); last = now; clock += dt;
    var t = clock % LOOP, i = 0; for (var n = 0; n < SCENES.length; n++) if (t >= SCENES[n][0]) i = n; scene(i);
    mc = ease(mc, SCENES[i][1], dt); ms = ease(ms, SCENES[i][2], dt);
    if (now - moved > 2500) { tx = Math.sin(clock * .45) * .75; ty = Math.sin(clock * .31) * .35; }
    mx += (tx - mx) * Math.min(1, dt * 3); my += (ty - my) * Math.min(1, dt * 3);
    draw(); go();
  }
  function go() { if (!raf && playing && visible && !document.hidden) raf = requestAnimationFrame(tick); }

  Promise.all(names.map(function (n) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = B + n + '.webp'; }); })).then(function (im) {
    T = im.map(tex); size(); scene(still ? 1 : 0); if (still) { ms = 1; }
    draw(); hero.classList.add('ready'); if (pause) pause.hidden = still; last = performance.now(); go();
    new ResizeObserver(function () { size(); draw(); }).observe(hero);
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; last = performance.now(); go(); }).observe(hero);
    document.addEventListener('visibilitychange', function () { last = performance.now(); go(); });
    if (!still) hero.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; moved = performance.now(); tx = (e.clientX / W - .5) * 2; ty = (e.clientY / H - .5) * 2; });
    if (pause) pause.addEventListener('click', function () { playing = !playing; pause.textContent = playing ? '멈춤' : '재생'; last = performance.now(); go(); });
  }).catch(fallback);
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); playing = false; fallback(); });
})();
