/* Home page: the updates ticker, featured projects and latest reviews */
(function () {
  'use strict';
  var M = window.MANA, h = M.h;
  M.drawReviews(3);

  function ticker(list) {
    var old = document.querySelector('.ticker'); if (old) old.remove();
    if (!list.length) return;
    var long = 0;
    function items(twin) {
      return list.map(function (u) {
        var text = M.pick(u, 'text'), fresh = Date.now() - new Date(u.created_at) < 7 * 864e5;
        long += text.length + 12;
        return h('li', { class: twin ? 'twin' : null, 'aria-hidden': twin ? 'true' : null },
          u.photo && h('img', { src: M.photo(u.photo, true), alt: '', width: 40, height: 40 }), fresh && h('span', { class: 'new' }, M.msg('x_new')), text);
      });
    }
    var copies = Math.max(1, Math.ceil(160 / list.reduce(function (s, u) { return s + M.pick(u, 'text').length + 12; }, 0)));
    // The list is repeated so that the loop has no gap. Repeats are hidden from screen readers.
    var all = [];
    for (var i = 0; i < copies * 2; i++) all = all.concat(items(i > 0));
    var view = h('div', { class: 'ticker-view', tabindex: 0 }, h('ul', {}, all));
    var stop = h('button', { type: 'button', 'aria-label': M.msg('x_pause') }, '❚❚');
    var bar = h('section', { class: 'ticker', 'aria-label': M.lang() === 'te' ? 'అప్‌డేట్స్' : 'Updates' }, view, stop);
    bar.style.setProperty('--run', Math.max(12, long / 2 * .16) + 's');
    stop.addEventListener('click', function () {
      var off = bar.classList.toggle('paused');
      stop.textContent = off ? '▶' : '❚❚'; stop.setAttribute('aria-label', M.msg(off ? 'x_play' : 'x_pause'));
    });
    document.querySelector('.header').before(bar);
  }

  function projects(list) {
    var best = list.filter(function (p) { return p.featured; });
    best = (best.length ? best : list).slice(0, 6);
    var grid = document.getElementById('home-projects');
    grid.hidden = !best.length;
    grid.classList.remove('home-sample');
    var lede = grid.parentNode.querySelector('.lede');
    if (lede) lede.hidden = best.length > 0;
    if (best.length) grid.closest('section').hidden = false;   // a release build hides it until there is a real project
    grid.replaceChildren.apply(grid, best.map(function (p) {
      var c = p.photos.find(function (x) { return x.is_cover; }) || p.photos[0], when = p.month ? new Date(p.month + 'T00:00').toLocaleDateString(M.lang() === 'te' ? 'te-IN' : 'en-IN', { month: 'long', year: 'numeric' }) : '';
      return h('a', { class: 'project', href: 'projects/#' + p.id }, c && h('div', { class: 'pic' }, h('img', { src: M.photo(c.path, true), alt: c.alt || M.pick(p, 'title'), loading: 'lazy', width: c.width, height: c.height })),
        h('div', {}, h('h3', {}, M.pick(p, 'title')), h('p', { class: 'meta' }, [p.area, when].filter(Boolean).join(', '))));
    }));
  }

  M.data.then(function (d) {
    if (!d) return;
    function draw() { ticker(d.updates); projects(d.projects); }
    draw(); M.onLang(draw);
  });
})();
