/**
 * WonderfulCrew 무료체험 시스템
 * - Supabase 기반: 로그인 사용자별 사용 횟수 서버 관리
 * - localStorage는 캐시 용도 (오프라인/빠른 체크)
 */

var FREE_TRIAL_KEY = 'wc_free_trial';
var FREE_TRIAL_MAX = 10;
var _trialSynced = false;

// ─── i18n: 페이지 lang 자동 감지 + 메시지 헬퍼 ───
function _wcIsEn(){
  try {
    if (document.documentElement && document.documentElement.lang === 'en') return true;
    if (location.pathname && /-en(\.html)?$/.test(location.pathname)) return true;
  } catch(e) {}
  return false;
}
// 영문판이면 -en suffix 자동 추가
function _wcPage(name){ return _wcIsEn() ? (name.replace(/\.html$/, '') + '-en.html') : name; }

function getTrialData() {
  try { return JSON.parse(localStorage.getItem(FREE_TRIAL_KEY) || '{}'); } catch(e) { return {}; }
}

function saveTrialData(data) {
  // 단조성 보장 — used 값이 기존보다 작은 write 는 차단 (카운트 회복 방지)
  try {
    var prev = JSON.parse(localStorage.getItem(FREE_TRIAL_KEY) || '{}');
    if (typeof prev.used === 'number' && typeof data.used === 'number' && data.used < prev.used) {
      data.used = prev.used;
    }
  } catch(e) {}
  localStorage.setItem(FREE_TRIAL_KEY, JSON.stringify(data));
}

// 서버 users 테이블에 사용 횟수 저장 — 브라우저간 공유
async function saveTrialToServer(used) {
  if (localStorage.getItem('wc_test_mode') === 'true') return;
  try {
    var sb = (typeof getSupabase === 'function') ? getSupabase() : null;
    if (!sb) return;
    var { data: udata } = await sb.auth.getUser();
    if (!udata || !udata.user) return;
    await sb.from('users').update({ free_trial_used: used }).eq('auth_id', udata.user.id);
  } catch(e) {}
}

// Supabase users 테이블에서 plan_active + free_trial_used 동기화 (단일 진실원)
// gateCheck 직전 호출되어 wc_paid 잔재 청소 + 카운트 머지까지 한 번에 처리
async function syncTrialFromServer() {
  if (_trialSynced) return;
  if (localStorage.getItem('wc_test_mode') === 'true') return;
  try {
    var sb = (typeof getSupabase === 'function') ? getSupabase() : null;
    if (!sb) return;
    var { data: udata } = await sb.auth.getUser();
    if (!udata || !udata.user) return;
    var res = await sb.from('users')
      .select('plan_active, free_trial_used')
      .eq('auth_id', udata.user.id)
      .maybeSingle();
    var planActive = !!(res && res.data && res.data.plan_active === true);
    var serverUsed = (res && res.data && typeof res.data.free_trial_used === 'number') ? res.data.free_trial_used : 0;
    // ★ race condition 보호: server plan_active=false 라도 payments 테이블에 결제 기록 있으면 heal-plan-active 가 자동 복구
    // 결제 직후 save-payment 처리 중에 sync 가 먼저 fire 되어도 wc_paid 가 부당하게 제거되지 않도록.
    if (!planActive) {
      try {
        var hr = await fetch('/api/heal-plan-active', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({userId: udata.user.id, email: udata.user.email || ''})
        });
        var hd = await hr.json();
        if (hd && hd.planActive === true) planActive = true;
      } catch(e) {}
    }
    // wc_paid 강제 동기화 — 어드민/이전 결제 시뮬 잔재 자동 청소
    if (planActive) localStorage.setItem('wc_paid', 'true');
    else localStorage.removeItem('wc_paid');
    // 카운트 머지 (절대 감소 X) + subscribed 도 plan_active 진실원
    var localData = getTrialData();
    var localUsed = localData.used || 0;
    var merged = Math.max(localUsed, serverUsed);
    localData.used = merged;
    localData.subscribed = planActive;
    saveTrialData(localData);
    _trialSynced = true;
    // 로컬이 서버보다 크면 서버에 업로드
    if (localUsed > serverUsed) {
      try { await sb.from('users').update({ free_trial_used: merged }).eq('auth_id', udata.user.id); } catch(e) {}
    }
  } catch(e) { /* fallback to localStorage */ }
}

// 페이지 로드 시 동기화 시도
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(syncTrialFromServer, 1500);
});

function getFreeTrialLeft() {
  var data = getTrialData();
  if (data.subscribed) return -1;
  var used = data.used || 0;
  return Math.max(0, FREE_TRIAL_MAX - used);
}

function isSubscribed() {
  var data = getTrialData();
  return data.subscribed === true;
}

function useFreeTrialOrCheck() {
  if (typeof isAdmin === 'function' && isAdmin()) return true;
  if (localStorage.getItem('wc_paid') === 'true') return true;

  var data = getTrialData();
  if (data.subscribed) return true;

  var used = data.used || 0;
  var left = FREE_TRIAL_MAX - used;

  if (left > 0) {
    data.used = used + 1;
    saveTrialData(data);
    saveTrialToServer(data.used);
    var remaining = FREE_TRIAL_MAX - data.used;
    showTrialToast(remaining);
    return true;
  } else {
    showSubscribePopup();
    return false;
  }
}

