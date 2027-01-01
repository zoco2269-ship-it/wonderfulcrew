// 롤플레이·파이널: 고른 면접관을 3D 인물로 보여 주고 목소리에 맞춰 입을 움직인다 (기존 연습 스크립트는 그대로 두고 화면만 얹음)
(function () {
  var now = document.querySelector('.modes [aria-current]'); if (now) now.parentNode.scrollLeft = now.offsetLeft - (innerWidth - now.offsetWidth) / 2;
  // 비디오면접·디스커션 첫 화면: 정면을 보는 면접관이 가만히 서 있다
  var top = document.querySelector('.hero[data-cast]');
  if (top && window.BizCast) {
    var tc = document.createElement('canvas'), two = top.dataset.cast === 'two'; tc.className = 'stage-cv'; tc.setAttribute('aria-hidden', 'true'); top.prepend(tc);
    var tk = window.__cast = new BizCast(tc, { cast: 'duo', w: !two, bg: top.dataset.bg, lost: function () { tc.remove(); }, layout: function (W, H) { var n = W < 760, h = n ? Math.min(H * .98, W * (two ? .82 : 1.2)) : H * .96; return { bg: [n ? .3 : .5, .5], c: [two ? n ? .29 : .66 : n ? .5 : .76, h], s: two ? [n ? .72 : .87, h] : null }; } });
    if (!two) tk.s.show = tk.s.showT = 0; tk.ready.catch(function () { tc.remove(); });
  }
  var $ = function (i) { return document.getElementById(i); }, setup = $('setup'), room = $('interview') || $('debate'); if (!setup || !room || !window.BizCast) return;
  // 디스커션·디베이트의 상대는 동료 지원자: 왼쪽 칸에서 내 쪽을 보고 말한다
  var card = $('interviewer-card') || $('card-b') || $('card-ai') || $('panel-b'), peer = card.id !== 'interviewer-card', group = card.id === 'card-b' || card.id === 'panel-b', guest = card.dataset.cast === 'guest', solo = !peer && !document.querySelector('.avatar-opt'), disp = card.querySelector('.avatar-display'), hero = document.createElement('section'), cv = document.createElement('canvas');
  hero.className = 'stage-hero' + (group ? ' trio' : ''); cv.className = 'stage-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', document.documentElement.lang === 'en' ? group ? 'Three 3D fellow candidates' : peer ? '3D fellow candidate' : guest ? '3D customer talking to you' : '3D interviewer facing you' : group ? '3D 동료 지원자 세 명' : peer ? '3D 동료 지원자' : guest ? '말을 거는 3D 손님' : '정면을 보는 3D 면접관');
  setup.before(hero); hero.append(cv, setup);
  function woman() { var s = document.querySelector('.avatar-opt.sel'); return solo || !!s && /woman/.test(s.dataset.img); }
  var place = $('s-setting'), ROOM = { flight: 'bg-airline', hotel: 'bg-hotel', restaurant: 'cafe', cafe: 'cafe', cruise: 'bg-cruise' };
  function scene() { return place ? ROOM[place.value] || 'bg-hospital' : guest ? /mode=hotel/.test(location.search) ? 'bg-hotel' : 'bg-airline' : 'bg-openday'; }

  // 지금 나오는 소리를 따로 풀어 크기만 읽는다. 재생 길은 건드리지 않는다
  var cur = null, env = null;
  function decode(a) {
    env = null; var m = /base64,(.+)$/.exec(a.src || ''), O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!m || !O) return;
    try {
      var b = atob(m[1]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      new O(1, 1, 44100).decodeAudioData(u.buffer, function (d) {
        if (cur === a) env = measure(d.getChannelData(0), d.sampleRate);
      }, function () { });
    } catch (e) { }
  }
  function level() { return env[Math.round((cur.currentTime === undefined ? cur.context.currentTime - t0 : cur.currentTime) * 50)] || 0; }
  var t0 = 0; function measure(x, rate) { var n = Math.round(rate / 50), e = [], top = .01; for (var i = 0; i < x.length; i += n) { var s = 0, c = 0; for (var j = i; j < i + n && j < x.length; j += 3) { s += x[j] * x[j]; c++; } s = Math.sqrt(s / c); e.push(s); top = Math.max(top, s); } return e.map(function (v) { return Math.min(1, Math.max(0, v / top - .06) * 1.7); }); }
  // 손님 표정: 처음에는 불만, 고맙다거나 괜찮다는 말을 하면 풀린 표정
  var words = guest && $('feedback'), said = ''; function mood() { var x = words.textContent; if (x === said) return; said = x; if (/^(피드백|Feedback)/.test(x.trim())) return cast.c.set(1); if (!/:/.test(x)) return; cast.c.set(/감사|고마|괜찮아요|괜찮습니다|다행|좋아요|thank|appreciate|lovely|perfect|that helps|sounds good|that would be great/i.test(x) && !/안 괜찮|no thank/i.test(x) ? 1 : 0); }
  var wait = 0; function listen(dt) { if (guest) mood();
    var w = window._discSource, a = window._gcTtsAudio || w; if (a !== cur) { cur = a; env = null; if (a && a === w) { t0 = a.context.currentTime; if (a.buffer) env = measure(a.buffer.getChannelData(0), a.buffer.sampleRate); } else if (a) decode(a); }
    var on = a && (a === w || !a.paused && !a.ended && a.currentTime > 0), syn = !on && window.speechSynthesis && speechSynthesis.speaking && room.classList.contains('active');
    var me = cast.c; if (group) { me = [cast.c, cast.s, cast.d][window._speaker || 0]; [cast.c, cast.s, cast.d].forEach(function (o) { if (o !== me) { o.level = null; o.left = 0; } }); var say = card.classList.contains('speaking') ? window._speaker || 0 : -1; if (say !== lit) { lit = say; for (var i = 0; i < 3; i++) tags.children[i].classList.toggle('on', i === say); } }
    me.level = on && env ? level : null; if (on && !env || syn) me.left = Math.max(me.left, .3); else if (!on) me.left = 0;
    // 목소리를 기다리는 동안에도 굳어 있지 않게: 숨을 고르며 고개와 눈썹이 움직인다
    if (!on && !syn && card.classList.contains('speaking') && (wait -= dt) <= 0) { wait = 1 + Math.random() * .8; me.beat = 1.5; me.nt = 4 + Math.random() * 4; me.at = (Math.random() - .5) * .03; me.ft[2] = 4 + Math.random() * 3; me.br = .6; }
  }
  // 지원자 세 명: 이름표를 사람마다 하나씩, 말하는 사람은 민트로
  var lit = -1, tags = null; if (group) { card.classList.add('group'); room.querySelector('.video-area').classList.add('with-group'); tags = document.createElement('div'); tags.className = 'group-names'; ['B', 'C', 'D'].forEach(function (n) { var s = document.createElement('span'), t = card.querySelector('.card-label .name').textContent.replace(/\s*B$/, ''); s.textContent = t + ' ' + n; tags.append(s); }); card.append(tags); }
  function lost() { document.body.classList.add('stage-flat'); }
  var cast = window.__cast = new BizCast(cv, {
    cast: group ? 'group' : peer ? 'peer' : guest ? 'guest' : 'duo', w: woman(), bg: scene(), tick: listen, lost: lost,
    layout: function (W, H) { var on = room.classList.contains('active'), n = W < 760; if (group) { var k = on ? H < W * .3 ? [H * 1.4, H * .05] : [Math.min(H * .97, W * .43)] : [Math.min(H * .9, n ? W * .46 : W * .32)], x = on || n ? [.83, .5, .17] : [.4, .24, .08]; return { bg: [on ? .5 : n ? .3 : .5, .5], c: [x[0], k[0] * .9].concat(k[1] === undefined ? [] : k[1] + k[0] * .04), s: [x[1]].concat(k), d: [x[2]].concat(k) }; } if (on && H < W * (peer ? .62 : .45)) return { bg: [.5, .5], c: [peer ? (H < W * .45 ? .24 : .5) : .64, H * 1.4, H * .05], s: null }; return on ? { bg: [.5, .5], c: [.5, Math.min(H * .97, W * 1.95)], s: null } : { bg: [n ? .3 : .5, .5], c: [n ? .5 : peer ? .28 : .72, n ? H * .98 : Math.min(H * .92, W * .7)], s: null }; }
  });
  if (!group) cast.s.show = cast.s.showT = 0; cast.ready.catch(lost);
  cast.playing = true; if (peer) cv.style.transform = 'scaleX(-1)'; // 말하는 입과 표정은 이 화면의 내용이라 컴퓨터의 '움직임 줄이기'와 상관없이 보여 준다
  function look() { if (!peer) cast.who(woman()); }
  document.querySelectorAll('.avatar-opt').forEach(function (o) { o.tabIndex = 0; o.setAttribute('role', 'button'); o.addEventListener('click', look); o.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.click(); } }); });
  if (place) place.addEventListener('change', function () { cast.bg(scene()); });
  function move() { var on = room.classList.contains('active'); document.body.classList.toggle('stage-on', on); hero.hidden = on; if (cast.solid) cast.solid(); (on ? disp : hero).prepend(cv); if (cast.go) cast.go(); }
  new MutationObserver(move).observe(room, { attributes: true, attributeFilter: ['class'] }); if (room.classList.contains('active')) move();
})();
