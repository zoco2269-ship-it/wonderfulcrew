// CV Drop 스몰톡 3D 면접관: 목소리에 맞춰 입을 움직이고, 말이 끝나면 자동으로 듣는다 (기존 스몰톡 스크립트 위에 얹음)
(function () {
  var $ = function (i) { return document.getElementById(i); }, scene = $('scene'), room = $('room'), cap = $('cap').lastElementChild, seq = 0, EN = document.documentElement.lang === 'en';
  function nogl() { scene.classList.add('nogl'); }
  var cast = window.__cast = new BizCast($('cv3'), {
    cast: 'crew', bg: 'bg-openday', lost: nogl,
    layout: function (W, H) { var on = room.classList.contains('on'), n = W < 700; return on ? { bg: [.5, .5], c: [.5, Math.min(H * .96, W * 1.3)], s: null } : { bg: [n ? .2 : .5, .5], c: [n ? .5 : .68, n ? Math.min(H * .9, W * 1.45) : Math.min(H * .86, W * .8)], s: null }; }
  });
  cast.s.show = cast.s.showT = 0; cast.ready.catch(nogl);
  function pose(p) { cast.c.set(p); if (!cast.playing && cast.draw) cast.draw(); }
  function unlock() { VoicePlay.unlock(); }
  window.gcStop = function () { seq++; think(false); VoicePlay.stop(); cast.c.level = null; cast.c.say(0); pose(0); };
  // 목소리는 안내 녹음과 같은 사람(Sulafat 기본 목소리) 하나만 쓴다. 가장 빨리 나오고, 하루 한도 때문에 중간에 바뀌지도 않는다
  var musing = 0;
  // 대답을 준비하는 동안 굳어 있지 않고, 들은 말에 고개를 끄덕인다
  function think(on) { clearInterval(musing); musing = 0; if (!on) return; var nod = function () { var c = cast.c; c.beat = 1.2; c.nt = 5 + Math.random() * 3; c.br = .6; }; nod(); musing = setInterval(nod, 1300); }
  // 기존 gcSpeak 과 같은 약속: 다 말하면 onEnd 를 부른다. 새 말이 끼어들면 부르지 않는다
  window.gcSpeak = async function (text, lang, gender, onEnd) {
    window.gcStop(); var id = seq, sec = Math.max(1.5, text.split(/\s+/).length * .38); think(true); // 글은 목소리가 시작될 때 같이 보여 준다
    function done() { if (id !== seq) return; cast.c.level = null; pose(0); if (onEnd) onEnd(); }
    function show() { think(false); cap.textContent = text; }
    try {
      var saved = window._gcSaved ? await window._gcSaved(text, lang || 'en-GB', 'female') : ''; if (id !== seq) return;
      var d = { audioContent: saved };
      if (!saved) { var r = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: text, lang: lang || 'en-GB', gender: 'female', style: 'Sulafat' }), signal: AbortSignal.timeout(11000) });
      d = await r.json(); if (id !== seq) return; }
      if (!d.audioContent) throw Error('tts');
      await VoicePlay.play(d.audioContent, function (lv) { if (id !== seq) return; show(); cast.c.level = function () { var s = lv(); return s < .02 ? 0 : Math.min(1, s * 5.5); }; pose(1); });
      done();
    } catch (e) { if (id !== seq) return; show(); pose(1); cast.c.say(sec); setTimeout(done, sec * 1000); }
  };

  // 면접관이 말을 마치면 바로 듣는다. 말이 멈추면 알아서 넘긴다
  var active = false, heard = '', since = 0, busy = false, start0 = window.startSmalltalk, answer0 = window.startAnswer, stop0 = window.stopAnswer, end0 = window.endSession, phone = /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent);
  function shown(i) { var e = $(i); return e.style.display !== 'none' && !e.disabled; }
  function autoListen() { if (active && shown('btn-answer') && !document.hidden) window.startAnswer(); }
  window.__iav = { speak: function () { }, stop: function () { setTimeout(autoListen, 250); } };
  window.startSmalltalk = function () { window.gcStop(); unlock(); active = true; room.classList.add('on'); start0(); cap.textContent = ''; $('transcript').textContent = EN ? 'Say hello to the recruiter first' : '먼저 영어로 인사해 주세요'; setTimeout(autoListen, 900); };
  window.startAnswer = function () { heard = ''; since = 0; unlock(); pose(0); return answer0(); };
  window.stopAnswer = async function () { if (busy) return; busy = true; cap.textContent = ''; think(true); var at = seq; try { await stop0(); } finally { busy = false; if (at === seq) think(false); } };
  window.endSession = function () { active = false; try { localStorage.setItem('wc_village_crew', '1'); } catch (e) { } return end0(); };
  setInterval(function () {
    if (!active || busy || $('btn-stop').style.display === 'none') return;
    var t = $('transcript').textContent.trim(); if (!t || /^Listening|^먼저|^Say hello to the recruiter/.test(t)) return;
    if (t !== heard) { heard = t; since = Date.now(); return; }
    if (Date.now() - since > (phone ? 2000 : 1500)) window.stopAnswer();
  }, 250);
// 시작 전 안내: 한 번 녹음해 둔 음성을 그대로 쓴다. 저절로 나오는 것은 처음 한 번뿐이고, 시작을 누르면 바로 멈춘다
  var INTRO = '/audio/say/cv-drop-intro-b.mp3', KEY = 'wc_intro_smalltalk', wait = null;
  VoicePlay.load(INTRO).catch(function () { });
  function intro(auto) {
    window.gcStop(); var id = seq;
    return VoicePlay.play(INTRO, function (lv) { if (id !== seq) return; try { localStorage.setItem(KEY, '1'); } catch (e) { } cast.c.level = function () { var s = lv(); return s < .02 ? 0 : Math.min(1, s * 5.5); }; pose(1); }).catch(function (e) {
      // 소리를 막아 둔 브라우저에서는 화면을 처음 만지는 순간 말한다
      if (auto && id === seq && e && e.name === 'NotAllowedError') { wait = function (ev) { drop(); if (!active && !(ev.target.closest && ev.target.closest('button,a'))) intro(); }; addEventListener('pointerup', wait); }
    }).then(function () { if (id !== seq) return; cast.c.level = null; pose(0); });
  }
  function drop() { if (wait) removeEventListener('pointerup', wait); wait = null; }
  $('btn-hello').onclick = function () { drop(); unlock(); intro(); };
  var first = true; try { first = !localStorage.getItem(KEY) && !!localStorage.getItem('wc_user'); } catch (e) { }
  if (first) cast.ready.catch(function () { }).then(function () { setTimeout(function () { if (!active && !document.hidden) intro(true); }, 700); });
})();
