/*
 * e-ui.js — shared site shell: fills header nickname, mobile menu, scroll edge.
 * Reads only CampusData.currentUser(); never changes B/C key names.
 */
(function () {
  'use strict';

  var english = document.documentElement.lang === 'en';

  function currentUser() {
    try {
      return window.CampusData && CampusData.currentUser ? CampusData.currentUser() : null;
    } catch (e) {
      return null;
    }
  }

  function fillHeader() {
    var me = currentUser();
    var names = document.querySelectorAll('[data-user-nickname]');
    Array.prototype.forEach.call(names, function (node) {
      node.textContent = me ? me.nickname : (english ? 'Guest' : '游客');
    });
    var avatars = document.querySelectorAll('[data-user-avatar]');
    Array.prototype.forEach.call(avatars, function (img) {
      img.src = me && me.avatar ? me.avatar : 'assets/avatar-default.svg';
      img.alt = me ? (english ? 'Avatar of ' + me.nickname : me.nickname + ' 的头像') : '';
    });
    var userLink = document.querySelector('.header-user');
    if (userLink) userLink.href = me ? 'profile.html' : 'login.html';
  }

  function bindChrome() {
    var header = document.getElementById('siteHeader');
    var toggle = document.getElementById('navToggle');
    if (!header) return;

    var onScroll = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 4);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    if (toggle) {
      toggle.addEventListener('click', function () {
        var open = header.getAttribute('data-nav-open') === 'true';
        header.setAttribute('data-nav-open', String(!open));
        toggle.setAttribute('aria-expanded', String(!open));
        toggle.setAttribute('aria-label', english
          ? (open ? 'Open navigation menu' : 'Close navigation menu')
          : (open ? '展开导航菜单' : '收起导航菜单'));
      });
    }

    document.addEventListener('click', function (e) {
      if (header.getAttribute('data-nav-open') !== 'true') return;
      if (!header.contains(e.target)) {
        header.setAttribute('data-nav-open', 'false');
        if (toggle) {
          toggle.setAttribute('aria-expanded', 'false');
          toggle.setAttribute('aria-label', english ? 'Open navigation menu' : '展开导航菜单');
        }
      }
    });
  }

  function warnFileProtocol() {
    if (location.protocol !== 'file:') return;
    if (document.querySelector('.e-file-warn')) return;
    var bar = document.createElement('p');
    bar.className = 'e-file-warn';
    bar.setAttribute('role', 'status');
    bar.textContent = english
      ? 'Open this site through a local server to keep your login and theme across pages.'
      : '请用本地服务器打开本站（例如 python -m http.server 4173），双击 html 会导致登录和夜间模式无法跨页。';
    document.body.insertBefore(bar, document.body.firstChild);
  }

  async function boot() {
    warnFileProtocol();
    if (window.campusHeaderReady) await window.campusHeaderReady;
    fillHeader();
    bindChrome();
    if (window.ETheme && ETheme.bindToggles) ETheme.bindToggles();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.addEventListener('storage', function (event) {
    if (!event.key || (window.CampusData && event.key === CampusData.keys.session)) {
      fillHeader();
    }
  });
})();
