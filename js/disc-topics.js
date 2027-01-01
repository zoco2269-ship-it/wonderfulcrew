// 이번 주 새 디스커션 주제를 목록 맨 위에 보여 준다. 못 받으면 원래 주제만 그대로 쓴다
(function () {
  var s = document.currentScript, set = s.dataset.set, EN = document.documentElement.lang === 'en';
  fetch('/api/discussion-topics').then(function (r) { return r.json(); }).then(function (d) {
    var list = (d && d[set]) || []; if (!list.length) return;
    if (set === 'ko') { for (var i = list.length - 1; i >= 0; i--) if (TOPICS_FREE.indexOf(list[i]) < 0) TOPICS_FREE.push(list[i]); return; }
    var grid = document.getElementById('topic-grid'), at = grid.firstChild;
    list.forEach(function (t) {
      var n = TOPICS.push({ title: EN ? t.title : t.title_ko, desc: EN ? t.desc : t.desc_ko, scenario: t.scenario, opener: t.opener }) - 1, c = document.createElement('div'), b = document.createElement('b'), h = document.createElement('h3'), p = document.createElement('p');
      c.className = 'topic-card'; b.textContent = EN ? 'New this week' : '이번 주 새 주제'; b.style.cssText = 'display:inline-block;background:#1FBBB8;color:#0C2F30;border-radius:8px;padding:2px 10px;font-size:.9rem;margin-bottom:6px'; h.textContent = TOPICS[n].title; p.textContent = TOPICS[n].desc; c.append(b, h, p);
      c.onclick = function () { document.querySelectorAll('.topic-card').forEach(function (x) { x.classList.remove('sel'); }); c.classList.add('sel'); selectedTopic = n; };
      grid.insertBefore(c, at);
    });
  }).catch(function () { });
})();
