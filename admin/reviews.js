/* Reviews wait here until the owner approves them. Improper ones are rejected and never shown. */
A.add('reviews', 'Reviews', async function (root) {
  var h = A.h, rows = await A.all('reviews'), order = { waiting: 0, approved: 1, hidden: 2 },
    words = { waiting: 'Waiting for you', approved: 'On the website', hidden: 'Rejected: not shown' };
  function set(r, s, done) { return async function () { await A.db(A.sb.from('reviews').update({ status: s }).eq('id', r.id)); r.status = s; A.say(done); draw(); }; }
  // Signs that a comment may not be proper. The owner decides; nothing is rejected automatically.
  function warnings(r) {
    var c = String(r.comment || ''), w = [];
    if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|in|net|org|io|xyz|info|co)\b)/i.test(c)) w.push('It has a web link (often spam).');
    if (/(\+?\d[\d\s-]{8,}\d)/.test(c)) w.push('It has a phone number.');
    if (/[^@\s]+@[^@\s]+\.[a-z]{2,}/i.test(c)) w.push('It has an email address.');
    if (c.replace(/[^A-Za-z]/g, '').length > 20 && c === c.toUpperCase()) w.push('It is all in capital letters.');
    if (rows.some(function (o) { return o !== r && String(o.comment).trim().toLowerCase() === c.trim().toLowerCase(); })) w.push('Another review has exactly the same words.');
    return w;
  }
  function draw() {
    rows.sort(function (a, b) { return order[a.status] - order[b.status] || b.id - a.id; });
    var waiting = rows.filter(function (r) { return r.status === 'waiting'; }).length;
    root.replaceChildren(h('h1', {}, 'Reviews'),
      h('p', {}, 'Only approved reviews show on the website. Reject a review that is rude, false, spam or not about your work. A customer\'s words cannot be changed: approve them as they are, or reject them.'),
      waiting ? h('p', { class: 'visit' }, waiting === 1 ? '1 review is waiting for you.' : waiting + ' reviews are waiting for you.') : '',
      rows.length ? '' : h('p', { class: 'box' }, 'No reviews yet.'), h('div', {}, rows.map(function (r) {
        var w = warnings(r);
        return h('article', { class: 'box' + (r.status === 'waiting' ? ' hot' : '') }, h('div', { class: 'row spread' }, h('h3', {}, r.name), h('span', { class: 'pill' + (r.status === 'approved' ? ' on' : '') }, words[r.status])),
          h('p', {}, h('span', { 'aria-hidden': 'true' }, '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars)), h('span', { class: 'vh' }, r.stars + ' out of 5')), h('p', { class: 'words' }, r.comment), h('p', { class: 'quiet' }, A.day(r.created_at)),
          w.length ? h('div', { class: 'visit' }, h('p', {}, h('b', {}, 'Please check before approving:')), h('ul', {}, w.map(function (x) { return h('li', {}, x); }))) : '',
          h('div', { class: 'row', style: 'margin-top:.6rem' },
            r.status !== 'approved' && A.btn(r.status === 'hidden' ? 'Approve after all' : 'Approve', set(r, 'approved', 'Approved: it is on the website'), 'btn-berry'),
            r.status === 'waiting' && A.btn('Reject', set(r, 'hidden', 'Rejected: it will not be shown'), 'btn-plain'),
            r.status === 'approved' && A.btn('Take off the website', set(r, 'hidden', 'Taken off the website'), 'btn-plain'),
            A.btn('Delete', async function () { if (!confirm('Delete this review for good?')) return; await A.db(A.sb.from('reviews').delete().eq('id', r.id)); rows.splice(rows.indexOf(r), 1); A.say('Deleted'); draw(); }, 'btn-plain')));
      })));
  }
  draw();
});
