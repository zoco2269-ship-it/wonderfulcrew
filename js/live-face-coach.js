/**
 * WonderfulCrew 실시간 얼굴 코칭 오버레이 (2026-08-17)
 * - 순수 additive: 기존 페이지 코드를 전혀 수정하지 않고 <script> 1줄로만 붙는다.
 * - 페이지가 카메라를 켜는 것을 밖에서 감시하다가, 비디오 오른쪽 빈 공간에 실시간 그래프 패널 표시.
 *   (공간 없으면 비디오 위 컴팩트 오버레이로 자동 전환)
 * - 모바일(폭 768px 이하·터치 기기)은 얼굴을 가리지 않게 카메라 "아래"에 가로로 긴 패널로 표시 (2026-12-24)
 * - 어떤 단계에서든 실패하면 조용히 아무 것도 하지 않는다 (기존 기능 영향 0).
 * - 분석은 브라우저 내 MediaPipe FaceLandmarker + 자체 오디오 볼륨 측정 (서버·API 비용 0).
 */
(function(){
  'use strict';
  try {
    // 대상 페이지의 비디오 id — 여기 없는 페이지에선 즉시 종료
    var VIDEO_IDS = ['vid', 'cam-video'];

    var EN = false;
    try {
      EN = (document.documentElement && document.documentElement.lang === 'en') ||
           /-en(\.html)?$/.test(location.pathname || '');
    } catch(e) {}

    var MSG = EN ? {
      title: 'LIVE AI ANALYSIS',
      smile: 'Smile', gaze: 'Eye contact', tilt: 'Posture', voice: 'Voice',
      loading: 'Preparing analysis...',
      noFace: 'Keep your face in view',
      smileLow: '😊 Smile brighter!',
      gazeOff: '👀 Look at the camera',
      tiltOff: '📐 Keep your head straight',
      voiceLow: '🎙 Speak up a little',
      good: '✨ Great! Keep it up',
      pace: 'Pace', paceSlow: 'Slow', paceOk: 'Good', paceFast: 'Fast', paceTip: { slow: '⏩ Speak a little faster', fast: '⏸ Slow down a little' },
      bubbleLow: '😊 Lift those corners!',
      bubbleGood: '😊 Great smile!'
    } : {
      title: 'AI 실시간 분석',
      smile: '미소', gaze: '시선', tilt: '기울기', voice: '목소리',
      loading: '분석 준비 중...',
      noFace: '얼굴이 화면에 보이게 해주세요',
      smileLow: '😊 입꼬리 더 올려주세요!',
      gazeOff: '👀 시선을 카메라에 두세요',
      tiltOff: '📐 고개를 반듯하게',
      voiceLow: '🎙 목소리를 조금 더 크게',
      good: '✨ 아주 좋아요! 유지하세요',
      pace: '속도', paceSlow: '느림', paceOk: '적당', paceFast: '빠름', paceTip: { slow: '⏩ 조금 더 빠르게 말해보세요', fast: '⏸ 조금 천천히 말해보세요' },
      bubbleLow: '😊 입꼬리 올려주세요!',
      bubbleGood: '😊 미소 아주 좋아요!'
    };

    var videoEl = null, landmarker = null, loadingStarted = false, loadFailed = false;
    var box = null, msgEl = null, dotEl = null, mode = ''; // 'side' | 'over' | 'below'(모바일), 스몰톡은 PC도 'below'
    var fills = {}, vals = {};
    var ema = { smile: null, gaze: null, tilt: null, voice: null };
    // 자체 오디오 볼륨 측정 (실패 시 목소리 바만 숨김 — 다른 기능 영향 X)
    var audioStream = null, analyser = null, audioBuf = null, audioFailed = false;

    function findVideo(){
      for (var i = 0; i < VIDEO_IDS.length; i++) {
        var v = document.getElementById(VIDEO_IDS[i]);
        if (v && v.tagName === 'VIDEO') return v;
      }
      return null;
    }

    function isLive(v){
      try {
        if (!v || !v.srcObject || v.readyState < 2 || !v.videoWidth) return false;
        var ts = v.srcObject.getVideoTracks ? v.srcObject.getVideoTracks() : [];
        for (var i = 0; i < ts.length; i++) if (ts[i].readyState === 'live') return true;
        return false;
      } catch(e) { return false; }
    }

    function barRow(key, label, big){
      var h = big ? 9 : 5, fs = big ? '0.78rem' : '0.68rem', lw = big ? 64 : EN ? 70 : 34;
      return '<div style="display:flex;align-items:center;gap:8px;margin-bottom:' + (big ? 10 : 4) + 'px;">' +
        '<span style="font-size:' + fs + ';color:rgba(255,255,255,0.82);width:' + lw + 'px;flex-shrink:0;white-space:nowrap;">' + label + '</span>' +
        '<div style="flex:1;height:' + h + 'px;border-radius:' + h + 'px;background:rgba(255,255,255,0.16);overflow:hidden;">' +
          '<div id="wcfc-f-' + key + '" style="height:100%;width:0%;border-radius:' + h + 'px;background:#5BD08A;transition:width .25s,background .25s;"></div>' +
        '</div>' +
        (big ? '<span id="wcfc-v-' + key + '" style="font-size:0.78rem;font-weight:800;color:#FFE3A0;width:30px;text-align:right;flex-shrink:0;">–</span>' : '') +
      '</div>';
    }

    // 모바일 여부 — PC 웹은 기존 side/over 동작 그대로 유지
    function isMobileView(){
      try {
        return window.innerWidth <= 768 ||
               !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
      } catch(e) { return false; }
    }
    // 모바일 패널을 붙일 카메라 영역 (이 요소 바로 다음에 삽입)
    function cameraArea(){
      return (videoEl.closest && videoEl.closest('.video-area,.cam-area,.cam-wrap,.cam-box')) || videoEl.parentElement;
    }
    // data-coach-below 표시가 있는 페이지(스몰톡): PC에서도 항상 두 카드 아래에 가로로 넓게 표시
    function alwaysBelow(){
      return !!(videoEl && videoEl.closest && videoEl.closest('[data-coach-below]'));
    }
    // 카메라 옆 전용 칸(#coach-slot)이 있는 페이지(스몰톡): PC에서는 그 칸 안에 지표를 표시
    function sideSlot(){ return isMobileView() ? null : document.getElementById('coach-slot'); }
    // 말 속도: 음성 인식을 쓰는 페이지가 window.wcSpeechPace(분당 단어 수)를 넣어줄 때만 표시
    function hasPace(){ return !!document.querySelector('[data-coach-pace]'); }
    function slotRow(key, label){
      return '<div style="display:flex;align-items:center;gap:10px;">' +
        '<span style="font-size:13px;color:rgba(255,255,255,0.85);width:44px;flex-shrink:0;white-space:nowrap;">' + label + '</span>' +
        '<div style="flex:1;height:8px;border-radius:8px;background:rgba(255,255,255,0.16);overflow:hidden;">' +
          '<div id="wcfc-f-' + key + '" style="height:100%;width:0%;border-radius:8px;background:#5BD08A;transition:width .25s,background .25s;"></div>' +
        '</div>' +
        '<span id="wcfc-v-' + key + '" style="font-size:13px;font-weight:800;color:#FFE3A0;width:32px;text-align:right;flex-shrink:0;white-space:nowrap;">–</span>' +
      '</div>';
    }
    function buildSlot(){
      box.style.cssText = 'display:none;pointer-events:none;box-sizing:border-box;width:100%;height:100%;padding:12px 16px;text-align:left;overflow:hidden;' +
        'background:#086361;border:1px solid rgba(201,168,76,0.45);border-radius:12px;font-family:"Noto Sans KR",sans-serif;';
      box.innerHTML =
        '<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%;line-height:1.3;">' +
          '<div style="display:flex;align-items:center;gap:7px;">' +
            '<span id="wcfc-dot" style="width:8px;height:8px;border-radius:50%;background:#E8524A;flex-shrink:0;"></span>' +
            '<span style="font-size:12px;font-weight:800;letter-spacing:0.06em;color:#FFE3A0;white-space:nowrap;">' + MSG.title + '</span>' +
          '</div>' +
          slotRow('smile', MSG.smile) + slotRow('gaze', EN ? 'Eyes' : MSG.gaze) + slotRow('tilt', MSG.tilt) + slotRow('voice', MSG.voice) +
          (hasPace() ? slotRow('pace', MSG.pace) : '') +
          '<div id="wcfc-msg" style="font-size:13px;font-weight:700;color:#fff;line-height:18px;height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>' +
        '</div>';
    }
    // 분당 100~170단어를 대화하기 좋은 영어 속도로 본다
    function paceState(){
      var p = window.wcSpeechPace;
      if (!(p > 0)) return null;
      return p < 100 ? 'slow' : (p > 170 ? 'fast' : 'ok');
    }
    function setPace(){
      try {
        if (!fills.pace) return;
        var st = paceState();
        fills.pace.style.width = st ? Math.max(8, Math.min(100, Math.round(window.wcSpeechPace / 2.4))) + '%' : '0%';
        fills.pace.style.background = st === 'ok' ? '#5BD08A' : '#F4B23E';
        vals.pace.textContent = !st ? '–' : (st === 'ok' ? MSG.paceOk : (st === 'slow' ? MSG.paceSlow : MSG.paceFast));
      } catch(e) {}
    }
    function barCol(key, label){
      return '<div id="wcfc-c-' + key + '" style="min-width:0;">' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:3px;margin-bottom:4px;white-space:nowrap;line-height:1.3;">' +
          '<span style="font-size:' + (EN ? 11 : 12) + 'px;color:rgba(255,255,255,0.82);">' + label + '</span>' +
          '<span id="wcfc-v-' + key + '" style="font-size:12px;font-weight:800;color:#FFE3A0;">–</span>' +
        '</div>' +
        '<div style="height:6px;border-radius:6px;background:rgba(255,255,255,0.16);overflow:hidden;">' +
          '<div id="wcfc-f-' + key + '" style="height:100%;width:0%;border-radius:6px;background:#5BD08A;transition:width .25s,background .25s;"></div>' +
        '</div>' +
      '</div>';
    }
    function buildBelow(narrow){ // narrow: 카드 안쪽 등 좁은 칸 → 막대 2×2
      box.style.cssText = 'display:none;pointer-events:none;box-sizing:border-box;flex-shrink:0;' +
        'width:' + (narrow ? '100%' : 'calc(100% - 28px)') + ';max-width:480px;margin:0 auto 10px;padding:9px 12px;text-align:left;' +
        'background:#086361;border:1px solid rgba(201,168,76,0.45);border-radius:12px;' +
        'font-family:"Noto Sans KR",sans-serif;';
      box.innerHTML =
        '<div style="display:flex;align-items:center;gap:6px;height:22px;margin-bottom:5px;white-space:nowrap;">' +
          '<span id="wcfc-dot" style="width:7px;height:7px;border-radius:50%;background:#E8524A;flex-shrink:0;"></span>' +
          '<span style="font-size:' + (narrow ? '10px;letter-spacing:0' : '11px;letter-spacing:0.06em') + ';font-weight:800;color:#FFE3A0;">' + MSG.title + '</span>' +
          '<span id="wcfc-pill" style="visibility:hidden;margin-left:auto;font-size:' + (narrow ? '10px;padding:3px 7px' : '11px;padding:3px 9px') + ';font-weight:800;line-height:1.3;min-width:0;overflow:hidden;text-overflow:ellipsis;border-radius:12px;"></span>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(' + (narrow ? 2 : (hasPace() ? 5 : 4)) + ',minmax(0,1fr));gap:7px ' + (hasPace() ? 8 : 12) + 'px;">' +
          barCol('smile', MSG.smile) + barCol('gaze', EN ? 'Eyes' : MSG.gaze) +
          barCol('tilt', MSG.tilt) + barCol('voice', MSG.voice) +
          (hasPace() ? barCol('pace', MSG.pace) : '') +
        '</div>' +
        '<div id="wcfc-msg" style="font-size:13px;font-weight:700;color:#fff;line-height:18px;height:18px;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>';
    }

    function buildOverlay(newMode){
      if (box && mode === newMode) return;
      if (box) { try { box.remove(); } catch(e) {} box = null; }
      mode = newMode;
      hideBubble();
      if (mode === 'slot') {
        box = document.createElement('div');
        box.id = 'wc-face-coach';
        buildSlot();
        sideSlot().appendChild(box);
        bindEls();
        return;
      }
      if (mode === 'below') {
        box = document.createElement('div');
        box.id = 'wc-face-coach';
        var area = cameraArea();
        buildBelow((area.offsetWidth || 360) < 300);
        area.parentNode.insertBefore(box, area.nextSibling);
        area.classList.add('wcfc-below'); // 페이지별 높이 조정용 훅
        bindEls();
        return;
      }
      var big = (mode === 'side');
      box = document.createElement('div');
      box.id = 'wc-face-coach';
      box.style.cssText = 'position:fixed;z-index:9000;display:none;pointer-events:none;' +
        'background:rgba(8,97,99,0.88);backdrop-filter:blur(6px);border:1px solid rgba(201,168,76,0.45);' +
        'border-radius:14px;padding:' + (big ? '18px 20px' : '8px 12px') + ';' +
        'width:' + (big ? '280px' : EN ? '216px' : '180px') + ';' +
        'font-family:"Noto Sans KR",sans-serif;box-shadow:0 8px 30px rgba(0,0,0,0.4);';
      box.innerHTML =
        '<div style="display:flex;align-items:center;gap:7px;margin-bottom:' + (big ? '14px' : '6px') + ';">' +
          '<span id="wcfc-dot" style="width:8px;height:8px;border-radius:50%;background:#E8524A;display:inline-block;"></span>' +
          '<span style="font-size:' + (big ? '0.74rem' : '0.66rem') + ';font-weight:800;letter-spacing:0.12em;color:#FFE3A0;">' + MSG.title + '</span>' +
        '</div>' +
        barRow('smile', MSG.smile, big) +
        barRow('gaze', MSG.gaze, big) +
        barRow('tilt', MSG.tilt, big) +
        '<div id="wcfc-voicerow">' + barRow('voice', MSG.voice, big) + '</div>' +
        '<div id="wcfc-msg" style="font-size:' + (big ? '0.86rem' : '0.72rem') + ';font-weight:700;color:#fff;line-height:1.5;margin-top:' + (big ? '6px' : '2px') + ';"></div>';
      document.body.appendChild(box);
      bindEls();
    }

    function bindEls(){
      ['smile','gaze','tilt','voice','pace'].forEach(function(k){
        fills[k] = document.getElementById('wcfc-f-' + k);
        vals[k] = document.getElementById('wcfc-v-' + k);
      });
      msgEl = document.getElementById('wcfc-msg');
      dotEl = document.getElementById('wcfc-dot');
      if (audioFailed) hideVoiceRow();
    }

    // 입꼬리 옆 말풍선 — 녹화 영상에는 안 남는 화면 전용 레이어
    var bubble = null;
    function ensureBubble(){
      if (bubble) return;
      bubble = document.createElement('div');
      bubble.id = 'wc-face-bubble';
      bubble.style.cssText = 'position:fixed;z-index:9001;display:none;pointer-events:none;' +
        'font-family:"Noto Sans KR",sans-serif;font-size:0.78rem;font-weight:800;white-space:nowrap;' +
        'padding:6px 12px;border-radius:14px;box-shadow:0 4px 14px rgba(0,0,0,0.3);transition:opacity .2s;';
      document.body.appendChild(bubble);
    }
    // 미소가 약할 때: 카메라 화면 "안쪽 아래"에 뜨는 작은 말풍선 (모든 화면 공통, 녹화에는 안 남음)
    var smileBar = null;
    function showSmileBar(){
      var host = videoEl.parentElement;
      if (!host) return;
      if (!smileBar) {
        smileBar = document.createElement('div');
        smileBar.id = 'wc-smile-bar';
        smileBar.textContent = MSG.smileLow;
      }
      if (smileBar.parentElement !== host) {
        if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
        host.appendChild(smileBar);
      }
      var size = (host.clientWidth || 300) < 260 ? 11 : 13;
      smileBar.style.cssText = 'position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:15;pointer-events:none;box-sizing:border-box;' +
        'padding:5px 12px;border-radius:14px;background:rgba(244,178,62,0.96);color:#2B1A00;text-align:center;white-space:nowrap;' +
        'box-shadow:0 3px 10px rgba(0,0,0,0.3);font-family:"Noto Sans KR",sans-serif;font-weight:800;line-height:1.35;font-size:' + size + 'px;';
    }
    function hideSmileBar(){ if (smileBar) smileBar.style.display = 'none'; }
    function hideBubble(){
      hideSmileBar();
      try {
        if (bubble) bubble.style.display = 'none';
        var pill = document.getElementById('wcfc-pill');
        if (pill) pill.style.visibility = 'hidden';
      } catch(e) {}
    }
    // 정규화 좌표(0~1) → 화면 픽셀 (object-fit:cover + scaleX(-1) 미러 반영)
    function mouthToScreen(nx, ny){
      try {
        var r = videoEl.getBoundingClientRect();
        var vw = videoEl.videoWidth, vh = videoEl.videoHeight;
        if (!vw || !vh || !r.width) return null;
        var scale = Math.max(r.width / vw, r.height / vh);
        var dw = vw * scale, dh = vh * scale;
        var ox = (dw - r.width) / 2, oy = (dh - r.height) / 2;
        var px = nx * dw - ox, py = ny * dh - oy;
        px = r.width - px; // 미러
        if (px < 0 || px > r.width || py < 0 || py > r.height) return null;
        return { x: r.left + px, y: r.top + py, rect: r };
      } catch(e) { return null; }
    }
    function updateBubble(lm, smileVal){
      try {
        var good = smileVal >= 60, low = smileVal < 40;
        if (low) { hideBubble(); showSmileBar(); return; }
        hideSmileBar();
        // 스몰톡: 패널 안 안내 문구와 중복되므로 칭찬 말풍선은 띄우지 않음
        if (alwaysBelow()) { hideBubble(); return; }
        // 모바일: 말풍선도 얼굴·점수판을 덮지 않게 패널 안 오른쪽 위에 표시
        var pill = (mode === 'below') ? document.getElementById('wcfc-pill') : null;
        if (pill) {
          if (!good) { hideBubble(); return; }
          pill.textContent = MSG.bubbleGood;
          pill.style.background = 'rgba(91,208,138,0.95)';
          pill.style.color = '#0d3320';
          pill.style.visibility = 'visible';
          return;
        }
        ensureBubble();
        if (!good || !lm || !lm[13]) { hideBubble(); return; }
        var p = mouthToScreen(lm[13].x, lm[13].y);
        if (!p) { hideBubble(); return; }
        bubble.textContent = MSG.bubbleGood;
        bubble.style.background = 'rgba(91,208,138,0.95)';
        bubble.style.color = '#0d3320';
        var bw = bubble.offsetWidth || 150, bhh = bubble.offsetHeight || 30;
        bubble.style.left = Math.round(p.rect.left + (p.rect.width - bw) / 2) + 'px';
        if (p.rect.width < 420) {
          // 작은 화면(스몰톡): 영상 바로 아래 — 다크 배경 위라 눈에 잘 띔
          bubble.style.top = Math.round(p.rect.top + p.rect.height + 6) + 'px';
        } else {
          // 큰 화면(비디오면접): 영상 "안쪽" 중간 하단 (얼굴 아래) — 아래 버튼들과 안 겹침
          bubble.style.top = Math.round(p.rect.top + p.rect.height - bhh - 14) + 'px';
        }
        bubble.style.display = 'block';
      } catch(e) {}
    }

    // 깜빡이는 점 (전역 1개 타이머)
    setInterval(function(){
      try { if (dotEl) dotEl.style.opacity = (dotEl.style.opacity === '0.25') ? '1' : '0.25'; } catch(e) {}
    }, 700);

    function pickModeAndPosition(){
      try {
        var r = videoEl.getBoundingClientRect();
        if (alwaysBelow() || isMobileView()) {
          // 문서 흐름 안에 들어가므로 좌표 계산·스크롤 숨김 불필요
          if (r.width < 40 || r.height < 40) { if (box) box.style.display = 'none'; return false; }
          buildOverlay(sideSlot() ? 'slot' : 'below');
          return true;
        }
        if (r.width < 40 || r.height < 40 || r.bottom < 60 || r.top > window.innerHeight - 60) {
          if (box) box.style.display = 'none';
          return false;
        }
        var spaceRight = window.innerWidth - r.right;
        var wantMode = spaceRight >= 320 ? 'side' : 'over';
        buildOverlay(wantMode);
        if (wantMode === 'side') {
          box.style.left = Math.round(r.right + 24) + 'px';
          box.style.top = Math.round(Math.max(8, Math.min(r.top + 4, window.innerHeight - (box.offsetHeight || 260) - 8))) + 'px';
        } else {
          box.style.left = Math.round(r.left + 8) + 'px';
          box.style.top = Math.round(Math.max(r.top + 8, r.bottom - (box.offsetHeight || 110) - 58)) + 'px'; // 맨 아래 미소 안내 띠 자리를 비움
        }
        return true;
      } catch(e) { return false; }
    }

    function barColor(v){ return v >= 60 ? '#5BD08A' : (v >= 40 ? '#F4B23E' : '#E8524A'); }

    function setBar(key, v){
      try {
        if (!fills[key]) return;
        var n = Math.round(v);
        fills[key].style.width = n + '%';
        fills[key].style.background = barColor(n);
        if (vals[key]) vals[key].textContent = n;
      } catch(e) {}
    }

    var loadAttempts = 0;
    // ★ 격리 iframe 안에서 tasks-vision 로딩 — 페이지의 구버전 @mediapipe/face_mesh(전역 Module 오염)와
    //   같은 전역에서 초기화되면 "Module.arguments has been replaced" abort 로 랜덤 실패 (스몰톡에서 재현·확정).
    //   iframe 은 별도 전역이라 충돌 원천 차단. landmarker 객체는 부모에서 그대로 호출 가능.
    var lmFrame = null;
    function createLandmarkerIsolated(){
      return new Promise(function(resolve, reject){
        try {
          if (lmFrame && lmFrame.parentNode) lmFrame.parentNode.removeChild(lmFrame);
          lmFrame = document.createElement('iframe');
          lmFrame.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden;';
          lmFrame.setAttribute('aria-hidden', 'true');
          var timer = setTimeout(function(){ reject(new Error('lm-frame timeout')); }, 45000);
          document.body.appendChild(lmFrame);
          // src 없는 same-origin iframe 은 append 직후 바로 접근 가능
          setTimeout(function(){
            try {
              var w = lmFrame.contentWindow, d = lmFrame.contentDocument;
              if (!w || !d || !d.body) { clearTimeout(timer); reject(new Error('lm-frame doc')); return; }
              w.__lmDone = function(lm){ clearTimeout(timer); resolve(lm); };
              w.__lmFail = function(e){ clearTimeout(timer); reject(e); };
              var sc = d.createElement('script');
              sc.type = 'module';
              sc.textContent =
                "import { FaceLandmarker, FilesetResolver } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.20/vision_bundle.mjs';\n" +
                "(async function(){\n" +
                "  try {\n" +
                "    const fs = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.20/wasm');\n" +
                "    const opts = gpu => ({ baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task', delegate: gpu ? 'GPU' : undefined }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true });\n" +
                "    let lm; try { lm = await FaceLandmarker.createFromOptions(fs, opts(true)); } catch(e) { lm = await FaceLandmarker.createFromOptions(fs, opts(false)); }\n" +
                "    window.__lmDone(lm);\n" +
                "  } catch(e) { window.__lmFail(e); }\n" +
                "})();";
              d.body.appendChild(sc);
            } catch(e) { clearTimeout(timer); reject(e); }
          }, 0);
        } catch(e) { reject(e); }
      });
    }
    function ensureLandmarker(){
      if (landmarker || loadingStarted || loadFailed) return;
      if (!document.body) return;
      loadingStarted = true;
      loadAttempts++;
      createLandmarkerIsolated()
        .then(function(lm){ landmarker = lm; })
        .catch(function(){
          // 일시 네트워크·GPU 실패 대비 자동 재시도 (4초 간격, 최대 5회 후 패널 숨김)
          if (loadAttempts >= 5) { loadFailed = true; if (box) box.style.display = 'none'; hideBubble(); }
          else setTimeout(function(){ loadingStarted = false; }, 4000);
        });
    }

    function ensureAudio(){
      if (analyser || audioFailed || audioStream === 'pending') return;
      audioStream = 'pending';
      try {
        navigator.mediaDevices.getUserMedia({ audio: true }).then(function(st){
          try {
            audioStream = st;
            var AC = window.AudioContext || window.webkitAudioContext;
            var ac = new AC();
            var src = ac.createMediaStreamSource(st);
            if (ac.state === 'suspended') { ac.resume().catch(function(){}); document.addEventListener('pointerdown', function(){ ac.resume().catch(function(){}); }, { once: true }); }
            analyser = ac.createAnalyser();
            analyser.fftSize = 512;
            src.connect(analyser);
            audioBuf = new Uint8Array(analyser.frequencyBinCount);
          } catch(e) { audioFailed = true; stopAudio(); }
        }).catch(function(){ audioFailed = true; audioStream = null; hideVoiceRow(); });
      } catch(e) { audioFailed = true; audioStream = null; hideVoiceRow(); }
    }

    function hideVoiceRow(){
      try { var vr = document.getElementById('wcfc-voicerow'); if (vr) vr.style.display = 'none';
        var vc = document.getElementById('wcfc-c-voice'); if (vc) vc.style.display = 'none'; } catch(e) {}
    }

    function stopAudio(){
      try {
        if (audioStream && audioStream !== 'pending' && audioStream.getTracks) {
          audioStream.getTracks().forEach(function(t){ try { t.stop(); } catch(e) {} });
        }
      } catch(e) {}
      audioStream = null; analyser = null; audioBuf = null;
    }

    function voiceScore(){
      try {
        if (!analyser || !audioBuf) return null;
        analyser.getByteFrequencyData(audioBuf);
        var sum = 0;
        for (var i = 0; i < audioBuf.length; i++) sum += audioBuf[i];
        var avg = sum / audioBuf.length; // 0~255, 일반 발화 시 ~20-60
        return Math.max(0, Math.min(100, Math.round(avg * 2.2)));
      } catch(e) { return null; }
    }

    function analyze(){
      try {
        if (!box || box.style.display === 'none' || !isLive(videoEl)) return;
        // 목소리 막대는 얼굴이 안 잡혀도, 준비 중에도 바로 움직인다
        var vs = voiceScore();
        if (vs != null) { ema.voice = (ema.voice == null) ? vs : (ema.voice * 0.5 + vs * 0.5); setBar('voice', ema.voice); }
        if (!landmarker) {
          // 모델 로딩 중 표시 — 값 없이 조용히 죽은 것처럼 보이는 상태 방지
          if (msgEl && !loadFailed) msgEl.textContent = MSG.loading;
          return;
        }
        var res = landmarker.detectForVideo(videoEl, performance.now());
        if (!res || !res.faceBlendshapes || !res.faceBlendshapes[0]) {
          if (msgEl) msgEl.textContent = MSG.noFace;
          setBar('smile', 0); setBar('gaze', 0); setBar('tilt', 0);
          hideBubble();
          return;
        }
        var b = {};
        res.faceBlendshapes[0].categories.forEach(function(c){ b[c.categoryName] = c.score; });
        // interview-check 와 동일한 산식 (미소·시선)
        var smile = Math.max(0, Math.min(100, ((b.mouthSmileLeft || 0) + (b.mouthSmileRight || 0)) / 2 * 150));
        var gazeRaw = Math.max(b.eyeLookInLeft||0, b.eyeLookOutLeft||0, b.eyeLookInRight||0, b.eyeLookOutRight||0,
                               b.eyeLookUpLeft||0, b.eyeLookDownLeft||0, b.eyeLookUpRight||0, b.eyeLookDownRight||0);
        var gaze = Math.max(0, Math.min(100, 100 * (1 - Math.max(0, gazeRaw - 0.08) / 0.55)));
        // 기울기 — 양쪽 눈꼬리 landmark(33, 263) 의 수평 각도
        var tilt = 100;
        try {
          var lm = res.faceLandmarks && res.faceLandmarks[0];
          if (lm && lm[33] && lm[263]) {
            var dx = lm[263].x - lm[33].x, dy = lm[263].y - lm[33].y;
            var deg = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI);
            if (deg > 90) deg = Math.abs(180 - deg);
            tilt = Math.max(0, Math.min(100, 100 - Math.max(0, deg - 1) * 6));
          }
        } catch(e) {}
        ema.smile = (ema.smile == null) ? smile : (ema.smile * 0.6 + smile * 0.4);
        ema.gaze = (ema.gaze == null) ? gaze : (ema.gaze * 0.6 + gaze * 0.4);
        ema.tilt = (ema.tilt == null) ? tilt : (ema.tilt * 0.6 + tilt * 0.4);

        setBar('smile', ema.smile); setBar('gaze', ema.gaze); setBar('tilt', ema.tilt);
        setPace();
        updateBubble(res.faceLandmarks && res.faceLandmarks[0], Math.round(ema.smile));

        if (msgEl) {
          var s = Math.round(ema.smile), g = Math.round(ema.gaze), t = Math.round(ema.tilt);
          if (s < 40) msgEl.textContent = '\u00A0'; // 카메라 안쪽 안내 띠에 크게 표시 중
          else if (g < 55) msgEl.textContent = MSG.gazeOff;
          else if (t < 55) msgEl.textContent = MSG.tiltOff;
          else if (ema.voice != null && ema.voice < 20) msgEl.textContent = MSG.voiceLow;
          else if (fills.pace && MSG.paceTip[paceState()]) msgEl.textContent = MSG.paceTip[paceState()];
          else msgEl.textContent = MSG.good;
        }
      } catch(e) {}
    }

    // 메인 감시 루프 — 카메라 꺼져 있으면 조용히 대기, 켜지면 패널 표시
    var analyzeTimer = null;
    setInterval(function(){
      try {
        if (!videoEl) videoEl = findVideo();
        if (!videoEl) return;
        if (isLive(videoEl)) {
          ensureLandmarker();
          ensureAudio();
          if (pickModeAndPosition() && !loadFailed) box.style.display = 'block';
          if (!analyzeTimer) analyzeTimer = setInterval(analyze, 160);
        } else {
          if (box) box.style.display = 'none';
          hideBubble();
          if (analyzeTimer) { clearInterval(analyzeTimer); analyzeTimer = null; }
          ema = { smile: null, gaze: null, tilt: null, voice: null };
          if (analyser) stopAudio();
        }
      } catch(e) {}
    }, 500);
  } catch(e) { /* 어떤 오류도 밖으로 새지 않게 — 기존 페이지 보호 */ }
})();
