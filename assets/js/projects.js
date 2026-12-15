/* Projects page: filters, photo box and before/after slider.
   SAMPLE is shown only until the website is connected to the database. */
(function () {
  'use strict';
  var M = window.MANA, h = M.h, $ = function (i) { return document.getElementById(i); };
  var SAMPLE = [
    { id: 's1', room: 'Living room', services: ['TV Unit', 'False Ceiling'], drawing: 'tv', before: 'bare' },
    { id: 's2', room: 'Kitchen', services: ['Modular Kitchen', 'Granite Work', 'Tiles Work'], drawing: 'kitchen' },
    { id: 's3', room: 'Dining room', services: ['Crockery Unit', 'Glass Works'], drawing: 'crockery' },
    { id: 's4', room: 'Pooja room', services: ['Any Partitions', 'Lighting and Painting'], drawing: 'pooja' },
    { id: 's5', room: 'Kids room', services: ['Wardrobes', 'Wall Papers'], drawing: 'kids' }
  ];
  var list = [], room = $('p-room'), service = $('p-service'), box = $('p-box'), open = null;

  function title(p) { return p.drawing ? M.msg('x_sample') + ': ' + M.nameOf(p.room) : M.pick(p, 'title'); }
  function meta(p) {
    if (p.drawing) return M.msg('x_when');
    var d = p.month ? new Date(p.month + 'T00:00').toLocaleDateString(M.lang() === 'te' ? 'te-IN' : 'en-IN', { month: 'long', year: 'numeric' }) : '';
    return [p.area, d].filter(Boolean).join(', ');
  }
  function picture(p, ph, small, tag) {
    var inside = p.drawing ? M.svg('r-' + (ph || p.drawing), '', '0 0 300 340')
      : h('img', { src: M.photo(ph.path, small), alt: ph.alt || title(p), loading: 'lazy', width: ph.width, height: ph.height });
    return h('div', { class: 'pic' }, inside, tag && h('span', { class: 'tag' }, tag));
  }
  function cover(p) { return (p.photos || []).find(function (x) { return x.is_cover; }) || (p.photos || []).find(function (x) { return x.kind !== 'before'; }) || (p.photos || [])[0]; }

  function fill(sel, names) {
    var keep = sel.value;
    sel.replaceChildren(h('option', { value: '' }, M.msg('x_all')));
    names.forEach(function (n) { sel.append(h('option', { value: n }, M.nameOf(n))); });
    sel.value = names.indexOf(keep) >= 0 ? keep : '';
  }
  function uniq(a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i; }); }

  function draw() {
    fill(room, uniq(list.map(function (p) { return p.room; })));
    fill(service, uniq(list.map(function (p) { return p.services || []; }).flat()));
    filter();
    if (open) show(open);
  }
  function filter() {
    var found = list.filter(function (p) {
      return (!room.value || p.room === room.value) && (!service.value || (p.services || []).indexOf(service.value) >= 0);
    });
    $('p-list').replaceChildren.apply($('p-list'), found.map(function (p) {
      return h('a', { class: 'project', href: '#' + p.id }, p.drawing || cover(p) ? picture(p, p.drawing ? null : cover(p), true, p.drawing && M.msg('x_sample')) : null,
        h('div', {}, h('h3', {}, title(p)), h('p', { class: 'meta' }, meta(p)), h('span', { class: 'ask' }, M.msg('x_open'))));
    }));
    $('p-count').textContent = found.length === 1 ? M.msg('x_one') : found.length ? M.msg('x_count', found.length) : '';
    $('p-none').hidden = found.length > 0;
  }

  function compare(p, before, after) {
    var ba = h('div', { class: 'ba' }, picture(p, before, false, M.msg('x_before')), picture(p, after, false, M.msg('x_after')), h('i', { 'aria-hidden': 'true' }, '↔'),
      h('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': M.msg('x_slide'), oninput: function () { ba.style.setProperty('--x', this.value + '%'); } }));
    return ba;
  }
  function show(p) {
    open = p;
    $('p-box-title').textContent = title(p);
    $('p-box-meta').textContent = meta(p);
    $('p-box-text').textContent = p.drawing ? M.msg('x_text') : M.pick(p, 'description');
    $('p-box-ask').href = M.link(M.msg('m_project', title(p)));
    // The home page form opens with this project and its first service filled in
    var to = new URL('../', location.href);
    if (!p.drawing) to.searchParams.set('project', p.id);
    if ((p.services || [])[0]) to.searchParams.set('service', p.services[0]);
    to.hash = 'enquiry';
    $('p-box-quote').href = to.href;
    var bits = [];
    if (p.drawing) bits.push(p.before ? compare(p, p.before, p.drawing) : picture(p, null, false, M.msg('x_sample')));
    else {
      var b = p.photos.filter(function (x) { return x.kind === 'before'; }), a = p.photos.filter(function (x) { return x.kind === 'after'; });
      var pairs = Math.min(a.length, b.length), used = [];
      for (var i = 0; i < pairs; i++) { bits.push(compare(p, b[i], a[i])); used.push(b[i], a[i]); }
      p.photos.forEach(function (x) { if (used.indexOf(x) < 0) bits.push(picture(p, x, false, x.kind === 'before' ? M.msg('x_before') : x.kind === 'after' ? M.msg('x_after') : null)); });
    }
    $('p-box-photos').replaceChildren.apply($('p-box-photos'), bits);
    if (!box.open) box.showModal();
  }
  function fromHash() {
    var p = list.find(function (x) { return '#' + x.id === location.hash; });
    if (p) show(p); else if (box.open) box.close();
  }
  $('p-close').addEventListener('click', function () { box.close(); });
  box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
  box.addEventListener('close', function () {
    open = null;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  });
  window.addEventListener('hashchange', fromHash);
  room.addEventListener('change', filter);
  service.addEventListener('change', filter);
  M.onLang(draw);
  M.data.then(function (d) {
    list = M.ready ? ((d && d.projects) || []) : SAMPLE;
    draw();
    // Links such as projects/?room=Kitchen from the home page open with that filter set
    var q = new URLSearchParams(location.search);
    if (q.get('room')) room.value = q.get('room');
    if (q.get('service')) service.value = q.get('service');
    if (room.selectedIndex < 0) room.value = '';
    if (service.selectedIndex < 0) service.value = '';
    if (q.get('room') || q.get('service')) filter();
    fromHash();
  });
})();
