// 휴대폰 첫 화면 "앱 설치" 안내 바 (추가 전용, 모바일에서만 표시)
(function(){
  var ua = navigator.userAgent;
  var iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var android = /Android/.test(ua);
  if (!iOS && !android) return;
  if (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches) return;
  try { if (sessionStorage.getItem('wcInstallClosed')) return; } catch(e){}

  var kakao = /KAKAOTALK/i.test(ua);
  var inApp = kakao || /NAVER\(|Instagram|FBAN|FBAV|Line\//i.test(ua);
  var samsung = /SamsungBrowser/.test(ua);
  var prompt = null, bar;
  addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); prompt = e; });
  addEventListener('appinstalled', function(){ if (bar) bar.remove(); });

  function guide(){
    if (inApp) return iOS
      ? '지금 화면에서는 설치할 수 없습니다. 메뉴에서 <b>Safari로 열기</b>(또는 다른 브라우저로 열기)를 누른 뒤 다시 시도해 주세요.'
      : '지금 화면에서는 설치할 수 없습니다. 메뉴에서 <b>다른 브라우저로 열기</b>를 눌러 크롬에서 다시 시도해 주세요.';
    if (iOS) return '<b>공유 버튼</b>(네모에 위 화살표)을 누르고<br><b>홈 화면에 추가</b>를 선택하세요.';
    if (samsung) return '화면 아래 <b>메뉴(≡)</b>를 누르고<br><b>현재 페이지 추가 → 홈 화면</b>을 선택하세요.';
    return '오른쪽 위 <b>점 3개(⋮)</b>를 누르고<br><b>홈 화면에 추가</b>를 선택하세요.';
  }

  function onInstall(){
    if (prompt) {
      var p = prompt; prompt = null;
      p.prompt();
      return;
    }
    var here = location.href.split('#')[0];
    if (kakao) location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(here);
    else if (inApp && android) location.href = 'intent://' + here.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end';
    var g = document.getElementById('wcInstallGuide');
    g.innerHTML = guide();
    g.style.display = 'block';
  }

  function show(){
    bar = document.createElement('div');
    bar.id = 'wcInstallBar';
    bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:9000;background:#fff;color:#123B3C;border:2px solid #1FBBB8;border-radius:16px;box-shadow:0 10px 30px rgba(0,60,60,.25);padding:12px;font-family:"Noto Sans KR","Malgun Gothic",sans-serif;';
    bar.innerHTML =
      '<div style="display:flex;align-items:center;gap:10px;">' +
        '<img src="/images/icon-192.png?v=4" alt="" width="44" height="44" style="width:44px;height:44px;border-radius:10px;flex:none;">' +
        '<div style="flex:1;min-width:0;font-size:16px;font-weight:700;line-height:1.35;">원더풀크루 앱</div>' +
        '<button type="button" id="wcInstallGo" style="flex:none;min-height:44px;padding:0 18px;border:0;border-radius:22px;background:#0A7F82;color:#fff;font:700 16px inherit;font-family:inherit;cursor:pointer;">앱 설치</button>' +
        '<button type="button" id="wcInstallX" aria-label="닫기" style="flex:none;width:36px;height:44px;border:0;background:none;color:#5A7475;font-size:24px;line-height:1;cursor:pointer;">×</button>' +
      '</div>' +
      '<div id="wcInstallGuide" role="status" style="display:none;margin-top:10px;padding-top:10px;border-top:1px solid #CFE9E8;font-size:16px;line-height:1.6;"></div>';
    document.body.appendChild(bar);
    document.getElementById('wcInstallGo').addEventListener('click', onInstall);
    document.getElementById('wcInstallX').addEventListener('click', function(){
      bar.remove();
      try { sessionStorage.setItem('wcInstallClosed', '1'); } catch(e){}
    });
  }
  if (document.body) show(); else addEventListener('DOMContentLoaded', show);
})();