function showTrialToast(remaining) {
  var existing = document.getElementById('wc-trial-toast');
  if (existing) existing.remove();
  var toast = document.createElement('div');
  toast.id = 'wc-trial-toast';
  toast.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#0B7A78;color:#fff;padding:12px 24px;border-radius:28px;font-size:0.84rem;font-family:inherit;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,0.2);display:flex;align-items:center;gap:8px;--gold:#FFE3A0;--gold-light:#FFE9B5';
  if (remaining > 0) {
    if (_wcIsEn()) {
      toast.innerHTML = '<span style="color:var(--gold,#0A6E71);font-weight:700;">Free Trial</span> ' + remaining + ' left';
    } else {
      toast.innerHTML = '<span style="color:var(--gold,#0A6E71);font-weight:700;">무료체험</span> ' + remaining + '회 남음';
    }
  } else {
    if (_wcIsEn()) {
      toast.innerHTML = '<span style="color:var(--gold,#0A6E71);font-weight:700;">Free Trial</span> all used';
    } else {
      toast.innerHTML = '<span style="color:var(--gold,#0A6E71);font-weight:700;">무료체험</span> 모두 사용 완료';
    }
  }
  document.body.appendChild(toast);
  setTimeout(function() { toast.style.opacity = '0'; toast.style.transition = 'opacity 0.5s'; }, 2500);
  setTimeout(function() { if (toast.parentNode) toast.remove(); }, 3000);
}

function showSubscribePopup() {
  var existing = document.getElementById('wc-subscribe-popup');
  if (existing) existing.remove();
  var overlay = document.createElement('div');
  overlay.id = 'wc-subscribe-popup';
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.6);z-index:10000;display:flex;align-items:center;justify-content:center;';
  var _msgs = _wcIsEn() ? {
    title: 'Your Free Trial Has Ended',
    desc: 'Subscribe to a monthly plan to unlock<br>more content and AI coaching.',
    cta: 'View Subscription Plans',
    close: 'Close'
  } : {
    title: '무료체험이 끝났습니다',
    desc: '더 많은 콘텐츠와 AI 코칭을 이용하려면<br>월정액을 구독해주세요.',
    cta: '구독 플랜 보기',
    close: '닫기'
  };
  overlay.innerHTML = '<div style="background:#fff;border-radius:16px;padding:40px 32px;max-width:400px;width:90%;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,0.3);--gold:#0A6E71;--gold-light:#0E8A87">' +
    '<div style="font-size:2rem;margin-bottom:12px;">✨</div>' +
    '<h2 style="font-family:\'DM Serif Display\',serif;font-size:1.4rem;color:#0C2F30;margin-bottom:8px;">' + _msgs.title + '</h2>' +
    '<p style="font-size:0.88rem;color:#5A5048;line-height:1.7;margin-bottom:24px;">' + _msgs.desc + '</p>' +
    '<div style="display:flex;flex-direction:column;gap:10px;">' +
      '<a href="' + _wcPage('plans.html') + '" style="display:block;padding:14px;background:linear-gradient(135deg,#4FD0CD,#1FBBB8);color:#0C2F30;border-radius:28px;font-size:0.92rem;font-weight:700;text-decoration:none;">' + _msgs.cta + '</a>' +
      '<button onclick="this.closest(\'#wc-subscribe-popup\').remove();" style="padding:10px;background:none;border:1px solid #e8e0d0;border-radius:28px;font-size:0.84rem;color:#5A5048;cursor:pointer;font-family:inherit;">' + _msgs.close + '</button>' +
    '</div>' +
  '</div>';
  document.body.appendChild(overlay);
  overlay.addEventListener('click', function(e) { if (e.target === overlay) overlay.remove(); });
}

// 플랜별 월 사용 한도
var PLAN_USAGE_CAP = {
  basic: 500,
  elite: 1200,
  premium: 5000
};
var PLAN_LABEL_KO = { basic: '베이직', elite: '엘리트', premium: '프리미엄' };
var PLAN_LABEL_EN = { basic: 'Basic', elite: 'Elite', premium: 'Premium' };
var PLAN_LABEL = new Proxy({}, {
  get: function(_, key){
    var t = _wcIsEn() ? PLAN_LABEL_EN : PLAN_LABEL_KO;
    return t[key];
  }
});

