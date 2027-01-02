// 동일 문장(고정 멘트) 반복 요청 시 구글 API 재호출을 막는 메모리 캐시.
// 서버리스 인스턴스가 살아있는 동안(warm)만 유지되지만, 롤플레이/디스커션/파이널 질문처럼
// 정해진 문장 풀을 여러 사용자가 반복해서 듣는 구조에서는 중복 호출을 크게 줄여준다.
const _ttsCache = new Map();
const TTS_CACHE_MAX = 500;

function _ttsCacheGet(key) {
  const hit = _ttsCache.get(key);
  if (hit) { _ttsCache.delete(key); _ttsCache.set(key, hit); } // LRU touch
  return hit;
}

function _ttsCacheSet(key, value) {
  if (_ttsCache.size >= TTS_CACHE_MAX) {
    const oldest = _ttsCache.keys().next().value;
    _ttsCache.delete(oldest);
  }
  _ttsCache.set(key, value);
}

const RATE = { 'en-GB': 0.86, 'en-US': 0.86, 'ko-KR': 0.98 }; // 면접에서 실제로 말하는 빠르기

// 한 번 만든 음성은 30일 동안 다시 쓴다 (같은 질문을 여러 사람이 들어도 비용은 한 번)
async function edge(key, value, keep) {
  try {
    if (typeof caches === 'undefined' || !caches.default) return null;
    const id = require('crypto').createHash('sha256').update(key).digest('hex'), url = 'https://www.wonderfulcrew.com/_voice/' + id;
    if (value) { await caches.default.put(url, new Response(value, { headers: { 'Cache-Control': 'public, max-age=' + (keep || 2592000) } })); return null; }
    const hit = await caches.default.match(url); return hit ? await hit.text() : null;
  } catch (e) { return null; }
}

// 자연스러운 목소리의 하루 한도가 차면 기억해 두고, 풀릴 때까지 같은 사람의 기본 목소리로만 말한다 (중간에 목소리가 바뀌지 않게)
let restUntil = 0;
async function resting() {
  if (Date.now() < restUntil) return true;
  restUntil = +(await edge('human-rest')) || 0; return Date.now() < restUntil;
}
async function rest(why) {
  const m = /retry in (?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/.exec(why), sec = m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 600;
  restUntil = Date.now() + Math.min(3600, Math.max(30, sec)) * 1000; await edge('human-rest', String(restUntil), 3600);
}

// 말투 지시는 서버에만 둔다 (mood 이름만 받는다)
const MOOD = { interviewer: 'A real hiring manager in her late twenties chatting face to face with a candidate. Warm, bright, youthful, smiling voice. Natural conversational rhythm: pitch and pace keep changing, the key word is lightly stressed, questions lift at the end. Never flat, never like reading or an announcement.', natural: 'A real person talking face to face, with the feeling the words themselves carry. Youthful, clear voice, natural conversational rhythm with changing pitch and pace. Never flat, never like reading or an announcement.' };
const ACCENT = { 'ko-KR': ' Natural Seoul Korean.', 'en-GB': ' Natural modern British accent.', 'en-US': ' Natural American accent.' };
const VOICE_MODEL = { interviewer: 'gemini-3.8-flash-lite-tts', natural: 'gemini-3.8-flash-lite-tts', interviewer_hd: 'gemini-3.8-flash-tts', natural_hd: 'gemini-3.8-flash-tts' }; // 대화는 빠른 모델, 미리 만들어 두는 음성은 _hd
MOOD.interviewer_hd = MOOD.interviewer; MOOD.natural_hd = MOOD.natural;
async function humanVoice(text, name, lang, mood) {
  const key = process.env.GEMINI_API_KEY; if (!key) return null;
  const t0 = Date.now(); let first = 0;
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.timeout(7000),
      body: JSON.stringify({ model: VOICE_MODEL[mood], stream: true, input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: MOOD[mood] + ACCENT[lang] }] }] }], response_format: { type: 'audio' }, generation_config: { speech_config: [{ voice: name }] } })
    });
    if (!r.ok) return { why: r.status + ' ' + (await r.text()).slice(0, 300) };
    const dec = new TextDecoder(), parts = [], rd = r.body.getReader(); let buf = '', seen = '';
    for (;;) {
      const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line.startsWith('data:')) continue; let e; try { e = JSON.parse(line.slice(5)); } catch (x) { continue; }
        const d = e.delta || (e.event && e.event.delta); if (d && d.type === 'audio' && d.data) { first = first || Date.now() - t0; parts.push(Buffer.from(d.data, 'base64')); } else if (seen.length < 200) seen += (e.event_type || e.type || Object.keys(e)[0]) + ' ';
      }
    }
    let pcm = Buffer.concat(parts); if (pcm.toString('latin1', 0, 4) === 'RIFF') pcm = pcm.subarray(44);
    const rate = 24000, sec = pcm.length / 2 / rate; if (sec < .4) return { why: 'empty ' + seen };
    // 지시문까지 읽어 버린 경우처럼 글 길이에 비해 너무 길면 쓰지 않는다
    if (sec > 4 + text.length * (lang === 'ko-KR' ? .32 : .13)) return { why: 'length ' + sec };
    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    return { wav: Buffer.concat([h, pcm]).toString('base64'), why: 'first ' + first + ' all ' + (Date.now() - t0) };
  } catch (e) { return { why: 'error ' + (e && e.message) + ' first ' + first }; }
}

