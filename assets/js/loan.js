/* EMI calculator. EMI = P x r x (1+r)^n / ((1+r)^n - 1) */
(function () {
  'use strict';
  var ids = ['l-amt', 'l-rate', 'l-years'];
  var $ = function (i) { return document.getElementById(i); };
  var rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  function show() {
    var v = ids.map(function (i) { return parseFloat($(i).value); });
    var P = v[0], r = v[1] / 1200, n = Math.round(v[2] * 12);
    var ok = P > 0 && r >= 0 && n >= 1 && n <= 600 && v[1] <= 50;
    var g = Math.pow(1 + r, n), emi = r ? P * r * g / (g - 1) : P / n;
    $('l-emi').textContent = ok ? rupees.format(emi) : '–';
    $('l-int').textContent = ok ? rupees.format(emi * n - P) : '–';
    $('l-total').textContent = ok ? rupees.format(emi * n) : '–';
  }
  ids.forEach(function (i) {
    $(i).addEventListener('input', function () { $(i + '-r').value = this.value; show(); });
    $(i + '-r').addEventListener('input', function () { $(i).value = this.value; show(); });
  });
  show();
})();
