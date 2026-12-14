/* Services page: shows photos from finished projects under each service */
(function () {
  'use strict';
  var M = window.MANA;
  M.data.then(function (d) {
    if (!d) return;
    document.querySelectorAll('.svc').forEach(function (s) {
      var name = s.dataset.service, shots = [];
      d.projects.forEach(function (p) {
        if ((p.services || []).indexOf(name) < 0) return;
        p.photos.forEach(function (x) { if (x.kind !== 'before' && shots.length < 8) shots.push(M.h('a', { href: '../projects/#' + p.id }, M.h('img', { src: M.photo(x.path, true), alt: x.alt || M.pick(p, 'title'), loading: 'lazy', width: x.width, height: x.height }))); });
      });
      if (shots.length) s.querySelector('.svc-pic').replaceWith(M.h('div', { class: 'shots' }, shots));
    });
  });
})();