// 이번 달 practice_records 카운트 — 5분 캐시
var _usageCache = { value: null, plan: null, ts: 0 };
async function getMonthlyUsage() {
  if (_usageCache.value !== null && (Date.now() - _usageCache.ts) < 5*60*1000) {
    return _usageCache;
  }
  try {
    var sb = (typeof getSupabase === 'function') ? getSupabase() : null;
    if (!sb) return { value: null, plan: null };
    var { data: udata } = await sb.auth.getUser();
    if (!udata || !udata.user) return { value: null, plan: null };
    var monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0,0,0,0);
    var [{ data: ur }, { data: prs }, { data: fbs }, { data: vrs }] = await Promise.all([
      sb.from('users').select('plan').eq('auth_id', udata.user.id).maybeSingle(),
      sb.from('practice_records').select('id', { count:'exact', head:true }).eq('user_id', udata.user.id).gte('created_at', monthStart.toISOString()),
      sb.from('ai_feedback').select('id', { count:'exact', head:true }).eq('user_id', udata.user.id).gte('created_at', monthStart.toISOString()),
      sb.from('video_records').select('id', { count:'exact', head:true }).eq('user_id', udata.user.id).gte('created_at', monthStart.toISOString())
    ]);
    var prCount = (prs && prs.length !== undefined) ? prs.length : 0;
    var fbCount = (fbs && fbs.length !== undefined) ? fbs.length : 0;
    var vrCount = (vrs && vrs.length !== undefined) ? vrs.length : 0;
    // count: 'exact', head: true 사용 시 .count 또는 length 둘 다 시도
    var totalUsed = prCount + fbCount + vrCount;
    var plan = (ur && ur.plan) || 'basic';
    _usageCache = { value: totalUsed, plan: plan, ts: Date.now() };
    return _usageCache;
  } catch(e) { return { value: null, plan: null }; }
}

function renderTrialBadge(containerId) {
  var el = document.getElementById(containerId);
  if (!el) return;
  // 관리자는 뱃지 자체 숨김
  if (typeof isAdmin === 'function' && isAdmin()) {
    el.innerHTML = '';
    return;
  }
  var _en = _wcIsEn();
  // 영문 요금: 29달러는 이번 달 이용 시간, 99달러는 무제한
  if (_en && (localStorage.getItem('wc_paid') === 'true' || isSubscribed())) {
    el.innerHTML = '<span style="font-weight:600;color:inherit;">Subscribed ✓</span>';
    if (window.wcUseTime) window.wcUseTime(false).then(function(d){
      if (!d || (d.plan !== 'basic' && d.plan !== 'elite')) return;
      el.innerHTML = '<span style="font-weight:600;color:inherit;">' + (d.cap ? 'Monthly ✓ ' + (Math.round(d.used / 6) / 10) + ' of ' + d.cap / 60 + ' hours used this month' : d.plan === 'elite' ? 'Unlimited ✓' : 'Subscribed ✓') + '</span>';
    }).catch(function(){});
    return;
  }
  if (localStorage.getItem('wc_paid') === 'true' || isSubscribed()) {
    // 1차 즉시 표시 (캐시 사용)
    var planName = (_usageCache.plan && PLAN_LABEL[_usageCache.plan]) || (_en ? 'Premium' : '프리미엄');
    if (_usageCache.value !== null && _usageCache.plan) {
      var cap = PLAN_USAGE_CAP[_usageCache.plan] || 500;
      var rem = Math.max(0, cap - _usageCache.value);
      if (_en) {
        el.innerHTML = '<span style="color:var(--gold,#0A6E71);font-weight:600;font-size:0.82rem;">Subscribed ('+planName+') ✓ <span style="color:#5A5048;font-weight:400;">· <b style="color:var(--gold,#0A6E71);">'+rem+'</b> / '+cap+' uses left this month</span></span>';
      } else {
        el.innerHTML = '<span style="color:var(--gold,#0A6E71);font-weight:600;font-size:0.82rem;">구독 중 ('+planName+') ✓ <span style="color:#5A5048;font-weight:400;">· 이번 달 <b style="color:var(--gold,#0A6E71);">'+rem+'</b> / '+cap+' 회 남음</span></span>';
      }
    } else {
      el.innerHTML = _en
        ? '<span style="color:var(--gold,#0A6E71);font-weight:600;font-size:0.82rem;">Subscribed ✓</span>'
        : '<span style="color:var(--gold,#0A6E71);font-weight:600;font-size:0.82rem;">구독 중 ✓</span>';
    }
    // 2차 서버에서 실 사용량 fetch 후 갱신
    getMonthlyUsage().then(function(u){
      if (u.value === null || !u.plan) return;
      var cap2 = PLAN_USAGE_CAP[u.plan] || 500;
      var rem2 = Math.max(0, cap2 - u.value);
      var label = PLAN_LABEL[u.plan] || u.plan;
      if (_en) {
        el.innerHTML = '<span style="color:var(--gold,#0A6E71);font-weight:600;font-size:0.82rem;">Subscribed ('+label+') ✓ <span style="color:#5A5048;font-weight:400;">· <b style="color:var(--gold,#0A6E71);">'+rem2+'</b> / '+cap2+' uses left this month</span></span>';
      } else {
        el.innerHTML = '<span style="color:var(--gold,#0A6E71);font-weight:600;font-size:0.82rem;">구독 중 ('+label+') ✓ <span style="color:#5A5048;font-weight:400;">· 이번 달 <b style="color:var(--gold,#0A6E71);">'+rem2+'</b> / '+cap2+' 회 남음</span></span>';
      }
    });
    return;
  }
  var left = getFreeTrialLeft();
  if (left <= 0) {
    el.innerHTML = _en
      ? '<span style="font-size:0.82rem;color:#C62828;font-weight:700;">Free trial ended · Please choose a plan</span>'
      : '<span style="font-size:0.82rem;color:#C62828;font-weight:700;">무료체험 종료 · 요금제를 선택해주세요</span>';
  } else {
    el.innerHTML = _en
      ? '<span style="font-size:0.82rem;color:#5A5048;">Free Trial <b style="color:var(--gold,#0A6E71);">' + left + '</b> left</span>'
      : '<span style="font-size:0.82rem;color:#5A5048;">무료체험 <b style="color:var(--gold,#0A6E71);">' + left + '회</b> 남음</span>';
  }
}

