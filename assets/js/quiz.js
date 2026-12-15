/* Style quiz: four questions, each answer points to one style. The style with most answers wins
   (a tie goes to the colours answer). The result leads to a quote with the style in the message. */
(function () {
  'use strict';
  var M = window.MANA, form = document.getElementById('quiz-form'), out = document.getElementById('q-out');
  var STYLES = ['minimal', 'warm', 'classic', 'bold'];
  var PALETTE = { minimal: 'white grey charcoal', warm: 'cream oak walnut', classic: 'maroon bottle gold', bold: 'yellow teal coral' };
  var style = null;

  function pick() {
    var answers = ['q1', 'q2', 'q3', 'q4'].map(function (n) { return form.elements[n].value; });
    if (answers.some(function (a) { return !a; })) return null;
    var score = {}; answers.forEach(function (a) { score[a] = (score[a] || 0) + 1; });
    var best = Math.max.apply(null, STYLES.map(function (s) { return score[s] || 0; }));
    var top = STYLES.filter(function (s) { return (score[s] || 0) === best; });
    return top.indexOf(answers[0]) >= 0 ? answers[0] : top[0];
  }
  function draw() {
    if (!style) return;
    var name = M.msg('x_qs_' + style), en = (window.MANA_TEXT && window.MANA_TEXT.en['x_qs_' + style]) || name;
    var visit = '../?' + new URLSearchParams({ service: 'Help me decide', style: en || name }) + '#enquiry';
    out.replaceChildren(M.h('div', { class: 'result on-plum qz-result', tabindex: '-1' },
      M.h('p', {}, M.msg('x_qs_your')),
      M.h('p', { class: 'big' }, name),
      M.h('span', { class: 'sw-row big-sw', 'aria-hidden': 'true' }, PALETTE[style].split(' ').map(function (c) { return M.h('i', { class: 'sw-' + c }); })),
      M.h('p', {}, M.msg('x_qsd_' + style)),
      M.h('p', {}, M.h('strong', {}, M.msg('x_qs_with') + ': '), M.msg('x_qsm_' + style)),
      M.h('p', { class: 'small' }, M.msg('x_qs_mix')),
      M.h('div', { class: 'result-btns' },
        M.h('a', { class: 'btn btn-berry', href: visit }, M.msg('x_qs_quote')),
        M.h('a', { class: 'btn', href: M.link(M.msg('m_style', name)), target: '_blank', rel: 'noopener' }, M.svg('i-wa'), 'WhatsApp'),
        M.h('a', { class: 'btn btn-plain', href: '#vote', onclick: function () { var s = style; setTimeout(function () { var r = document.querySelector('#vote-form input[value=' + s + ']'); if (r) r.checked = true; document.getElementById('v-name').focus(); }, 0); } }, M.msg('x_qs_ask')),
        M.h('button', { type: 'button', class: 'btn btn-plain', onclick: function () { style = null; form.reset(); out.replaceChildren(); form.querySelector('input').focus(); } }, M.msg('x_qs_again')))));
  }
  form.addEventListener('change', function () { document.getElementById('e-quiz').textContent = ''; if (style) { style = null; out.replaceChildren(); } });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    style = pick();
    if (!style) {
      document.getElementById('e-quiz').textContent = M.msg('e_quiz');
      var first = ['q1', 'q2', 'q3', 'q4'].find(function (n) { return !form.elements[n].value; });
      form.querySelector('input[name=' + first + ']').focus(); return;
    }
    draw(); out.firstChild.focus();
  });
  M.onLang(draw);
})();
