// 워드슈팅 목업용 — 웹캠 앞에서 말하는 일상 모습 (증명사진 아님)
const fs = require('fs');
const KEY = fs.readFileSync('.gemini-key', 'utf8').trim();
const MODEL = 'gemini-2.5-flash-image';

const JOBS = [
  { file: 'images/blog-ws-face.png',
    prompt: `A photorealistic webcam self-view of a young Korean woman sitting at home, looking directly into the camera and speaking mid-sentence with a natural talking expression (mouth slightly open as if talking, lively engaged eyes), casual everyday clothes like a soft cream knit sweater, relaxed natural hair (not slicked back), a cozy softly-blurred home room background. Framed as a webcam video call: head and shoulders centered with comfortable space ABOVE the head so the top of her hair is NOT cut off. Warm natural indoor lighting, candid and authentic like a real video interview practice, NOT a stiff studio ID photo. 4:3 aspect ratio. NO text, NO logos, NO watermark.` }
];

async function genOne(prompt) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['IMAGE'] } })
  });
  const d = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(d.error || d).slice(0, 300));
  const parts = (((d.candidates || [])[0] || {}).content || {}).parts || [];
  for (const p of parts) { const inl = p.inline_data || p.inlineData; if (inl && inl.data) return Buffer.from(inl.data, 'base64'); }
  throw new Error('no image');
}
(async () => {
  for (const j of JOBS) {
    try { process.stdout.write(`${j.file} ... `); const b = await genOne(j.prompt); fs.writeFileSync(j.file, b); console.log(`OK (${Math.round(b.length/1024)}KB)`); }
    catch (e) { console.log(`FAIL: ${e.message}`); }
  }
})();
