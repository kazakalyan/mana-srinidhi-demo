/* Design ideas: the owner chooses which "More design ideas" photos show under each service on the Services page.
   The choice is one setting, idea_photos = "hide:id,id;show:id,id". Photos it does not name keep the built-in choice. */
A.add('ideas', 'Design ideas', async function (root) {
  var h = A.h, all = (window.MANA_ADMIN && MANA_ADMIN.ideas) || [];
  var row = (await A.db(A.sb.from('site_settings').select('value').eq('key', 'idea_photos')))[0];
  var on = {};
  function read(v) {
    var hide = {}, show = {};
    String(v || '').split(';').forEach(function (part) {
      var m = part.match(/^(hide|show):(.*)$/); if (!m) return;
      m[2].split(',').forEach(function (id) { if (id) (m[1] === 'hide' ? hide : show)[id] = 1; });
    });
    all.forEach(function (p) { on[p.id] = show[p.id] ? true : hide[p.id] ? false : !!p.d; });
  }
  read(row && row.value);

  function value() {
    var hide = [], show = [];
    all.forEach(function (p) { if (on[p.id] && !p.d) show.push(p.id); if (!on[p.id] && p.d) hide.push(p.id); });
    return [hide.length ? 'hide:' + hide.join(',') : '', show.length ? 'show:' + show.join(',') : ''].filter(Boolean).join(';');
  }
  async function save() {
    var v = value();
    if (v) await A.db(A.sb.from('site_settings').upsert([{ key: 'idea_photos', value: v }]));
    else await A.db(A.sb.from('site_settings').delete().eq('key', 'idea_photos'));
    A.say('Saved. The Services page shows your choice within a minute.');
  }
  function kind(p) { return p.ai ? 'Made with AI' : p.in ? 'Home in India' : 'Home in another country'; }

  function draw() {
    var groups = [];
    all.forEach(function (p) { var g = groups.find(function (x) { return x.s === p.s; }); if (!g) groups.push(g = { s: p.s, n: p.n, list: [] }); g.list.push(p); });
    var count = function (g) { return g.list.filter(function (p) { return on[p.id]; }).length; };
    root.replaceChildren(h('div', {},
      h('h1', {}, 'Design ideas'),
      h('p', {}, 'Under each service on the Services page there is a strip of "More design ideas": example photos from other homes, to help customers choose. They are not your work, and the website says so. Tick the photos you want customers to see. A service with no ticked photo shows no strip.'),
      h('p', { class: 'quiet' }, 'Photos marked "Made with AI" were drawn by a computer, not taken in a real home, and the website labels them AI. Your own finished projects (Projects tab) always show above the strip.'),
      h('div', { class: 'row', style: 'margin:.8rem 0' },
        A.btn('Save my choice', save, 'btn-berry'),
        A.out('See the Services page', '../services/', 'btn-plain'),
        A.btn('Go back to the built-in choice', async function () {
          if (!confirm('Show the built-in choice of photos again?')) return;
          all.forEach(function (p) { on[p.id] = !!p.d; }); await save(); draw();
        }, 'btn-plain')),
      groups.map(function (g) {
        var sum = h('span', { class: 'quiet' }, ' (' + count(g) + ' of ' + g.list.length + ' shown)');
        return h('details', { class: 'box ideas-set' },
          h('summary', {}, h('strong', {}, g.n), sum),
          h('ul', { class: 'idea-pick' }, g.list.map(function (p) {
            var c = A.check('Show on the website', on[p.id], function () { on[p.id] = c.box.checked; sum.textContent = ' (' + count(g) + ' of ' + g.list.length + ' shown)'; });
            return h('li', {},
              h('img', { src: '../assets/img/ideas/g/' + p.f + '.webp', alt: p.t, width: 240, height: 180, loading: 'lazy' }),
              h('p', { class: 'small' }, h('strong', {}, kind(p)), ' · ' + p.t),
              c);
          })));
      }),
      h('div', { class: 'row', style: 'margin-top:1rem' }, A.btn('Save my choice', save, 'btn-berry'))));
  }
  draw();
});
