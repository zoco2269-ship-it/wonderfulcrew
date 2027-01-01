// 모바일 SpeechRecognition shim v4
// v4 (2026-12-24): 말한 내용이 바로 뜨도록 구간(PCM) 전송 방식 추가
//   - 말을 쉬는 지점 기준으로 짧은 구간으로 나눠, "지금 말하는 구간"만 0.8초마다 /api/stt 로 전송
//     (v3 는 3초마다 처음부터 전체를 다시 보내 말이 길수록 느려졌음)
//   - PCM(LINEAR16) 이라 iPhone(mp4 녹음)에서도 동작
//   - PCM 캡처가 안 되거나 결과가 비면 기존 v3 녹음 방식으로 자동 폴백
// Android/iOS Chrome 의 Web Speech API 는 불안정 (텍스트 누락·중복·auto-stop).
// 모바일에서는 MediaRecorder 로 녹음 → /api/stt (Google Cloud STT) 로 전사.
// 데스크톱은 네이티브 Web Speech API 그대로 사용.
//
// 실시간 부분 전사(v3): 녹음 중 PARTIAL_INTERVAL_MS 마다 누적 오디오를 /api/stt 로 보내
//   isFinal=false 결과를 onresult 로 전달 → 페이지의 interim 표시 로직이 화면에 실시간 반영.
//   답변 완료 시 최종 전사(isFinal=true) 한 번 더 호출.
(function(){
  if(!window.MediaRecorder || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
  var isMobile = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);
  if(!isMobile) return;
  // ?native=1 URL 파라미터: 네이티브 Web Speech API 테스트용 (안드로이드 크롬 최신 안정성 재확인)
  // shim 로딩 자체를 건너뛰어 브라우저 내장 API 를 그대로 사용 — 실시간 전사 + 무료
  try {
    if(/[?&]native=1\b/.test(location.search)) return;
  } catch(_){}

  var PARTIAL_INTERVAL_MS = 3000;   // 3초마다 부분 전사
  var PARTIAL_MIN_CHUNKS = 1;        // requestData() 로 강제 flush 하므로 1 청크면 충분

  // ── v4 실시간 구간 전사 ─────────────────────────────
  var RATE = 16000;
  var LIVE_INTERVAL_MS = 600;    // 말하는 중 전송 간격
  var SILENCE_CUT_SEC = 0.6;    // 이만큼 쉬면 구간 확정
  var MAX_SEG_SEC = 7;         // 쉬지 않고 말해도 이 길이에서 확정
  var PRE_ROLL_SEC = 0.4;       // 말 시작 직전 여유 (첫 음절 보존)
  var WORKLET = "class P extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2048);this.n=0;}" +
    "process(i){var c=i[0]&&i[0][0];if(c){for(var k=0;k<c.length;k++){this.b[this.n++]=c[k];if(this.n===2048){this.port.postMessage(this.b.slice(0));this.n=0;}}}return true;}}" +
    "registerProcessor('wc-pcm',P);";

  function pcmBase64(parts){
    var len = 0, i, j;
    for(i=0;i<parts.length;i++) len += parts[i].length;
    var buf = new DataView(new ArrayBuffer(len*2)), o = 0;
    for(i=0;i<parts.length;i++) for(j=0;j<parts[i].length;j++){
      var s = Math.max(-1, Math.min(1, parts[i][j]));
      buf.setInt16(o, s < 0 ? s*32768 : s*32767, true); o += 2;
    }
    var u = new Uint8Array(buf.buffer), str = '';
    for(i=0;i<u.length;i+=8192) str += String.fromCharCode.apply(null, u.subarray(i, i+8192));
    return btoa(str);
  }

  // 오디오 엔진은 한 번만 만들어 재사용. 첫 터치 때 미리 준비해 답변 시작 직후의 말을 놓치지 않게 함
  var audioReady = null;
  function prepareAudio(){
    if(audioReady) return audioReady;
    var AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return Promise.resolve(null);
    var ctx;
    try { ctx = new AC(); } catch(_){ return Promise.resolve(null); }
    audioReady = (async function(){
      var worklet = false;
      try {
        var url = URL.createObjectURL(new Blob([WORKLET], {type:'text/javascript'}));
        await ctx.audioWorklet.addModule(url);
        URL.revokeObjectURL(url);
        worklet = true;
      } catch(_){}
      return { ctx: ctx, worklet: worklet };
    })();
    return audioReady;
  }
  ['touchend','click'].forEach(function(ev){
    document.addEventListener(ev, function(){ prepareAudio(); }, { once: true, capture: true, passive: true });
  });

  function LiveSTT(stream, lang, onText, getHead){
    this.getHead = getHead; this.t0 = Date.now();
    this.stream = stream; this.lang = lang; this.onText = onText;
    this.segs = []; this.cur = null; this.pre = []; this.levels = [];
    this.closed = false; this.ctx = null; this.timer = null;
  }
  LiveSTT.prototype.begin = async function(){
    var self = this, eng = await prepareAudio();
    if(!eng || self.closed) return;
    var ctx = self.ctx = eng.ctx;
    if(ctx.state !== 'running') { try { ctx.resume().catch(function(){}); } catch(_){} }
    var src = self.src = ctx.createMediaStreamSource(self.stream), node = null;
    var mute = ctx.createGain(); mute.gain.value = 0;
    if(eng.worklet){
      node = new AudioWorkletNode(ctx, 'wc-pcm');
      node.port.onmessage = function(e){ self.feed(e.data); };
    } else {
      node = ctx.createScriptProcessor(2048, 1, 1);
      node.onaudioprocess = function(e){ self.feed(new Float32Array(e.inputBuffer.getChannelData(0))); };
    }
    if(self.closed) return;
    self.node = node;
    src.connect(node); node.connect(mute); mute.connect(ctx.destination);
    self.timer = setInterval(function(){ self.tick(); }, 200);
  };
  // 마이크 입력 → 16kHz 변환 → 말/쉼 구분해 구간에 적재
  LiveSTT.prototype.feed = function(inp){
    if(this.closed) return;
    if(!this.levels.length) this.fillHead();
    var ratio = this.ctx.sampleRate / RATE, n = Math.floor(inp.length / ratio), out = new Float32Array(n), sq = 0;
    for(var i=0;i<n;i++){
      var a = Math.floor(i*ratio), b = Math.max(a+1, Math.floor((i+1)*ratio)), s = 0;
      for(var j=a;j<b;j++) s += inp[j];
      out[i] = s/(b-a); sq += out[i]*out[i];
    }
    var rms = Math.sqrt(sq/Math.max(1,n)), dur = n/RATE;
    this.levels.push(rms); if(this.levels.length > 120) this.levels.shift();
    var floor = this.levels.slice().sort(function(x,y){return x-y;})[Math.floor(this.levels.length*0.1)];
    var voiced = rms > Math.max(0.004, Math.min(0.02, floor*2.5));
    var c = this.cur;
    if(!c){
      this.pre.push(out);
      if(!voiced){
        while(this.pre.length*dur > PRE_ROLL_SEC) this.pre.shift();
        return;
      }
      c = this.cur = { parts: this.pre, sec: this.pre.length*dur, quiet: 0, text: '', seq: 0, shown: 0, inflight: 0, sentSec: 0, sentAt: 0, done: null };
      this.pre = []; this.segs.push(c);
      return;
    }
    c.parts.push(out); c.sec += dur;
    c.quiet = voiced ? 0 : c.quiet + dur;
    // 비용: 이미 2.5초 넘게 말했으면 짧게 숨 쉬는 곳에서도 확정해, 같은 소리를 여러 번 보내지 않게 함
    if(c.quiet >= (c.sec > 2.5 ? 0.3 : SILENCE_CUT_SEC) || c.sec >= MAX_SEG_SEC) this.commit();
  };
  // 소리 받기가 늦게 시작됐으면 그 전까지의 말은 녹음본(MediaRecorder)으로 전사해 맨 앞에 채움
  LiveSTT.prototype.fillHead = function(){
    var self = this;
    if(!self.getHead || Date.now() - self.t0 < 400) return;
    var seg = { text: '', done: null };
    self.segs.unshift(seg);
    seg.done = self.getHead().then(function(txt){
      if(txt){ seg.text = txt; if(!self.muted) self.onText(self.text()); }
    }).catch(function(){});
  };
  LiveSTT.prototype.commit = function(){
    var c = this.cur; if(!c) return;
    this.cur = null;
    // 비용: 마지막으로 보낸 뒤 새로 한 말이 없으면 다시 보내지 않고 그 결과를 씀 (실패·빈 결과면 다시 보냄)
    var self = this;
    if(c.last && c.sentSec >= c.sec - c.quiet + 0.1) c.done = c.last.then(function(){ return c.text ? null : self.send(c, true); });
    else c.done = this.send(c, true);
  };
  LiveSTT.prototype.tick = function(){
    var c = this.cur;
    if(!c || c.inflight >= 2 || c.sec < 0.9 || c.sec - c.sentSec < 0.4 || Date.now() - c.sentAt < LIVE_INTERVAL_MS + c.sec * 120) return;
    if(c.quiet > 0.1 && c.quiet < 0.3) return; // 곧 확정될 구간은 기다렸다 한 번만 보냄
    c.last = this.send(c, false);
  };
  LiveSTT.prototype.send = async function(c, isLast){
    var seq = ++c.seq, body = JSON.stringify({ audio: pcmBase64(c.parts), lang: this.lang, encoding: 'LINEAR16', sampleRate: RATE });
    c.sentSec = c.sec; c.sentAt = Date.now(); c.inflight++;
    for(var tries = isLast ? 2 : 1; tries > 0; tries--){
      try {
        var res = await fetch('/api/stt', { method:'POST', headers:{'Content-Type':'application/json'}, body: body });
        if(!res.ok) throw new Error('stt ' + res.status);
        var data = await res.json(), txt = String((data && data.transcript) || '').trim();
        // 늦게 도착한 옛 응답은 버림. 확정 응답이 비면 직전 글자 유지
        if(seq > c.shown && txt){ c.shown = seq; c.text = txt; if(!this.muted) this.onText(this.text()); }
        break;
      } catch(_){}
    }
    c.inflight--;
    if(isLast) c.parts = [];
  };
  LiveSTT.prototype.text = function(){
    return this.segs.map(function(s){ return s.text; }).filter(Boolean).join(' ').trim();
  };
  LiveSTT.prototype.close = function(){
    if(this.closed) return;
    this.commit(); this.closed = true;
    if(this.timer) clearInterval(this.timer);
    try { if(this.node) this.node.disconnect(); } catch(_){}
    try { if(this.src) this.src.disconnect(); } catch(_){}
    try { if(this.ctx) this.ctx.suspend().catch(function(){}); } catch(_){}
  };
  LiveSTT.prototype.finish = async function(){
    this.close();
    await Promise.race([
      Promise.all(this.segs.map(function(s){ return s.done; })),
      new Promise(function(r){ setTimeout(r, 5000); })
    ]);
    this.muted = true;
    return this.text();
  };

  function fireEnd(self){
    try { window._manualStop = true; } catch(e) {}
    if(self.onend) self.onend({});
  }

  function blobToBase64(blob){
    return new Promise(function(resolve, reject){
      var r = new FileReader();
      r.onloadend = function(){ resolve((r.result || '').split(',')[1] || ''); };
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  }

  function MobileSR(){
    this.lang = 'en-US';
    this.interimResults = false;
    this.continuous = false;
    this.onresult = null;
    this.onerror = null;
    this.onend = null;
    this.onstart = null;
    this.onaudiostart = null;
    this.onspeechstart = null;
    this._rec = null;
    this._chunks = [];
    this._stream = null;
    this._aborted = false;
    this._partialTimer = null;
    this._partialsDisabled = false;
    this._partialInFlight = false;
    this._lastPartial = '';
  }

  MobileSR.prototype._encoding = function(){
    if(this._mimeType && this._mimeType.indexOf('ogg') >= 0) return 'OGG_OPUS';
    if(this._mimeType && this._mimeType.indexOf('mp4') >= 0) return 'MP3';
    return 'WEBM_OPUS';
  };

  MobileSR.prototype._schedulePartial = function(){
    var self = this;
    if(self._partialsDisabled) return;
    self._partialTimer = setTimeout(function(){
      if(self._partialsDisabled) return;
      // v4 구간 전사가 소리를 받고 있으면 전체 재전송(v3)은 불필요
      if(self._live && self._live.levels.length){ self._schedulePartial(); return; }
      // Android Chrome 의 MediaRecorder 가 timeslice 무시하고 stop 까지 데이터 안 뱉는 버그 대응
      // requestData() 로 강제 flush — 호출 직후 ondataavailable 이 동기적으로 발화함
      try {
        if(self._rec && self._rec.state === 'recording'){
          self._rec.requestData();
        }
      } catch(_){}
      // requestData 의 ondataavailable 이 큐잉되므로 미세 대기
      setTimeout(function(){
        if(self._partialsDisabled) return;
        if(self._chunks.length < PARTIAL_MIN_CHUNKS || self._partialInFlight){
          self._schedulePartial();
          return;
        }
        self._partialInFlight = true;
        self._partialTranscribe().then(function(){
          self._partialInFlight = false;
          self._schedulePartial();
        }).catch(function(){
          self._partialInFlight = false;
          self._schedulePartial();
        });
      }, 150);
    }, PARTIAL_INTERVAL_MS);
  };

  MobileSR.prototype._partialTranscribe = async function(){
    if(this._partialsDisabled || !this._chunks.length) return;
    var snapshot = this._chunks.slice();
    var blob = new Blob(snapshot, {type: this._mimeType});
    var base64 = await blobToBase64(blob);
    if(this._partialsDisabled) return;
    var res = await fetch('/api/stt', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        audio: base64,
        lang: this.lang || 'en-US',
        encoding: this._encoding(),
        sampleRate: 48000
      })
    });
    if(this._partialsDisabled) return;
    var data = null;
    try { data = await res.json(); } catch(e){ return; }
    var transcript = (data && data.transcript) ? String(data.transcript).trim() : '';
    if(this._partialsDisabled) return;
    if(this._live && this._live.levels.length) return; // 그 사이 v4 가 시작됨 → v4 가 표시 담당
    if(transcript && transcript !== this._lastPartial && this.onresult){
      this._lastPartial = transcript;
      var fakeResult = { isFinal: false, length: 1, 0: { transcript: transcript, confidence: 0.8 } };
      var fakeResults = [fakeResult];
      fakeResults.length = 1;
      this.onresult({ results: fakeResults, resultIndex: 0 });
    }
  };

  MobileSR.prototype.start = function(){
    var self = this;
    self._aborted = false;
    self._chunks = [];
    self._partialsDisabled = false;
    self._partialInFlight = false;
    self._lastPartial = '';
    navigator.mediaDevices.getUserMedia({audio:true}).then(function(stream){
      self._stream = stream;
      var mimeType = '';
      var candidates = ['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/mp4'];
      for(var i=0;i<candidates.length;i++){
        if(MediaRecorder.isTypeSupported(candidates[i])){ mimeType = candidates[i]; break; }
      }
      try {
        self._rec = mimeType ? new MediaRecorder(stream, {mimeType:mimeType}) : new MediaRecorder(stream);
      } catch(e) {
        try { stream.getTracks().forEach(function(t){t.stop();}); } catch(_){}
        if(self.onerror) self.onerror({error:'audio-capture', message:e.message});
        fireEnd(self);
        return;
      }
      self._mimeType = self._rec.mimeType || 'audio/webm';
      self._rec.ondataavailable = function(e){
        if(e.data && e.data.size > 0) self._chunks.push(e.data);
      };
      self._rec.onstop = function(){
        if(self._live) self._live.close();
        try { stream.getTracks().forEach(function(t){t.stop();}); } catch(e){}
        // 부분 전사 중단 (final 과 경쟁 방지)
        self._partialsDisabled = true;
        if(self._partialTimer){ clearTimeout(self._partialTimer); self._partialTimer = null; }
        if(self._aborted){
          fireEnd(self);
          return;
        }
        self._transcribe();
      };
      self._rec.onerror = function(e){
        if(self.onerror) self.onerror({error:'audio-capture', message:(e && e.error && e.error.message) || 'recorder error'});
      };
      self._rec.start(1000);
      self._live = null;
      try {
        self._live = new LiveSTT(stream, self.lang || 'en-US', function(text){
          if(self._partialsDisabled || !text || text === self._lastPartial) return;
          self._lastPartial = text;
          if(self.onresult) self.onresult({ results: [{ isFinal: false, length: 1, 0: { transcript: text, confidence: 0.8 } }], resultIndex: 0 });
        }, async function(){
          try { if(self._rec.state === 'recording') self._rec.requestData(); } catch(_){}
          await new Promise(function(r){ setTimeout(r, 150); });
          if(!self._chunks.length) return '';
          var b64 = await blobToBase64(new Blob(self._chunks.slice(), {type: self._mimeType}));
          var res = await fetch('/api/stt', { method:'POST', headers:{'Content-Type':'application/json'},
            body: JSON.stringify({ audio: b64, lang: self.lang || 'en-US', encoding: self._encoding(), sampleRate: 48000 }) });
          var d = await res.json();
          return String((d && d.transcript) || '').trim();
        });
        self._live.begin().catch(function(){});
      } catch(_){}
      self._schedulePartial();
      if(self.onstart) self.onstart({});
      if(self.onaudiostart) self.onaudiostart({});
      if(self.onspeechstart) self.onspeechstart({});
    }).catch(function(err){
      var code = (err && err.name === 'NotAllowedError') ? 'not-allowed'
               : (err && err.name === 'NotFoundError') ? 'audio-capture'
               : 'service-not-allowed';
      if(self.onerror) self.onerror({error:code, message:(err && err.message) || ''});
      fireEnd(self);
    });
  };

  MobileSR.prototype.stop = function(){
    this._partialsDisabled = true;
    if(this._partialTimer){ clearTimeout(this._partialTimer); this._partialTimer = null; }
    try {
      if(this._rec && this._rec.state !== 'inactive') this._rec.stop();
    } catch(e) {}
  };

  MobileSR.prototype.abort = function(){
    this._aborted = true;
    this.stop();
  };

  MobileSR.prototype._transcribe = async function(){
    var self = this;
    try {
      // v4: 이미 구간별로 전사돼 있으므로 마지막 구간만 기다리면 끝
      if(self._live){
        var liveText = await self._live.finish();
        if(liveText){
          if(self.onresult) self.onresult({ results: [{ isFinal: true, length: 1, 0: { transcript: liveText, confidence: 0.9 } }], resultIndex: 0 });
          return; // finally 에서 fireEnd
        }
      }
      if(!self._chunks.length){
        return;
      }
      var blob = new Blob(self._chunks, {type: self._mimeType});
      var base64 = await blobToBase64(blob);
      var res = await fetch('/api/stt', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          audio: base64,
          lang: self.lang || 'en-US',
          encoding: self._encoding(),
          sampleRate: 48000
        })
      });
      var data = await res.json();
      var transcript = (data && data.transcript) ? String(data.transcript).trim() : '';
      // 폴백: 최종이 빈 결과라도 부분 전사가 텍스트를 잡았으면 그걸 final 로 사용
      // (Google 이 가끔 긴 오디오에 빈 응답 주는 경우 + 부분에서 이미 인식 성공한 케이스)
      if(!transcript && self._lastPartial){
        transcript = self._lastPartial;
      }
      if(transcript && self.onresult){
        var fakeResult = { isFinal: true, length: 1, 0: { transcript: transcript, confidence: 0.9 } };
        var fakeResults = [fakeResult];
        fakeResults.length = 1;
        self.onresult({ results: fakeResults, resultIndex: 0 });
      } else if(!transcript && self.onerror){
        self.onerror({error:'no-speech', message:'No speech detected'});
      }
    } catch(e) {
      if(self.onerror) self.onerror({error:'network', message:(e && e.message) || 'transcribe failed'});
    } finally {
      fireEnd(self);
    }
  };

  // 네이티브 SR 교체
  window.SpeechRecognition = MobileSR;
  window.webkitSpeechRecognition = MobileSR;
  window._mobileSRActive = true;
})();
