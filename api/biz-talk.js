// 기업 페이지 음성 체험: 직원 답변(글) → AI 고객 대답 + 목소리. coach:true 면 대화 전체에 대한 코치 의견 + 목소리.
// 공개 페이지라 비용 보호: 업종·첫 대사는 서버 고정, 글자 수·횟수·접속 빈도 제한.
const ai = require('./ai');
const tts = require('./tts');
// [장소, 첫마디, 고객이 바로 말하지 않는 속사정]
const SCENES = [
  ['카페 겸 식당', '주문한 지 25분이나 지났는데 음식이 다 식어서 나왔어요!', '오늘은 어머니 생신 식사 자리다. 어머니는 아직 한 술도 못 드셨다.'],
  ['호텔 프런트', '예약 확정 메일까지 받았는데 방이 없다니요?', '아이가 열이 나서 빨리 눕혀야 한다. 짐도 많다.'],
  ['면세점 매장', '어제 산 건데 왜 환불이 안 된다는 거예요?', '장모님께 드린 선물인데 색이 너무 어둡다고 하셨다. 내일 출국이라 오늘 안에 해결해야 한다.'],
  ['병원 접수 창구', '한 시간째 기다리는데 도대체 언제 들어가요?', '오늘은 큰 검사의 결과를 듣는 날이라 몹시 불안하다.'],
  ['탑승 중인 항공기 객실', '창가 자리로 예약했는데 왜 통로 자리예요?', '비행기를 무서워해서 밖이 보여야 안심이 된다. 창피해서 먼저 말하지 않는다.'],
  ['공공기관 민원 창구', '서류를 또 떼 오라고요? 벌써 세 번째예요.', '회사에 반차를 내고 온 것이 세 번째라 더는 시간을 낼 수 없다.']
];
// 취업 교육 페이지 면접 체험: [직무, 첫 질문]
const JOBS = [
  ['항공사 객실승무원', '승무원은 힘든 일이 훨씬 많은 직업입니다. 그래도 하고 싶은 이유가 뭔가요?'],
  ['호텔 프런트', '만실인 날, 단골손님이 예약 없이 오셨습니다. 어떻게 하시겠어요?'],
  ['의류·면세점 판매', '손님이 고른 옷이 솔직히 어울리지 않습니다. 뭐라고 하시겠어요?'],
  ['병원 코디네이터', '한 환자분이 왜 안 부르냐고 소리를 지르십니다. 첫마디가 뭔가요?'],
  ['카페·외식 매장 매니저', '동료가 손님께 퉁명스럽게 말하는 걸 봤습니다. 어떻게 하시겠어요?'],
  ['공공기관 민원 담당', '규정으로는 안 되는 일을 민원인이 눈물로 부탁합니다. 어떻게 하시겠어요?'],
  ['은행 창구 상담', '번호표를 뽑고 한 시간을 기다린 손님이 앞에 앉으셨습니다. 무슨 말부터 하시겠어요?'],
  ['고객센터 상담', '전화를 받자마자 손님이 화부터 내십니다. 얼굴도 안 보이는데 마음을 어떻게 푸시겠어요?'],
  ['공항 지상직', '비행기가 세 시간 늦어졌고, 손님들이 모두 카운터로 오셨습니다. 어떻게 하시겠어요?'],
  ['크루즈 승무원', '여러 달을 배 위에서 지내야 하는 일입니다. 그래도 해 보고 싶은 이유가 뭔가요?']
];
// 영어 면접: [직무, 첫 질문] (js/biz-talk.js 의 화면 글과 같은 순서)
const JOBS_EN = [
 ["airline cabin crew", "Most of this job is hard work that passengers never see. So, what makes you want to do it?"],
 ["hotel front desk", "The hotel is full tonight, and a regular guest walks in without a booking. What would you do?"],
 ["duty-free and fashion sales", "A customer loves an outfit, but honestly it does not suit them. What would you say?"],
 ["hospital coordinator", "A patient is shouting because nobody has called their name yet. What are your first words?"],
 ["cafe and restaurant manager", "You hear a colleague being short with a customer. What do you do?"],
 ["public service desk", "Someone begs you, in tears, for something the rules do not allow. How would you handle it?"],
 ["bank teller", "A customer sits down after waiting for a whole hour. What do you say first?"],
 ["call centre agent", "You pick up the phone and the caller is already angry. You cannot see their face. How do you calm them down?"],
 ["airport ground staff", "A flight is three hours late, and everyone has come to your counter. What do you do?"],
 ["cruise ship crew", "You would be living on board for months at a time. What makes you want to try it?"]
];
const { FOCUS } = require('./_prompts');
const JOBQ = require('../js/job-q.js'); // 단계별 첫 질문
const STEP = ['intro', 'story', 'case', 'guest', 'final'];
const WOMAN = [1, 0, 0, 1, 0, 1]; // 화면의 고객 성별과 목소리를 맞춘다 (js/biz-talk.js 와 같은 순서)
const MAX = 5, hits = new Map();
function limited(ip) {
  const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < 600000);
  if (hits.size > 2000) hits.clear();
  a.push(now); hits.set(ip, a); return a.length > 40;
}
function call(handler, body) {
  return new Promise((ok, no) => {
    let code = 200;
    const res = { setHeader() {}, status(c) { code = c; return res; }, json(o) { code < 400 ? ok(o) : no(Error((o && o.error) || code)); return res; }, end() { no(Error('empty')); return res; } };
    Promise.resolve(handler({ method: 'POST', headers: {}, body }, res)).catch(no);
  });
}
const VOICE = 'Sulafat', HOST = 'Sulafat', NO_THINK = { type: 'disabled' }; // 바로 대답하도록 생각 단계는 끈다
const voice = (text, gender, style, mood, lang) => text ? call(tts, { text, lang: lang || 'ko-KR', gender, style, mood }).then(r => r.audioContent, () => null) : null;

