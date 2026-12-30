/*
 * e-checkin.js — daily check-in
 * Writes only localStorage.campus_checkin. Buckets by current user; guests use _guest.
 * Backwards compatible with the legacy "date string array" format.
 */
(function () {
  'use strict';

  var KEY = 'campus_checkin';
  var WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function pad(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function keyOf(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function addDays(date, n) {
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + n);
    return d;
  }

  function actorId() {
    try {
      var me = window.CampusData && CampusData.currentUser && CampusData.currentUser();
      return me && me.id ? me.id : '_guest';
    } catch (e) {
      return '_guest';
    }
  }

  function actorName() {
    try {
      var me = window.CampusData && CampusData.currentUser && CampusData.currentUser();
      return me ? me.nickname : 'Guest';
    } catch (e) {
      return 'Guest';
    }
  }

  function loadStore() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return { version: 1, records: {} };
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return { version: 1, records: { _guest: parsed } };
      }
      if (parsed && typeof parsed === 'object') {
        if (
          parsed.records &&
          typeof parsed.records === 'object' &&
          !Array.isArray(parsed.records)
        ) {
          return { version: parsed.version || 1, records: parsed.records };
        }
        if (!('records' in parsed) && !('version' in parsed)) {
          return { version: 1, records: parsed };
        }
      }
      return { version: 1, records: {} };
    } catch (e) {
      return { version: 1, records: {} };
    }
  }

  function saveStore(store) {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  }

  function daysOf(store, id) {
    var list = store && store.records ? store.records[id] : null;
    if (!Array.isArray(list)) return [];
    return list.filter(function (k) {
      return /^\d{4}-\d{2}-\d{2}$/.test(k);
    });
  }

  function streakOf(set, today) {
    var cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (!set[keyOf(cursor)]) cursor = addDays(cursor, -1);
    var count = 0;
    while (set[keyOf(cursor)]) {
      count += 1;
      cursor = addDays(cursor, -1);
    }
    return count;
  }

  function nowDate() {
    return new Date();
  }

  var today = nowDate();
  var viewYear = today.getFullYear();
  var viewMonth = today.getMonth();

  var checkinBtn = document.getElementById('checkinBtn');
  var resetBtn = document.getElementById('resetBtn');
  var msg = document.getElementById('checkinMsg');
  var todayText = document.getElementById('todayText');
  var whoEl = document.getElementById('checkinWho');
  var calTitle = document.getElementById('calTitle');
  var calendar = document.getElementById('calendar');
  var prevMonth = document.getElementById('prevMonth');
  var nextMonth = document.getElementById('nextMonth');

  function renderCalendar(set, today, todayKey) {
    calTitle.textContent = MONTHS[viewMonth] + ' ' + viewYear;
    nextMonth.disabled = viewYear === today.getFullYear() && viewMonth === today.getMonth();

    calendar.replaceChildren();
    WEEK.forEach(function (w) {
      calendar.appendChild(
        Object.assign(document.createElement('div'), {
          className: 'e-cal-head',
          textContent: w
        })
      );
    });

    var first = new Date(viewYear, viewMonth, 1);
    var offset = (first.getDay() + 6) % 7;
    var total = new Date(viewYear, viewMonth + 1, 0).getDate();
    var i;

    for (i = 0; i < offset; i += 1) {
      var blank = document.createElement('div');
      blank.className = 'e-cal-day is-blank';
      blank.setAttribute('aria-hidden', 'true');
      calendar.appendChild(blank);
    }

    for (i = 1; i <= total; i += 1) {
      var date = new Date(viewYear, viewMonth, i);
      var k = keyOf(date);
      var cell = document.createElement('div');
      var classes = ['e-cal-day'];
      if (set[k]) classes.push('is-checked');
      if (k === todayKey) classes.push('is-today');
      if (date > today) classes.push('is-future');
      cell.className = classes.join(' ');
      cell.setAttribute('data-date', k);
      var num = document.createElement('span');
      num.className = 'e-cal-num';
      num.textContent = String(i);
      cell.appendChild(num);
      if (set[k]) {
        var mark = document.createElement('span');
        mark.className = 'e-cal-mark';
        mark.textContent = 'Done';
        cell.appendChild(mark);
      } else if (k === todayKey) {
        var todayMark = document.createElement('span');
        todayMark.className = 'e-cal-mark';
        todayMark.textContent = 'Today';
        cell.appendChild(todayMark);
      }
      calendar.appendChild(cell);
    }
  }

  function render(message) {
    var today = nowDate();
    var todayKey = keyOf(today);
    var id = actorId();
    var store = loadStore();
    var days = daysOf(store, id);
    var set = {};
    days.forEach(function (k) {
      set[k] = true;
    });

    var monthPrefix = today.getFullYear() + '-' + pad(today.getMonth() + 1);
    var monthCount = days.filter(function (k) {
      return k.indexOf(monthPrefix) === 0;
    }).length;

    document.getElementById('statStreak').textContent = String(streakOf(set, today));
    document.getElementById('statMonth').textContent = String(monthCount);
    document.getElementById('statTotal').textContent = String(days.length);

    whoEl.textContent = 'Signed in as: ' + actorName() + (id === '_guest' ? ' (Not signed in, saved as Guest on this device)' : '');
    todayText.textContent = 'Today ' + todayKey + (set[todayKey] ? ' · Checked in' : ' · Not checked in yet');
    document.getElementById('punchWeekday').textContent = WEEKDAYS[today.getDay()];
    document.getElementById('punchDay').textContent = String(today.getDate());
    document.getElementById('punchMonth').textContent = MONTHS[today.getMonth()] + ' ' + today.getFullYear();
    checkinBtn.disabled = !!set[todayKey];
    checkinBtn.textContent = set[todayKey] ? 'Checked in today' : 'Check in today';
    msg.textContent = message || '';
    renderCalendar(set, today, todayKey);
  }

  checkinBtn.addEventListener('click', function () {
    var todayKey = keyOf(nowDate());
    var id = actorId();
    var store = loadStore();
    var days = daysOf(store, id);
    if (days.indexOf(todayKey) !== -1) {
      render('You have already checked in today.');
      return;
    }
    days.push(todayKey);
    days.sort();
    store.records[id] = days;
    try {
      saveStore(store);
      render('Checked in! Saved as ' + todayKey + '.');
    } catch (e) {
      msg.textContent = 'Browser blocked local storage. Your check-in could not be saved.';
    }
  });

  resetBtn.addEventListener('click', function () {
    if (!window.confirm('Clear the check-in records for the current account on this device? Other accounts will not be affected.')) return;
    var id = actorId();
    var store = loadStore();
    delete store.records[id];
    try {
      saveStore(store);
      render('Records for this account have been cleared.');
    } catch (e) {
      msg.textContent = 'Browser blocked local storage. Records could not be cleared.';
    }
  });

  prevMonth.addEventListener('click', function () {
    viewMonth -= 1;
    if (viewMonth < 0) {
      viewMonth = 11;
      viewYear -= 1;
    }
    render();
  });

  nextMonth.addEventListener('click', function () {
    var today = nowDate();
    if (viewYear === today.getFullYear() && viewMonth === today.getMonth()) return;
    viewMonth += 1;
    if (viewMonth > 11) {
      viewMonth = 0;
      viewYear += 1;
    }
    render();
  });

  render();
})();
