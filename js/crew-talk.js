// CV Drop 스몰톡 3D 면접관: 목소리에 맞춰 입을 움직이고, 말이 끝나면 자동으로 듣는다 (기존 스몰톡 스크립트 위에 얹음)
(function () {
  var $ = function (i) { return document.getElementById(i); }, scene = $('scene'), room = $('room'), cap = $('cap').lastElementChild, ctx = null, src = null, seq = 0;
  function nogl() { scene.classList.add('nogl'); }
  var cast = window.__cast = new BizCast($('cv3'), {
    cast: 'crew', bg: 'bg-openday', lost: nogl,
    layout: function (W, H) { var n = W < 700, h = n ? Math.min(H * .95, W * 1.7) : Math.min(H * .95, W * .95); return { bg: [n ? .2 : .5, .5], c: [n || room.classList.contains('on') ? .5 : .66, h], s: null }; }
  });
  cast.s.show = cast.s.showT = 0; cast.ready.catch(nogl);
  function pose(p) { cast.c.set(p); if (!cast.playing && cast.draw) cast.draw(); }
  function unlock() { var A = window.AudioContext || window.webkitAudioContext; if (!ctx && A) ctx = new A(); if (ctx && ctx.state !== 'running') ctx.resume().catch(function () { }); }
  window.gcStop = function () { seq++; if (src) { try { src.onended = null; src.stop(); } catch (e) { } src = null; } cast.c.level = null; cast.c.say(0); pose(0); };
  // 기존 gcSpeak 과 같은 약속: 다 말하면 onEnd 를 부른다. 새 말이 끼어들면 부르지 않는다
  window.gcSpeak = async function (text, lang, gender, onEnd) {
    window.gcStop(); var id = seq, sec = Math.max(1.5, text.split(/\s+/).length * .38); cap.textContent = text;
    function done() { if (id !== seq) return; cast.c.level = null; src = null; pose(0); if (onEnd) onEnd(); }
    try {
      var r = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: text, lang: lang || 'en-GB', gender: 'female', style: 'Leda' }), signal: AbortSignal.timeout(8000) });
      var d = await r.json(); if (id !== seq) return; if (!d.audioContent || !ctx) throw Error('tts');
      var b = Uint8Array.from(atob(d.audioContent), function (c) { return c.charCodeAt(0); }).buffer, buf = await new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); if (id !== seq) return;
      if (ctx.state !== 'running') ctx.resume().catch(function () { });
      var an = ctx.createAnalyser(), v = new Uint8Array(512); an.fftSize = 512; src = ctx.createBufferSource(); src.buffer = buf; src.connect(an); an.connect(ctx.destination);
      cast.c.level = function () { an.getByteTimeDomainData(v); var s = 0; for (var i = 0; i < 512; i++) s += (v[i] - 128) * (v[i] - 128); s = Math.sqrt(s / 512) / 128; return s < .02 ? 0 : Math.min(1, s * 5.5); };
      pose(1); src.onended = done; src.start();
    } catch (e) { if (id !== seq) return; pose(1); cast.c.say(sec); setTimeout(done, sec * 1000); }
  };

  // 면접관이 말을 마치면 바로 듣는다. 말이 멈추면 알아서 넘긴다
  var active = false, heard = '', since = 0, busy = false, start0 = window.startSmalltalk, answer0 = window.startAnswer, stop0 = window.stopAnswer, end0 = window.endSession, phone = /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent);
  function shown(i) { var e = $(i); return e.style.display !== 'none' && !e.disabled; }
  function autoListen() { if (active && shown('btn-answer') && !document.hidden) window.startAnswer(); }
  window.__iav = { speak: function () { }, stop: function () { setTimeout(autoListen, 250); } };
  window.startSmalltalk = function () { window.gcStop(); unlock(); active = true; room.classList.add('on'); start0(); cap.textContent = ''; $('transcript').textContent = '먼저 영어로 인사해 주세요'; setTimeout(autoListen, 900); };
  window.startAnswer = function () { heard = ''; since = 0; unlock(); pose(0); return answer0(); };
  window.stopAnswer = async function () { if (busy) return; busy = true; try { await stop0(); } finally { busy = false; } };
  window.endSession = function () { active = false; return end0(); };
  setInterval(function () {
    if (!active || busy || $('btn-stop').style.display === 'none') return;
    var t = $('transcript').textContent.trim(); if (!t || /^Listening|^먼저/.test(t)) return;
    if (t !== heard) { heard = t; since = Date.now(); return; }
    if (Date.now() - since > (phone ? 2600 : 2000)) window.stopAnswer();
  }, 250);
  $('btn-hello').onclick = function () { unlock(); window.gcSpeak("Good morning! Welcome to our Open Day. I'm so glad you came. Whenever you're ready, just say hello.", 'en-GB', 'female'); };
})();
