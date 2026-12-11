/* 兼容误请求 js/search.js。实现在 js/e-search.js。 */
(function (doc) {
  if (doc.querySelector('script[src*="e-search.js"]')) return;
  var s = doc.createElement('script');
  s.src = 'js/e-search.js';
  s.defer = true;
  doc.head.appendChild(s);
})(document);