// 연습·유료 페이지 진입 시 게이트
(function(){
  // Vercel 등에서 .html 없이 라우팅되어도 매칭되도록 확장자 제거 후 비교
  var rawPage = location.pathname.split('/').pop() || '';
  var page = rawPage.replace(/\.html$/i, '');
  var gatedPages = [
    'interview-practice','roleplay-practice-ko','roleplay-practice-en',
    'roleplay-practice','discussion-practice-ko','discussion-practice',
    'discussion1','discussion2','video-practice','final',
    'chatbot','chatbot-en','word-shooting','ai-coach','ai-coach-en',
    'debate-practice','smalltalk','walking-analysis','coach-feedback','coach-feedback-en',
    'live-booking','live-booking-en','lecture','lecture-en',
    'smalltalk-en','video-practice-en','discussion1-en','discussion2-en','discussion-general-en','final-en','word-shooting-en','debate-practice-en'
  ];
  if (gatedPages.indexOf(page) === -1) return;
  // ★ 플랜별 페이지 접근 제어 — basic(199K) / elite(299K) / premium(2.5M)
  //   정책: basic 은 [AI 코치 / 1:1 코치 피드백 / 강의 영상 / 직접 강의 신청] 4가지 빼고 모두 허용
  //   elite = basic + AI 코치, premium = elite + 1:1 코치 + 강의 + 라이브북킹
  var PLAN_REQUIREMENTS = {
    'ai-coach': 'elite',
    'coach-feedback': 'premium',
    'coach-feedback-en': 'premium',
    'lecture': 'premium',
    'lecture-en': 'premium',
    'live-booking': 'premium',
    'live-booking-en': 'premium'
  };
  var PLAN_LEVEL = { 'basic': 1, 'elite': 2, 'premium': 3 };
  var PLAN_LABEL_KO = { 'basic': '베이직', 'elite': '엘리트', 'premium': '프리미엄' };
  function _requiredPlan(){ return PLAN_REQUIREMENTS[page] || 'basic'; }
  function _planMeets(userPlan){
    var u = PLAN_LEVEL[userPlan] || 0;
    var r = PLAN_LEVEL[_requiredPlan()] || 1;
    return u >= r;
  }
  // 페이지별 화이트리스트 — 특정 학생에게 특정 페이지만 무상 액세스 허용
  // (결제·구독 무관하게 통과. 다른 페이지·다른 사용자에게 영향 없음)
  var PAGE_WHITELIST = {
    'lecture':    ['eunchae850@gmail.com'],
    'lecture-en': ['eunchae850@gmail.com']
  };
  try {
    var _wlEmails = PAGE_WHITELIST[page];
    if (_wlEmails) {
      var _wlUser = JSON.parse(localStorage.getItem('wc_user') || 'null');
      var _wlEmail = (_wlUser && _wlUser.email) ? String(_wlUser.email).toLowerCase() : '';
      if (_wlEmail && _wlEmails.indexOf(_wlEmail) !== -1) return;
    }
  } catch(e) {}
  // wc_test_mode 는 어드민 전용 시뮬레이션 플래그 — 일반 사용자에게 잘못 박혀있으면 자동 청소
  // (이전에 어드민이 토글하고 비어드민으로 로그인 전환하면 잔재 → 환불 카운트 안 깎이는 버그 방지)
  function _isAdminSync(){
    try {
      var u = JSON.parse(localStorage.getItem('wc_user') || 'null');
      var ADMIN = ['zoco2269@gmail.com','guswn5164@gmail.com'];
      return u && ADMIN.indexOf(u.email) !== -1;
    } catch(e) { return false; }
  }
  if (localStorage.getItem('wc_test_mode') === 'true' && !_isAdminSync()) {
    localStorage.removeItem('wc_test_mode');
  }
  // 테스트 모드는 어드민일 때만 즉시 리다이렉트 (DOM 기다리지 않음)
  if (localStorage.getItem('wc_test_mode') === 'true' && _isAdminSync()) {
    location.replace('plans.html?blocked=' + encodeURIComponent(page));
    return;
  }
  // 즉시 동기 +1 (race condition 방지) + server 검증은 비동기 별도
  function gateCheck(){
    // 테스트 모드는 어드민일 때만 잠금 (어드민이 결제 플로우 검증 중)
    if (localStorage.getItem('wc_test_mode') === 'true' && _isAdminSync()) {
      document.body.style.pointerEvents = 'none';
      
      showLockedGate();
      return;
    }
    if (typeof isAdmin === 'function' && isAdmin()) return;
    if (localStorage.getItem('wc_paid') === 'true') return;
    var data = getTrialData();
    if (data.subscribed === true) return;

    // ★ 즉시 동기 +1 — 페이지 진입한 시점에 무조건 카운트 차감 (server 응답 대기 X)
    var used = data.used || 0;
    if (used < FREE_TRIAL_MAX) {
      data.used = used + 1;
      saveTrialData(data);
      showTrialToast(FREE_TRIAL_MAX - data.used);
      // server 저장은 fire-and-forget (실패해도 다음 sync 때 머지됨)
      saveTrialToServer(data.used);
      // server 진실 검증은 비동기로 별도 — 잔재 청소 + plan_active 결제 사용자면 통과 처리
      _verifyAndCleanupAsync();
      return;
    }
    // 무료체험 소진 + 미결제 → 강제 게이트
    document.body.style.pointerEvents = 'none';
    
    showLockedGate();
  }

  // server users.plan_active 비동기 검증 — heal-plan-active 사용해서 최근 payment status 까지 검증
  // opts.lockOnFalse=true 면 planActive=false 일 때 즉시 lock gate 강제 (환불·취소 액세스 차단 핵심)
  async function _verifyAndCleanupAsync(opts){
    opts = opts || {};
    try {
      var u = null;
      try { u = JSON.parse(localStorage.getItem('wc_user') || 'null'); } catch(e) {}
      var sb = (typeof getSupabase === 'function') ? getSupabase() : null;
      if (sb && (!u || !u.id)) {
        try {
          var { data: udata } = await sb.auth.getUser();
          if (udata && udata.user) u = { id: udata.user.id, email: udata.user.email };
        } catch(e) {}
      }
      // 비로그인 사용자: 캐시만 정리하고 종료 (lock 은 free trial 소진 시에만)
      if (!u || !u.id) return;
      // heal-plan-active: 최근 payment status 가 refunded/cancelled 면 planActive=false 반환 (자동복구 X)
      var planActive = false;
      var serverUsed = 0;
      try {
        var hr = await fetch('/api/heal-plan-active', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({ userId: u.id, email: u.email || '' })
        });
        var hd = await hr.json();
        planActive = !!(hd && hd.planActive === true);
      } catch(e) {}
      // 추가로 free_trial_used 동기화 (다른 디바이스 카운트 머지)
      if (sb) {
        try {
          var res = await sb.from('users').select('free_trial_used').eq('auth_id', u.id).maybeSingle();
          if (res && res.data && typeof res.data.free_trial_used === 'number') serverUsed = res.data.free_trial_used;
        } catch(e) {}
      }
      // 동기화: planActive=true → wc_paid 셋, false → wc_paid 제거 + (조건부) lock gate
      if (planActive) {
        localStorage.setItem('wc_paid', 'true');
        var d = getTrialData(); d.subscribed = true; saveTrialData(d);
        // 플랜 캐시 + 티어 부족 시 tier gate 강제 (결제는 했지만 페이지 요구 플랜 미달)
        var serverPlan = (hd && hd.plan) ? String(hd.plan).toLowerCase() : 'basic';
        localStorage.setItem('wc_plan', serverPlan);
        if (!_planMeets(serverPlan) && opts.lockOnFalse) {
          var _showTierNow = function(){
            try {
              if (typeof isAdmin === 'function' && isAdmin()) return;
              document.body.style.pointerEvents = 'none';
              
              showTierGate(serverPlan);
            } catch(e) {}
          };
          if (document.body) _showTierNow();
          else document.addEventListener('DOMContentLoaded', _showTierNow);
        }
      } else {
        localStorage.removeItem('wc_paid');
        localStorage.removeItem('wc_plan');
        var d2 = getTrialData(); d2.subscribed = false; saveTrialData(d2);
        // ★ 환불·취소 즉시 액세스 차단 — 캐시 기반으로 통과시켰던 사용자도 게이트 강제
        // 단, 어드민 + 무료체험 잔여자는 제외 (자기 흐름 유지)
        if (opts.lockOnFalse) {
          var _showGateNow = function(){
            try {
              if (typeof isAdmin === 'function' && isAdmin()) return;
              var td = getTrialData();
              if ((td.used || 0) < FREE_TRIAL_MAX) return; // 무료체험 카운트 남으면 사용 허용
              document.body.style.pointerEvents = 'none';
              
              showLockedGate();
            } catch(e) {}
          };
          if (document.body) _showGateNow();
          else document.addEventListener('DOMContentLoaded', _showGateNow);
        }
      }
      // server used 가 더 크면 머지 (다른 디바이스 동기화)
      var current = getTrialData();
      if (serverUsed > (current.used || 0)) {
        current.used = serverUsed;
        saveTrialData(current);
      }
    } catch(e) {}
  }
  function showLockedGate(){
    if (document.getElementById('wc-locked-gate')) return;
    var g = document.createElement('div');
    g.id = 'wc-locked-gate';
    g.style.cssText = 'position:fixed;inset:0;background:rgba(11,122,120,0.88);z-index:99999;display:flex;align-items:center;justify-content:center;pointer-events:auto;--gold:#FFE3A0;--gold-light:#FFE9B5';
    var _lg = _wcIsEn() ? {
      title: 'Subscriber-Only Content',
      desc: 'You have used all 10 free trials.<br>Subscribe to a plan to unlock instantly.',
      cta: 'View Plans →',
      home: 'Back to Home'
    } : {
      title: '유료 회원 전용 콘텐츠',
      desc: '무료체험 10회를 모두 사용하셨습니다.<br>요금제를 결제하시면 바로 이용 가능합니다.',
      cta: '요금제 보러가기 →',
      home: '홈으로 돌아가기'
    };
    g.innerHTML = '<div style="background:#fff;border-radius:20px;padding:44px 36px;max-width:420px;width:90%;text-align:center;box-shadow:0 24px 80px rgba(0,0,0,0.5);pointer-events:auto;filter:none;--gold:#0A6E71;--gold-light:#0E8A87">' +
      '<div style="font-size:2.4rem;margin-bottom:14px;">🔒</div>' +
      '<h2 style="font-family:\'DM Serif Display\',serif;font-size:1.5rem;color:#0C2F30;margin-bottom:10px;">' + _lg.title + '</h2>' +
      '<p style="font-size:0.9rem;color:#5A5048;line-height:1.75;margin-bottom:26px;">' + _lg.desc + '</p>' +
      '<div style="display:flex;flex-direction:column;gap:10px;">' +
        '<a href="' + _wcPage('plans.html') + '" style="display:block;padding:15px;background:linear-gradient(135deg,#4FD0CD,#1FBBB8);color:#0C2F30;border-radius:28px;font-size:0.94rem;font-weight:700;text-decoration:none;pointer-events:auto;">' + _lg.cta + '</a>' +
        '<a href="' + _wcPage('index.html') + '" style="display:block;padding:10px;color:#5A5048;font-size:0.82rem;text-decoration:underline;pointer-events:auto;">' + _lg.home + '</a>' +
      '</div>' +
    '</div>';
    document.body.appendChild(g);
  }
  // 플랜 부족 게이트 — 결제는 했지만 요청 페이지가 더 높은 플랜 필요
  function showTierGate(currentPlan){
    if (document.getElementById('wc-tier-gate')) return;
    var req = _requiredPlan();
    var _en = _wcIsEn();
    var _LBL = _en ? PLAN_LABEL_EN : PLAN_LABEL_KO;
    var reqLabel = _LBL[req] || req;
    var curLabel = _LBL[currentPlan] || (currentPlan ? currentPlan : '-');
    var _tg = _en ? {
      title: reqLabel + ' Plan Only',
      desc: 'This feature is available on the ' + reqLabel + ' plan.<br>Current plan: <b>' + curLabel + '</b>',
      cta: 'Upgrade to ' + reqLabel + ' →',
      home: 'Back to Home'
    } : {
      title: reqLabel + ' 플랜 전용',
      desc: '이 기능은 ' + reqLabel + ' 플랜에서 이용 가능합니다.<br>현재 플랜: <b>' + curLabel + '</b>',
      cta: reqLabel + ' 플랜 업그레이드 →',
      home: '홈으로 돌아가기'
    };
    var g = document.createElement('div');
    g.id = 'wc-tier-gate';
    g.style.cssText = 'position:fixed;inset:0;background:rgba(11,122,120,0.88);z-index:99999;display:flex;align-items:center;justify-content:center;pointer-events:auto;--gold:#FFE3A0;--gold-light:#FFE9B5';
    g.innerHTML = '<div style="background:#fff;border-radius:20px;padding:44px 36px;max-width:440px;width:90%;text-align:center;box-shadow:0 24px 80px rgba(0,0,0,0.5);pointer-events:auto;filter:none;--gold:#0A6E71;--gold-light:#0E8A87">' +
      '<div style="font-size:2.4rem;margin-bottom:14px;">⭐</div>' +
      '<h2 style="font-family:\'DM Serif Display\',serif;font-size:1.5rem;color:#0C2F30;margin-bottom:10px;">' + _tg.title + '</h2>' +
      '<p style="font-size:0.9rem;color:#5A5048;line-height:1.75;margin-bottom:26px;">' + _tg.desc + '</p>' +
      '<div style="display:flex;flex-direction:column;gap:10px;">' +
        '<a href="' + _wcPage('plans.html') + '" style="display:block;padding:15px;background:linear-gradient(135deg,#4FD0CD,#1FBBB8);color:#0C2F30;border-radius:28px;font-size:0.94rem;font-weight:700;text-decoration:none;pointer-events:auto;">' + _tg.cta + '</a>' +
        '<a href="' + _wcPage('index.html') + '" style="display:block;padding:10px;color:#5A5048;font-size:0.82rem;text-decoration:underline;pointer-events:auto;">' + _tg.home + '</a>' +
      '</div>' +
    '</div>';
    document.body.appendChild(g);
  }
  // ★ 페이지 스크립트 로드 즉시 카운트 차감 — DOM 대기 X
  // 사용자가 페이지 진입 직후 답변 시작/페이지 이동해도 +1 보장
  var _ranOnce = false;
  function _doCountNow(){
    if (_ranOnce) return; _ranOnce = true;
    // 어드민은 즉시 통과 (서버 검증 X)
    if (typeof isAdmin === 'function' && isAdmin()) return;
    // ★ 결제·구독 캐시가 보여도 항상 서버 검증 (환불·취소 즉시 반영)
    //   캐시는 즉시 통과 허용하되, 서버 결과 false 면 백그라운드에서 lock gate 강제
    var hasPaidCache = (localStorage.getItem('wc_paid') === 'true');
    var data = getTrialData();
    var hasSubscribedCache = (data.subscribed === true);
    if (hasPaidCache || hasSubscribedCache) {
      // 플랜 캐시 즉시 티어 체크 — 베이직 사용자가 프리미엄 페이지 진입 시 즉시 차단
      var cachedPlan = (localStorage.getItem('wc_plan') || 'basic').toLowerCase();
      if (!_planMeets(cachedPlan)) {
        var _tierGateNow = function(){
          try {
            document.body.style.pointerEvents = 'none';
            
            showTierGate(cachedPlan);
          } catch(e) {}
        };
        if (document.body) _tierGateNow();
        else document.addEventListener('DOMContentLoaded', _tierGateNow);
        // 백그라운드에서 서버 재검증 (플랜 업그레이드 케이스 캐시 stale 방지)
        _verifyAndCleanupAsync({ lockOnFalse: true });
        return;
      }
      // 플랜 OK: 통과 + 백그라운드 서버 검증
      _verifyAndCleanupAsync({ lockOnFalse: true });
      return;
    }
    var used = data.used || 0;
    if (used < FREE_TRIAL_MAX) {
      // 즉시 카운트 +1 + server 저장 (fire-and-forget)
      data.used = used + 1;
      saveTrialData(data);
      saveTrialToServer(data.used);
      // 토스트는 DOM 준비된 후 표시
      var _showToast = function(){ try{ showTrialToast(FREE_TRIAL_MAX - data.used); }catch(e){} };
      if (document.body) _showToast();
      else document.addEventListener('DOMContentLoaded', _showToast);
    } else {
      // 카운트 소진 — server 결제 기록 검증 후 결정 (결제 사용자 보호 + 플랜 티어 체크)
      (async function(){
        try {
          var u = JSON.parse(localStorage.getItem('wc_user') || 'null');
          if (u && u.id) {
            var hr = await fetch('/api/heal-plan-active', {
              method:'POST', headers:{'Content-Type':'application/json'},
              body: JSON.stringify({userId: u.id, email: u.email || ''})
            });
            var hd = await hr.json();
            if (hd && hd.planActive === true) {
              localStorage.setItem('wc_paid', 'true');
              var serverPlan = (hd.plan ? String(hd.plan).toLowerCase() : 'basic');
              localStorage.setItem('wc_plan', serverPlan);
              var d = getTrialData(); d.subscribed = true; saveTrialData(d);
              // 플랜 티어 부족: 결제는 됐지만 이 페이지는 더 높은 플랜 필요 → tier gate
              if (!_planMeets(serverPlan)) {
                var _tierGate = function(){ try{ document.body.style.pointerEvents='none';  showTierGate(serverPlan); }catch(e){} };
                if (document.body) _tierGate();
                else document.addEventListener('DOMContentLoaded', _tierGate);
                return;
              }
              return; // 결제 + 플랜 OK — 통과
            }
          }
        } catch(e) {}
        // 결제 기록 없음 → 게이트 표시
        var _showGate = function(){ try{ document.body.style.pointerEvents='none'; showLockedGate(); }catch(e){} };
        if (document.body) _showGate();
        else document.addEventListener('DOMContentLoaded', _showGate);
      })();
    }
  }
  // ★ 프로필 필수 게이트 (2026-08-17 추가) — 프로필 미입력 무료 사용자는 연습 페이지 사용 불가
  //   (실사례: 가입만 하고 프로필 페이지를 안 거친 채 URL 직행으로 무료체험 사용)
  //   유료·구독·어드민은 영향 없음. 로컬 플래그 없으면 서버 phone 컬럼까지 확인 후 판정.
  function _requireProfileForFree(){
    try {
      var _pg = location.pathname.split('/').pop() || '';
      if (['','index.html','index-en.html','cabin-crew','cabin-crew.html','cabin-crew-en','cabin-crew-en.html','practice-foreign','practice-foreign.html','practice-foreign-en','practice-foreign-en.html','plans','plans.html','plans-en','plans-en.html','pricing','pricing.html'].indexOf(_pg) !== -1) return;
      if (typeof isAdmin === 'function' && isAdmin()) return;
      if (localStorage.getItem('wc_paid') === 'true') return;
      var _td = getTrialData();
      if (_td.subscribed === true) return;
      if (localStorage.getItem('wc_profile_done') === '1') return;
      // 비로그인 상태로 연습 페이지 직행 → 로그인부터 (로그인 후 profile-setup 흐름으로 이어짐)
      if (!localStorage.getItem('wc_user')) { location.replace(_wcPage('login.html') + (_wcIsEn() ? '?redirect=' + encodeURIComponent(_pg) : '')); return; }
      // 로그인됨 + 로컬 플래그 없음 → 서버에서 프로필(phone) 확인, 없으면 profile-setup 강제
      (async function(){
        try {
          var sb = null;
          for (var i = 0; i < 80; i++) {
            sb = (typeof getSupabase === 'function') ? getSupabase() : null;
            if (sb) break;
            await new Promise(function(r){ setTimeout(r, 100); });
          }
          if (sb) {
            var sess = await sb.auth.getSession();
            var authId = sess && sess.data && sess.data.session && sess.data.session.user && sess.data.session.user.id;
            if (authId) {
              var pres = await sb.from('users').select('phone, eng_level').eq('auth_id', authId).maybeSingle();
              if (pres && pres.data && (pres.data.phone || pres.data.eng_level)) {
                localStorage.setItem('wc_profile_done', '1');
                return; // 다른 기기에서 이미 입력한 사용자 — 통과
              }
            }
          }
        } catch(e) {}
        location.replace(_wcPage('profile-setup.html'));
      })();
    } catch(e) {}
  }
  _requireProfileForFree();
  // 즉시 실행 — 페이지 진입 순간 카운트 차감
  _doCountNow();
  // server sync 는 별도 백그라운드 (잔재 청소·plan_active 검증)
  setTimeout(function(){
    if(typeof syncTrialFromServer==='function'){
      try{ syncTrialFromServer().catch(function(){}); }catch(e){}
    }
  },300);
})();

