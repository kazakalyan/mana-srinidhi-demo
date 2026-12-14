/* Finished projects and their photos */
A.add('projects', 'Projects', async function (root) {
  var h = A.h, ROOMS = MANA_ADMIN.rooms, SERVICES = MANA_ADMIN.services.filter(function (s) { return s !== 'Home Loans'; });
  var rows, photos;
  async function load() { rows = await A.all('projects'); photos = await A.all('project_photos', 'id', true); }
  function of(p) { return photos.filter(function (x) { return x.project_id === p.id; }); }
  function cover(p) { var a = of(p); return a.find(function (x) { return x.is_cover; }) || a[0]; }
  async function set(p, v, said) { await A.db(A.sb.from('projects').update(v).eq('id', p.id)); Object.assign(p, v); A.say(said); list(); }

  function list() {
    root.replaceChildren(h('h1', {}, 'Projects'), A.btn('Add a project', function () { edit(null); }, 'btn-berry'),
      h('div', {}, rows.length ? rows.map(function (p) {
        var c = cover(p);
        return h('article', { class: 'box' },
          h('div', { class: 'row', style: 'flex-wrap:nowrap' }, c ? h('img', { class: 'thumb', src: A.photo(c.path, true), alt: '' }) : h('div', { class: 'thumb' }),
            h('div', {}, h('h3', {}, p.title_en), h('p', { class: 'quiet' }, [p.area, p.month && A.month(p.month.slice(0, 7)), of(p).length + ' photos'].filter(Boolean).join(' · ')),
              h('span', { class: 'pill' + (p.published ? ' on' : '') }, p.published ? 'On the website' : 'Hidden'), ' ', p.featured && h('span', { class: 'pill' }, 'Featured'))),
          h('div', { class: 'row', style: 'margin-top:.7rem' }, A.btn('Edit and photos', function () { edit(p); }),
            A.btn(p.published ? 'Hide' : 'Show on website', function () {
              if (!p.published && !of(p).length) throw new Error('Please add at least one photo first.');
              return set(p, { published: !p.published }, p.published ? 'Hidden from the website' : 'Now on the website');
            }, 'btn-plain'),
            A.btn(p.featured ? 'Remove from Featured' : 'Make Featured', function () { return set(p, { featured: !p.featured }, 'Saved'); }, 'btn-plain'),
            A.btn('Delete', async function () {
              if (!confirm('Delete "' + p.title_en + '" and its photos? This cannot be undone.')) return;
              await A.removePhotos(of(p).map(function (x) { return x.path; }));
              await A.db(A.sb.from('projects').delete().eq('id', p.id));
              await load(); A.say('Deleted'); list();
            }, 'btn-plain')));
      }) : h('p', { class: 'box' }, 'No projects yet. Add your first one.')));
  }

  function edit(p) {
    var d = p || { services: [] };
    var te = A.input(d.title_en, { maxlength: 120, required: true, placeholder: 'For example: 3 BHK in Kondapur' }), tt = A.input(d.title_te, { maxlength: 120, lang: 'te' });
    var ar = A.input(d.area, { maxlength: 80, placeholder: 'For example: Kondapur' }), mo = A.input(d.month ? d.month.slice(0, 7) : A.today().slice(0, 7), { type: 'month' });
    var rm = A.pick([['', 'Choose a room']].concat(ROOMS), d.room), de = A.area(d.description_en, { maxlength: 2000 }), dt = A.area(d.description_te, { maxlength: 2000, lang: 'te' });
    var sv = SERVICES.map(function (s) { var c = A.check(s, d.services.indexOf(s) >= 0); c.name = s; return c; });
    var form = A.onSubmit(h('form', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' },
      A.field('Title', te), A.field('Title in Telugu (optional)', tt),
      A.field('Area of Hyderabad', ar, { hint: 'Only the area. Never the house number or street.' }), A.field('Month finished', mo), A.field('Room', rm),
      h('fieldset', { class: 'wide' }, h('legend', {}, 'Services'), h('div', { class: 'checks' }, sv)),
      A.field('Description', de, { wide: true }), A.field('Description in Telugu (optional)', dt, { wide: true })),
      h('div', { class: 'row', style: 'margin-top:1rem' }, A.submit(p ? 'Save' : 'Save and add photos', 'btn-berry'))), async function () {
      var m = mo.value.match(/^\d{4}-\d\d$/);
      var v = { title_en: te.value.trim(), title_te: tt.value.trim() || null, area: ar.value.trim() || null, month: m ? mo.value + '-01' : null, room: rm.value || null,
        services: sv.filter(function (c) { return c.box.checked; }).map(function (c) { return c.name; }), description_en: de.value.trim() || null, description_te: dt.value.trim() || null };
      if (!v.title_en) throw new Error('Please type a title.');
      if (p) { await A.db(A.sb.from('projects').update(v).eq('id', p.id)); Object.assign(p, v); A.say('Saved'); }
      else { var made = await A.db(A.sb.from('projects').insert(v).select().single()); rows.unshift(made); A.say('Saved. Now add photos.'); edit(made); }
    });
    root.replaceChildren(h('h1', {}, p ? 'Edit project' : 'New project'), A.btn('Back to all projects', list, 'btn-plain'), form, p ? gallery(p) : '');
    window.scrollTo(0, 0);
  }

  function gallery(p) {
    var box = h('section', {}), grid = h('div', { class: 'photos' }), said = h('p', { role: 'status' });
    var file = h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: async function () {
      var files = Array.prototype.slice.call(this.files), done = 0; this.disabled = true;
      for (var f of files) {
        said.textContent = 'Sending photo ' + (done + 1) + ' of ' + files.length + '. Please keep this page open.';
        try {
          var up = await A.upload(f, String(p.id));
          photos.push(await A.db(A.sb.from('project_photos').insert({ project_id: p.id, path: up.path, width: up.width, height: up.height, alt: p.title_en, is_cover: !of(p).length }).select().single()));
          done++;
        } catch (e) { A.say(A.explain(e), true); }
        draw();
      }
      said.textContent = done + ' of ' + files.length + ' photos added.'; this.value = ''; this.disabled = false;
    } });
    async function change(x, v) { await A.db(A.sb.from('project_photos').update(v).eq('id', x.id)); Object.assign(x, v); A.say('Saved'); draw(); }
    function draw() {
      grid.replaceChildren.apply(grid, of(p).map(function (x) {
        return h('figure', {}, h('img', { src: A.photo(x.path, true), alt: x.alt || '' }), h('figcaption', {},
          x.is_cover ? h('span', { class: 'pill on' }, 'Cover photo') : A.btn('Make cover', async function () {
            await A.db(A.sb.from('project_photos').update({ is_cover: false }).eq('project_id', p.id));
            of(p).forEach(function (y) { y.is_cover = false; });
            await change(x, { is_cover: true });
          }, 'btn-plain'),
          A.pick([['normal', 'Normal photo'], ['before', 'Before'], ['after', 'After']], x.kind, { 'aria-label': 'Kind of photo', onchange: function () { var v = this.value; change(x, { kind: v }).catch(function (e) { A.say(A.explain(e), true); }); } }),
          A.btn('Delete', async function () {
            if (!confirm('Delete this photo?')) return;
            await A.removePhotos([x.path]); await A.db(A.sb.from('project_photos').delete().eq('id', x.id));
            photos.splice(photos.indexOf(x), 1); A.say('Deleted'); draw();
          }, 'btn-plain')));
      }));
    }
    draw();
    box.append(h('h2', {}, 'Photos'), A.field('Add photos from the camera or gallery', file, { hint: 'Photos are made smaller automatically. Mark one Before and one After to get a slider on the website.' }), said, grid,
      h('div', { class: 'row', style: 'margin-top:1rem' }, A.btn(p.published ? 'Finished' : 'Show on website', function () {
        if (p.published) return list();
        if (!of(p).length) throw new Error('Please add at least one photo first.');
        return set(p, { published: true }, 'Now on the website');
      }, 'btn-berry')));
    return box;
  }
  await load(); list();
});
