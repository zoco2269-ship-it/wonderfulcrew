// 홈 첫 화면: 살아 있는 3D 직업 마을. 직업을 누른 때에만, 화면을 바꾸지 않고 그 자리에서 일터 안까지 이어서 날아간다
const $ = s => document.querySelector(s), hero = $('#vhero'), cv = $('#vh-cv'), ONE = hero && hero.hasAttribute('data-one'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, EN = document.documentElement.lang === 'en';
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// 날아가는 길: 문(door)을 지나 일터 안을 보며 걷다가 면접관(rs)을 만난다
const CREW = { door: 1.75, rs: 3.15, end: 3.85, ms: 5400 }, OTHER = { door: 1.75, rs: 3.15, end: 3.85, ms: 5400 };
CREW.ms = 3900; OTHER.ms = 3900; // 폰과 컴퓨터, 두 언어 모두 같은 빠르기
// 면접 단계에서 뒤로 오면 섬이 아니라 그 일터의 면접관 앞으로 돌아온다
const RESUME = history.state && history.state.fly, cover = RESUME ? document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;inset:0;z-index:5003;background:#FFFBF1;transition:opacity .3s' })) : null, uncover = () => { if (cover) { cover.style.opacity = 0; setTimeout(() => cover.remove(), 320); } };
if (RESUME) setTimeout(uncover, 9000);
const ROOMS = [['항공사 승무원', 'bg-openday', 0, 'Cabin crew'], ['호텔 프런트', 'bg-hotel', 1, 'Hotel front desk'], ['면세점 판매', 'bg-retail', 2, 'Duty-free'], ['병원 코디네이터', 'bg-hospital', 3, 'Hospital'], ['카페 매니저', 'cafe', 4, 'Café manager'], ['공공기관 민원', 'bg-public', 5, 'Public service'], ['크루즈 승무원', 'bg-cruise', 9, 'Cruise crew']].map(r => EN ? [r[3], r[1], r[2]] : r);
const MODES = EN ? [['Small talk', '/smalltalk-en'], ['Video interview', '/video-practice-en'], ['Discussion', '/discussion-hub-en'], ['Role-play', '/roleplay-practice-en'], ['Final interview', '/final-en']] : [['스몰톡', '/smalltalk'], ['비디오면접', '/video-practice'], ['디스커션', '/discussion-hub'], ['롤플레이', '/roleplay-practice'], ['파이널면접', '/final']];
const HOME = [['일반 면접', '/interview-practice?type=interview'], ['비디오면접', '/video-practice?mode=domestic&lang=ko'], ['디스커션', '/discussion-practice-ko'], ['롤플레이', '/roleplay-practice-ko'], ['영어 면접', '/interview-practice?type=english'], ['임원면접', '/interview-practice?type=executive']];
// 면접관이 하는 말 (목소리 파일 이름, 자막)
const SAY = EN ? { crew: ['en-crew', 'Hello, and welcome! Which interview would you like to practise today?'], job: ['en-job', 'Hello, and welcome! Which part of the interview would you like to practise today?'] } : { crew: ['ko-crew', '안녕하세요, 반갑습니다! 국내 항공사와 외국 항공사 중 어디를 준비하고 계세요?'], home: ['ko-home', '국내 항공사군요, 좋습니다. 어떤 면접부터 연습해 볼까요?'], away: ['ko-away', '외국 항공사군요, 멋지네요. 어떤 면접부터 연습해 볼까요?'], job: ['ko-job', '안녕하세요, 반갑습니다! 한국어와 영어 중 어떤 언어로 면접을 보시겠어요?'], step: ['ko-step', '좋습니다. 다섯 단계 가운데 어디부터 연습해 볼까요?'] };
const CSS = `body.fly{overflow:hidden}body.fly #vh-cv{position:fixed!important;inset:0!important;margin:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;max-height:none!important;z-index:5000;transition:none!important;cursor:default!important}
#vh-mist,#vr{position:fixed;inset:0;z-index:5002;opacity:0;visibility:hidden;pointer-events:none}#vh-mist{background:#FFFBF1}#vr{overflow:hidden;outline:0;color:#0C2F30;font:600 19px/1.5 "Pretendard Variable",Pretendard,"Noto Sans KR","Malgun Gothic",sans-serif;word-break:keep-all;text-align:left}#vr.on{pointer-events:auto}
#vr *{box-sizing:border-box}#vr .st{position:absolute;inset:0;perspective:1500px;cursor:grab;touch-action:pan-y;user-select:none;background:#E8D9BE}#vr .st.drag{cursor:grabbing}#vr .pn{position:absolute;inset:0;backface-visibility:hidden}#vr .pn.img{background:50% 50%/cover no-repeat;visibility:hidden}#vr .pn canvas{width:100%;height:100%;display:block}#vr .wall{position:absolute;top:0;bottom:0;width:64px;margin-left:-32px;left:0;visibility:hidden;background:linear-gradient(90deg,#1b9c99,#2BB5AE 22%,#E2B47E 22%,#C98F56 78%,#2BB5AE 78%,#1b9c99);box-shadow:0 0 50px rgba(8,50,52,.35)}
#vr .cd{position:absolute;left:6%;top:50%;transform:translateY(-50%);width:min(440px,86%);background:#fff;border-radius:26px;padding:30px 32px;box-shadow:0 20px 60px rgba(8,50,52,.22);transition:opacity .3s}#vr .drag+.cd{opacity:0}#vr .cd b{display:inline-block;background:#D9F3F1;border-radius:10px;padding:4px 14px;font-size:1.05rem;margin-bottom:12px}#vr h2{margin:0;font-size:clamp(1.7rem,2.6vw,2.3rem);line-height:1.25;letter-spacing:-.03em;font-weight:800;color:#0C2F30}#vr p{margin:10px 0 20px;font-size:1.08rem;color:#0C2F30}
#vr .cd .ds{font-size:1.05rem;font-weight:500;line-height:1.5;color:#0A6E71}#vr .md{display:grid;gap:10px}#vr a{display:flex;align-items:center;justify-content:space-between;min-height:54px;padding:0 20px;border-radius:14px;background:#F4EBDD;font-weight:800;font-size:1.1rem;color:#0C2F30;text-decoration:none}#vr a::after{content:"";width:9px;height:9px;border:solid #0A6E71;border-width:3px 3px 0 0;transform:rotate(45deg)}#vr a:hover{background:#1FBBB8}#vr .md a.go{background:#1FBBB8}#vr .md a.go:hover{background:#F2D9A8}
#vr button{position:absolute;border:0;background:#fff;color:#0C2F30;font:inherit;font-weight:800;font-size:1.05rem;border-radius:16px;min-height:52px;padding:0 24px;cursor:pointer;box-shadow:0 8px 24px rgba(8,70,72,.16)}#vr button:hover{background:#D9F3F1}#vr .cd .re{position:static;box-shadow:none;min-height:44px;padding:0;margin-top:12px;font-size:1.02rem;color:#0A6E71;background:none}#vr .cd .re:hover{background:none;text-decoration:underline}#vr .bk{right:28px;top:20px}#vr .pv,#vr .nx{bottom:26px;right:28px}#vr .pv{right:220px}#vr .pv,#vr .nx{width:180px;padding:0 10px}#vr :focus-visible{outline:4px solid #0A6E71;outline-offset:3px}
@media(max-width:860px),(max-aspect-ratio:6/5){#vr .cd{left:12px;right:12px;width:auto;top:auto;bottom:max(12px,env(safe-area-inset-bottom));transform:none;padding:18px}#vr .cd .ds{position:fixed;left:12px;right:12px;top:max(12px,env(safe-area-inset-top));margin:0;background:#fff;border-radius:18px;padding:10px 16px;font-size:1rem;line-height:1.35}#vr .ds span{display:none}#vr .cd b{margin-bottom:6px}#vr h2{font-size:1.4rem}#vr .li h2{display:none}#vr h2 br{display:none}#vr .st{background:#CFA878}#vr .pn canvas{height:calc(100% - 190px)}#vr .pn.img{bottom:190px}#vr .cd{padding:12px}#vr .cd b{display:none}#vr .cd p:not(.ds){margin:0 4px 10px;font-size:1rem;line-height:1.35}#vr .li p:not(.ds){display:none}#vr .md.five{grid-template-columns:1fr 1fr;gap:8px}#vr .md.five a{font-size:1.02rem;padding:0 14px;min-height:50px}#vr .md.five a:last-child:nth-child(odd){grid-column:1/-1}#vr .bk{right:12px;top:12px}#vr .pv,#vr .nx{top:76px;bottom:auto;right:12px;width:auto;padding:0 14px;min-height:46px;font-size:1rem}#vr .pv{right:auto;left:12px}}
@media(min-width:861px) and (max-height:640px){#vr .cd{padding:20px 26px}#vr h2{font-size:1.55rem}#vr h2 br{display:none}#vr p{margin:6px 0 12px;line-height:1.4}#vr .md.five{grid-template-columns:1fr 1fr;gap:8px}#vr .md.five a{min-height:48px;padding:0 16px}#vr .md.five a:last-child:nth-child(odd){grid-column:1/-1}}`;

const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });

