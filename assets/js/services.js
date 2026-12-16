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

/* The owner's choice of design idea photos (owner app > Design ideas), kept as "hide:id,id;show:id,id" */
(function () {
  'use strict';
  var M = window.MANA;
  M.data.then(function (d) {
    var v = d && d.settings && d.settings.idea_photos;
    if (!v) return;
    var hide = {}, show = {};
    String(v).split(';').forEach(function (part) {
      var m = part.match(/^(hide|show):(.*)$/); if (!m) return;
      m[2].split(',').forEach(function (id) { if (id) (m[1] === 'hide' ? hide : show)[id] = 1; });
    });
    document.querySelectorAll('.idea-strip').forEach(function (box) {
      var n = 0;
      box.querySelectorAll('li[data-id]').forEach(function (li) {
        var id = li.dataset.id, on = show[id] ? true : hide[id] ? false : li.dataset.def === '1';
        li.hidden = !on; if (on) n++;
      });
      var c = box.querySelector('.count'); if (c) c.textContent = '(' + n + ')';
      box.hidden = !n;
    });
  });
})();

/* "More design ideas": tap a photo to see it large, with its credit, Previous and Next. Without this script the link opens the photo. */
(function () {
  'use strict';
  var M = window.MANA, box = null, list = [], at = 0;
  function show(i) {
    at = (i + list.length) % list.length; var a = list[at], img = a.querySelector('img');
    box.querySelector('img').replaceWith(M.h('img', { src: a.getAttribute('href'), alt: img.alt, width: a.dataset.w, height: a.dataset.h }));
    box.querySelector('.cap').textContent = img.alt;
    box.querySelector('.cred').textContent = M.msg('x_idea') + ' · ' + (at + 1) + ' / ' + list.length + ' · ' + a.dataset.credit;
  }
  function open(a) {
    if (!box) {
      box = M.h('dialog', { class: 'idea-box', 'aria-label': M.msg('more_ideas') },
        M.h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: function () { box.close(); } }, '×'),
        M.h('img', { alt: '' }), M.h('p', { class: 'cap' }), M.h('p', { class: 'cred small' }),
        M.h('div', { class: 'nav' }, M.h('button', { type: 'button', class: 'btn btn-ghost', onclick: function () { show(at - 1); } }, '‹ ' + M.msg('x_prev')),
          M.h('button', { type: 'button', class: 'btn btn-ghost', onclick: function () { show(at + 1); } }, M.msg('x_next') + ' ›')));
      box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
      box.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
      document.body.appendChild(box);
    }
    list = Array.prototype.slice.call(a.closest('.strip').querySelectorAll('li:not([hidden]) a'));
    show(list.indexOf(a)); box.showModal();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.strip a');
    if (!a || !window.HTMLDialogElement || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); open(a);
  });
})();
