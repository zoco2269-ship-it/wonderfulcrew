// 이번 주 새 디스커션 주제. 항공·서비스 업계의 요즘 흐름을 검색해 주마다 한 번만 만들고 모두가 같이 쓴다.
// 실제 면접 기출이 아니라 연습용으로 만든 주제다 (화면에도 '이번 주 새 주제'로만 적는다)
const MODEL = 'claude-haiku-5-5';
let mem = null, making = null;
const week = () => { const d = new Date(); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
const str = (v, a, b) => typeof v === 'string' && v.trim().length >= a && v.length <= b && !/[<>]/.test(v);
const good = (t, n) => t && str(t.title, 3, 60) && str(t.desc, 10, 260) && str(t.title_ko, 2, 40) && str(t.desc_ko, 8, 200) && str(t.scenario, 60, 1200) && str(t.opener, 10, 220) && (t.scenario.match(/(^|\s)\d+\./g) || []).length >= n;

async function make(w) {
  const tool = { type: 'web_search_20250305', name: 'web_search', max_uses: 2 };
  const ask = tools => fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }, signal: AbortSignal.timeout(50000),
    body: JSON.stringify({
      model: MODEL, max_tokens: 5000, thinking: { type: 'disabled' }, tools,
      system: 'You write practice topics for cabin crew group discussions (4-6 candidates talk together and must reach one decision). ' + (tools ? 'First search for what airlines, airports, travellers and hospitality are dealing with this month, then turn those themes into fictional practice topics. ' : '') + 'Rules: fictional situations only. Never name a real airline, person, accident, war, disease, religion or politician. Never say or imply that a topic was asked in a real interview. Plain English a non-native speaker can follow. Each topic needs a real trade-off with no single right answer.\nReturn ONLY valid JSON, no code fences, no citations:\n{"air":[3 topics about an airline team choosing between options],"guest":[3 topics where a crew or service team must set priorities among 6 people or situations],"ko":[6 strings]}\nEach topic: {"title":"2-5 words","desc":"one or two sentences","title_ko":"자연스러운 한국어 제목","desc_ko":"자연스러운 한국어 설명 한두 문장(존댓말)","scenario":"2-3 sentence situation, then the options or people written as 1.… 2.… 3.… (air: 4-6 options, guest: exactly 6), then what the group must decide","opener":"one short natural line another candidate says to start the discussion"}\n"ko": six open discussion questions in natural polite Korean for Korean airline group interviews, each one sentence of 20-70 characters, themes of this month (service, teamwork, safety, travel trends), no real company names.',
      messages: [{ role: 'user', content: 'Week of ' + w + '. Make this week\'s topics, different from the usual overbooking, last chicken meal and window seat topics.' }]
    })
  }).then(r => r.json());
  for (const tools of [[tool], undefined]) {
    try {
      const d = await ask(tools), t = (d.content || []).filter(b => b.type === 'text').map(b => b.text).join(''), j = JSON.parse(t.slice(t.indexOf('{"air"') >= 0 ? t.indexOf('{"air"') : t.indexOf('{'), t.lastIndexOf('}') + 1));
      const out = { week: w, air: (j.air || []).filter(x => good(x, 4)).slice(0, 3), guest: (j.guest || []).filter(x => good(x, 6)).slice(0, 3), ko: (j.ko || []).filter(x => str(x, 12, 120)).slice(0, 6) };
      if (out.air.length && out.guest.length && out.ko.length) return out;
      console.warn('[topics] 형식 부족', out.air.length, out.guest.length, out.ko.length);
    } catch (e) { console.warn('[topics]', e && e.message); }
  }
  return null;
}

module.exports = async function (req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  const w = week(), url = 'https://www.wonderfulcrew.com/_topics/v1-' + w, store = typeof caches !== 'undefined' && caches.default;
  try {
    if (!mem || mem.week !== w) { const hit = store && await store.match(url); if (hit) mem = await hit.json(); }
    if (!mem || mem.week !== w) {
      const made = await (making = making || make(w).finally(() => { making = null; }));
      if (made) { mem = made; if (store) await store.put(url, new Response(JSON.stringify(made), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=691200' } })); }
    }
  } catch (e) { console.warn('[topics]', e && e.message); }
  // 새 주를 아직 못 만들었으면 지난주 것이라도 준다
  res.setHeader('Cache-Control', mem ? 'public, max-age=3600' : 'no-store');
  return res.status(200).json(mem || { air: [], guest: [], ko: [] });
};
