// 영문 월 29달러 이용 시간. 실제로 연습한 시간만 5분 단위로 기록한다 (page_visits 의 time5 한 줄 = 5분)
const { createClient } = require('@supabase/supabase-js');
const CAP_MIN = 15 * 60;

module.exports = async function (req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const sb = createClient((process.env.SUPABASE_URL || 'https://iodnidrdwebakwhyikgp.supabase.co'), process.env.SUPABASE_SERVICE_KEY);
  try {
    const token = String((req.headers || {}).authorization || '').replace(/^Bearer /, ''), { data } = token ? await sb.auth.getUser(token) : { data: null };
    const user = data && data.user; if (!user) return res.status(401).json({ error: 'sign in' });
    const d = new Date(), from = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
    if ((req.body || {}).add) await sb.from('page_visits').insert({ user_id: user.id, email: '', page: 'time5' });
    const [pays, used] = await Promise.all([
      sb.from('payments').select('plan, amount, method').eq('user_id', user.id).eq('status', 'completed').order('created_at', { ascending: false }).limit(20),
      sb.from('page_visits').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('page', 'time5').gte('visited_at', from)
    ]);
    // 29달러(페이팔) 회원만 시간 제한. 한국 요금 회원과 99달러 회원은 제한 없음
    const p = pays.data || [], now = p[0] || {}, capped = now.method === 'paypal' && now.plan === 'basic' && !p.some(x => x.method === 'paypal' && x.amount > 29);
    return res.status(200).json({ plan: now.plan || '', used: (used.count || 0) * 5, cap: capped ? CAP_MIN : 0 });
  } catch (e) { console.error('[use-time]', e && e.message); return res.status(500).json({ error: 'failed' }); }
};
