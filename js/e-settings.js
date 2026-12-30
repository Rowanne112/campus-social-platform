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
      if (!raw) return 'Not used yet';
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.length + ' day(s) (legacy format)';
      var records = parsed && parsed.records ? parsed.records : parsed;
      if (!records || typeof records !== 'object') return 'Not used yet';
      var users = Object.keys(records);
      var total = 0;
      users.forEach(function (id) {
        if (Array.isArray(records[id])) total += records[id].length;
      });
      return users.length + ' account(s) · ' + total + ' day(s) total';
    } catch (e) {
      return 'Not used yet';
    }
  }

  function sync() {
    var theme = window.ETheme.get();
    var isDark = theme === 'dark';
    themeSwitch.setAttribute('aria-checked', isDark ? 'true' : 'false');
    themeThumb.textContent = isDark ? 'N' : 'D';
    themeDesc.textContent = isDark
      ? 'Night Mode is on. Press again to switch back to Day Mode.'
      : 'Day Mode is on. Turn the switch on for the dark theme.';
    themeStatus.textContent = 'Current theme: ' + (isDark ? 'Night' : 'Day');
    kvTheme.textContent = isDark ? 'Night' : 'Day';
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
