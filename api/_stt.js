// Google Cloud Speech-to-Text fallback — 브라우저 SR 이 동작 안 할 때 사용
// 프론트엔드에서 MediaRecorder 로 녹음한 오디오(base64) 를 받아서 텍스트로 변환
// 비용: 받아쓰기는 저렴한 모델로 먼저 하고(구글 받아쓰기의 수십 분의 1), 안 되면 기존 방식으로 이어 간다
const LANG = { en: 'English', ko: 'Korean', th: 'Thai', es: 'Spanish', fr: 'French', vi: 'Vietnamese', ja: 'Japanese', zh: 'Chinese' };
let restUntil = 0;
async function cheap(audio, lang, rate) {
  const key = process.env.GEMINI_API_KEY, name = LANG[String(lang).slice(0, 2)];
  if (!key || !name || Date.now() < restUntil) return { why: 'skip' };
  try {
    const pcm = Buffer.from(audio, 'base64'), h = Buffer.alloc(44); let peak = 0;
    for (let i = 0; i + 1 < pcm.length; i += 16) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)));
    if (peak < 250) return { text: '' }; // 소리가 없으면 지어내지 않게 바로 빈 글
    h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.timeout(4000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: 'Transcribe the speech in this audio word for word in ' + name + '. Keep every grammar mistake, repeated word and unfinished sentence exactly as spoken. Never correct, complete, translate, answer or describe. If there is no clear speech, output nothing. Output only the spoken words.' }] },
        contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/wav', data: Buffer.concat([h, pcm]).toString('base64') } }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 300, thinkingConfig: { thinkingLevel: 'minimal' } }
      })
    });
    if (!r.ok) { if (r.status === 429 || r.status === 403 || r.status === 404) restUntil = Date.now() + 60000; return { why: r.status + ' ' + (await r.text()).slice(0, 200) }; }
    const d = await r.json(), t = (((d.candidates || [])[0] || {}).content || { parts: [] }).parts || [], text = t.map(p => p.text || '').join('').replace(/\s+/g, ' ').trim(), sec = pcm.length / 2 / rate;
    if (text.length > 12 + sec * 32) return { why: 'length' }; // 말한 시간에 비해 너무 길면 지어낸 글
    return { text };
  } catch (e) { return { why: 'error ' + (e && e.message) }; }
}

module.exports = async function(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { audio, lang, encoding, sampleRate } = req.body || {};
  if (!audio) return res.status(400).json({ error: 'audio required (base64)' });

  const apiKey = process.env.GOOGLE_TTS_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'API key not configured' });

  const langCode = lang || 'en-US';
  const enc = encoding || 'WEBM_OPUS';
  const rate = sampleRate || 48000;

  if (enc === 'LINEAR16' && (req.body || {}).engine !== 'google') {
    const c = await cheap(audio, langCode, rate);
    if (c.text !== undefined) { res.setHeader('x-stt', 'cheap'); return res.status(200).json({ transcript: c.text }); }
    res.setHeader('x-stt', String(c.why).replace(/[^ -~]/g, ' ').slice(0, 200)); console.warn('[stt]', c.why);
  }

  try {
    const response = await fetch(
      'https://speech.googleapis.com/v1/speech:recognize?key=' + apiKey,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: {
            encoding: enc,
            sampleRateHertz: rate,
            languageCode: langCode,
            enableAutomaticPunctuation: true,
            model: 'latest_short'
          },
          audio: { content: audio }
        })
      }
    );
    const data = await response.json();
    if (data.error) return res.status(500).json({ error: data.error.message || 'STT failed', raw: data });
    const transcript = (data.results || [])
      .map(r => (r.alternatives && r.alternatives[0] && r.alternatives[0].transcript) || '')
      .join(' ')
      .trim();
    return res.status(200).json({ transcript });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
