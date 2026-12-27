(function () {
  var chart = document.querySelector('.chart'), say = document.getElementById('say'), rest = say.textContent;
  var li = [].slice.call(chart.querySelectorAll('li')), paths = [].slice.call(chart.querySelectorAll('path')), name = {}, pinned = null;
  li.forEach(function (l) { name[l.dataset.id] = l.querySelector('a').textContent; });
  // Rows and arcs share one scale, so keep the rows as tall as the drawing makes them.
  var svg = chart.querySelector('svg'), full = svg.viewBox.baseVal.height;
  function fit() { svg.style.height = ''; var w = svg.getBoundingClientRect().width; if (w < svg.viewBox.baseVal.width - 1) svg.setAttribute('preserveAspectRatio', 'none'); svg.style.height = full + 'px'; }
  fit(); addEventListener('resize', fit);
  function part(cls, label, ids) { var s = document.createElement('span'), b = document.createElement('span'); b.className = cls; b.textContent = label; s.append(b, ' ' + ids.map(function (i) { return name[i]; }).join(', ') + '. '); return s; }
  function show(id) {
    chart.classList.toggle('on', !!id);
    var from = [], to = [];
    paths.forEach(function (p) { p.classList.toggle('from', p.dataset.b === id); p.classList.toggle('to', p.dataset.a === id); if (p.dataset.b === id) from.push(p.dataset.a); if (p.dataset.a === id) to.push(p.dataset.b); });
    var sort = function (a) { return li.map(function (l) { return l.dataset.id; }).filter(function (i) { return a.indexOf(i) > -1; }); };
    from = sort(from); to = sort(to);
    li.forEach(function (l) { var i = l.dataset.id; l.classList.toggle('me', i === id); l.classList.toggle('hit', i === id || from.indexOf(i) > -1 || to.indexOf(i) > -1); });
    if (!id) { say.textContent = rest; return; }
    say.textContent = ''; var b = document.createElement('b'); b.textContent = name[id] + ' '; say.append(b);
    if (from.length) say.append(part('key-from', 'drew on', from)); if (to.length) say.append(part('key-to', from.length ? 'Influenced' : 'influenced', to));
  }
  li.forEach(function (l) {
    l.addEventListener('mouseenter', function () { show(l.dataset.id); });
    l.addEventListener('focusin', function () { show(l.dataset.id); });
    // On a touch screen the first tap shows the lines and the second opens the entry.
    l.querySelector('a').addEventListener('click', function (e) { if (matchMedia('(hover:none)').matches && pinned !== l.dataset.id) { e.preventDefault(); pinned = l.dataset.id; show(pinned); } });
  });
  chart.addEventListener('mouseleave', function () { show(null); });
})();
