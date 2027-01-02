// Google Cloud TTS 공통 모듈
// 모든 페이지에서 사용 가능
var _gcTtsAudio = null;
var _gcTtsSeq = 0;
var _gcTtsAbort = null;

// 브라우저에 남는 음성 캐시 (IndexedDB) — 롤플레이/디스커션/파이널 질문처럼
// 고정된 문장을 다시 듣거나 다음에 또 연습할 때 구글 TTS를 다시 호출하지 않고 재사용.
// AI가 매번 새로 만드는 피드백 문장은 텍스트 자체가 매번 다르므로 캐시에 걸리지 않는다.
var _gcTtsDbPromise = null;
function _gcTtsDb() {
  if (_gcTtsDbPromise) return _gcTtsDbPromise;
  _gcTtsDbPromise = new Promise(function(resolve) {
    if (!('indexedDB' in window)) return resolve(null);
    try {
      var req = indexedDB.open('wc-tts-cache', 1);
      req.onupgradeneeded = function() { req.result.createObjectStore('audio'); };
      req.onsuccess = function() { resolve(req.result); };
      req.onerror = function() { resolve(null); };
    } catch(e) { resolve(null); }
  });
  return _gcTtsDbPromise;
}
async function _gcTtsCacheGet(key) {
  var db = await _gcTtsDb();
  if (!db) return null;
  return new Promise(function(resolve) {
    try {
      var tx = db.transaction('audio', 'readonly').objectStore('audio').get(key);
      tx.onsuccess = function() { resolve(tx.result || null); };
      tx.onerror = function() { resolve(null); };
    } catch(e) { resolve(null); }
  });
}
async function _gcTtsCacheSet(key, audioContent) {
  var db = await _gcTtsDb();
  if (!db) return;
  try { db.transaction('audio', 'readwrite').objectStore('audio').put(audioContent, key); } catch(e) {}
}

function _gcTtsPlay(audio, text, lang, gender, onEnd) {
  _gcTtsAudio = audio;
  audio.onplaying = function() { if (_gcShow && _gcTtsAudio === audio) _gcShow(); };
  audio.onended = function() { if (_gcTtsAudio === audio) { _gcTtsAudio = null; if (onEnd) onEnd(); } };
  audio.onerror = function() { if (_gcTtsAudio === audio) { _gcTtsAudio = null; if (onEnd) onEnd(); } };
  var _pp = audio.play();
  if (_pp && _pp.catch) { _pp.catch(function(err) {
    console.warn('[gcSpeak] audio.play blocked, falling back to speechSynthesis', err);
    if (_gcTtsAudio === audio) _gcTtsAudio = null;
    if (_gcShow) _gcShow();
    if ('speechSynthesis' in window) {
      try {
        var _u = new SpeechSynthesisUtterance(text);
        _u.lang = lang || 'en-GB';
        _u.rate = 0.9;
        _u.pitch = gender === 'male' ? 0.85 : 1.05;
        _u.onend = function() { if (onEnd) onEnd(); };
        _u.onerror = function() { if (onEnd) onEnd(); };
        window.speechSynthesis.speak(_u);
      } catch(e2) { if (onEnd) onEnd(); }
    } else if (onEnd) { onEnd(); }
  }); }
}

// 정해진 문장은 미리 만들어 둔 파일로 재생 (비용 0원, 바로 나옴). 목록에 없는 문장만 새로 만든다
var _gcSavedList = null;
async function _gcSaved(text, lang, gender) {
  try {
    if (!_gcSavedList) _gcSavedList = fetch('/audio/say/list.json').then(function(r) { return r.ok ? r.json() : []; }).then(function(a) { return new Set(a); }).catch(function() { return new Set(); });
    var list = await _gcSavedList; if (!list.size) return '';
    var h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text + '|' + lang + '|' + gender)));
    var id = Array.from(h.slice(0, 8), function(b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    return list.has(id) ? '/audio/say/' + id + '.mp3' : '';
  } catch(e) { return ''; }
}

// 자연스러운 목소리가 한 번이라도 안 나오면, 그 화면에서는 끝까지 기본 목소리로만 말한다 (중간에 사람이 바뀐 것처럼 들리지 않고, 기다림도 없다)
var _gcPlain = false, _gcReady = {};
// 글이 목소리보다 먼저 뜨지 않게: 면접관의 말 칸을 잠깐 비워 두었다가 목소리와 함께 보여 준다 (늦어도 5초 뒤에는 보인다)
var _gcShow = null;
function _gcHold(text) {
  if (_gcShow) _gcShow();
  var fb = document.getElementById('feedback'); if (!fb || fb.textContent.indexOf(text.trim()) < 0) return;
  var said = fb.querySelectorAll('.said'), el = said.length ? said[said.length - 1] : fb, t = 0;
  _gcShow = function() { clearTimeout(t); el.style.opacity = ''; _gcShow = null; };
  el.style.opacity = '0'; t = setTimeout(_gcShow, 5000);
}

