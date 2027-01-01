// 업종별 음성 대화 체험: 고객이 소리 내어 말하고, 방문자가 마이크로 답하면 AI 고객이 바로 대답한다
(function () {
  var $ = function (i) { return document.getElementById(i); }, box = $('case'), cv = $('talk'); if (!box || !cv) return;
  var X = window.TALK_OPT || {}, job = X.cast === 'job', UE = document.documentElement.lang === 'en', WHO = job ? '면접관이' : '고객이', NC = UE ? 'AI interviewer' : job ? 'AI 면접관' : 'AI 고객', NS = UE ? 'You' : job ? '지원자' : '직원', D = window.BIZ_TALK, tabs = [].slice.call(document.querySelectorAll('.tabs button')), BG = X.bg || ['cafe', 'bg-hotel', 'bg-retail', 'bg-hospital', 'bg-airline', 'bg-public'];
  var cap = $('cap'), state = $('cState'), hint = $('cHint'), mic = $('mic'), ex = $('ex'), mood = $('mood'), WOMAN = X.woman || [1, 0, 0, 1, 0, 1], cur = 0, run = 0, log = [], opened = false, phase = 'idle', level = 0, stopListen = null, ctx = null;
  // 영어 면접: 첫 질문은 영어로, 안내는 한국어로
  function L(ko, en) { return UE ? en : ko; }
  // 단계별 면접 (job-interview 화면): 자기소개 → 경험 → 상황 → 응대 → 최종
  var Q = job && X.steps5 && window.JOBQ, step = Q ? Math.max(0, Math.min(4, +(location.search.match(/[?&]step=([1-5])/) || [0, 1])[1] - 1)) : 0, vq = Math.random() < .5 ? 0 : 1;
  var EN = job && (UE || /[?&]lang=en\b/.test(location.search)), ENQ = ["Most of this job is hard work that passengers never see. So, what makes you want to do it?","The hotel is full tonight, and a regular guest walks in without a booking. What would you do?","A customer loves an outfit, but honestly it does not suit them. What would you say?","A patient is shouting because nobody has called their name yet. What are your first words?","You hear a colleague being short with a customer. What do you do?","Someone begs you, in tears, for something the rules do not allow. How would you handle it?","A customer sits down after waiting for a whole hour. What do you say first?","You pick up the phone and the caller is already angry. You cannot see their face. How do you calm them down?","A flight is three hours late, and everyone has come to your counter. What do you do?","You would be living on board for months at a time. What makes you want to try it?"];
  function first(i) { return Q ? Q[EN ? 'en' : 'ko'][i][step][vq] : EN ? ENQ[i] : D[i][2][0]; }
  // 예시 면접이 있는 단계에서만 예시 단추를 보여 준다
  function exOff(i) { return EN || D[i][2].length < 2 || !!Q && Q.ko[i][step].indexOf(D[i][2][0]) < 0; }
  // 고른 직업의 배경을 처음부터 불러온다
  var jobN = +(location.search.match(/[?&]job=(\d+)/) || [])[1]; if (!D[jobN]) jobN = 0;
  var cast = new BizCast(cv, {
    cast: X.cast, w: WOMAN[jobN], bg: BG[jobN], lost: function () { box.classList.add('nogl'); }, tick: function () { mic.style.setProperty('--l', level.toFixed(2)); if (phase === 'hear') level += ((Math.random() * .5 + .15) - level) * .12; },
    layout: function (W, H) { var h = X.photo && W < 760 && H > W ? Math.min(H * .8, W * 1.3) : Math.min(H * .86, W * .78), two = cast && cast.s.showT; return { bg: [.5, .5], c: [slide(X.mine ? .5 : two ? .3 : .44), h], s: X.photo ? null : [.77, h] }; }
  });
  var sx = .44; function slide(to) { sx += (to - sx) * .08; if (!cast || !cast.playing) sx = to; return sx; }
  cast.s.show = cast.s.showT = 0; cast.ready.catch(function () { box.classList.add('nogl'); });
  function clip(n) { if (Q && n === 0) return (X.audio || '/audio/job/') + 'q-' + (EN ? 'en' : 'ko') + '-' + cur + '-' + step + '-' + vq + '.mp3?v=1'; return clip0(n); }
  function clip0(n) { return (X.audio || '/audio/biz/') + (EN ? 'en-' : '') + cur + '-' + n + '.mp3?v=5'; }
  // 지원자는 실사 사진: 말할 때 표정이 바뀐다
  var photo = X.photo && document.querySelector('.cand'); function face(on) { if (photo) { photo.classList.toggle('on', !!cast.s.showT); photo.classList.toggle('talk', !!on); } }
  function redraw() { face(photo && photo.classList.contains('talk')); if (!cast.playing && cast.draw) cast.draw(); }
  function say(who, text, cls) { if (cls === 'me' && X.mine) { $(X.mine).textContent = text; return; } if (X.mine && cls !== 'coach') $(X.mine).textContent = ''; cap.className = 'cap ' + (cls || ''); cap.firstElementChild.textContent = who; cap.lastElementChild.textContent = text; }
  function set(p, s, h) { phase = p; box.dataset.p = p; state.textContent = s; hint.textContent = h || ''; mic.setAttribute('aria-label', p === 'hear' ? L('말하기 끝내기', 'Finish speaking') : L('마이크 켜고 답하기', 'Turn on the microphone and answer')); }
  function anger(v) { mood.style.setProperty('--v', v / 100); mood.querySelector('b').textContent = v; if (!job) cast.c.set(v <= 45 ? 1 : 0); redraw(); }
  function audio() { VoicePlay.unlock(); var A = window.AudioContext || window.webkitAudioContext; if (!ctx && A) ctx = new A(); if (ctx && ctx.state === 'suspended') ctx.resume(); }
  function hush() { VoicePlay.stop(); if (stopListen) stopListen(true); cast.c.level = cast.s.level = null; cast.c.say(0); cast.s.say(0); level = 0; }

  // 소리에 맞춰 입을 움직이며 재생. 소리를 못 내면 자막과 입모양만으로 진행
  function play(actor, data, text, id) {
    if (!job || actor !== 'c') return sound(actor, data, text, id);
    cast.c.set(1); redraw(); return sound(actor, data, text, id).then(function () { if (id === run) { cast.c.set(0); redraw(); } });
  }
  function sound(actor, data, text, id) {
    var sec = Math.max(1.6, text.length * .13);
    function mute() { cast[actor].say(sec); return new Promise(function (r) { setTimeout(r, sec * 1000); }); }
    if (!data) return mute();
    return VoicePlay.play(data, function (lv) {
      if (id !== run) return;
      cast[actor].level = function () { var s = lv(); level = Math.min(1, s * 4); return s < .02 ? 0 : Math.min(1, s * 5.5); };
    }).then(function () { if (id === run) { cast[actor].level = null; level = 0; } }, function (e) { console.warn('[voice]', e && e.message); if (id === run) { cast[actor].level = null; return job && /\.mp3/.test(data) ? spoken(text).then(function (v) { if (id === run) return v ? sound(actor, v, text, id) : mute(); }) : mute(); } });
  }

  // 듣기: 브라우저 음성 인식(무료)을 먼저 쓰고, 없으면 녹음해서 글로 바꾼다
  function listen(id) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition, phone = /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent);
    return SR && !listen.rec ? native() : record();
    function native() {
      return new Promise(function (ok, no) {
        var r = new SR(), text = '', t = 0, over = false; r.lang = EN ? 'en-US' : 'ko-KR'; r.interimResults = true; r.continuous = !phone;
        function fin(cancel) { if (over) return; over = true; clearTimeout(t); stopListen = null; try { r.stop(); } catch (e) { } if (cancel !== true && !text) listen.rec = true; ok(cancel === true ? null : text.trim()); }
        function wait(ms) { clearTimeout(t); t = setTimeout(fin, ms); }
        stopListen = fin; wait(9000);
        r.onresult = function (e) { if (over || id !== run) return; text = ''; for (var i = 0; i < e.results.length; i++) text += e.results[i][0].transcript + ' '; level = .9; say('나', text.trim(), 'me'); wait(1500); if (text.length > (EN ? 400 : 210)) fin(); };
        r.onerror = function (e) { if (over) return; if (e.error === 'no-speech' || e.error === 'aborted') return fin(); over = true; clearTimeout(t); stopListen = null; if (e.error === 'not-allowed') return no(Error('mic')); listen.rec = true; record().then(ok, no); };
        r.onend = function () { fin(); }; try { r.start(); } catch (e) { over = true; listen.rec = true; record().then(ok, no); }
      });
    }
    function record() {
      if (!ctx || !navigator.mediaDevices) return Promise.reject(Error('mic'));
      return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).catch(function () { throw Error('mic'); }).then(function (st) {
        if (id !== run) { st.getTracks().forEach(function (t) { t.stop(); }); return null; }
        return new Promise(function (ok) {
          var s = ctx.createMediaStreamSource(st), n = ctx.createScriptProcessor(4096, 1, 1), all = [], secs = 0, voice = 0, quiet = 0, over = false;
          function fin(cancel) {
            if (over) return; over = true; stopListen = null; s.disconnect(); n.disconnect(); st.getTracks().forEach(function (t) { t.stop(); });
            if (cancel === true || voice < .25) return ok(cancel === true ? null : '');
            set('wait', WHO + ' 듣고 있습니다'); var q = ctx.sampleRate / 16000, len = Math.floor(all.length * 4096 / q), dv = new DataView(new ArrayBuffer(len * 2));
            for (var i = 0; i < len; i++) { var p = Math.floor(i * q), x = all[p >> 12][p & 4095]; dv.setInt16(i * 2, Math.max(-1, Math.min(1, x)) * 32767, true); }
            var u = new Uint8Array(dv.buffer), b = ''; for (i = 0; i < u.length; i += 8192) b += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
            fetch('/api/stt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audio: btoa(b), lang: EN ? 'en-US' : 'ko-KR', encoding: 'LINEAR16', sampleRate: 16000 }) }).then(function (r) { return r.json(); }).then(function (d) { ok(d.transcript || ''); }, function () { ok(''); });
          }
          stopListen = fin;
          n.onaudioprocess = function (e) {
            var d = e.inputBuffer.getChannelData(0), q = 0, dt = 4096 / ctx.sampleRate; for (var i = 0; i < 4096; i += 4) q += d[i] * d[i]; q = Math.sqrt(q / 1024); all.push(new Float32Array(d)); secs += dt; level = Math.min(1, q * 8);
            if (q > .012) { voice += dt; quiet = 0; } else quiet += dt; if ((voice > .25 && quiet > 1.1) || secs > 14 || (voice < .25 && secs > 8)) fin();
          };
          s.connect(n); n.connect(ctx.destination);
        });
      });
    }
  }

  // 글을 먼저 보여 주고 목소리를 받아 온다
  function spoken(t) { return fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: t, lang: EN ? 'en-GB' : 'ko-KR', gender: 'female', style: 'Sulafat', mood: 'interviewer' }), signal: AbortSignal.timeout(11000) }).then(function (r) { return r.json(); }).then(function (d) { return d.audioContent || null; }, function () { return null; }); }
  function ask(coach) { return fetch('/api/biz-talk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scene: cur, kind: X.cast, lang: EN ? 'en' : 'ko', text: job && !coach ? 1 : 0, step: Q ? step : undefined, q: vq, ui: UE ? 'en' : undefined, log: log.slice(), coach: !!coach }) }); }
  async function turn(id) {
    try {
      if (!opened) { set('talk', L(WHO + ' 말하고 있습니다', 'The interviewer is speaking')); await play('c', clip(0), first(cur), id); if (id !== run) return; opened = true; }
      while (id === run) {
        set('hear', L('지금 말씀하세요', 'Your turn to speak'), L('말을 마치면 ' + WHO + (job ? ' 이어서 질문합니다' : ' 바로 대답합니다'), 'When you finish, the interviewer carries on')); level = .2;
        var t = await listen(id); if (id !== run || t === null) return; level = 0;
        if (!t) { set('idle', L('말소리가 들리지 않았습니다', 'I could not hear you'), L('마이크를 누르고 다시 말씀해 주세요', 'Press the microphone and try again')); return; }
        say(L('나', 'You'), t, 'me'); set('wait', L(WHO + ' 듣고 있습니다', 'The interviewer is listening')); log.push(t);
        var r = await ask();
        if (id !== run) return; if (!r.ok) throw Error(r.status === 429 ? 'many' : 'net'); r = await r.json(); if (id !== run) return;
        var tip = r.end ? ask(true).then(function (x) { return x.ok ? x.json() : null; }, function () { return null; }) : null; log.push(r.reply); anger(r.anger); say(NC, r.reply); var vo = r.audio; if (job && !vo) { vo = await spoken(r.reply); if (id !== run) return; } set('talk', L(WHO + ' 말하고 있습니다', 'The interviewer is speaking')); await play('c', vo, r.reply, id); if (id !== run) return;
        if (r.end) {
          r = await tip; if (id !== run) return;
          if (r) { if (!job) { cast.s.showT = 1; cast.s.set(1); } redraw(); say(L('AI 코치', 'AI coach'), r.coach, 'coach'); set('talk', L('AI 코치가 알려 드립니다', 'A word from your AI coach')); await play(job ? 'c' : 's', r.audio, r.coach, id); if (id !== run) return; }
          if (job) try { localStorage.setItem('wc_village_job' + cur, '1'); } catch (e) { } log = []; opened = false; vq = 1 - vq; set('idle', L('대화가 끝났습니다', 'That was your interview'), L(Q ? '마이크를 누르면 다른 질문으로 다시 연습합니다' : '마이크를 누르면 처음부터 다시 연습합니다', 'Press the microphone for a new question')); return;
        }
      }
    } catch (e) {
      if (id !== run) return; if (log.length % 2) log.pop();
      if (e.message === 'mic') set('idle', L('마이크를 사용할 수 없습니다', 'The microphone is blocked'), L('브라우저에서 마이크를 허용해 주세요. 예시 대화는 바로 들으실 수 있습니다.', 'Please allow the microphone in your browser'));
      else set('idle', e.message === 'many' ? L('잠시 후 다시 이용해 주세요', 'Please try again in a moment') : L('연결이 원활하지 않습니다', 'The connection dropped'), L('마이크를 누르면 이어서 말할 수 있습니다', 'Press the microphone to carry on'));
    }
  }
  function fresh() { run++; hush(); log = []; opened = false; cast.s.showT = 0; face(0); cast.s.set(0); if (job) cast.c.set(0); anger(X.start || 80); say(NC, first(cur)); redraw(); }
  mic.onclick = function () {
    audio(); if (phase === 'hear') { if (stopListen) stopListen(); return; } if (phase === 'wait') return;
    // 고객이 말하는 중이거나 이미 말을 건 뒤라면 바로 답할 수 있다
    var mid = phase === 'talk' && !cast.s.showT; if (!opened && !mid) fresh(); else { run++; hush(); opened = true; } turn(run);
  };
  ex.onclick = async function () {
    audio(); fresh(); var id = run, d = D[cur][2], A = X.steps || [80, 80, 88, 74, 62, 50, 36]; cast.s.showT = 1; redraw();
    set('talk', '예시 대화를 들려 드립니다');
    for (var n = 0; n < d.length; n++) {
      var me = n % 2; cast.s.set(job ? +(n > 1) : me); anger(A[n]); say(me ? NS : NC, d[n], me ? 'me' : ''); redraw(); face(me);
      await play(me ? 's' : 'c', clip0(n), d[n], id); if (id !== run) return; await new Promise(function (r) { setTimeout(r, 250); }); if (id !== run) return;
    }
    if (!job) cast.s.set(0);
    face(0); set('idle', '이제 직접 답해 보세요', '마이크를 누르면 ' + WHO + (job ? ' 질문합니다' : ' 말을 겁니다'));
  };
  async function pick(i, focus) {
    cur = i; tabs.forEach(function (t, n) { t.setAttribute('aria-selected', n === i); t.tabIndex = n === i ? 0 : -1; }); if (focus) tabs[i].focus();
    box.setAttribute('aria-labelledby', 'tab' + i); $('cName').textContent = D[i][0]; $('cUse').textContent = D[i][1]; ex.hidden = exOff(i); audio(); fresh(); var id = run; if (cast.bg) { cast.bg(BG[i]).catch(function () { }); cast.who(WOMAN[i]).catch(function () { }); }
    set('talk', L(WHO + ' 말하고 있습니다', 'The interviewer is speaking'), L('마이크를 누르고 바로 답해 보세요', 'Press the microphone to answer')); await play('c', clip(0), first(i), id); if (id !== run) return;
    opened = true; set('idle', L('이제 답해 보세요', 'Now it is your turn'), L('마이크를 누르고 말씀하세요', 'Press the microphone and speak'));
  }
  tabs.forEach(function (t, i) { t.onclick = function () { pick(i); }; t.onkeydown = function (e) { var k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); pick((i + k + tabs.length) % tabs.length, true); } }; });
  document.addEventListener('visibilitychange', function () { if (document.hidden && phase !== 'idle') { run++; hush(); set('idle', L('잠시 멈췄습니다', 'Paused'), L('마이크를 누르면 이어집니다', 'Press the microphone to carry on')); } });
  set('idle', L('직접 답해 보세요', 'Try your own answer'), L('마이크를 누르면 ' + WHO + (job ? ' 질문합니다' : ' 말을 겁니다'), 'Press the microphone and the interviewer will ask'));

  // 한국어·영어 면접 바꾸기 (job-interview 화면의 단추)
  window.talkLang = function (en) { EN = job && !!en; ex.hidden = exOff(cur); fresh(); };

  window.talkStep = function (n) { if (Q) { step = n; ex.hidden = exOff(cur); fresh(); } };
  if (Q && !jobN) { ex.hidden = exOff(0); say(NC, first(0)); }

  // 직업 마을에서 들어온 경우: 고른 직업을 바로 보여 준다
  if (jobN) { cur = jobN; tabs.forEach(function (t, n) { t.setAttribute('aria-selected', n === cur); t.tabIndex = n === cur ? 0 : -1; }); box.setAttribute('aria-labelledby', 'tab' + cur); $('cName').textContent = D[cur][0]; $('cUse').textContent = D[cur][1]; ex.hidden = exOff(cur); say(NC, first(cur)); }

  // 훈련 화면 예시: 호텔 프런트
  var duo = $('duo'), scr = $('scrA'); if (!duo) return;
  var S = X.duo || [
    [0, 0, 0, 'AI 고객', '예약 확정 메일까지 받았는데 방이 없다니요?', 80, 3, [50, 58, 55, 48]],
    [4.2, 0, 1, '직원', '죄송합니다. 걸어서 3분 거리의 동급 호텔에 객실을 잡아 두었습니다.', 80, 4.4, [58, 74, 70, 76]],
    [9.6, 0, 0, 'AI 고객', '또 짐을 끌고 나가라고요? 아이가 열이 있단 말이에요!', 90, 3.8, [46, 66, 64, 70]],
    [14.4, 0, 1, '직원', '아이가 아픈데 이동부터 말씀드렸네요. 우선 라운지로 모시고 체온계를 가져오겠습니다.', 62, 5, [90, 88, 84, 86]],
    [20.6, 1, 0, 'AI 고객', '그럼 아이부터 눕힐 수 있게 해 주세요.', 38, 2.8, [94, 90, 86, 92]]], n = -1;
  function play(i) {
    if (i === n) return; n = i; var s = S[i], c = $('duoCap'); var me = s[3] === NS; d2.c.set(s[1]); d2.s.set(s[2]); d2[me ? 's' : 'c'].say(s[6]); d2[me ? 'c' : 's'].say(0); c.className = 'cap ' + (me ? 'me' : ''); c.firstElementChild.textContent = s[3]; c.lastElementChild.textContent = s[4]; var f = duo.parentNode.querySelector('.cand'); if (f) f.classList.toggle('talk', me);
    [].forEach.call(scr.querySelectorAll('.bars i'), function (b, k) { b.style.setProperty('--v', s[7][k] / 100); b.previousElementSibling.lastElementChild.textContent = s[7][k]; }); scr.querySelector('.ang b').textContent = s[5]; scr.querySelector('.ang i').style.setProperty('--v', s[5] / 100);
  }
  var d2 = new BizCast(duo, { cast: X.cast, w: X.duoW === undefined ? 1 : X.duoW, bg: X.duoBg || 'bg-hotel', lost: function () { duo.parentNode.classList.add('nogl'); }, layout: function (W, H) { var h = Math.min(H * .84, W * .72); return { bg: [.5, .5], c: [.27, h], s: X.photo ? null : [.75, h] }; }, tick: function (dt, t) { t %= 25; for (var i = S.length - 1; t < S[i][0];) i--; play(i); } });
  d2.ready.then(function () { if (!d2.playing) { play(3); d2.draw(); } }).catch(function () { duo.parentNode.classList.add('nogl'); play(1); });
})();
