/* EMI calculator. EMI = P x r x (1+r)^n / ((1+r)^n - 1)
   The box and its slider share one range (the min and max on the page). A value outside it shows no result,
   and the message says the allowed range: a slider never contradicts the number used. */
(function () {
  'use strict';
  var ids = ['l-amt', 'l-rate', 'l-years'];
  var $ = function (i) { return document.getElementById(i); };
  var M = window.MANA, rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  var KEY = { 'l-amt': 'e_emi_amt', 'l-rate': 'e_emi_rate', 'l-years': 'e_emi_years' };
  function read(i) {
    var box = $(i), raw = String(box.value).trim(), v = raw === '' ? NaN : Number(raw);
    var ok = /^\d+(\.\d+)?$/.test(raw) && v >= Number(box.min) && v <= Number(box.max) && (i !== 'l-years' || Math.round(v) === v);
    box.setAttribute('aria-invalid', ok ? 'false' : 'true');
    return ok ? v : null;
  }
  function show() {
    var v = ids.map(read), bad = ids.filter(function (i, k) { return v[k] === null; });
    $('e-emi').textContent = bad.map(function (i) { return M ? M.msg(KEY[i]) : ''; }).join(' ');
    var ok = !bad.length, P = v[0], r = ok ? v[1] / 1200 : 0, n = ok ? v[2] * 12 : 0;
    var g = Math.pow(1 + r, n), emi = ok ? P * r * g / (g - 1) : 0;
    $('l-emi').textContent = ok ? rupees.format(emi) : '–';
    $('l-int').textContent = ok ? rupees.format(emi * n - P) : '–';
    $('l-total').textContent = ok ? rupees.format(emi * n) : '–';
    ids.forEach(function (i, k) { if (v[k] !== null) $(i + '-r').value = v[k]; });   // the slider follows only a number it can show
  }
  ids.forEach(function (i) {
    $(i).addEventListener('input', show);
    $(i + '-r').addEventListener('input', function () { $(i).value = this.value; show(); });
  });
  show();
  if (M) M.onLang(show);
})();