// 다음에 나올 문장을 미리 받아 둔다 (받은 것은 gcSpeak 이 바로 쓴다)
function gcPrepare(text, lang, gender, voice) {
  var k = text.substring(0, 500) + '|' + lang + '|' + gender + '|' + (voice || '');
  return _gcReady[k] || (_gcReady[k] = _gcFetchAhead(text, lang, gender, voice).then(function(a) { if (!a) delete _gcReady[k]; return a; }));
}
async function _gcFetchAhead(text, lang, gender, voice) {
  var t = text.substring(0, 500), k = t + '|' + lang + '|' + gender + '|v3' + (voice ? '|' + voice : '');
  try {
    if (!voice && await _gcSaved(t, lang, gender)) return ''; var had = await _gcTtsCacheGet(k); if (had) return had;
    var r = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(11000), body: JSON.stringify({ text: t, lang: lang, gender: gender, style: voice || (gender === 'male' ? 'Puck' : 'Sulafat'), mood: _gcPlain ? undefined : 'natural' }) });
    var d = r.ok && await r.json(); if (d && d.audioContent && !d.human && ['en-GB', 'en-US', 'ko-KR'].indexOf(lang) >= 0) _gcPlain = true;
    if (d && d.audioContent && (d.human || t && ['en-GB', 'en-US', 'ko-KR'].indexOf(lang) < 0)) await _gcTtsCacheSet(k, d.audioContent);
    return d && d.audioContent || '';
  } catch(e) { return ''; }
}

async function gcSpeak(text, lang, gender, onEnd, voice) {
  // 이전 요청·오디오 완전 취소
  _gcTtsSeq++;
  var mySeq = _gcTtsSeq;
  if (_gcTtsAbort) { try { _gcTtsAbort.abort(); } catch(e) {} _gcTtsAbort = null; }
  if (_gcTtsAudio) { try { _gcTtsAudio.pause(); _gcTtsAudio.currentTime = 0; } catch(e) {} _gcTtsAudio = null; }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();

  var trimmedText = text.substring(0, 500);
  var selLang = lang || 'en-GB';
  var selGender = gender || 'female';
  var human = ['en-GB', 'en-US', 'ko-KR'].indexOf(selLang) >= 0;
  var cacheKey = trimmedText + '|' + selLang + '|' + selGender + (human ? '|v3' : '') + (voice ? '|' + voice : '');

  _gcHold(trimmedText);
  var ahead = _gcReady[trimmedText + '|' + selLang + '|' + selGender + '|' + (voice || '')];
  if (ahead) {
    var got = await ahead;
    if (mySeq !== _gcTtsSeq) { if (onEnd) onEnd(); return false; }
    if (got) { _gcTtsPlay(new Audio('data:audio/mp3;base64,' + got), text, lang, gender, onEnd); return true; }
  }

  var savedUrl = voice ? '' : await _gcSaved(trimmedText, selLang, selGender);
  if (mySeq !== _gcTtsSeq) { if (onEnd) onEnd(); return false; }
  if (savedUrl) { _gcTtsPlay(new Audio(savedUrl), text, lang, gender, onEnd); return true; }

  // 캐시에 이미 있는 문장이면 네트워크 호출 없이 바로 재생
  try {
    var cachedAudio = await _gcTtsCacheGet(cacheKey);
    if (mySeq !== _gcTtsSeq) { if (onEnd) onEnd(); return false; }
    if (cachedAudio) {
      _gcTtsPlay(new Audio('data:audio/mp3;base64,' + cachedAudio), text, lang, gender, onEnd);
      return true;
    }
  } catch(e) {}

  // Google Cloud TTS 시도 (11초 타임아웃)
  try {
    _gcTtsAbort = new AbortController();
    var timeout = setTimeout(function() { if (_gcTtsAbort) _gcTtsAbort.abort(); }, 11000);
    var res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: trimmedText, lang: selLang, gender: selGender, style: human ? voice || (selGender === 'male' ? 'Puck' : 'Sulafat') : undefined, mood: _gcPlain ? undefined : 'natural' }),
      signal: _gcTtsAbort.signal
    });
    clearTimeout(timeout);
    // 다른 호출이 들어왔으면 이 응답은 버림
    if (mySeq !== _gcTtsSeq) { if (onEnd) onEnd(); return false; }
    if (res.ok) {
      var data = await res.json();
      if (mySeq !== _gcTtsSeq) { if (onEnd) onEnd(); return false; }
      if (data.audioContent) {
        if (human && !data.human) _gcPlain = true;
        if (data.human || !human) _gcTtsCacheSet(cacheKey, data.audioContent);
        _gcTtsPlay(new Audio('data:audio/mp3;base64,' + data.audioContent), text, lang, gender, onEnd);
        return true;
      }
    }
  } catch(e) { if (e.name === 'AbortError') { if (onEnd) onEnd(); return false; } }

  if (mySeq !== _gcTtsSeq) { if (onEnd) onEnd(); return false; }

  // 폴백: 브라우저 TTS
  if (_gcShow) _gcShow();
  if (!('speechSynthesis' in window)) { if (onEnd) onEnd(); return false; }
  var u = new SpeechSynthesisUtterance(text);
  u.lang = lang || 'en-US';
  u.rate = 0.9;
  u.pitch = gender === 'male' ? 0.85 : 1.05;
  var voices = window.speechSynthesis.getVoices();
  var filtered = voices.filter(function(v) { return v.lang === lang || v.lang.startsWith((lang || 'en').split('-')[0]); });
  if (filtered.length > 0) u.voice = filtered[0];
  u.onend = function() { if (onEnd) onEnd(); };
  u.onerror = function() { if (onEnd) onEnd(); };
  window.speechSynthesis.speak(u);
  return false;
}

function gcStop() {
  if (_gcShow) _gcShow();
  _gcTtsSeq++;
  if (_gcTtsAbort) { try { _gcTtsAbort.abort(); } catch(e) {} _gcTtsAbort = null; }
  if (_gcTtsAudio) { try { _gcTtsAudio.pause(); _gcTtsAudio.currentTime = 0; } catch(e) {} _gcTtsAudio = null; }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}
