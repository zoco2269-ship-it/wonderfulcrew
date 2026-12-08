// 스타일 샘플 생성기 — 같은 장면을 여러 그림체(실사/애니)로
const fs = require('fs');
const KEY = fs.readFileSync('.gemini-key', 'utf8').trim();
const MODEL = 'gemini-2.5-flash-image';

// 공통 장면(고민 pain) — 스타일만 다르게
const SCENE = 'A beautiful elegant Korean young woman sitting at a luxurious vanity, resting her cheek on her hand with a slightly weary, overwhelmed look, surrounded by an abundance of dozens of lipsticks and eyeshadow palettes crowding the vanity, having spent too much time and money finding her right makeup shade.';
const BRAND = 'Warm ivory background with tasteful navy and gold accents. NO text, NO letters, NO logos, NO watermark. Wide landscape composition.';

const JOBS = [
  { file: 'images/_sample-1-photoreal.png',
    prompt: `Ultra-realistic high-end beauty magazine PHOTOGRAPH, professional studio lighting, shallow depth of field, photorealistic skin and detail, editorial fashion photography. ${SCENE} ${BRAND}` },
  { file: 'images/_sample-2-cinematic3d.png',
    prompt: `Cinematic soft 3D render, semi-realistic, gentle volumetric lighting, polished premium look like a high-end animated film. ${SCENE} ${BRAND}` },
  { file: 'images/_sample-3-vogue-illust.png',
    prompt: `Sophisticated high-end fashion illustration, Vogue Beauty editorial style, refined delicate linework, elegant soft shading, graceful proportions, chic and luxurious. ${SCENE} ${BRAND}` },
  { file: 'images/_sample-4-watercolor.png',
    prompt: `Elegant soft watercolor illustration, delicate hand-painted washes, refined and dreamy but clear, luxury lifestyle magazine feel. ${SCENE} ${BRAND}` },
  { file: 'images/_sample-5-manhwa.png',
    prompt: `Refined Korean webtoon / manhwa illustration style, beautiful clean cel shading, pretty expressive face, polished premium quality, elegant. ${SCENE} ${BRAND}` },
  { file: 'images/_sample-6-minimal-line.png',
    prompt: `Chic minimal line-art fashion illustration with a few elegant flat color accents, sophisticated and modern, lots of clean negative space, boutique branding aesthetic. ${SCENE} ${BRAND}` }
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