module.exports = async function(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method === 'GET') { res.setHeader('Cache-Control', 'no-store'); return res.json({ human: !(await resting()) }); }
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { text, lang, gender, style, mood } = req.body || {};
  if (!text) return res.status(400).json({ error: 'text required' });

  const apiKey = process.env.GOOGLE_TTS_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'TTS API key not configured' });

  // 액센트별 최적 음성 매핑
  const voiceMap = {
    'en-GB': { male: 'en-GB-Neural2-D', female: 'en-GB-Neural2-C', lang: 'en-GB' },
    'en-US': { male: 'en-US-Neural2-J', female: 'en-US-Neural2-F', lang: 'en-US' },
    'en-IN': { male: 'en-IN-Neural2-B', female: 'en-IN-Neural2-A', lang: 'en-IN' },
    'en-PH': { male: 'fil-PH-Neural2-D', female: 'fil-PH-Neural2-A', lang: 'fil-PH' },
    'en-SG': { male: 'cmn-CN-Neural2-B', female: 'cmn-CN-Neural2-A', lang: 'cmn-CN' },
    'es-ES': { male: 'es-ES-Neural2-B', female: 'es-ES-Neural2-C', lang: 'es-ES' },
    'fr-FR': { male: 'fr-FR-Neural2-B', female: 'fr-FR-Neural2-A', lang: 'fr-FR' },
    'ko-KR': { male: 'ko-KR-Wavenet-D', female: 'ko-KR-Wavenet-B', lang: 'ko-KR' },
    'th-TH': { male: 'th-TH-Neural2-C', female: 'th-TH-Neural2-C', lang: 'th-TH' }
  };

  const selectedLang = lang || 'en-GB';
  const selectedGender = gender || 'female';
  const voiceConfig = voiceMap[selectedLang] || voiceMap['en-GB'];
  // 기업 페이지 직원·코치용 밝고 젊은 목소리 (Puck 은 남자, style 을 보낸 요청에만 적용)
  const styled = ['ko-KR', 'en-GB', 'en-US'].includes(selectedLang) && ['Leda', 'Zephyr', 'Aoede', 'Puck', 'Laomedeia', 'Autonoe', 'Achernar', 'Despina', 'Callirrhoe', 'Pulcherrima', 'Erinome', 'Kore', 'Sulafat', 'Vindemiatrix'].includes(style) ? selectedLang + '-Chirp3-HD-' + style : '';
  const voiceName = styled || (selectedGender === 'male' ? voiceConfig.male : voiceConfig.female);
  const langCode = voiceConfig.lang || selectedLang;
  const trimmedText = text.substring(0, 1000);
  const warm = styled && MOOD[mood] && trimmedText.length <= 300 ? mood : '';
  const cacheKey = trimmedText + '|' + langCode + '|' + voiceName + '|' + warm + '|r' + (RATE[langCode] || 1);

  const cached = _ttsCacheGet(cacheKey);
  if (cached) return res.json({ audioContent: cached });
  const kept = await edge(cacheKey);
  if (kept) { _ttsCacheSet(cacheKey, kept); res.setHeader('x-voice', 'kept'); return res.json({ audioContent: kept, human: warm ? 1 : undefined }); }

  // 사람처럼 말하는 목소리를 먼저 시도하고, 늦거나 안 되면 아래 기본 음성으로 이어 간다
  if (warm && !(await resting())) {
    const wav = await humanVoice(trimmedText, style, selectedLang, warm);
    if (wav && /^429/.test(wav.why || '')) await rest(wav.why);
    if (wav && wav.why) { res.setHeader('x-voice', wav.why.replace(/[^ -~]/g, '')); if (!wav.wav) console.warn('[tts] human', wav.why); }
    if (wav && wav.wav) { _ttsCacheSet(cacheKey, wav.wav); await edge(cacheKey, wav.wav); return res.json({ audioContent: wav.wav, human: 1 }); }
  }

  try {
    const response = await fetch(
      'https://texttospeech.googleapis.com/v1/text:synthesize?key=' + apiKey,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: { text: trimmedText },
          voice: {
            languageCode: langCode,
            name: voiceName
          },
          audioConfig: {
            audioEncoding: 'MP3',
            speakingRate: RATE[langCode] || 1,
            // Google TTS Thai 는 여성 voice 만 지원 — 남성 요청 시 pitch 낮춰 흉내
            ...(styled ? {} : { pitch: (selectedLang === 'th-TH' && selectedGender === 'male') ? -6.0 : 0 })
          }
        })
      }
    );

    if (!response.ok) {
      const err = await response.json();
      return res.status(500).json({ error: err.error?.message || 'TTS failed' });
    }

    const data = await response.json();
    if (data.audioContent && !warm) { _ttsCacheSet(cacheKey, data.audioContent); await edge(cacheKey, data.audioContent); }
    res.json({ audioContent: data.audioContent });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
};
