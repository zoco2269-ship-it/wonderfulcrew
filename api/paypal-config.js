// Public PayPal config for the client (client-id + plan ids are NOT secret).
module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    clientId: process.env.PAYPAL_CLIENT_ID || '',
    mode: process.env.PAYPAL_MODE === 'sandbox' ? 'sandbox' : 'live',
    currency: 'USD',
    planBasic: require('./_paypal.js').PLANS.basic.plan_id,
    planElite: require('./_paypal.js').PLANS.elite.plan_id || ''
  });
};
