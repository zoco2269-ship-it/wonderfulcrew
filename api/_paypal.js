// Shared PayPal helpers + plan config (server-side helper, NOT an endpoint — underscore prefix is ignored by Vercel routing).
// Used by api/paypal-*.js. Reuses the same Supabase tables as save-payment.js.
const { createClient } = require('@supabase/supabase-js');

// =========================================================================
//  USD PRICES — PLACEHOLDERS. Adjust the amounts here in ONE place.
//  (For subscriptions, after changing an amount you must re-run
//   /api/paypal-setup-plans to create new PayPal plans and update the
//   PAYPAL_PLAN_BASIC / PAYPAL_PLAN_ELITE env vars.)
// =========================================================================
const CURRENCY = 'USD';
const PLANS = {
  basic:   { plan_id: 'P-9JL43710PT858793CNM3YU7I', amount: '29.00',   interval_unit: 'MONTH', interval_count: 1, name: 'WonderfulCrew Basic — Monthly',  desc: '15 hours of practice a month' },
  elite:   { plan_id: 'P-4BR38596T77883448NM3Z4KY', amount: '99.00',   interval_unit: 'MONTH', interval_count: 1, name: 'WonderfulCrew Unlimited — Monthly',  desc: 'Unlimited practice' },
  premium: { amount: '1850.00', name: 'WonderfulCrew Premium Success Package (1 Year)', desc: 'One-time payment · 1 year access' }, // one-time
  kids_premium: { amount: '9.99',  name: 'Learn Korean Kids — Premium (Lifetime)', desc: 'All lessons + all languages, one-time' } // one-time
};

function apiBase() {
  return (process.env.PAYPAL_MODE === 'sandbox')
    ? 'https://api-m.sandbox.paypal.com'
    : 'https://api-m.paypal.com'; // default to live
}

async function getAccessToken() {
  const id = (process.env.PAYPAL_CLIENT_ID || '').trim(), secret = (process.env.PAYPAL_SECRET || '').trim();
  if (!id || !secret) throw new Error('PayPal credentials not configured (PAYPAL_CLIENT_ID / PAYPAL_SECRET)');
  const r = await fetch(apiBase() + '/v1/oauth2/token', {
    method: 'POST',
    headers: {
      'Authorization': 'Basic ' + Buffer.from(id + ':' + secret).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });
  const d = await r.json();
  if (!r.ok) throw new Error('PayPal auth failed: ' + (d.error_description || JSON.stringify(d)));
  return d.access_token;
}

function sb() {
  return createClient((process.env.SUPABASE_URL || 'https://iodnidrdwebakwhyikgp.supabase.co'), process.env.SUPABASE_SERVICE_KEY);
}

// Records a completed payment + activates subscription — mirrors api/save-payment.js exactly,
// only method='paypal'. moid is the PayPal order/subscription id (used for dedup).
async function recordPayment({ userId, email, name, plan, tid, moid, amount }) {
  if (!moid) throw new Error('moid required');
  if (/@/.test(userId || '')) { email = email || userId; userId = ''; } // 로그인 없이 결제: 이메일로 찾아 이어 준다
  const db = sb();

  const { data: existing } = await db.from('payments').select('id').eq('moid', moid).maybeSingle();
  if (existing) {
    if (userId) {
      try {
        await db.from('users').upsert({
          auth_id: userId, ...(email ? { email } : {}), plan: plan || 'basic',
          plan_active: true, updated_at: new Date().toISOString()
        }, { onConflict: 'auth_id' });
      } catch (e) {}
    }
    return { alreadyRecorded: true, paymentId: existing.id };
  }

  const { data: payment, error: payErr } = await db.from('payments').insert({
    user_id: userId || ('anonymous_' + (email || moid)),
    plan: plan || '',
    amount: Math.round(parseFloat(amount) || 0), // stored as whole USD (method='paypal' denotes currency)
    method: 'paypal',
    tid: tid || '',
    moid: moid,
    status: 'completed'
  }).select().single();
  if (payErr) console.warn('[paypal] insert payment error:', payErr.message);

  const now = new Date();
  const expiresAt = new Date(now);
  if (plan === 'premium') expiresAt.setFullYear(expiresAt.getFullYear() + 1);
  else expiresAt.setMonth(expiresAt.getMonth() + 1);

  if (userId) {
    try {
      await db.from('subscriptions').upsert({
        user_id: userId, plan: plan || 'basic', status: 'active',
        started_at: now.toISOString(), expires_at: expiresAt.toISOString(), updated_at: now.toISOString()
      }, { onConflict: 'user_id' });
    } catch (e) { console.warn('[paypal] subscription upsert error:', e.message); }
    try {
      await db.from('users').upsert({
        auth_id: userId, ...(email ? { email } : {}), plan: plan || 'basic',
        plan_active: true, updated_at: now.toISOString()
      }, { onConflict: 'auth_id' });
    } catch (e) {}
  }

  return { paymentId: payment && payment.id, expiresAt: expiresAt.toISOString() };
}

// Marks a subscription inactive (webhook cancel/expire).
async function deactivateSubscription({ userId }) {
  if (!userId) return;
  const db = sb();
  const nowIso = new Date().toISOString();
  try {
    await db.from('subscriptions').update({ status: 'cancelled', updated_at: nowIso }).eq('user_id', userId);
  } catch (e) {}
  try {
    await db.from('users').update({ plan_active: false, updated_at: nowIso }).eq('auth_id', userId);
  } catch (e) {}
}

// custom_id helper: "plan:userId" so webhooks can map an event back to a plan + user.
function packCustomId(plan, userId) { return (plan || '') + ':' + (userId || ''); }
function parseCustomId(s) {
  const i = (s || '').indexOf(':');
  if (i < 0) return { plan: '', userId: s || '' };
  return { plan: s.slice(0, i), userId: s.slice(i + 1) };
}

// 페이팔에 저장된 구독에서 회원과 요금제를 읽는다 (브라우저가 보낸 값은 믿지 않는다)
async function readSubscription(token, id) {
  const r = await fetch(apiBase() + '/v1/billing/subscriptions/' + encodeURIComponent(id), { headers: { 'Authorization': 'Bearer ' + token } });
  const d = await r.json(); if (!r.ok) throw new Error('subscription read failed');
  const c = parseCustomId(d.custom_id), key = Object.keys(PLANS).find(k => PLANS[k].plan_id && PLANS[k].plan_id === d.plan_id);
  return { sub: d, plan: key || c.plan || 'basic', userId: c.userId };
}

// 99달러로 올리면 먼저 쓰던 29달러 구독은 멈춰 두 번 빠져나가지 않게 한다
async function stopOlder(token, userId, keepId) {
  if (!userId || /@/.test(userId)) return;
  const { data } = await sb().from('payments').select('tid').eq('user_id', userId).eq('method', 'paypal').eq('plan', 'basic').like('tid', 'I-%');
  for (const id of new Set((data || []).map(p => p.tid))) {
    if (id === keepId) continue;
    const r = await fetch(apiBase() + '/v1/billing/subscriptions/' + id + '/cancel', { method: 'POST', headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: 'Upgraded to Unlimited' }) });
    if (!r.ok && r.status !== 422) console.error('[paypal] older subscription not stopped', id, r.status); // 422 = 이미 멈춘 구독
  }
}

module.exports = {
  readSubscription, stopOlder,
  CURRENCY, PLANS, apiBase, getAccessToken, sb,
  recordPayment, deactivateSubscription, packCustomId, parseCustomId
};
// redeployment trigger Wed Dec  9 02:53:51 UTC 2026
