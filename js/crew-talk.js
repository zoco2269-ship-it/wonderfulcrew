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
  window.gcStop = function () { seq++; VoicePlay.stop(); cast.c.level = null; cast.c.say(0); pose(0); };
  // 기존 gcSpeak 과 같은 약속: 다 말하면 onEnd 를 부른다. 새 말이 끼어들면 부르지 않는다
  window.gcSpeak = async function (text, lang, gender, onEnd) {
    window.gcStop(); var id = seq, sec = Math.max(1.5, text.split(/\s+/).length * .38); cap.textContent = text;
    function done() { if (id !== seq) return; cast.c.level = null; pose(0); if (onEnd) onEnd(); }
    try {
      var saved = window._gcSaved ? await window._gcSaved(text, lang || 'en-GB', 'female') : ''; if (id !== seq) return;
      var d = { audioContent: saved };
      if (!saved) { var r = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: text, lang: lang || 'en-GB', gender: 'female', style: 'Sulafat', mood: 'interviewer' }), signal: AbortSignal.timeout(11000) });
      d = await r.json(); if (id !== seq) return; }
      if (!d.audioContent) throw Error('tts');
      await VoicePlay.play(d.audioContent, function (lv) { if (id !== seq) return; cast.c.level = function () { var s = lv(); return s < .02 ? 0 : Math.min(1, s * 5.5); }; pose(1); });
      done();
    } catch (e) { if (id !== seq) return; pose(1); cast.c.say(sec); setTimeout(done, sec * 1000); }
  };

  // 면접관이 말을 마치면 바로 듣는다. 말이 멈추면 알아서 넘긴다
  var active = false, heard = '', since = 0, busy = false, start0 = window.startSmalltalk, answer0 = window.startAnswer, stop0 = window.stopAnswer, end0 = window.endSession, phone = /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent);
  function shown(i) { var e = $(i); return e.style.display !== 'none' && !e.disabled; }
  function autoListen() { if (active && shown('btn-answer') && !document.hidden) window.startAnswer(); }
  window.__iav = { speak: function () { }, stop: function () { setTimeout(autoListen, 250); } };
  window.startSmalltalk = function () { window.gcStop(); unlock(); active = true; room.classList.add('on'); start0(); cap.textContent = ''; $('transcript').textContent = EN ? 'Say hello to the recruiter first' : '먼저 영어로 인사해 주세요'; setTimeout(autoListen, 900); };
  window.startAnswer = function () { heard = ''; since = 0; unlock(); pose(0); return answer0(); };
  window.stopAnswer = async function () { if (busy) return; busy = true; try { await stop0(); } finally { busy = false; } };
  window.endSession = function () { active = false; try { localStorage.setItem('wc_village_crew', '1'); } catch (e) { } return end0(); };
  setInterval(function () {
    if (!active || busy || $('btn-stop').style.display === 'none') return;
    var t = $('transcript').textContent.trim(); if (!t || /^Listening|^먼저|^Say hello to the recruiter/.test(t)) return;
    if (t !== heard) { heard = t; since = Date.now(); return; }
    if (Date.now() - since > (phone ? 2600 : 2000)) window.stopAnswer();
  }, 250);
  $('btn-hello').onclick = function () { unlock(); window.gcSpeak("Good morning! Welcome to our Open Day. I'm so glad you came. Whenever you're ready, just say hello.", 'en-GB', 'female'); };
})();