const go = () => import('/js/land3d.js?v=6').then(async m => {
  const v = await m.default(cv, ONE && hero.dataset.one !== 'big'), tags = [...hero.querySelectorAll('[data-id]')]; let W = 1, H = 1, seen = true, raf = 0, x0 = null, last = 0, clock = still ? 20 : 0;
  const size = () => { if (fl) return; const r = cv.getBoundingClientRect(); W = r.width; H = r.height; v.size(W, H, Math.min(devicePixelRatio || 1, 1.5)); };
  let fl = null; // 비행 중: {id, K, p, vel(방향), top0, h0}
  // 이름표는 화면 밖으로 나가거나 서로 겹치지 않게 놓는다
  const put = L => { if (!L) return; const set = []; tags.map(a => [L[a.dataset.id], a]).filter(q => q[0]).sort((a, b) => a[0][1] - b[0][1]).forEach(([q, a]) => { const w = a.vw || (a.vw = a.offsetWidth), x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, q[0])); let y = Math.max(58, q[1]); for (const r of set) if (Math.abs(r[0] - x) < (r[2] + w) / 2 + 8 && Math.abs(r[1] - y) < 54) y = r[1] + 55; set.push([x, y, w]); a.style.setProperty('--x', x.toFixed(1) + 'px'); a.style.setProperty('--y', y.toFixed(1) + 'px'); }); };
  const draw = dt => { if (fl) return flight(dt); put(v.frame(0, 'crew', 5.14, 0, 0, clock)); };
  const loop = now => { raf = 0; const dt = Math.min(fl ? 90 : 34, Math.max(0, now - last)); last = now; if (!still) clock += dt / 1000; draw(dt); if (!document.hidden && (fl ? !fl.rest : !still && seen)) raf = requestAnimationFrame(loop); }, run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  size(); draw(0); hero.classList.add('on'); new ResizeObserver(() => { size(); run(); }).observe(cv); new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if (seen) run(); }).observe(cv); document.addEventListener('visibilitychange', run); run();
  cv.addEventListener('pointerdown', e => { if (!fl) x0 = e.clientX; }); addEventListener('pointermove', e => { if (x0 === null) return; v.turn((x0 - e.clientX) * .0009); x0 = e.clientX; run(); }); ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { x0 = null; }));
  // 화면을 내리면 마을로 다가가고, 두 손가락으로 벌리면 가까이 본다. 일터에는 들어가지 않는다
  addEventListener('scroll', () => { if (fl) return; v.zoomTo(Math.min(.7, scrollY / (H || 600))); run(); }, { passive: true });
  hero.addEventListener('wheel', e => { if (!e.ctrlKey || fl) return; e.preventDefault(); const r = cv.getBoundingClientRect(); v.zoom(-e.deltaY * .008, (e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); run(); }, { passive: false });

  // ── 일터 안 (면접관). 첫 화면이 뜬 뒤 미리 준비해 두어 들어갈 때 멈추지 않는다
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const mist = document.createElement('div'), vr = document.createElement('div'); mist.id = 'vh-mist'; vr.id = 'vr'; vr.inert = true; vr.tabIndex = -1; vr.setAttribute('role', 'dialog'); vr.setAttribute('aria-label', EN ? 'Interview room' : '면접실');
  vr.innerHTML = `<div class="st"><div class="pn img" data-s="-1"></div><div class="pn cur"><canvas role="img" aria-label="${EN ? '3D interviewer waiting for you' : '일터에서 기다리는 3D 면접관'}"></canvas></div><div class="pn img" data-s="1"></div><div class="wall"></div></div><div class="cd"></div>`;
  document.body.append(mist, vr); const st = vr.querySelector('.st'), cur = vr.querySelector('.cur'), side = { '-1': vr.querySelector('[data-s="-1"]'), 1: vr.querySelector('[data-s="1"]') }, wall = vr.querySelector('.wall'), card = vr.querySelector('.cd'); let room = null, ready = null, at = 0, way = '';
  const nth = i => (i + ROOMS.length) % ROOMS.length, pic = i => `/images/biz3d/${ROOMS[i][1]}.webp?v=6`;
  const line = () => at ? way ? 'step' : 'job' : way || 'crew';
  const note = () => { if (fl) history.replaceState({ fly: fl.id, way }, ''); };
  const info = () => {
    const R = ROOMS[at], lang = at ? EN ? 'en' : way : '', list = at ? lang && window.JOBQ ? JOBQ.steps[EN ? 'en' : 'ko'].map((s, i) => [s[0], EN ? `/job-interview-en?job=${R[2]}&step=${i + 1}` : `/job-interview?job=${R[2]}&lang=${lang}&step=${i + 1}`]) : null : EN || way === 'away' ? MODES : way === 'home' ? HOME : null, go = list || (at ? [['한국어 면접', 'ko'], ['영어 면접', 'en']] : [['국내 항공사', 'home'], ['외국 항공사', 'away']]);
    card.innerHTML = `<b>${R[0]}</b><h2>${EN ? 'Your interviewer <br>is ready for you' : '면접관이 <br>기다리고 있습니다'}</h2><p>${SAY[line()][1]}</p>${EN && !at ? '<p class="ds"><span>From the first hello to the final interview. </span>Made by a former Emirates cabin crew member with 13 years of coaching.</p>' : ''}<div class="md${list ? ' five' : ''}">${go.map(q => `<a href="${q[1][0] === '/' ? q[1] : '#'}"${q[1][0] === '/' ? '' : ` data-w="${q[1]}" role="button"`}>${q[0]}</a>`).join('')}</div>${way ? `<button type="button" class="re">← ${at ? '언어' : '항공사'} 다시 고르기</button>` : ''}`; card.classList.toggle('li', !!list);
    card.querySelectorAll('[data-w]').forEach(a => { a.onclick = e => { e.preventDefault(); way = a.dataset.w; note(); info(); speak(); card.querySelector('.md a').focus({ preventScroll: true }); }; }); const re = card.querySelector('.re'); if (re) re.onclick = () => { way = ''; note(); info(); speak(); };
    { side[-1].style.backgroundImage = `url(${pic(nth(at - 1))})`; side[1].style.backgroundImage = `url(${pic(nth(at + 1))})`; }
  };
  // 면접관이 직접 말을 건다. 소리를 낼 수 없으면 입모양과 글로만 말한다
  let turn = 0; const hush = () => { turn++; if (window.VoicePlay) VoicePlay.stop(); if (room) { room.c.level = null; room.c.say(0); room.c.set(0); } };
  const speak = () => {
    if (!room) return; hush(); const id = turn, q = SAY[line()], end = () => { if (id === turn) { room.c.level = null; room.c.set(0); } }; room.c.set(1);
    VoicePlay.play('/audio/village/' + q[0] + '.mp3', lv => { if (id === turn) room.c.level = () => { const s = lv(); return s < .02 ? 0 : Math.min(1, s * 5.5); }; }).then(end, () => { if (id !== turn) return; const sec = q[1].length * (EN ? .07 : .12); room.c.say(sec); setTimeout(end, sec * 1000); });
  };
  const prepare = () => ready || (ready = Promise.all([window.BizCast ? 0 : script('/js/biz-cast.js?v=24'), window.VoicePlay ? 0 : script('/js/voice-play.js?v=3'), window.JOBQ ? 0 : script('/js/job-q.js?v=1')]).then(() => {
    room = new BizCast(cur.firstChild, { cast: 'crew', bg: ROOMS[at][1], scroll: 'live', layout: (W, H) => { const n = W < 760; return { bg: [.5, .5], c: [n ? .5 : .66, n ? Math.min(H * .8, W * 1.25) : Math.min(H * .84, W * .7)], s: null }; } });
    room.s.show = room.s.showT = 0; room.playing = false; return room.ready.then(() => { room.draw(); info(); });
  }));
  const idle = window.requestIdleCallback || (f => setTimeout(f, 300)); let warm = null; const heat = () => warm || (warm = v.warm().catch(() => { })); setTimeout(() => idle(() => heat().then(() => prepare()).catch(e => console.warn('[room]', e && e.message)).then(() => (ONE ? ['crew'] : v.rooms).reduce((p, id) => p.then(() => new Promise(r => setTimeout(() => idle(r), 900))).then(() => fl ? 0 : v.inside(id)), Promise.resolve())).catch(() => { })), innerWidth >= 760 ? 150 : 900);

  // ── 비행: 첫 화면의 그 구도에서 시작해 화면 전체로 넓어지며 그대로 나아간다
  const A = .16, Z = .24, AREA = 1 - A / 2 - Z / 2, speed = x => Math.max(.012, Math.min(ss(0, A, x), 1 - ss(1 - Z, 1, x)));
  const frame = () => {
    const { id, K, p, top, h } = fl, full = innerHeight, e = ss(0, .9, p);
    v.view(innerWidth, full, top * (1 - e), h + (full - h) * e); const c = ss(0, .28, p); cv.style.clipPath = c < 1 ? `inset(${Math.max(0, top) * (1 - c)}px 0 ${Math.max(0, full - top - h) * (1 - c)}px 0)` : '';
    const r = ss(K.rs + .16, K.rs + .58, p); if (r < 1) v.frame(Math.min(p, K.rs + .3), id, K.rs, 0, 0, clock);
    const g = Math.max(1 - ss(.04, .42, Math.abs(p - K.door)), ss(K.rs - .16, K.rs + .12, p)); mist.style.opacity = g; mist.style.visibility = g > .004 ? 'visible' : 'hidden';
    vr.style.opacity = r; vr.style.visibility = r > .004 ? 'visible' : 'hidden'; if (room) { const on = p > K.rs - .1; if (on !== room.playing) { room.playing = on; if (on) room.go(); } }
    if (!fl.said && p > K.rs + .36) { fl.said = true; speak(); } // 면접관이 보이면 바로 인사한다
  };
  const flight = dt => {
    const f = fl; if (!f.go) { frame(); return; } dt = Math.min(dt, 50);
    f.x = Math.min(1, f.x + dt / f.K.ms); f.p = Math.min(f.K.end, f.p + speed(f.x) * dt / f.K.ms / AREA * f.K.end); if (f.x >= 1) f.p = f.K.end;
    frame(); if (f.p >= f.K.end) { f.rest = true; { vr.inert = false; vr.classList.add('on'); vr.focus({ preventScroll: true }); } }
  };
  const reset = () => { fl = null; document.body.classList.remove('fly'); cv.style.clipPath = ''; mist.style.visibility = vr.style.visibility = 'hidden'; vr.inert = true; vr.classList.remove('on'); if (room) room.playing = false; size(); run(); };
  const fly = a => {
    if (fl) return; const r = cv.getBoundingClientRect(), id = a.dataset.id, n = id === 'crew' ? 0 : ROOMS.findIndex(q => 'job' + q[2] === id); fl = { id, K: n ? OTHER : CREW, p: 0, x: 0, top: r.top, h: r.height, ok: false }; x0 = null; way = '';
    if (window.VoicePlay) VoicePlay.unlock(); const moved = at !== n; at = n; const f = fl, half = innerWidth >= 760 ? 900 : 1400;
    a.classList.add('go'); history.pushState({ fly: id }, '');
    // 들어가는 도중에 멈칫하지 않게, 필요한 준비를 먼저 끝내고 한 번에 나아간다
    Promise.all([Promise.race([heat().then(() => n ? v.inside(id, true) : 0), new Promise(r => setTimeout(r, half * 2))]), prepare().then(() => { info(); VoicePlay.load('/audio/village/' + SAY[line()][0] + '.mp3').catch(() => { }); return moved ? room.bg(ROOMS[at][1]) : 0; })])
      .then(() => { if (fl !== f) return; f.ok = true; last = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => { f.go = true; })); }, e => { console.warn('[fly]', e && e.message); location.href = a.href; }).then(() => a.classList.remove('go'));
    v.size(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 1)); document.body.classList.add('fly'); frame(); run();
  };
  // 뒤로 가면 걸어 나오지 않고 바로 첫 화면
  const back = () => { if (!fl) return; hush(); reset(); };
  const reopen = (id, w) => {
    const n = id === 'crew' ? 0 : ROOMS.findIndex(q => 'job' + q[2] === id); if (n < 0) return uncover(); const r = cv.getBoundingClientRect(); way = w || ''; at = n;
    prepare().then(() => room.bg(ROOMS[at][1])).then(() => { const K = n ? OTHER : CREW; fl = { id, K, p: K.end, x: 1, top: r.top, h: r.height, ok: true, rest: true, said: true }; info(); v.size(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 1.25)); document.body.classList.add('fly'); frame(); vr.inert = false; vr.classList.add('on'); uncover(); }).catch(uncover);
  };
  addEventListener('pagehide', () => hush());
  addEventListener('popstate', back); addEventListener('keydown', e => { if (e.key === 'Escape' && fl && fl.rest) history.back(); });
  addEventListener('pageshow', e => { if (e.persisted && fl && !fl.rest) reset(); }); addEventListener('resize', () => { if (fl) { v.size(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 1.25)); if (fl.rest) frame(); } });
  if (RESUME) reopen(RESUME, history.state && history.state.way);
  // 이름표를 눌렀을 때만 들어간다. 끌다가 놓은 것은 누른 것으로 치지 않는다
  let dx = 0, dy = 0; hero.addEventListener('pointerdown', e => { dx = e.clientX; dy = e.clientY; }, true);
  tags.forEach(a => { a.draggable = false; a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; if (e.detail && Math.hypot(e.clientX - dx, e.clientY - dy) > 8) { e.preventDefault(); return; } e.preventDefault(); fly(a); }); });

  // ── 끌면 옆방이 보인다: 두 방이 기둥을 사이에 두고 이어져 돌아간다
  let off = 0, to = 0, grab = null, turning = 0, busy = false;
  const pose = () => {
    const w = st.clientWidth, d = off < 0 ? 1 : -1, s = side[d], o = side[-d], a = 32; o.style.visibility = 'hidden'; if (Math.abs(off) < .0005) { cur.style.transform = ''; s.style.visibility = wall.style.visibility = 'hidden'; return; }
    cur.style.transformOrigin = d > 0 ? '100% 50%' : '0 50%'; s.style.transformOrigin = d > 0 ? '0 50%' : '100% 50%'; cur.style.transform = `translateX(${off * w}px) rotateY(${off * -a}deg)`; s.style.transform = `translateX(${(off + d) * w}px) rotateY(${(off + d) * -a}deg)`; s.style.visibility = wall.style.visibility = 'visible'; s.style.opacity = 1; wall.style.transform = `translateX(${(d > 0 ? off + 1 : off) * w}px)`;
  };
  const arrive = d => {
    busy = true; hush(); way = ''; at = nth(at + d); const s = side[d]; room.c.show = room.c.showT = 0; room.bg(ROOMS[at][1]).then(() => new Promise(r => setTimeout(r, 430))).then(() => { off = to = 0; cur.style.transform = ''; wall.style.visibility = 'hidden'; room.c.showT = 1; s.style.transition = 'opacity .35s'; s.style.opacity = 0; setTimeout(() => { s.style.transition = ''; s.style.visibility = 'hidden'; info(); busy = false; speak(); }, 360); });
  };
  const spin = now => { turning = 0; const dt = Math.min(34, now - spin.t || 16); spin.t = now; off += (to - off) * (1 - Math.exp(-dt / 130)); if (!grab && Math.abs(to - off) < .002) { off = to; pose(); if (to) arrive(-to); return; } pose(); turning = requestAnimationFrame(spin); }, wake = () => { if (!turning) { spin.t = performance.now(); turning = requestAnimationFrame(spin); } };
  {
    st.addEventListener('pointerdown', e => { if (ONE || busy || Math.abs(to) === 1) return; grab = { x: e.clientX, l: e.clientX, v: 0, o: off }; st.setPointerCapture(e.pointerId); st.classList.add('drag'); });
    st.addEventListener('pointermove', e => { if (!grab) return; grab.v = grab.v * .7 + (e.clientX - grab.l) * .3; grab.l = e.clientX; grab.t = performance.now(); to = Math.max(-.96, Math.min(.96, grab.o + (e.clientX - grab.x) / st.clientWidth * 1.15)); wake(); });
    ['pointerup', 'pointercancel'].forEach(n => st.addEventListener(n, () => { if (!grab) return; const fast = performance.now() - (grab.t || 0) < 90 && grab.v * to > 0, q = to + (fast ? grab.v * .02 : 0); grab = null; st.classList.remove('drag'); to = q < -.22 ? -1 : q > .22 ? 1 : 0; wake(); }));
  }
  window.__v = { get p() { return fl && fl.p; }, get at() { return at; }, get off() { return off; } };
  if (window.__tap && !fl) fly(window.__tap); // 준비되기 전에 누른 것도 그대로 들어간다
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); seen = false; if (fl) reset(); hero.classList.remove('on'); });
}).catch(e => { uncover(); console.warn('[3d]', e && e.message); window.__v = window.__v || {}; if (window.__tap) location.href = window.__tap.href; });
const all = $('#all'), more = $('#vh-more'); if (all && more) { more.onclick = () => all.showModal(); all.onclick = e => { if (e.target === all) all.close(); }; }
requestAnimationFrame(() => setTimeout(go, 0)); // 아래쪽 사진을 기다리지 않고 바로 시작
