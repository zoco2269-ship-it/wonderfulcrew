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
const VOICE = 'Leda', NO_THINK = { type: 'disabled' }; // 바로 대답하도록 생각 단계는 끈다
const voice = (text, gender, style) => text ? call(tts, { text, lang: 'ko-KR', gender, style }).then(r => r.audioContent, () => null) : null;

module.exports = async function (req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const h = req.headers || {}, b = req.body || {};
  if (!/^https:\/\/(www\.)?wonderfulcrew\.com$/.test(h.origin || '')) return res.status(403).json({ error: 'forbidden' });
  const scene = SCENES[b.scene], log = Array.isArray(b.log) ? b.log : [];
  if (!scene || !log.length || log.length > MAX * 2 - 1 || log.length % 2 === 0 || !log.every(t => typeof t === 'string')) return res.status(400).json({ error: 'bad request' });
  if (limited(h['cf-connecting-ip'] || 'x')) return res.status(429).json({ error: 'too many' });
  const turn = (log.length + 1) / 2, clean = s => String(s || '').replace(/\s+/g, ' ').slice(0, 220);
  const talk = ['고객: ' + scene[1]].concat(log.map((t, i) => (i % 2 ? '고객: ' : '직원: ') + clean(t))).join('\n');
  try {
    const msg = { role: 'user', content: '<대화>\n' + talk + '\n</대화>' };
    if (b.coach) {
      const c = await call(ai, { prompt_key: 'biz_coach_ko', thinking: NO_THINK, vars: { place: scene[0], secret: scene[2] }, messages: [msg] }), coach = clean(c.content && c.content[0] && c.content[0].text);
      if (!coach) throw Error('empty coach');
      return res.status(200).json({ coach, audio: await voice(coach, 'female', VOICE) });
    }
    const r = await call(ai, { prompt_key: 'biz_customer_ko', thinking: NO_THINK, vars: { place: scene[0], secret: scene[2], turn, max: MAX }, messages: [msg] });
    const raw = (r.content && r.content[0] && r.content[0].text) || '', m = raw.match(/\{[\s\S]*\}/);
    const o = JSON.parse(m[0]), // 한두 마디로는 풀리지 않는다
      anger = Math.max([60, 42, 20][turn - 1] || 5, Math.min(100, Math.round(+o.anger) || 60)), end = turn >= MAX || (turn >= 3 && anger <= 30);
    const reply = clean(o.reply);
    if (!reply) throw Error('empty reply');
    res.status(200).json({ reply, anger, end, audio: await voice(reply, 'male') });
  } catch (e) {
    console.error('[biz-talk]', e && e.message);
    res.status(502).json({ error: 'reply failed' });
  }
};
