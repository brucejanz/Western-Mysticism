(function () {
  var f = document.getElementById('f'), c = document.getElementById('fc');
  var fold = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  var items = [].map.call(document.querySelectorAll('.person'), function (p) { return [p, fold(p.textContent)]; });
  var extra = document.querySelectorAll('.aside, .jump'), heads = document.querySelectorAll('.content h2, .content h3');
  f.addEventListener('input', function () {
    var w = fold(f.value).split(/\s+/).filter(Boolean), n = 0;
    items.forEach(function (i) { var ok = w.every(function (x) { return i[1].indexOf(x) > -1; }); if (ok) n++; i[0].hidden = !ok; });
    extra.forEach(function (e) { e.hidden = !!w.length; });
    heads.forEach(function (h) {
      var any = false;
      for (var e = h.nextElementSibling; e && !(e.tagName === 'H2' || (h.tagName === 'H3' && e.tagName === 'H3')); e = e.nextElementSibling) if (e.className === 'person' && !e.hidden) any = true;
      h.hidden = !!w.length && !any;
    });
    c.textContent = w.length ? (n ? n + (n === 1 ? ' entry' : ' entries') : 'No entries match. Try a surname or a single word.') : '';
  });
})();
