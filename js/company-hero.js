// 기업·취업 교육 페이지 첫 화면: 두 사람이 번갈아 말하는 장면 (연기는 biz-cast.js)
(function () {
  var hero = document.getElementById('hero'), cv = document.getElementById('stage'); if (!hero || !cv) return;
  var bubC = document.getElementById('sayC'), bubS = document.getElementById('sayS'), pause = document.getElementById('pause'), meter = document.getElementById('meter');
  // [시작초, 고객 표정(0 화남/1 만족), 직원(0 듣기/1 말하기), 고객 말, 직원 말, 분노 지수, 말하는 시간]
  var X = window.HERO_OPT || {}, S = X.S || [
    [0, 0, 0, '주문한 지 25분이나 지났는데 음식이 다 식어서 나왔어요!', '', 80, 3.7],
    [4.8, 0, 1, '', '정말 죄송합니다. 바로 새로 준비하겠습니다.', 80, 2.9],
    [8.7, 0, 0, '또 기다리라고요? 오늘 어머니 생신인데 다 망쳤어요!', '', 90, 3.6],
    [13.4, 0, 1, '', '어머님 생신이셨군요. 따뜻한 국부터 먼저 올리고, 7분 안에 제가 직접 가져오겠습니다.', 58, 5],
    [19.6, 1, 0, '그럼 국부터 주세요. 어머니가 시장하세요.', '', 34, 2.9]], LOOP = X.loop || 24.4, cur = -1, cast;
  // 폰: 가장 긴 말풍선도 단추 아래에 들어가도록 사람 크기와 화면 높이를 맞춘다
  var people = 0;
  function fit() {
    hero.style.minHeight = bubC.style.bottom = bubS.style.bottom = ''; people = 0; var W = hero.clientWidth; if (W >= 860) return;
    var go = hero.querySelector('.go').getBoundingClientRect().bottom - hero.getBoundingClientRect().top, tall = 0;
    S.forEach(function (s) { var b = s[3] ? bubC : bubS, t = b.lastElementChild, was = t.textContent; t.textContent = s[3] || s[4]; tall = Math.max(tall, b.offsetHeight); t.textContent = was; });
    var used = go + 14 + tall + 14; people = Math.max(Math.min(W * .62, 235), Math.min(hero.clientHeight - used, W * .72));
    hero.style.minHeight = Math.ceil(used + people) + 'px'; bubC.style.bottom = bubS.style.bottom = Math.round(people + 12) + 'px';
  }
  fit(); addEventListener('resize', fit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  function scene(i) {
    if (i === cur) return; cur = i; var s = S[i];
    [[bubC, s[3]], [bubS, s[4]]].forEach(function (b) { if (b[1]) b[0].lastElementChild.textContent = b[1]; b[0].classList.toggle('on', !!b[1]); });
    meter.style.setProperty('--v', s[5] / 100); meter.querySelector('b').textContent = s[5];
    cast.c.set(s[1]); cast.s.set(s[2]); cast[s[3] ? 'c' : 's'].say(s[6]); cast[s[3] ? 's' : 'c'].say(0); if (X.photo) hero.querySelector('.cand').classList.toggle('talk', !!s[4]);
  }
  function fallback() { hero.classList.remove('ready'); hero.classList.add('nogl'); scene(1); if (pause) pause.hidden = true; }
  cast = new BizCast(cv, {
    cast: X.cast, w: X.w, bg: X.bg || 'cafe', lost: fallback,
    layout: function (W, H) {
      var n = W < 860, h = n ? people || Math.min(H * .47, W * .72) : Math.min(H * .76, W * .44);
      return { bg: [n ? X.bx || .3 : .5, .5], c: [n ? .24 : X.photo ? .55 : .53, h], s: X.photo ? null : [n ? .75 : .835, X.cast === "job" ? h * .9 : h] };
    },
    tick: function (dt, t) { t %= LOOP; var i = 0; for (var n = 0; n < S.length; n++) if (t >= S[n][0]) i = n; scene(i); }
  });
  cast.ready.then(function () {
    if (!cast.playing) { scene(3); cast.draw(); }
    hero.classList.add('ready'); pause.hidden = !cast.playing;
    pause.addEventListener('click', function () { cast.playing = !cast.playing; pause.textContent = cast.playing ? '멈춤' : '재생'; cast.go(); });
  }).catch(fallback);
})();