// 대답을 정해진 모양으로 받는다. 모양이 없이 말만 오면 그 말을 그대로 쓰고, 실패하면 한 번만 다시 묻는다
async function answer(body) {
  for (let k = 0; ; k++) {
    try {
      const r = await call(ai, body), t = ((r.content && r.content[0] && r.content[0].text) || '').trim(), m = t.match(/\{[\s\S]*\}/);
      const o = m ? JSON.parse(m[0]) : { reply: /[{}]/.test(t) ? '' : t.replace(/^(고객|면접관|Interviewer)\s*:\s*/, '').replace(/^["“”]+|["“”]+$/g, '') };
      if (!String(o.reply || '').trim()) throw Error('empty reply');
      return o;
    } catch (e) { if (k) throw e; console.warn('[biz-talk] retry', e && e.message); }
  }
}

module.exports = async function (req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const h = req.headers || {}, b = req.body || {};
  if (!/^https:\/\/(www\.)?wonderfulcrew\.com$/.test(h.origin || '')) return res.status(403).json({ error: 'forbidden' });
  const job = b.kind === 'job', en = job && b.lang === 'en', base = (en ? JOBS_EN : job ? JOBS : SCENES)[b.scene], step = job && STEP[b.step] ? +b.step : -1, asked = step < 0 ? 0 : (JOBQ[en ? 'en' : 'ko'][b.scene] || [])[step], scene = asked ? [base[0], asked[+b.q === 1 ? 1 : 0]] : base, log = Array.isArray(b.log) ? b.log : [];
  if (!scene || !log.length || log.length > MAX * 2 - 1 || log.length % 2 === 0 || !log.every(t => typeof t === 'string')) return res.status(400).json({ error: 'bad request' });
  if (limited(h['cf-connecting-ip'] || 'x')) return res.status(429).json({ error: 'too many' });
  const A = en ? 'Interviewer: ' : job ? '면접관: ' : '고객: ', B = en ? 'Candidate: ' : job ? '지원자: ' : '직원: ';
  const turn = (log.length + 1) / 2, clean = s => String(s || '').replace(/\s+/g, ' ').slice(0, en ? 420 : 220);
  const talk = [A + scene[1]].concat(log.map((t, i) => (i % 2 ? A : B) + clean(t))).join('\n');
  try {
    const msg = { role: 'user', content: '<대화>\n' + talk + '\n</대화>' + (b.coach ? '' : '\n\n정해진 JSON 한 줄로만 출력하세요.') };
    if (b.coach) {
      const c = await call(ai, { prompt_key: en && b.ui === 'en' ? 'job_coach_en_en' : en ? 'job_coach_en' : job ? 'job_coach_ko' : 'biz_coach_ko', thinking: NO_THINK, vars: { place: scene[0], secret: scene[2] }, messages: [msg] }), coach = clean(c.content && c.content[0] && c.content[0].text);
      if (!coach) throw Error('empty coach');
      return res.status(200).json({ coach, audio: await voice(coach, 'female', job ? HOST : VOICE, 'interviewer', en && b.ui === 'en' && 'en-GB') });
    }
    if (job) {
      const j = await answer({ prompt_key: (turn >= 4 ? 'job_close_' : step === 3 ? 'job_guest_' : 'job_interviewer_') + (en ? 'en' : 'ko'), thinking: NO_THINK, vars: { place: scene[0], turn, focus: step < 0 ? '' : FOCUS[en ? 'en' : 'ko'][STEP[step]] }, messages: [msg] }), say = clean(j.reply);
      return res.status(200).json({ reply: say, anger: Math.max(5, Math.min(98, Math.round(+j.interest) || 40)), end: turn >= 4, audio: b.text ? null : await voice(say, 'female', HOST, 'interviewer', en && 'en-GB') });
    }
    const o = await answer({ prompt_key: 'biz_customer_ko', thinking: NO_THINK, vars: { place: scene[0], secret: scene[2], turn, max: MAX }, messages: [msg] }), // 한두 마디로는 풀리지 않는다
      anger = Math.max([60, 42, 20][turn - 1] || 5, Math.min(100, Math.round(+o.anger) || 60)), end = turn >= MAX || (turn >= 3 && anger <= 30);
    const reply = clean(o.reply);
    res.status(200).json({ reply, anger, end, audio: await (WOMAN[b.scene] ? voice(reply, 'female', HOST) : voice(reply, 'male')) });
  } catch (e) {
    console.error('[biz-talk]', e && e.message);
    res.status(502).json({ error: 'reply failed' });
  }
};
