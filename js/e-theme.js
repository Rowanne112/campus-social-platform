/*
 * e-theme.js — Night Mode (member E)
 *
 * One line for member A: add <script src="js/e-theme.js"></script> in <head>
 * (before css/theme.css to avoid a white flash). This script only writes
 * data-theme="dark|light" on <html>; colors come from A's css/theme.css
 * variables, and it auto-binds the shared header #themeToggle.
 *
 * Only reads/writes localStorage.campus_theme; never touches C's data keys.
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
        /* One failing listener must not break the theme switch */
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
      /* Icons switch via CSS on data-theme; only sync a11y state here */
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
