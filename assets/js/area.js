/* Area page: the owner's published projects from this area, and the enquiry form with the area filled in */
(function () {
  'use strict';
  var M = window.MANA, h = M.h, box = document.getElementById('area-projects');
  if (!box) return;
  var area = box.getAttribute('data-area'), key = area.toLowerCase();
  var city = document.getElementById('f-city');
  if (city && !city.value) city.value = area + ', Hyderabad';
  function cover(p) { return (p.photos || []).find(function (x) { return x.is_cover; }) || (p.photos || []).find(function (x) { return x.kind !== 'before'; }) || (p.photos || [])[0]; }
  var list = [];
  function draw() {
    box.replaceChildren.apply(box, list.map(function (p) {
      var c = cover(p);
      return h('a', { class: 'project', href: '../../projects/#' + p.id },
        c ? h('div', { class: 'pic' }, h('img', { src: M.photo(c.path, true), alt: c.alt || M.pick(p, 'title'), loading: 'lazy', width: c.width, height: c.height })) : null,
        h('div', {}, h('h3', {}, M.pick(p, 'title')), h('p', { class: 'meta' }, p.area || ''), h('span', { class: 'ask' }, M.msg('x_open'))));
    }));
    document.getElementById('area-none').hidden = list.length > 0;
  }
  M.data.then(function (d) {
    list = (M.ready && d && d.projects || []).filter(function (p) { return (p.area || '').toLowerCase().indexOf(key) >= 0; });
    draw();
  });
  M.onLang(draw);
})();
