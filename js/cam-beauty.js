// 카메라 미리보기 화면 보정 (표시 전용)
// - CSS filter 는 화면에 그릴 때만 적용된다. MediaPipe 분석, drawImage 캡처, MediaRecorder 녹화는 원본 프레임을 그대로 쓴다.
// - 카메라 스트림(srcObject)이 붙은 video 에만 적용하고, 녹화본 재생(src)에는 적용하지 않는다.
(function () {
  if (window.__wcCamBeauty) return;
  window.__wcCamBeauty = true;

  var KEY = 'wc_cam_beauty';
  var EN = (document.documentElement.lang || 'ko').toLowerCase().indexOf('en') === 0;
  var LABEL = EN ? 'Soft filter' : '화면 보정';
  var ON = EN ? 'On' : '켜짐';
  var OFF = EN ? 'Off' : '꺼짐';
  var enabled = true;
  try { enabled = localStorage.getItem(KEY) !== '0'; } catch (e) {}

  // 피부결을 부드럽게: 원본 위에 살짝 흐린 상을 섞고(이목구비는 남김) 밝고 화사하게.
  // 사파리·아이폰은 video 에 SVG 필터가 안 먹을 수 있어 기본 CSS 필터만 쓴다.
  var UA = navigator.userAgent;
  var SAFARI = /iP(hone|ad|od)/.test(UA) || (/Safari/.test(UA) && !/Chrome|Chromium|Android/.test(UA));
  var LOOK = SAFARI
    ? 'brightness(1.24) contrast(0.9) saturate(1.08) blur(0.9px)'
    : 'url(#wc-soft-skin) brightness(1.23) contrast(0.92) saturate(1.1)';
  if (!SAFARI) {
    var holder = document.createElement('div');
    holder.setAttribute('aria-hidden', 'true');
    holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;';
    holder.innerHTML = '<svg width="0" height="0"><filter id="wc-soft-skin" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
      '<feGaussianBlur in="SourceGraphic" stdDeviation="3" edgeMode="duplicate" result="soft"/>' +
      '<feComposite in="SourceGraphic" in2="soft" operator="arithmetic" k1="0" k2="0.45" k3="0.55" k4="0.02"/>' +
      '</filter></svg>';
    document.body.appendChild(holder);
  }

  var css = document.createElement('style');
  css.textContent =
    'video.wc-beauty{filter:' + LOOK + ';}' +
    '.wc-beauty-btn{position:absolute;top:8px;right:8px;z-index:20;margin:0;padding:6px 10px;width:auto;min-width:0;' +
    'border:1px solid rgba(255,255,255,0.35);border-radius:14px;background:rgba(16,22,42,0.72);color:#fff;' +
    'font-family:"Noto Sans KR",sans-serif;font-size:11px;font-weight:700;line-height:1.2;letter-spacing:0;' +
    'white-space:nowrap;cursor:pointer;}' +
    '.wc-beauty-btn[aria-pressed="false"]{color:rgba(255,255,255,0.75);background:rgba(16,22,42,0.5);}' +
    '.wc-beauty-btn:focus-visible{outline:2px solid #fff;outline-offset:1px;}';
  document.head.appendChild(css);

  var items = [];

  function isCamera(v) {
    var s = v.srcObject;
    return !!(s && s.getVideoTracks && s.getVideoTracks().length);
  }

  // 부모가 좌우 반전(scaleX(-1))된 화면에서는 버튼 글자가 뒤집히지 않게 되돌린다
  function isMirrored(el) {
    var flip = 1;
    for (; el && el !== document.body; el = el.parentElement) {
      var m = /^matrix\(([^,]+)/.exec(getComputedStyle(el).transform);
      if (m && parseFloat(m[1]) < 0) flip = -flip;
    }
    return flip < 0;
  }

  function render(it) {
    var live = isCamera(it.video);
    it.video.classList.toggle('wc-beauty', live && enabled);
    it.btn.style.display = live ? '' : 'none';
    // 카메라 칸이 아주 좁으면(모바일 3인 화면 등) 짧은 문구로
    var w = it.video.parentElement ? it.video.parentElement.clientWidth : 0;
    var narrow = w > 0 && w < 130;
    it.btn.textContent = (narrow ? (EN ? 'Filter' : '보정') : LABEL) + ' ' + (enabled ? ON : OFF);
    it.btn.style.fontSize = narrow ? '10px' : '';
    it.btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  }

  function renderAll() { items.forEach(render); }

  function attach(v) {
    for (var i = 0; i < items.length; i++) if (items[i].video === v) return render(items[i]);
    var box = v.parentElement;
    if (!box) return;
    // 레이아웃을 건드리지 않도록, 기준이 되는 상위 칸을 찾아 그 안에 버튼을 놓는다
    if (getComputedStyle(box).position === 'static') box = v.offsetParent && v.offsetParent !== document.body ? v.offsetParent : box;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wc-beauty-btn';
    if (isMirrored(box)) btn.style.transform = 'scaleX(-1)';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      enabled = !enabled;
      try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch (err) {}
      renderAll();
    });
    box.appendChild(btn);
    var it = { video: v, btn: btn };
    items.push(it);
    render(it);
  }

  // 미디어 이벤트는 버블링되지 않으므로 캡처 단계에서 받는다
  ['loadedmetadata', 'playing', 'emptied'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      var v = e.target;
      if (!v || v.tagName !== 'VIDEO') return;
      if (isCamera(v)) attach(v);
      else renderAll();
    }, true);
  });

  // 이 파일보다 카메라가 먼저 켜진 경우
  Array.prototype.forEach.call(document.querySelectorAll('video'), function (v) {
    if (isCamera(v)) attach(v);
  });
})();
