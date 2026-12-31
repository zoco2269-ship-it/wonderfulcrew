// 홈 첫 화면: 살아 있는 3D 직업 마을. 직업을 누르면 그 일터 안으로 들어간다
const hero = document.getElementById('vhero'), cv = document.getElementById('vh-cv'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const go = () => import('/js/village3d.js?v=2').then(m => {
  const v = m.default(cv), t0 = performance.now(), tags = [...hero.querySelectorAll('[data-id]')]; let W = 1, H = 1, seen = true, raf = 0, x0 = null;
  const size = () => { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; v.size(W, H, Math.min(devicePixelRatio || 1, 1.25)); };
  const draw = () => { const L = v.frame(0, 'crew', 5.14, 0, 0, still ? 20 : (performance.now() - t0) / 1000); if (L) tags.forEach(a => { a.style.setProperty('--x', L[a.dataset.id][0].toFixed(1) + 'px'); a.style.setProperty('--y', L[a.dataset.id][1].toFixed(1) + 'px'); }); };
  const loop = () => { raf = 0; draw(); if (!still && seen && !document.hidden) raf = requestAnimationFrame(loop); }, run = () => { if (!raf) raf = requestAnimationFrame(loop); };
  size(); draw(); hero.classList.add('on'); new ResizeObserver(() => { size(); run(); }).observe(cv); new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if (seen) run(); }).observe(cv); document.addEventListener('visibilitychange', run); run();
  cv.addEventListener('pointerdown', e => { x0 = e.clientX; }); addEventListener('pointermove', e => { if (x0 === null) return; v.turn((x0 - e.clientX) * .0009); x0 = e.clientX; run(); }); ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { x0 = null; }));
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); seen = false; hero.classList.remove('on'); });
}).catch(e => console.warn('[3d]', e && e.message));
if (document.readyState === 'complete') setTimeout(go, 100); else addEventListener('load', () => setTimeout(go, 100));
