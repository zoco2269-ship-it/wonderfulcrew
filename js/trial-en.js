// 영문 승무원 면접(smalltalk-en) 무료 5회. 대화를 시작할 때 1회씩 줄고, 계정에 저장해 다른 기기에서도 이어진다.
(function () {
  var MAX = 5, KEY = 'wc_smalltalk_en_used', uid = '', start0 = window.startSmalltalk;
  function local() { try { var d = JSON.parse(localStorage.getItem(KEY) || '{}'); return d.id === uid ? d.n || 0 : 0; } catch (e) { return 0; } }
  function save(n) { try { localStorage.setItem(KEY, JSON.stringify({ id: uid, n: n })); } catch (e) { } }
  function free() { return (typeof isAdmin === 'function' && isAdmin()) || localStorage.getItem('wc_paid') === 'true' || (typeof isSubscribed === 'function' && isSubscribed()); }
  try { uid = JSON.parse(localStorage.getItem('wc_user') || '{}').id || ''; } catch (e) { }
  function push(n) { var sb = typeof getSupabase === 'function' && getSupabase(); if (sb) sb.auth.updateUser({ data: { smalltalk_en_used: n } }).catch(function () { }); }

  var note = document.createElement('p'); note.style.cssText = 'margin-top:14px;font-weight:700'; note.id = 'trial-left';
  var go = document.querySelector('#setup .go'); if (go) go.after(note);
  function show() { var left = Math.max(0, MAX - local()); note.textContent = free() ? '' : left ? left + ' of ' + MAX + ' free conversations left' : 'You have used your ' + MAX + ' free conversations.'; }

  var dlg = document.createElement('dialog'); dlg.setAttribute('aria-labelledby', 'trial-h');
  dlg.style.cssText = 'margin:auto;border:0;border-radius:26px;padding:34px 30px;width:min(460px,calc(100% - 32px));color:#0C2F30;background:#fff;box-shadow:0 24px 70px rgba(8,50,52,.35)';
  dlg.innerHTML = '<h2 id="trial-h" style="font-size:1.7rem;line-height:1.25;font-weight:800;letter-spacing:-.02em">Keep talking with the recruiter</h2><p style="margin:12px 0 22px;font-size:1.08rem;line-height:1.55">You have used your ' + MAX + ' free conversations. Choose a plan to practise as often as you like.</p><div style="display:flex;flex-wrap:wrap;gap:10px"><a class="btn" href="/plans-en" style="text-decoration:none">See plans</a><button class="btn w" type="button">Not now</button></div>';
  document.body.appendChild(dlg); dlg.querySelector('button').onclick = function () { dlg.close(); };

  window.startSmalltalk = function () {
    if (!free()) { var n = local(); if (n >= MAX) { dlg.showModal(); return; } save(n + 1); push(n + 1); show(); }
    return start0.apply(this, arguments);
  };
  show();
  // 계정에 저장된 횟수와 맞춘다 (둘 중 큰 쪽)
  (async function () {
    for (var i = 0, sb; i < 60 && !(sb = typeof getSupabase === 'function' && getSupabase()); i++) await new Promise(function (r) { setTimeout(r, 100); });
    if (!sb) return; try {
      var u = (await sb.auth.getUser()).data.user; if (!u) return; if (u.id !== uid) uid = u.id;
      var s = (u.user_metadata || {}).smalltalk_en_used || 0, l = local(); if (s > l) save(s); else if (l > s) push(l);
    } catch (e) { } show(); setTimeout(show, 3000);
  })();
})();
