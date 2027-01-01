// 디스커션: AI 지원자 B·C·D 세 명이 번갈아 말한다. 한 번에 두 명씩 대답하고, 두 번째 목소리는 첫 사람이 말하는 동안 미리 받는다
(function () {
  var NAME = ['Candidate B', 'Candidate C', 'Candidate D'], SEX = ['female', 'male', 'female'], VOICE = [undefined, undefined, 'Leda'];
  var NEXT = [[1, 2], [0, 1], [2, 0]], run = 0, $ = function (i) { return document.getElementById(i); };
  function quiet() { run++; if (typeof gcStop === 'function') gcStop(); $('card-b').classList.remove('speaking'); }
  async function say(list) {
    quiet(); var me = run, fb = $('feedback'), card = $('card-b'); fb.innerHTML = '';
    for (var i = 0; i < list.length; i++) {
      var w = list[i][0], text = list[i][1], after = list[i + 1];
      if (list[i].ready) await list[i].ready; if (me !== run) return;
      window._speaker = w; card.classList.add('speaking'); fb.classList.add('active');
      var line = document.createElement('div'), b = document.createElement('b'); line.className = 'said'; b.textContent = NAME[w] + ': '; line.append(b, text); fb.append(line); fb.scrollTop = i && fb.firstChild.offsetParent ? fb.scrollHeight : 0;
      if (after) after.ready = gcPrepare(after[1], 'en-GB', SEX[after[0]], VOICE[after[0]]);
      await new Promise(function (ok) { gcSpeak(text, 'en-GB', SEX[w], ok, VOICE[w]); }); if (me !== run) return;
      card.classList.remove('speaking');
    }
  }
  function clean(s) { return s.replace(/\*\*|\[[^\]]*\]/g, '').replace(/^["“\s]+|["”\s]+$/g, ''); }
  window.aiTurnB = function (text) { window._open = text; say([[0, text]]); };
  var start = window.startAnswer; window.startAnswer = function () { quiet(); return start.apply(this, arguments); };
  var end = window.endDiscussion; window.endDiscussion = function () { quiet(); return end.apply(this, arguments); };
  window.stopAnswer = async function () {
    window._manualStop = true; if (recognition) try { recognition.stop(); } catch (e) { }
    var EN = document.documentElement.lang === 'en'; $('btn-stop').style.display = 'none'; $('rec-label').textContent = EN ? 'Processing' : '처리 중'; $('waveform').classList.remove('active');
    function mine() { $('btn-answer').style.display = 'inline-flex'; $('btn-answer').disabled = false; $('rec-label').textContent = EN ? 'Ready' : '대기'; }
    var ans = fullText.trim() || $('transcript').textContent.trim(); if (!ans) return mine();
    var two = NEXT[turnCount % 3]; chatHistory.push({ role: 'user', content: ans }); turnCount++;
    window._speaker = two[0]; $('card-b').classList.add('speaking');
    try {
      var so = 'Candidate B: ' + (window._open || '') + '\n' + chatHistory.map(function (m) { return m.role === 'user' ? 'You: ' + m.content : m.content; }).join('\n');
      var res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt_key: 'discussion_group', vars: { scenario: TOPICS[selectedTopic].scenario, first: NAME[two[0]], second: NAME[two[1]] }, messages: [{ role: 'user', content: 'The discussion so far:\n' + so }] }) });
      var d = await res.json(), t = (d && d.content && d.content[0] && d.content[0].text) || '', list = [];
      t.split(/\n+/).forEach(function (l) { var m = /^\W*(?:Candidate\s*)?([BCD])\s*[:：]\W*(.+)$/i.exec(l.replace(/\*\*/g, '')); if (m && list.length < 2) { var s = clean(m[2]); if (s) list.push(['BCD'.indexOf(m[1].toUpperCase()), s]); } });
      if (!list.length) list = [[two[0], clean(t.split(/\n/)[0] || '') || 'I agree with that. What about the others?']];
      chatHistory.push({ role: 'assistant', content: list.map(function (x) { return NAME[x[0]] + ': ' + x[1]; }).join('\n') });
      say(list); $('btn-end').style.display = 'inline-flex';
    } catch (e) { $('feedback').textContent = EN ? 'Error. Please try again.' : '오류가 났습니다. 다시 말씀해 주세요.'; $('feedback').classList.add('active'); chatHistory.pop(); turnCount--; $('card-b').classList.remove('speaking'); }
    mine();
  };
})();
