/* Reviews page: the form, and the list of approved reviews */
(function () {
  'use strict';
  var M = window.MANA, $ = function (i) { return document.getElementById(i); };
  var form = $('review-form');
  M.drawReviews(60);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('v-name'), text = $('v-text'), stars = form.elements.stars.value;
    var a = M.fail(name, 'e-vname', name.value.trim() ? '' : M.msg('e_name'));
    var b = M.fail(null, 'e-stars', stars ? '' : M.msg('e_stars'));
    var c = M.fail(text, 'e-vtext', text.value.trim().length > 2 ? '' : M.msg('e_text'));
    if (!a) return name.focus();
    if (!b) return form.querySelector('[name=stars]').focus();
    if (!c) return text.focus();
    M.send(form, 'reviews', { name: name.value.trim(), stars: Number(stars), comment: text.value.trim() },
      [M.msg('m_review'), '', 'Name: ' + name.value.trim(), 'Stars: ' + stars + ' / 5', text.value.trim()].join('\n'), 'x_rthanks');
  });
})();
