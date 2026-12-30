// 촬영용 고정 대본 모드 (스몰톡 · 롤플레이)
// 켜기: 주소 뒤에 ?demo=1  /  끄기: ?demo=0  — 켠 브라우저에서만 유지되고, 다른 이용자 화면에는 영향이 없다.
// 질문은 아래 문장으로 고정. 그 앞의 짧은 반응 한마디만 AI가 답변을 듣고 만든다(실패하면 고정 문장만 나온다).
(function () {
  var KEY = 'wc_demo_mode', on = false;
  try {
    var qs = new URLSearchParams(location.search);
    if (qs.get('demo') === '1') localStorage.setItem(KEY, '1');
    if (qs.get('demo') === '0') localStorage.removeItem(KEY);
    if (qs.has('demo')) {
      qs.delete('demo');
      var rest = qs.toString();
      history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    }
    on = localStorage.getItem(KEY) === '1';
  } catch (e) {}
  if (!on) return;

  var ACCENT = 'en-IN';
  var MAN = 'images/man-interviewer.png';

  // 스몰톡: 인사 → 질문 3개 → 마무리
  var SMALLTALK = [
    'How was your morning so far?',
    'What do you do in your free time?',
    'How would your friends describe you?',
    'Thank you for coming today. It was lovely talking with you.'
  ];

  // 롤플레이: 호텔 상황 1개
  var ROLEPLAY = {
    q: 'A hotel guest complains that their room has not been cleaned despite requesting housekeeping twice.',
    o: "I asked for housekeeping this morning and again at noon. It's now 4 PM and the room is still not cleaned. This is unacceptable.",
    next: [
      'How long will it take? I have guests coming at six.',
      "And how will you make sure this doesn't happen again tomorrow?",
      'Thank you. I really appreciate your help.'
    ]
  };

  var REACT_SMALLTALK = 'You are a friendly interviewer making small talk with a job candidate. Reply with ONE short, warm reaction to what the candidate just said, 8 words at most. If they greeted you, greet them back. Do NOT ask a question. Never mention airlines, flying or cabin crew. English only. No quotation marks.';
  var REACT_ROLEPLAY = 'You are a hotel guest whose room was not cleaned, talking to hotel staff. Reply with ONE short reaction to what the staff just said, 8 words at most, calmer if they apologised or offered a fix. Do NOT ask a question, do NOT thank them, never speak as staff. English only. No quotation marks.';

  function scrub(s) {
    return String(s)
      .replace(/에미레이트·카타르·싱가포르(·캐세이)?( 항공사)?/g, '글로벌 서비스 기업')
      .replace(/Emirates, Qatar, Singapore Airlines, Cathay Pacific/g, 'international hotels')
      .replace(/Final-round Emirates/g, 'final-round')
      .replace(/왜 이 항공사·왜 승무원/g, '왜 이 일을 하고 싶은지')
      .replace(/항공사/g, '회사').replace(/승무원/g, '서비스직').replace(/기내/g, '현장')
      .replace(/cabin crew/gi, 'hotel staff').replace(/\bCrew:/g, 'Staff:')
      .replace(/\bairlines?\b/gi, 'hotel').replace(/\bpassenger/gi, 'guest').replace(/\bEmirates\b/g, 'hotel');
  }

  function answer(text) {
    return new Response(JSON.stringify({ content: [{ type: 'text', text: text }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  function react(origFetch, opts, system, said, line) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 6000);
    return origFetch('/api/ai', {
      method: 'POST', signal: ctrl.signal, headers: opts.headers,
      body: JSON.stringify({ model: 'claude-haiku-4-5-20251001', max_tokens: 40, system: system, messages: [{ role: 'user', content: said }] })
    }).then(function (r) { return r.json(); }).then(function (d) {
      var t = ((d && d.content && d.content[0] && d.content[0].text) || '').replace(/[*"“”]/g, '').trim();
      t = t.split(/(?<=[.!?])\s+/).filter(function (s) { return s && !/\?|airline|cabin crew|flight/i.test(s); }).slice(0, 2).join(' ');
      if (t.split(/\s+/).length > 16) t = '';
      return answer((t ? t + ' ' : '') + line);
    }).catch(function () { return answer(line); }).finally(function () { clearTimeout(timer); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var roleplay = !!document.getElementById('s-setting');
    document.title = 'WonderfulCrew';
    var css = document.createElement('style');
    css.textContent = '.seo-tips{display:none!important;}';
    document.head.appendChild(css);

    var origFetch = window.fetch.bind(window);
    window.fetch = function (url, opts) {
      var u = typeof url === 'string' ? url : (url && url.url) || '';
      if (!/\/api\/ai$/.test(u) || !opts || typeof opts.body !== 'string') return origFetch(url, opts);
      var b;
      try { b = JSON.parse(opts.body); } catch (e) { return origFetch(url, opts); }
      var log = (roleplay ? window.chatHistory : window.dialogue) || [];
      var mine = log.filter(function (m) { return (m.role || m.who) === 'user'; });
      var last = mine.length ? (mine[mine.length - 1].content || mine[mine.length - 1].text) : '';
      var lines = roleplay ? ROLEPLAY.next : SMALLTALK;
      if (mine.length && b.max_tokens === (roleplay ? 80 : 60)) {
        var line = lines[Math.min(mine.length, lines.length) - 1];
        // 롤플레이 마지막은 감사 인사만 (앞에 불만 섞인 반응이 붙으면 어색하다)
        if (roleplay && mine.length >= lines.length) return Promise.resolve(answer(line));
        return react(origFetch, opts, roleplay ? REACT_ROLEPLAY : REACT_SMALLTALK, last, line);
      }
      // 피드백 · 모범답변: 항공 관련 표현 없이 호텔·서비스 기준으로
      if (b.system) b.system = scrub(b.system) + '\n\nThis practice is for hotel and service jobs. Never mention airlines, flights, cabin crew, 항공사, 승무원 or any airline name.';
      (b.messages || []).forEach(function (m) { if (typeof m.content === 'string') m.content = m.content.replace(/^Crew:/gm, 'Staff:').replace(/cabin crew/g, 'hotel staff'); });
      var o = Object.assign({}, opts, { body: JSON.stringify(b) });
      return origFetch(url, o);
    };

    if (roleplay) {
      window.SCENARIO_SETS.hotel = [{ q: ROLEPLAY.q, o: ROLEPLAY.o }];
      document.getElementById('s-setting').value = 'hotel';
      document.getElementById('s-accent').value = ACCENT;
      var man = document.querySelector('.avatar-opt[data-img="' + MAN + '"]');
      if (man) window.selAvatar(man);
    } else {
      if (window.__iav) window.__iav.setImage(MAN);
      try { window.SMILE_EMPHASIS_POOL = JSON.parse(scrub(JSON.stringify(window.SMILE_EMPHASIS_POOL))); } catch (e) {}
      var speak = window.gcSpeak;
      window.gcSpeak = function (text, lang, gender, onEnd) { return speak(text, ACCENT, 'male', onEnd); };
    }
  });
})();
