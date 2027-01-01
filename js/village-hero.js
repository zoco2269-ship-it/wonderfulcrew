// 홈 첫 화면: 살아 있는 3D 직업 마을. 직업을 누르면 그 일터 안으로 들어간다
const hero = document.getElementById('vhero'), cv = document.getElementById('vh-cv'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const go = () => import('/js/village3d.js?v=7').then(m => {
  const v = m.default(cv), t0 = performance.now(), tags = [...hero.querySelectorAll('[data-id]')]; let W = 1, H = 1, seen = true, raf = 0, x0 = null;
  const size = () => { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; v.size(W, H, Math.min(devicePixelRatio || 1, 1.25)); };
  const draw = () => { const L = v.frame(0, 'crew', 5.14, 0, 0, still ? 20 : (performance.now() - t0) / 1000); if (L) tags.forEach(a => { a.style.setProperty('--x', L[a.dataset.id][0].toFixed(1) + 'px'); a.style.setProperty('--y', L[a.dataset.id][1].toFixed(1) + 'px'); }); };
  const loop = () => { raf = 0; draw(); if (!still && seen && !document.hidden) raf = requestAnimationFrame(loop); }, run = () => { if (!raf) raf = requestAnimationFrame(loop); };
  size(); draw(); hero.classList.add('on'); new ResizeObserver(() => { size(); run(); }).observe(cv); new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if (seen) run(); }).observe(cv); document.addEventListener('visibilitychange', run); run();
  cv.addEventListener('pointerdown', e => { x0 = e.clientX; }); addEventListener('pointermove', e => { if (x0 === null) return; v.turn((x0 - e.clientX) * .0009); x0 = e.clientX; run(); }); ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { x0 = null; }));
  // 화면을 내리면 마을로 다가가고, 두 손가락으로 벌리면 가까이 본다
  const near = () => { v.zoomTo(Math.min(.7, scrollY / (H || 600))); run(); }; addEventListener('scroll', near, { passive: true });
  hero.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); const r = cv.getBoundingClientRect(); v.zoom(-e.deltaY * .008, (e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); run(); }, { passive: false });
  // 누르는 순간 건물 쪽으로 다가가며 바로 넘어간다
  tags.forEach(a => a.addEventListener('click', e => { if (still || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); const c = cv.getBoundingClientRect(), r = a.getBoundingClientRect(), x = (r.left + r.width / 2 - c.left) / c.width * 2 - 1, y = 1 - (r.bottom - c.top) / c.height * 2; let n = 0; const f = () => { v.zoom(.09, x, y); run(); if (n++ < 14) requestAnimationFrame(f); }; f(); setTimeout(() => { location.href = a.href; }, 260); }));
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); seen = false; hero.classList.remove('on'); });
}).catch(e => console.warn('[3d]', e && e.message));
const all = document.getElementById('all'), more = document.getElementById('vh-more'); if (all && more) { more.onclick = () => all.showModal(); all.onclick = e => { if (e.target === all) all.close(); }; }
if (document.readyState === 'complete') setTimeout(go, 100); else addEventListener('load', () => setTimeout(go, 100));
