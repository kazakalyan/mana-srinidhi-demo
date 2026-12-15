/* Get more work: free ways to bring in more customers. Each part is a box the owner opens when he needs it. */
A.add('grow', 'Get more work', async function (root) {
  var h = A.h, set = {};
  (await A.db(A.sb.from('site_settings').select('key,value'))).forEach(function (s) { set[s.key] = s.value; });
  var parts = [];

  // Ticks are kept on this phone only (they are reminders, not business records)
  function ticks(id, steps) {
    var key = 'mana-grow-' + id, done = {};
    try { done = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { done = {}; }
    var count = h('p', { class: 'small', role: 'status' });
    function show() { var n = steps.filter(function (s) { return done[s[0]]; }).length; count.textContent = n + ' of ' + steps.length + ' steps done'; }
    var list = h('ol', { class: 'grow-steps' }, steps.map(function (s) {
      var c = A.check(s[1], !!done[s[0]], function () { done[s[0]] = c.box.checked; localStorage.setItem(key, JSON.stringify(done)); show(); });
      return h('li', {}, c, s[2] ? h('div', { class: 'small' }, s[2]) : null);
    }));
    show();
    return h('div', {}, count, list);
  }
  function copy(label, text) {
    return A.btn(label, async function () {
      var v = typeof text === 'function' ? text() : text;
      try { await navigator.clipboard.writeText(v); A.say('Copied.'); }
      catch (e) { window.prompt('Copy this:', v); }
    }, 'btn-plain');
  }
  A.growCopy = copy;
  function box(title, open, body) { return h('details', { class: 'box', open: open || null }, h('summary', {}, h('strong', {}, title)), body); }
  A.growBox = box;

  // ---------- 1. Google Business Profile ----------
  var SERVICES = 'False Ceiling, Modular Kitchen, Wardrobes, TV Unit, Crockery Unit, Wall Papers, Glass Works, Fabrication Work, Electrical, Lighting and Painting, Blinds Work, Tiles Work, Granite Work, Any Partitions, Home Loans';
  var DESC = 'MANA SRINIDHI INFRA INTERIORS does home interiors in Hyderabad, Telangana: false ceilings, modular kitchens, wardrobes, TV units, crockery units, wallpapers, glass works, fabrication, electrical work, lighting and painting, blinds, tiles, granite and partitions, and help to find a home loan (we are not a bank or lender). The owner, Vunnam Mahendra, visits your home, measures, and gives you a written quote before work starts. You can get a rough estimate on our website first.';
  var review = set.google_review;
  parts.push(box('Get found on Google Maps (free Google Business Profile)', !review, h('div', {},
    h('p', {}, 'Most families search "interiors near me" on Google Maps. A free Business Profile puts you on the map with your phone number, photos and reviews. It takes about 30 minutes, then Google checks it (a few days).'),
    h('p', { class: 'notice' }, 'Google never charges for this. If someone calls offering to "list you on Google" for money, say no.'),
    ticks('gbp', [
      ['start', 'On your phone open google.com/business and sign in with your Gmail.', 'Use the Gmail you will keep for the business. You can add a helper later without sharing your password.'],
      ['name', 'Type the business name exactly: MANA SRINIDHI INFRA INTERIORS', 'Add nothing else to the name (no "best", no "Hyderabad"). Google can suspend profiles with extra words.'],
      ['cat', 'Choose the category. Type "interior" and pick the closest one, for example Interior designer.', 'After the profile is ready you can add more categories that fit, such as Kitchen remodeler.'],
      ['area', 'Asked "Do you want to add a location customers can visit?": answer No if customers do not come to a shop or office.', 'Then add the areas you serve, such as Hyderabad and the areas you go to. Your home address stays hidden.'],
      ['contact', 'Add the phone number +91 83744 36496.', 'Add the website address only when the real website is online.'],
      ['verify', 'Verify the profile. Google chooses how.', 'It may send a code by phone or email, or ask for a short video: show your signboard or vehicle, your tools or a job in progress, and that you can open your Business Profile. Follow its steps on the phone.'],
      ['desc', 'Paste the description and the services (buttons below).', 'Edit profile > Business information. Services: Edit services, add each one.'],
      ['hours', 'Set your opening hours.', 'The same hours as on your website (Content tab).'],
      ['photos', 'Add your logo, a cover photo and photos of your own finished work.', 'Only your own work: never photos from the internet. Add 2 or 3 new ones every month.'],
      ['link', 'Tap Ask for reviews (or Get more reviews), copy the link and paste it in Content > Your pages online > Google review link.', review ? 'Done: your Google review link is saved.' : 'Not saved yet.'],
      ['ask', 'Ask every customer at handover for a review: Orders > Ask for a review on WhatsApp.', 'Ask everyone, not only happy customers, and never offer a gift or discount for a review: Google removes such reviews.'],
      ['reply', 'Reply to every review within a few days, politely, even unhappy ones.', 'Thank them by name. For a complaint, say sorry and give your phone number.'],
      ['post', 'Post an update with a photo of a finished job every week or two.', 'On your profile tap Add update. Active profiles show up more often.']
    ]),
    h('div', { class: 'row' }, copy('Copy description', DESC), copy('Copy services', SERVICES), copy('Copy phone number', '+91 83744 36496')),
    h('p', { class: 'small' }, 'Your ticks are saved on this phone only.'))));

  // ---------- 2. Customers book a site-visit time on the website ----------
  var rules = {}; try { rules = JSON.parse(set.visit_slots || '{}'); } catch (e) { rules = {}; }
  var DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [7, 'Sun']];
  var TIMES = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];
  var vOn = A.check('Let customers book a visit time on the website', !!rules.on);
  var vDays = DAYS.map(function (d) { var c = A.check(d[1], (rules.days || [1, 2, 3, 4, 5, 6]).indexOf(d[0]) >= 0); c.val = d[0]; return c; });
  var vTimes = TIMES.map(function (t) { var c = A.check(t, (rules.times || ['10:00', '12:00', '16:00']).indexOf(t) >= 0); c.val = t; return c; });
  var vPer = A.pick([['1', '1 visit'], ['2', '2 visits'], ['3', '3 visits'], ['4', '4 visits'], ['5', '5 visits']], String(rules.per || 1));
  var vFrom = A.pick([['0', 'The same day (at least 2 hours ahead)'], ['1', 'From the next day'], ['2', 'From 2 days ahead'], ['3', 'From 3 days ahead']], String(rules.from === undefined ? 1 : rules.from));
  var vAhead = A.pick([['7', 'One week'], ['14', 'Two weeks'], ['21', 'Three weeks'], ['30', 'One month']], String(rules.ahead || 14));
  var off = (rules.off || []).slice(), offList = h('ul', { class: 'off-days' }), offIn = A.input('', { type: 'date', min: A.today() });
  function drawOff() {
    off.sort();
    offList.replaceChildren.apply(offList, off.map(function (d) { return h('li', {}, A.day(d) + ' ', A.btn('Remove', async function () { off.splice(off.indexOf(d), 1); drawOff(); }, 'btn-plain')); }));
  }
  drawOff();
  var booked = h('div', {}, h('p', { class: 'small' }, 'Loading…'));
  async function loadBooked() {
    var rows = await A.db(A.sb.from('enquiries').select('id,ref,name,status,visit_on,visit_time,junk')
      .in('status', ['New', 'Contacted', 'Qualified', 'Appointment requested', 'Appointment confirmed', 'Measured', 'Quote sent', 'Negotiating']).limit(3000));
    var today = A.today();
    rows = rows.filter(function (r) { return r.visit_time && r.visit_on >= today && !r.junk; })
      .sort(function (a, b) { return (a.visit_on + a.visit_time).localeCompare(b.visit_on + b.visit_time); });
    booked.replaceChildren(rows.length ? h('ul', { class: 'booked' }, rows.map(function (r) {
      return h('li', {}, h('strong', {}, A.day(r.visit_on) + ', ' + r.visit_time), ' ', h('a', { href: '#/enquiries?' + new URLSearchParams({ view: 'all', q: r.ref }) }, r.name + ' (' + r.ref + ')'), ' ', h('span', { class: 'small' }, r.status));
    })) : h('p', { class: 'small' }, 'No visits booked on the website yet.'));
  }
  loadBooked().catch(function () { booked.replaceChildren(h('p', { class: 'small' }, 'Could not load the booked visits.')); });
  parts.push(box('Let customers book a site visit time', false, h('div', {},
    h('p', {}, 'Customers pick a free day and time on the enquiry form. A time that is full disappears, so two families never get the same time. You still call each one to confirm.'),
    vOn,
    h('fieldset', { class: 'grow-set' }, h('legend', {}, 'Days you visit'), h('div', { class: 'checks' }, vDays)),
    h('fieldset', { class: 'grow-set' }, h('legend', {}, 'Times you can start a visit'), h('div', { class: 'checks' }, vTimes)),
    A.field('Visits you can do at the same time', vPer),
    A.field('Earliest a customer can book', vFrom),
    A.field('How far ahead', vAhead),
    h('fieldset', { class: 'grow-set' }, h('legend', {}, 'Days off (holidays, family events)'), offList,
      h('div', { class: 'row' }, A.field('Add a day off', offIn), A.btn('Add day off', async function () {
        if (!offIn.value) return A.say('Pick a date first.', true);
        if (off.indexOf(offIn.value) < 0) off.push(offIn.value); offIn.value = ''; drawOff();
      }, 'btn-plain'))),
    A.btn('Save visit times', async function () {
      var p = { on: vOn.box.checked, days: vDays.filter(function (c) { return c.box.checked; }).map(function (c) { return c.val; }),
        times: vTimes.filter(function (c) { return c.box.checked; }).map(function (c) { return c.val; }), per: +vPer.value, from: +vFrom.value, ahead: +vAhead.value, off: off };
      if (p.on && (!p.days.length || !p.times.length)) return A.say('Tick at least one day and one time.', true);
      await A.db(A.sb.rpc('set_visit_slots', { p: p }));
      A.say(p.on ? 'Saved. Customers can now book these times.' : 'Saved. Booking is off: customers only suggest a day.');
    }, 'btn-berry'),
    h('h3', {}, 'Visits booked on the website'), booked)));

  // ---------- 3. Monthly report: one month in numbers, sent to your own WhatsApp ----------
  var months = [], now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  for (var i = 1; i <= 12; i++) { var d0 = new Date(now.getFullYear(), now.getMonth() - i + 1, 1); months.push(d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0')); }
  function monthName(m) { return new Date(m + '-01T00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }); }
  var mPick = A.pick(months.map(function (m, i) { return [m, monthName(m) + (i === 0 ? ' (so far)' : '')]; }), months[now.getDate() <= 7 ? 1 : 0]);
  var rOut = h('div', { class: 'report', 'aria-live': 'polite' }), rText = '';
  function rupees(n) { n = Number(n || 0); return (n < 0 ? '−₹' : '₹') + Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 0 }); }
  async function loadReport() {
    rOut.replaceChildren(h('p', { class: 'small' }, 'Loading…'));
    var r = await A.db(A.sb.rpc('owner_month_report', { p_month: mPick.value }));
    var rows = [
      ['New enquiries', r.enquiries + ' (website ' + r.website + ', added by you ' + r.by_hand + ', service requests ' + r.service_requests + ')'],
      ['Site visits booked on the website', r.visits_booked], ['Sent by a customer (Refer a friend)', r.referred],
      ['Quotations sent', r.quotes_sent + (r.quotes_sent ? ', worth ' + rupees(r.quotes_value) : '')],
      ['Orders won', r.won + (r.won ? ', worth ' + rupees(r.won_value) : '')],
      ['Money received', rupees(r.money_in)], ['Spent on homes (expenses)', rupees(r.spent)], ['Money in minus spent', rupees(r.money_in - r.spent)],
      ['Reviews approved', r.reviews], ['Taps on Call', r.calls], ['Taps on WhatsApp', r.whatsapp]];
    var top = (r.services || []).map(function (s) { return s.service + ' ' + s.n; }).join(', ');
    rOut.replaceChildren(h('table', { class: 'report-table' }, h('caption', {}, monthName(r.month)), h('tbody', {}, rows.map(function (x) { return h('tr', {}, h('th', { scope: 'row' }, x[0]), h('td', {}, String(x[1]))); }))),
      top ? h('p', {}, h('strong', {}, 'Most asked for: '), top) : null,
      h('p', { class: 'small' }, 'Junk and test records are left out. Money received counts payments marked paid in this month.'));
    rText = 'My month: ' + monthName(r.month) + '\n' + rows.map(function (x) { return x[0] + ': ' + x[1]; }).join('\n') + (top ? '\nMost asked for: ' + top : '');
  }
  mPick.addEventListener('change', function () { loadReport().catch(function (e) { rOut.replaceChildren(h('p', {}, A.explain(e))); }); });
  loadReport().catch(function (e) { rOut.replaceChildren(h('p', {}, A.explain(e))); });
  parts.push(box('Monthly report', false, h('div', {},
    h('p', {}, 'How the month went, in one place. Open it at the start of each month and send it to your own WhatsApp to keep.'),
    A.field('Month', mPick), rOut,
    h('div', { class: 'row' },
      A.btn('Send me this report on WhatsApp', async function () { if (!rText) return A.say('The report has not loaded yet.', true); window.open(A.wa(set.whatsapp || '918374436496', rText), '_blank', 'noopener'); }, 'btn-berry'),
      copy('Copy the report', function () { return rText; })))));

  // ---------- 4. Free alerts on your phone through Telegram ----------
  var tStat = h('p', { class: 'small', role: 'status' }, 'Checking…');
  A.sb.rpc('alerts_status').then(function (r) {
    if (r.error) { tStat.textContent = 'Not available on the demo: the demo never sends messages.'; return; }
    tStat.textContent = 'Email alerts: ' + (r.data.email ? 'on' : 'off') + '. Telegram alerts: ' + (r.data.telegram ? 'on' : 'off') + '.';
  });
  parts.push(box('Free alerts on your phone (Telegram)', false, h('div', {},
    h('p', {}, 'Get a Telegram message the moment a new enquiry, a service request or an online acceptance arrives. Free, with no limit that matters. (WhatsApp alerts cost money, so this uses Telegram.)'),
    tStat,
    ticks('tg', [
      ['app', 'Install Telegram on your phone and sign up with your number.', ''],
      ['bot', 'In Telegram, search for BotFather (it has a blue tick) and send /newbot.', 'Give a name such as Mana Srinidhi alerts, and a username ending in bot. BotFather replies with a long token.'],
      ['secret', 'Keep the token secret.', 'Never send it in WhatsApp, email or this page. Anyone with it can send messages as your bot.'],
      ['start', 'Open your new bot (the link BotFather gives) and tap Start.', 'The bot can only write to people who have pressed Start.'],
      ['id', 'Find your chat number: search for userinfobot in Telegram, open it and tap Start. It replies with your Id (a number).', ''],
      ['save', 'Save both in Supabase: SQL Editor > New query, paste supabase/5-telegram-alerts.sql, put your token and number in place of the two CHANGE values, and press Run.', 'Type them in Supabase only, never in the file. Then delete that query from the list.'],
      ['test', 'Come back here and tap Send a test alert.', 'A message arrives in Telegram within a few seconds.']
    ]),
    h('div', { class: 'row' }, A.btn('Send a test alert', async function () {
      var r = await A.sb.rpc('telegram_test');
      if (r.error) return A.say('Not available on the demo: the demo never sends messages.', true);
      A.say(r.data ? 'Sent. Check Telegram on your phone.' : 'Telegram is not set up yet. Do the steps above first.', !r.data);
    }, 'btn-plain')),
    h('p', { class: 'small' }, 'The message has the customer\'s name, number and what they asked for, so keep your phone locked. Email alerts keep working as before.'))));

  (A.growParts || []).forEach(function (f) { parts.push(f(set)); });
  root.append(h('div', {}, h('h1', {}, 'Get more work'), h('p', {}, 'Free ways to bring in more customers. Open one box at a time.'), parts));
});