// ── 영문 월 29달러 이용 시간 ─────────────────────────────
// 면접관과 실제로 주고받은 분만 센다. 5분이 모이면 서버에 한 줄 남기고, 이번 달 15시간을 다 쓰면 다음 연습부터 안내한다
(function(){
  if (!_wcIsEn() || localStorage.getItem('wc_paid') !== 'true') return;
  var KEY = 'wc_use_min', last = 0, page = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  async function ask(add){
    for (var i = 0; i < 60; i++) { if (typeof getSupabase === 'function' && getSupabase()) break; await new Promise(function(r){ setTimeout(r, 150); }); }
    var sb = typeof getSupabase === 'function' && getSupabase(), s = sb && await sb.auth.getSession(), t = s && s.data && s.data.session && s.data.session.access_token;
    if (!t) return null;
    var r = await fetch('/api/use-time', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ add: add ? 1 : 0 }) });
    return r.ok ? r.json() : null;
  }
  window.wcUseTime = ask;
  var of = window.fetch;
  window.fetch = function(u){
    try {
      if (/\/api\/(ai|stt|tts|biz-talk)\b/.test(String((u && u.url) || u))) {
        var m = Math.floor(Date.now() / 60000);
        if (m !== last) { last = m; var n = (+localStorage.getItem(KEY) || 0) + 1; if (n >= 5) { n -= 5; ask(true).catch(function(){}); } localStorage.setItem(KEY, n); }
      }
    } catch(e) {}
    return of.apply(this, arguments);
  };
  if (!/^(smalltalk|video-practice|discussion1|discussion2|discussion-general|roleplay-practice|final|word-shooting|debate-practice|ai-coach|chatbot)-en$/.test(page)) return;
  ask(false).then(function(d){
    if (!d || !d.cap || d.used < d.cap || (typeof isAdmin === 'function' && isAdmin())) return;
    var n = new Date(), next = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 1)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }), g = document.createElement('div');
    g.id = 'wc-time-gate'; g.style.cssText = 'position:fixed;inset:0;background:rgba(8,50,52,.55);z-index:99999;display:flex;align-items:center;justify-content:center;pointer-events:auto;padding:16px';
    g.innerHTML = '<div style="background:#fff;color:#0C2F30;border-radius:24px;padding:36px 28px;max-width:420px;width:100%;text-align:center;font-size:1.05rem;line-height:1.6;--gold:#0A6E71;--gold-light:#0E8A87"><h2 style="font-size:1.5rem;line-height:1.3;margin:0 0 12px;color:#0C2F30">You have used your ' + d.cap / 60 + ' hours this month</h2><p style="margin:0 0 22px;color:#0C2F30">Move to Unlimited to keep practising now, or come back on ' + next + '.</p><a href="plans-en.html" style="display:block;padding:15px;background:#1FBBB8;color:#0C2F30;border-radius:16px;font-weight:700;text-decoration:none">See Unlimited</a><a href="/practice-foreign-en" style="display:block;padding:14px 0 0;color:#0A6E71;text-decoration:underline">Back to home</a></div>';
    document.body.style.pointerEvents = 'none'; document.body.appendChild(g);
  }).catch(function(){});
})();
