// 정해진 질문 음성을 하루 한도만큼 만들어 저장한다: node voice-tools/make.js <최대초>
// 손님이 쓰는 실시간 목소리와 한도가 따로인 _hd 모델만 쓴다. 이미 있는 파일은 다시 만들지 않는다
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync: x } = require('child_process');
process.chdir(path.join(__dirname, '..'));
const SITE = 'https://www.wonderfulcrew.com', Q = require('../js/job-q.js'), F = require('./fixed.js');
const sha = s => require('crypto').createHash('sha256').update(s).digest('hex').slice(0, 16), tmp = path.join(os.tmpdir(), 'wc-voice.wav');
const L = [];
for (const l of ['ko', 'en']) Q[l].forEach((j, a) => j.forEach((s, b) => s.forEach((t, c) => L.push([`audio/job/q-${l}-${a}-${b}-${c}.mp3`, t, l == 'ko' ? 'ko-KR' : 'en-GB', 'female', 'interviewer_hd']))));
F.forEach(v => L.push([`audio/say/${sha(v.t + '|' + v.l + '|' + v.g)}.mp3`, v.t, v.l, v.g, 'natural_hd']));
// 목소리 높이(중간값). 낮고 나이 든 여자 목소리를 걸러 낸다
function pitch(f) {
  const b = x('ffmpeg', ['-v', 'error', '-i', f, '-f', 's16le', '-ac', '1', '-ar', '8000', '-']), d = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - b.length % 2)), P = [];
  for (let i = 0; i + 800 < d.length; i += 400) {
    let e = 0; for (let k = 0; k < 400; k++) e += d[i + k] ** 2; if (e / 400 < 250000) continue;
    let best = 0, bl = 0; for (let l = 18; l < 100; l++) { let s = 0, p = 0; for (let k = 0; k < 400; k++) { s += d[i + k] * d[i + k + l]; p += d[i + k + l] ** 2; } s /= Math.sqrt(e * p); if (s > best + .02) { best = s; bl = l; } }
    if (best > .7) P.push(8000 / bl);
  }
  P.sort((a, b) => a - b); return Math.round(P[P.length >> 1] || 0);
}
(async () => {
  const todo = L.filter(q => !fs.existsSync(q[0])), MAX = (+process.argv[2] || 60) * 1000, T0 = Date.now();
  let made = 0, low = 0, bad = 0, row = 0, stop = '', last = 0;
  for (const [f, text, lang, gender, mood] of todo) {
    if (stop || Date.now() - T0 > MAX) break;
    await new Promise(r => setTimeout(r, Math.max(0, last + 6600 - Date.now()))); last = Date.now();
    try {
      const r = await fetch(SITE + '/api/tts', { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE }, body: JSON.stringify({ text, lang, gender, style: gender == 'male' ? 'Puck' : 'Sulafat', mood }), signal: AbortSignal.timeout(20000) });
      const d = await r.json(), why = r.headers.get('x-voice') || '';
      if (!d.human) { bad++; row++; console.log('못 만듦', f, r.status, why.slice(0, 200)); if (/per day|PerDay/i.test(why)) stop = '하루 한도'; else if (row >= 5) stop = '연속 5번 실패'; continue; }
      row = 0; fs.writeFileSync(tmp, Buffer.from(d.audioContent, 'base64')); fs.mkdirSync(path.dirname(f), { recursive: true });
      x('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-17:TP=-1.5', '-ar', '24000', '-b:a', '48k', f]);
      const p = pitch(f); if (gender == 'female' ? p < 180 : p > 190 || p < 70) { fs.unlinkSync(f); low++; console.log('목소리 높이가 안 맞아 버림', f, p); continue; }
      made++;
    } catch (e) { bad++; row++; console.log('오류', f, e.message); if (row >= 5) stop = '연속 5번 실패'; }
  }
  fs.writeFileSync('audio/say/list.json', JSON.stringify(fs.readdirSync('audio/say').filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4)).sort()));
  console.log('새로', made, '버림', low, '실패', bad, '남음', L.filter(q => !fs.existsSync(q[0])).length, '/', L.length, stop);
})();
