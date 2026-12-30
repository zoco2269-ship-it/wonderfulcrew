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

  // 피부 잔결만 정리: 원본과 흐린 상의 차이(디테일) 중 작은 것만 줄이고, 큰 것(눈·코·입·머리카락 윤곽)은 그대로 둔다.
  // 전체를 흐리거나 대비를 낮추면 얼굴이 뿌옇게 보이므로 하지 않는다.
  // 사파리·아이폰은 video 에 SVG 필터가 안 먹을 수 있어 기본 CSS 필터만 쓴다.
  var UA = navigator.userAgent;
  var SAFARI = /iP(hone|ad|od)/.test(UA) || (/Safari/.test(UA) && !/Chrome|Chromium|Android/.test(UA));
  var LOOK = SAFARI
    ? 'brightness(1.18) contrast(1.02) saturate(1.08)'
    : 'url(#wc-soft-skin) brightness(1.18) contrast(1.02) saturate(1.08)';
  if (!SAFARI) {
    var curve = [];
    for (var n = 0; n <= 100; n++) {
      var d = (n / 100 - 0.5) * 2;                                  // 디테일 크기 -1 ~ 1
      var keep = Math.max(0, Math.min(1, (Math.abs(d) - 0.03) / 0.07)); // 작으면 0, 윤곽이면 1
      curve.push((0.5 + d * (0.35 + 0.65 * keep) / 2).toFixed(4));
    }
    var table = curve.join(' ');
    var holder = document.createElement('div');
    holder.setAttribute('aria-hidden', 'true');
    holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;';
    holder.innerHTML = '<svg width="0" height="0"><filter id="wc-soft-skin" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
      '<feGaussianBlur in="SourceGraphic" stdDeviation="3" edgeMode="duplicate" result="blurred"/><feMerge result="soft"><feMergeNode in="SourceGraphic"/><feMergeNode in="blurred"/></feMerge>' +
      '<feComponentTransfer in="soft" result="inv"><feFuncR type="linear" slope="-1" intercept="1"/><feFuncG type="linear" slope="-1" intercept="1"/><feFuncB type="linear" slope="-1" intercept="1"/></feComponentTransfer>' +
      '<feComposite in="SourceGraphic" in2="inv" operator="arithmetic" k1="0" k2="0.5" k3="0.5" k4="0" result="detail"/>' +
      '<feComponentTransfer in="detail" result="kept"><feFuncR type="table" tableValues="' + table + '"/><feFuncG type="table" tableValues="' + table + '"/><feFuncB type="table" tableValues="' + table + '"/></feComponentTransfer>' +
      '<feComposite in="soft" in2="kept" operator="arithmetic" k1="0" k2="1" k3="2" k4="-1"/>' +
      '</filter></svg>';
    document.body.appendChild(holder);
  }

  var css = document.createElement('style');
  css.textContent =
    'video.wc-beauty{filter:' + LOOK + ';}' +
    // 글자 없는 작은 아이콘. PC에서는 카메라 위에 마우스를 올렸을 때만 보인다(화면 녹화에 안 걸리게)
    '.wc-beauty-btn{position:absolute;top:8px;right:8px;z-index:20;margin:0;padding:0;width:30px;height:30px;min-width:0;' +
    'display:flex;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,0.3);border-radius:50%;' +
    'background:rgba(16,22,42,0.55);color:#fff;font-size:14px;line-height:1;cursor:pointer;opacity:0.6;transition:opacity .15s;}' +
    '.wc-beauty-btn[aria-pressed="false"]{filter:grayscale(1);}' +
    '@media(hover:hover){.wc-beauty-btn{opacity:0;}*:hover>.wc-beauty-btn,.wc-beauty-btn:focus-visible{opacity:1;}}' +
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
    it.btn.textContent = '✨';
    it.btn.title = LABEL + ' ' + (enabled ? ON : OFF);
    it.btn.setAttribute('aria-label', LABEL);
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
