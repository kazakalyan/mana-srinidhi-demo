/* Sales, cost and profit */
A.add('sales', 'Sales', async function (root) {
  var h = A.h, rows = await A.all('jobs', 'job_date');
  function cost(j) { return Number(j.material) + Number(j.labour); }
  function editor(j) {
    var da = A.input(j.job_date || A.today(), { type: 'date' }), cu = A.input(j.customer, { maxlength: 80 }), se = A.pick([['', 'Choose']].concat(MANA_ADMIN.services), j.service), f = ['sale', 'material', 'labour'].map(function (k) { return A.input(j[k], { inputmode: 'decimal' }); });
    return h('div', {}, h('div', { class: 'fields', style: 'margin:0' }, A.field('Date', da), A.field('Customer', cu), A.field('Service', se), A.field('Sale amount ₹', f[0]), A.field('Material cost ₹', f[1]), A.field('Labour cost ₹', f[2])),
      h('div', { class: 'row', style: 'margin-top:.8rem' }, A.btn(j.id ? 'Save' : 'Add job', async function () {
        var v = { job_date: da.value || A.today(), customer: cu.value.trim(), service: se.value || null, sale: A.checkNum(f[0], { label: 'sale amount', min: 0, max: 999999999, dp: 2 }) || 0, material: A.checkNum(f[1], { label: 'material cost', min: 0, max: 999999999, dp: 2 }) || 0, labour: A.checkNum(f[2], { label: 'labour cost', min: 0, max: 999999999, dp: 2 }) || 0 };
        if (!v.customer) throw new Error('Please type the customer name.');
        if (j.id) { await A.db(A.sb.from('jobs').update(v).eq('id', j.id)); Object.assign(j, v); } else rows.push(await A.db(A.sb.from('jobs').insert(v).select().single()));
        A.say('Saved'); draw();
      }, 'btn-berry'), j.id && A.btn('Delete', async function () { if (!confirm('Delete this job?')) return; await A.db(A.sb.from('jobs').delete().eq('id', j.id)); rows.splice(rows.indexOf(j), 1); A.say('Deleted'); draw(); }, 'btn-plain')));
  }
  function draw() {
    rows.sort(function (a, b) { return a.job_date < b.job_date ? 1 : a.job_date > b.job_date ? -1 : b.id - a.id; });
    var months = {};
    rows.forEach(function (j) { if (j.left_out) return; var m = j.job_date.slice(0, 7);   // test records and junk stay out of the totals
      months[m] = months[m] || [0, 0]; months[m][0] += Number(j.sale); months[m][1] += cost(j); });
    var now = months[A.today().slice(0, 7)] || [0, 0];
    function tile(l, v) { return h('div', { class: 'tile' }, h('b', { style: 'font-size:1.3rem' }, A.rupees(v)), l); }
    root.replaceChildren(h('h1', {}, 'Sales and profit'), h('div', { class: 'tiles' }, tile('Sales this month', now[0]), tile('Cost this month', now[1]), tile('Profit this month', now[0] - now[1])),
      h('h2', {}, 'Add a job'), h('div', { class: 'box' }, editor({})),
      h('h2', {}, 'Month by month'), rows.length ? h('div', { class: 'scroll box' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Month'), h('th', { class: 'n' }, 'Sales'), h('th', { class: 'n' }, 'Cost'), h('th', { class: 'n' }, 'Profit'))),
        h('tbody', {}, Object.keys(months).sort().reverse().map(function (m) { return h('tr', {}, h('td', {}, A.month(m)), h('td', { class: 'n' }, A.rupees(months[m][0])), h('td', { class: 'n' }, A.rupees(months[m][1])), h('td', { class: 'n' }, A.rupees(months[m][0] - months[m][1]))); })))) : h('p', { class: 'box' }, 'No jobs yet.'),
      h('h2', {}, 'Jobs (' + rows.length + ')'), h('div', {}, rows.map(function (j) { return h('details', { class: 'box' }, h('summary', {}, A.day(j.job_date) + ' · ' + j.customer + (j.order_id ? ' · order ' + A.oref(j.order_id) : '') + (j.left_out ? ' · left out of totals (test or junk)' : '') + ' · profit ' + A.rupees(j.sale - cost(j))), editor(j)); })));
  }
  draw();
});
