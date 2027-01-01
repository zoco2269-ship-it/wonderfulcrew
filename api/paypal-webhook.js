// PayPal webhook — the reliable source of truth for recurring renewals + cancellations.
// Configure the webhook in the PayPal dashboard pointing to /api/paypal-webhook and set
// PAYPAL_WEBHOOK_ID env var. Subscribe to at least:
//   BILLING.SUBSCRIPTION.ACTIVATED, PAYMENT.SALE.COMPLETED,
//   BILLING.SUBSCRIPTION.CANCELLED, BILLING.SUBSCRIPTION.EXPIRED, BILLING.SUBSCRIPTION.SUSPENDED,
//   PAYMENT.CAPTURE.COMPLETED
const { apiBase, getAccessToken, recordPayment, deactivateSubscription, parseCustomId, readSubscription, stopOlder, sb } = require('./_paypal.js');

// 등록된 알림 주소의 번호를 페이팔에서 직접 찾는다
let found = '';
async function findWebhook(token) {
  if (found) return found;
  const r = await fetch(apiBase() + '/v1/notifications/webhooks', { headers: { 'Authorization': 'Bearer ' + token } }), d = await r.json();
  const w = (d.webhooks || []).find(w => /wonderfulcrew\.com\/api\/paypal-webhook/.test(w.url || ''));
  return found = w ? w.id : '';
}

async function verify(req, event) {
  if (!req.headers['paypal-transmission-id']) return false; // 페이팔이 보낸 것이 아님
  try {
    const token = await getAccessToken();
    const webhookId = process.env.PAYPAL_WEBHOOK_ID || await findWebhook(token);
    if (!webhookId) { console.error('[paypal-webhook] webhook not registered'); return false; }
    const r = await fetch(apiBase() + '/v1/notifications/verify-webhook-signature', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transmission_id: req.headers['paypal-transmission-id'],
        transmission_time: req.headers['paypal-transmission-time'],
        cert_url: req.headers['paypal-cert-url'],
        auth_algo: req.headers['paypal-auth-algo'],
        transmission_sig: req.headers['paypal-transmission-sig'],
        webhook_id: webhookId,
        webhook_event: event
      })
    });
    const d = await r.json();
    return d.verification_status === 'SUCCESS';
  } catch (e) {
    console.error('[paypal-webhook] verify error:', e.message);
    return false;
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  let event = req.body;
  if (typeof event === 'string') { try { event = JSON.parse(event); } catch { event = {}; } }
  event = event || {};

  const ok = await verify(req, event);
  if (!ok) { console.warn('[paypal-webhook] verification failed / not configured'); return res.status(400).json({ error: 'verification failed' }); }

  const type = event.event_type || '';
  const resource = event.resource || {};

  try {
    if (type === 'BILLING.SUBSCRIPTION.ACTIVATED') {
      const { plan, userId } = parseCustomId(resource.custom_id);
      await recordPayment({ userId, email: '', name: '', plan: plan || 'basic', tid: resource.id, moid: resource.id, amount: '0' });
      if (plan === 'elite') await stopOlder(await getAccessToken(), userId, resource.id);
    } else if (type === 'PAYMENT.SALE.COMPLETED') {
      // recurring subscription payment — extend by one month
      const subId = resource.billing_agreement_id;
      if (subId) {
        const { plan, userId } = await readSubscription(await getAccessToken(), subId); // 매달 결제 알림에는 회원 정보가 없을 수 있어 구독에서 읽는다
        await recordPayment({
          userId, email: '', name: '',
          plan: plan || 'basic',
          tid: resource.id,
          moid: resource.id, // each sale has a unique id -> renewal recorded once
          amount: (resource.amount && resource.amount.total) || '0'
        });
      }
    } else if (type === 'PAYMENT.CAPTURE.COMPLETED') {
      const { plan, userId } = parseCustomId(resource.custom_id);
      await recordPayment({
        userId, email: '', name: '',
        plan: plan || 'premium',
        tid: resource.id,
        moid: resource.id,
        amount: (resource.amount && resource.amount.value) || '0'
      });
    } else if (type === 'BILLING.SUBSCRIPTION.CANCELLED' ||
               type === 'BILLING.SUBSCRIPTION.EXPIRED' ||
               type === 'BILLING.SUBSCRIPTION.SUSPENDED') {
      const { plan, userId } = parseCustomId(resource.custom_id);
      // 29달러에서 99달러로 올린 회원의 옛 구독이 끝난 것이면 그대로 둔다
      const { data: u } = userId ? await sb().from('users').select('plan').eq('auth_id', userId).maybeSingle() : { data: null };
      if (!(u && u.plan === 'elite' && plan === 'basic')) await deactivateSubscription({ userId });
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error('[paypal-webhook] handler error:', e.message);
    res.status(200).json({ ok: false, error: e.message }); // 200 so PayPal doesn't retry-storm on our bug
  }
};
