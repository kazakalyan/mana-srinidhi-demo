/* Website: the home page banner in versions. Make a draft, preview it, publish it, go back to an older one. */
A.add('website', 'Web pages', async function (root) {
  var h = A.h, revs = [];
  function builtin(k) { var t = MANA_ADMIN.texts.find(function (x) { return x.k === k; }); return t || { en: '', te: '' }; }
  async function refresh() { revs = await A.db(A.sb.from('content_revisions').select('*').eq('page', 'home').eq('block', 'hero').order('id', { ascending: false })); }
  function when(t) { return new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  function summary(d) {
    return h('div', {}, d.photo ? h('img', { src: A.photo(d.photo, true), class: 'thumb', alt: '' }) : h('p', { class: 'quiet' }, 'Photo: the built-in kitchen photo'),
      h('p', {}, h('strong', {}, d.title_en)), d.title_te && h('p', { lang: 'te' }, d.title_te), d.lede_en && h('p', { class: 'quiet' }, d.lede_en),
      String(d.illustrative) !== 'false' && h('p', { class: 'small' }, 'The photo shows a "Design idea" label.'));
  }
  function preview(r) { return A.out('Preview', '../?preview=' + r.id + '#hero', 'btn-plain'); }
  async function publish(r) {
    var note = prompt('Publish this banner? In a few words, what changed? (You can leave it empty.)', r.note || '');
    if (note === null) return;
    await A.db(A.sb.rpc('publish_revision', { p_id: r.id, p_note: note }));
    A.say('Published. Visitors see it within a minute.'); await refresh(); draw();
  }

  function draw() {
    var live = revs.find(function (r) { return r.status === 'published'; });
    var drafts = revs.filter(function (r) { return r.status === 'draft'; }), older = revs.filter(function (r) { return r.status === 'archived'; });
    root.replaceChildren(h('div', {}, h('h1', {}, 'Web pages'),
      h('h2', {}, 'Home page banner'),
      h('p', {}, 'The big picture and headline at the top of the home page. Change it as a draft, look at the preview, then publish. Older versions are kept, so you can always go back.'),
      h('div', { class: 'box' }, h('p', {}, 'On the website now: ', h('strong', {}, live ? 'version ' + live.id + ', published ' + when(live.published_at) : 'the built-in banner')),
        live && live.note && h('p', { class: 'quiet' }, 'Note: ' + live.note),
        live ? summary(live.data) : summary({ title_en: builtin('h1').en, title_te: builtin('h1').te, lede_en: builtin('sub').en, illustrative: true }),
        h('div', { class: 'row', style: 'margin-top:.6rem' },
          A.btn('Make a new draft', async function () {
            var base = live ? live.data : { title_en: builtin('h1').en, title_te: builtin('h1').te, lede_en: builtin('sub').en, lede_te: builtin('sub').te, illustrative: true };
            var r = await A.db(A.sb.from('content_revisions').insert({ page: 'home', block: 'hero', data: base, note: null }).select().single());
            await refresh(); edit(r);
          }, 'btn-berry'),
          A.out('Open the website', '../', 'btn-plain'),
          live && A.btn('Use the built-in banner', async function () {
            if (!confirm('Take your banner off and show the built-in one? Your version is kept and you can restore it.')) return;
            await A.db(A.sb.rpc('unpublish_block', { p_page: 'home', p_block: 'hero' })); A.say('The built-in banner is back.'); await refresh(); draw();
          }, 'btn-plain'))),
      drafts.length ? h('h2', {}, 'Drafts (only you can see these)') : null,
      drafts.map(function (r) {
        return h('article', { class: 'box' }, h('p', { class: 'quiet' }, 'Draft ' + r.id + ', started ' + when(r.created_at)), summary(r.data),
          h('div', { class: 'row', style: 'margin-top:.6rem' }, A.btn('Edit', function () { edit(r); }), preview(r), A.btn('Publish', function () { return publish(r); }, 'btn-berry'),
            A.btn('Delete draft', async function () { if (!confirm('Delete this draft?')) return; await A.db(A.sb.from('content_revisions').delete().eq('id', r.id)); await refresh(); draw(); }, 'btn-plain')));
      }),
      older.length ? h('h2', {}, 'Older versions') : null,
      older.length ? h('p', { class: 'small' }, 'Restore puts an older version back on the website. It is copied as a new version, so nothing is lost.') : null,
      older.map(function (r) {
        return h('details', { class: 'box' }, h('summary', {}, 'Version ' + r.id + (r.published_at ? ', published ' + when(r.published_at) : '') + (r.note ? ' · ' + r.note : '')),
          summary(r.data), h('div', { class: 'row', style: 'margin-top:.6rem' }, preview(r), A.btn('Restore this version', function () { return publish(r); }, 'btn-berry')));
      })));
  }

  function edit(r) {
    var d = Object.assign({}, r.data);
    var te = function (v, max) { return A.input(v, { maxlength: max, lang: 'te' }); };
    var t1 = A.input(d.title_en, { maxlength: 90 }), t2 = te(d.title_te, 140), l1 = A.area(d.lede_en, { maxlength: 240, rows: 2 }), l2 = A.area(d.lede_te, { maxlength: 360, rows: 2, lang: 'te' });
    var a1 = A.input(d.alt_en, { maxlength: 200 }), a2 = te(d.alt_te, 300), note = A.input(r.note, { maxlength: 200 });
    var idea = A.check('This photo is a design idea, not a home we finished. (Shows a "Design idea" label.)', String(d.illustrative) !== 'false');
    var pic = h('div'), file = h('input', { type: 'file', accept: 'image/*', onchange: async function () {
      if (!this.files[0]) return;
      try { A.say('Making the photo smaller…'); var up = await A.upload(this.files[0], 'site'); d.photo = up.path; d.width = up.width; d.height = up.height; showPic(); A.say('Photo ready. Press Save draft.'); }
      catch (e) { A.say(A.explain(e), true); }
      this.value = '';
    } });
    function showPic() {
      pic.replaceChildren(d.photo ? h('img', { src: A.photo(d.photo, true), class: 'thumb', alt: '' }) : h('p', { class: 'quiet' }, 'Now: the built-in kitchen photo.'),
        d.photo && A.btn('Use the built-in photo', function () { delete d.photo; delete d.width; delete d.height; showPic(); }, 'btn-plain'));
    }
    async function store() {
      if (!t1.value.trim()) { t1.focus(); throw new Error('Please type the English headline.'); }
      if (d.photo && !a1.value.trim()) { a1.focus(); throw new Error('Please describe the photo in a few words, for people who cannot see it.'); }
      var data = { title_en: t1.value.trim(), title_te: t2.value.trim() || null, lede_en: l1.value.trim() || null, lede_te: l2.value.trim() || null,
        alt_en: a1.value.trim() || null, alt_te: a2.value.trim() || null, illustrative: idea.box.checked };
      if (d.photo) { data.photo = d.photo; data.width = d.width; data.height = d.height; }
      Object.keys(data).forEach(function (k) { if (data[k] === null) delete data[k]; });
      r = await A.db(A.sb.from('content_revisions').update({ data: data, note: note.value.trim() || null }).eq('id', r.id).select().single());
      await refresh(); return r;
    }
    showPic();
    root.replaceChildren(h('div', {}, h('h1', {}, 'Home page banner: draft ' + r.id), A.btn('Back', function () { draw(); }, 'btn-plain'),
      h('div', { class: 'box' }, h('div', { class: 'fields' },
        A.field('Headline in English', t1, { wide: true, hint: 'Short and true. At most 90 letters.' }), A.field('Headline in Telugu', t2, { wide: true, hint: 'Empty: the English one is shown.' }),
        A.field('Line under it in English', l1, { wide: true }), A.field('Line under it in Telugu', l2, { wide: true }))),
      h('div', { class: 'box' }, h('h2', {}, 'Photo'), pic, A.field('Choose a photo', file, { hint: 'A wide, bright photo of one room. It is made smaller on your phone before it is sent.' }),
        A.field('What the photo shows (English)', a1, { hint: 'For example: "White L-shaped kitchen with a built-in oven".' }), A.field('What the photo shows (Telugu)', a2), idea),
      h('div', { class: 'box' }, A.field('Note for yourself: what changed?', note),
        h('div', { class: 'row', style: 'margin-top:.8rem' },
          A.btn('Save draft', async function () { await store(); A.say('Draft saved'); }, 'btn-berry'),
          A.btn('Save and preview', function () {
            var w = window.open('about:blank', '_blank');   // opened straight from the tap, so phones do not block it
            if (w) w.opener = null;
            return store().then(function () { var url = new URL('../?preview=' + r.id + '#hero', location.href).href; if (w) w.location.href = url; else location.href = url; },
              function (e) { if (w) w.close(); throw e; });
          }),
          A.btn('Save and publish', async function () { await store(); await publish(r); })))));
    window.scrollTo(0, 0);
  }

  await refresh(); draw();
});
