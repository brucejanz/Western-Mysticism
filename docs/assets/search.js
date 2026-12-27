(function () {
  var data = window.SITE_INDEX, q = document.getElementById('q'), out = document.getElementById('results');
  var fold = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").toLowerCase(); };
  var rows = data.entries.map(function (e) { return { page: e[0], text: e[1], to: e[2], key: fold(e[1]) }; });
  function run() {
    var words = fold(q.value).split(/\s+/).filter(Boolean); out.textContent = '';
    if (!words.length || q.value.trim().length < 2) return;
    var hits = rows.filter(function (r) { return words.every(function (w) { return r.key.indexOf(w) > -1; }); });
    var p = document.createElement('p'); p.className = 'count';
    p.textContent = hits.length ? hits.length + (hits.length === 1 ? ' entry' : ' entries') + (hits.length > 60 ? '. Showing the first 60; add a word to narrow it.' : '') : 'Nothing matches. Try a surname or a single word.';
    out.appendChild(p); var ul = document.createElement('ul');
    hits.slice(0, 60).forEach(function (r) {
      var li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('span');
      var at = Math.max(0, r.key.indexOf(words[0]) - 70), t = r.text;
      a.href = r.page + '.html' + (r.to && !/^http/.test(r.to) ? '#' + r.to : ''); a.textContent = data.labels[r.page];
      s.textContent = (at ? '…' : '') + t.slice(at, at + 220) + (t.length > at + 220 ? '…' : '');
      li.appendChild(s); li.appendChild(a); ul.appendChild(li);
    });
    out.appendChild(ul);
  }
  q.addEventListener('input', run);
})();
