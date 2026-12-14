/* Reviews wait here until the owner approves them */
A.add('reviews', 'Reviews', async function (root) {
  var h = A.h, rows = await A.all('reviews'), order = { waiting: 0, approved: 1, hidden: 2 }, words = { waiting: 'Waiting for you', approved: 'On the website', hidden: 'Hidden' };
  function set(r, s) { return async function () { await A.db(A.sb.from('reviews').update({ status: s }).eq('id', r.id)); r.status = s; A.say('Saved'); draw(); }; }
  function draw() {
    rows.sort(function (a, b) { return order[a.status] - order[b.status] || b.id - a.id; });
    root.replaceChildren(h('h1', {}, 'Reviews'), rows.length ? '' : h('p', { class: 'box' }, 'No reviews yet.'), h('div', {}, rows.map(function (r) {
      return h('article', { class: 'box' + (r.status === 'waiting' ? ' hot' : '') }, h('div', { class: 'row spread' }, h('h3', {}, r.name), h('span', { class: 'pill' + (r.status === 'approved' ? ' on' : '') }, words[r.status])),
        h('p', {}, h('span', { 'aria-hidden': 'true' }, '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars)), h('span', { class: 'vh' }, r.stars + ' out of 5')), h('p', { class: 'words' }, r.comment), h('p', { class: 'quiet' }, A.day(r.created_at)),
        h('div', { class: 'row', style: 'margin-top:.6rem' }, r.status !== 'approved' && A.btn('Approve', set(r, 'approved'), 'btn-berry'), r.status !== 'hidden' && A.btn('Hide', set(r, 'hidden'), 'btn-plain'),
          A.btn('Delete', async function () { if (!confirm('Delete this review?')) return; await A.db(A.sb.from('reviews').delete().eq('id', r.id)); rows.splice(rows.indexOf(r), 1); A.say('Deleted'); draw(); }, 'btn-plain')));
    })));
  }
  draw();
});
