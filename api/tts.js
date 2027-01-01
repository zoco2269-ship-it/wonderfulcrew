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

// 말투 지시는 서버에만 둔다 (mood 이름만 받는다)
const MOOD = {
  interviewer: 'You are a real hiring manager sitting across from a candidate. Speak warmly with a light smile in the voice, bright and youthful, like a natural face-to-face conversation: vary the pitch and pace, lightly stress the key word, take tiny natural breaths between thoughts, and lift the ending of questions. Never sound like reading or an announcement.'
};
const ACCENT = { 'ko-KR': 'Speak natural Seoul Korean.', 'en-GB': 'Speak with a natural British accent.', 'en-US': 'Speak with a natural American accent.' };
const VOICE_MODEL = { interviewer: 'gemini-3.8-flash-tts', interviewer_lite: 'gemini-3.8-flash-lite-tts', interviewer_25: 'gemini-2.5-flash-preview-tts' };
MOOD.interviewer_lite = MOOD.interviewer_25 = MOOD.interviewer;
async function humanVoice(text, name, lang, mood) {
  const key = process.env.GEMINI_API_KEY; if (!key) return null;
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + (VOICE_MODEL[mood] || VOICE_MODEL.interviewer) + ':generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.timeout(6500),
      body: JSON.stringify({ contents: [{ parts: [{ text: MOOD[mood] + ' ' + ACCENT[lang] + ' Say exactly this line and nothing else:\n' + text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: name } } } } })
    });
    const d = await r.json(); if (!r.ok) { console.warn('[tts] human', r.status, d.error && d.error.message); return { why: r.status + ' ' + String(d.error && d.error.message).slice(0, 160) }; }
    const p = ((((d.candidates || [])[0] || {}).content || {}).parts || []).find(x => x.inlineData); if (!p) return { why: 'no audio ' + JSON.stringify(d).slice(0, 160) };
    let pcm = Buffer.from(p.inlineData.data, 'base64'); if (pcm.toString('latin1', 0, 4) === 'RIFF') pcm = pcm.subarray(44);
    const rate = +((/rate=(\d+)/.exec(p.inlineData.mimeType) || [])[1]) || 24000, sec = pcm.length / 2 / rate;
    // 지시문까지 읽어 버린 경우처럼 글 길이에 비해 너무 길면 쓰지 않는다
    if (sec < .4 || sec > 4 + text.length * (lang === 'ko-KR' ? .32 : .13)) { console.warn('[tts] human length', sec); return { why: 'length ' + sec }; }
    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    return Buffer.concat([h, pcm]).toString('base64');
  } catch (e) { console.warn('[tts] human', e && e.message); return { why: 'error ' + (e && e.message) }; }
}

module.exports = async function(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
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
  const warm = styled && MOOD[mood] ? mood : '';
  const cacheKey = trimmedText + '|' + langCode + '|' + voiceName + '|' + warm;

  const cached = _ttsCacheGet(cacheKey);
  if (cached) return res.json({ audioContent: cached });

  // 사람처럼 말하는 목소리를 먼저 시도하고, 늦거나 안 되면 아래 기본 음성으로 이어 간다
  if (warm) {
    const wav = await humanVoice(trimmedText, style, selectedLang, warm);
    if (wav && wav.why) res.setHeader('x-voice', wav.why.replace(/[^ -~]/g, '')); else if (wav) { _ttsCacheSet(cacheKey, wav); return res.json({ audioContent: wav, human: 1 }); }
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
            speakingRate: 1.08,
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
    if (data.audioContent) _ttsCacheSet(cacheKey, data.audioContent);
    res.json({ audioContent: data.audioContent });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
};
