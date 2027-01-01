// 목소리 재생: 마이크용 소리 장치와 분리해, 마이크를 쓴 뒤에도 매번 소리가 나게 한다
(function () {
  var el = null, url = '', stopNow = null, HUSH = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  function get() { if (!el) { el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', ''); } return el; }
  function bytes(d) {
    if (/^\/audio\//.test(d)) return fetch(d).then(function (r) { if (!r.ok) throw Error('audio ' + r.status); return r.arrayBuffer(); });
    return Promise.resolve(Uint8Array.from(atob(d), function (c) { return c.charCodeAt(0); }).buffer);
  }
  // 소리 크기를 1/50초마다 미리 재 둔다 (입모양용)
  function shape(buf) {
    var O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return Promise.resolve(null);
    return new Promise(function (ok, no) { new O(1, 1, 44100).decodeAudioData(buf, ok, no); }).then(function (b) {
      var d = b.getChannelData(0), n = Math.floor(b.sampleRate / 50), a = [];
      for (var i = 0; i < d.length; i += n) { var s = 0, e = Math.min(d.length, i + n); for (var k = i; k < e; k += 2) s += d[k] * d[k]; a.push(Math.sqrt(s * 2 / (e - i))); }
      return a;
    }).catch(function () { return null; });
  }
  // 미리 받아 둔 목소리는 기다림 없이 바로 나온다
  var kept = {};
  function whole(data) { return kept[data] || bytes(data).then(function (b) { return shape(b.slice(0)).then(function (env) { return [b, env]; }); }); }
  window.VoicePlay = {
    load: function (data) { if (!kept[data]) { kept[data] = whole(data); kept[data].catch(function () { delete kept[data]; }); } return kept[data]; },
    // 누르는 순간에 한 번 불러 두면 이후 자동 재생이 허용된다
    unlock: function () { var a = get(); if (a.dataset.ok) return; a.src = HUSH; var p = a.play(); if (p) p.then(function () { a.dataset.ok = 1; }, function () { }); },
    stop: function () { if (stopNow) stopNow(); },
    // data: '/audio/...mp3' 또는 base64 (base64 도 '/'로 시작할 수 있어 /audio/ 로만 구분). onstart(level) 의 level() 은 지금 소리 크기(0~1쯤)
    play: function (data, onstart) {
      window.VoicePlay.stop(); var a = get(), dead = false, end; stopNow = function () { dead = true; if (end) end(); };
      var mine = stopNow;
      return whole(data).then(function (x) {
        if (dead) return;
        return new Promise(function (ok, no) {
          var t = 0, env = x[1]; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([x[0]], { type: 'audio/mpeg' }));
          end = function (err) { clearTimeout(t); a.onended = a.onerror = null; end = null; try { a.pause(); } catch (e) { } if (stopNow === mine) stopNow = null; err instanceof Error ? no(err) : ok(); };
          a.onended = function () { end(); }; a.onerror = function () { end(Error('audio')); }; a.muted = false; a.volume = 1; a.src = url;
          t = setTimeout(function () { end(a.currentTime ? null : Error('stuck')); }, (env ? env.length / 50 : 20) * 1000 + 4000);
          Promise.resolve(a.play()).then(function () { a.dataset.ok = 1; if (end && onstart) onstart(function () { return env ? env[Math.floor(a.currentTime * 50)] || 0 : .08 + .08 * Math.sin(a.currentTime * 22); }); }, function (e) { if (end) end(e instanceof Error ? e : Error('play')); });
        });
      });
    }
  };
})();
