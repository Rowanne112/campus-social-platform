/*
 * e-theme.js — 夜间模式（成员 E）
 *
 * 给 A 的一句话：每个页面 <head> 里加 <script src="js/e-theme.js"></script>
 *（放在 css/theme.css 之前即可避免闪白）。本脚本只给 <html> 写
 * data-theme="dark|light"，换色完全走 A 的 css/theme.css 变量，
 * 并自动绑定公共 header 里的 #themeToggle。
 *
 * 只读写 localStorage.campus_theme，不碰 C 的数据键。
 */
(function (global) {
  'use strict';

  var KEY = 'campus_theme';
  var DARK = 'dark';
  var LIGHT = 'light';
  var listeners = [];

  function safeGet() {
    try {
      return global.localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }

  function safeSet(value) {
    try {
      global.localStorage.setItem(KEY, value);
      return true;
    } catch (e) {
      return false;
    }
  }

  function normalize(value) {
    return value === DARK ? DARK : LIGHT;
  }

  function apply(value) {
    var theme = normalize(value);
    var root = global.document && global.document.documentElement;
    if (!root) return theme;
    root.setAttribute('data-theme', theme);
    root.classList.toggle(DARK, theme === DARK);
    root.style.colorScheme = theme;
    return theme;
  }

  function emit(theme) {
    listeners.forEach(function (fn) {
      try {
        fn(theme);
      } catch (e) {
        /* 单个监听出错不影响主题切换 */
      }
    });
    syncButtons(theme);
  }

  function get() {
    return normalize(safeGet());
  }

  function set(value, skipPersist) {
    var theme = normalize(value);
    if (!skipPersist) safeSet(theme);
    apply(theme);
    emit(theme);
    return theme;
  }

  function toggle() {
    return set(get() === DARK ? LIGHT : DARK);
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function syncButtons(theme) {
    var current = theme || get();
    var isDark = current === DARK;
    var label = document.documentElement.lang === 'en'
      ? (isDark ? 'Switch to light mode' : 'Switch to dark mode')
      : (isDark ? '切换到日间模式' : '切换到夜间模式');
    var nodes = global.document.querySelectorAll('#themeToggle, [data-theme-toggle]');
    Array.prototype.forEach.call(nodes, function (btn) {
      btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      btn.setAttribute('aria-label', label);
      btn.title = label;
      /* 图标由 CSS 按 data-theme 切换，这里只同步无障碍状态 */
    });
    var sw = global.document.getElementById('themeSwitch');
    if (sw) sw.setAttribute('aria-checked', isDark ? 'true' : 'false');
  }

  function bindToggles() {
    var nodes = global.document.querySelectorAll('#themeToggle, [data-theme-toggle]');
    Array.prototype.forEach.call(nodes, function (btn) {
      if (btn.getAttribute('data-e-theme-bound')) return;
      btn.setAttribute('data-e-theme-bound', '1');
      btn.addEventListener('click', function () {
        toggle();
      });
    });
    syncButtons();
  }

  apply(get());

  if (global.document) {
    if (global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', bindToggles);
    } else {
      bindToggles();
    }
  }

  global.addEventListener('storage', function (event) {
    if (event && event.key === KEY) {
      apply(get());
      emit(get());
    }
  });

  global.ETheme = {
    KEY: KEY,
    get: get,
    set: set,
    toggle: toggle,
    apply: apply,
    onChange: onChange,
    bindToggles: bindToggles
  };
})(window);
