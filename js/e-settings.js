(function () {
  'use strict';

  var themeSwitch = document.getElementById('themeSwitch');
  var themeThumb = document.getElementById('themeThumb');
  var themeDesc = document.getElementById('themeDesc');
  var themeStatus = document.getElementById('themeStatus');
  var kvTheme = document.getElementById('kvTheme');
  var kvCheckin = document.getElementById('kvCheckin');
  var resetTheme = document.getElementById('resetTheme');

  function readCheckin() {
    try {
      var raw = window.localStorage.getItem('campus_checkin');
      if (!raw) return '尚未使用';
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.length + ' 天记录（旧格式）';
      var records = parsed && parsed.records ? parsed.records : parsed;
      if (!records || typeof records !== 'object') return '尚未使用';
      var users = Object.keys(records);
      var total = 0;
      users.forEach(function (id) {
        if (Array.isArray(records[id])) total += records[id].length;
      });
      return users.length + ' 个账号 · 共 ' + total + ' 天';
    } catch (e) {
      return '尚未使用';
    }
  }

  function sync() {
    var theme = window.ETheme.get();
    var isDark = theme === 'dark';
    themeSwitch.setAttribute('aria-checked', isDark ? 'true' : 'false');
    themeThumb.textContent = isDark ? '夜' : '日';
    themeDesc.textContent = isDark
      ? '当前为夜间模式。再点一次切回日间。配色走 A 的 css/theme.css 变量。'
      : '当前为日间模式。打开开关后，A 的 theme.css 会换成暗色变量。';
    themeStatus.textContent = '当前主题：' + (isDark ? '夜间' : '日间');
    kvTheme.textContent = theme;
    kvCheckin.textContent = readCheckin();
    var light = document.getElementById('previewLight');
    var dark = document.getElementById('previewDark');
    if (light && dark) {
      light.classList.toggle('is-active', !isDark);
      dark.classList.toggle('is-active', isDark);
    }
  }

  themeSwitch.addEventListener('click', function () {
    window.ETheme.toggle();
  });
  resetTheme.addEventListener('click', function () {
    window.ETheme.set('light');
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-theme-choice]'), function (btn) {
    btn.addEventListener('click', function () {
      window.ETheme.set(btn.getAttribute('data-theme-choice'));
    });
  });
  window.ETheme.onChange(sync);
  sync();
})();
