/* 兼容误请求 js/checkin.js。实现在 js/e-checkin.js。 */
(function (doc) {
  if (doc.querySelector('script[src*="e-checkin.js"]')) return;
  var s = doc.createElement('script');
  s.src = 'js/e-checkin.js';
  s.defer = true;
  doc.head.appendChild(s);
})(document);
