/*
 * e-search.js — site search: users / posts keyword filtering with ?q=
 * Reads CampusData when seeds exist; falls back to EFallback in memory
 * (demo fallback only, never writes to storage).
 */
(function () {
  'use strict';

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function readStore(name) {
    if (!window.CampusData) return null;
    try {
      var value = CampusData.read(name);
      return Array.isArray(value) ? value : null;
    } catch (e) {
      return null;
    }
  }

  function collect() {
    if (window.CampusData) {
      var storedUsers = readStore('users') || [];
      var storedPosts = readStore('posts') || [];
      var storedComments = readStore('comments') || [];
      var posts = CampusData.visiblePosts
        ? CampusData.visiblePosts()
        : storedPosts;
      var bannedIds = {};
      storedUsers.forEach(function (u) {
        if (u && u.status === 'banned') bannedIds[u.id] = true;
      });
      var visiblePosts = (Array.isArray(posts) ? posts : []).filter(function (p) {
        return p && !bannedIds[p.authorId];
      });
      return {
        live: !!(storedUsers.length && storedPosts.length),
        users: storedUsers.filter(function (u) {
          return u && u.status !== 'banned';
        }),
        posts: visiblePosts,
        comments: storedComments
      };
    }

    var fb = window.EFallback || { users: [], posts: [], comments: [] };
    return {
      live: false,
      users: (fb.users || []).slice(),
      posts: (fb.posts || []).filter(function (p) {
        return p && p.visibility === 'public';
      }),
      comments: (fb.comments || []).slice()
    };
  }

  function userMap(users) {
    var map = {};
    users.forEach(function (u) {
      map[u.id] = u;
    });
    return map;
  }

  function commentCount(comments) {
    var map = {};
    comments.forEach(function (c) {
      map[c.postId] = (map[c.postId] || 0) + 1;
    });
    return map;
  }

  function haystack(parts) {
    return parts
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase();
  }

  function termsOf(keyword) {
    return String(keyword || '')
      .trim()
      .toLocaleLowerCase()
      .split(/\s+/)
      .filter(Boolean);
  }

  function match(text, terms) {
    return terms.every(function (term) {
      return text.indexOf(term) !== -1;
    });
  }

  function stamp(value) {
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value || '');
    return d.toLocaleString('en-US', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  }

  function visibilityLabel(v) {
    if (v === 'friends') return 'Friends';
    if (v === 'private') return 'Private';
    return 'Public';
  }

  function initial(name) {
    var s = String(name || 'C');
    return Array.from(s)[0] || 'C';
  }

  function safeImage(value) {
    return (
      typeof value === 'string' &&
      /^(https?:\/\/|assets\/[\w./-]+$|data:image\/(png|jpeg|webp|gif);base64,)/i.test(
        value
      )
    );
  }

  function queryFromLocation() {
    var raw = new URLSearchParams(location.search).get('q');
    return raw ? raw : '';
  }

  function writeQuery(keyword) {
    var url = new URL(location.href);
    var trimmed = String(keyword || '').trim();
    if (trimmed) url.searchParams.set('q', trimmed);
    else url.searchParams.delete('q');
    history.replaceState(null, '', url);
  }

  var data = collect();
  var authors = userMap(data.users);
  var replies = commentCount(data.comments);

  var form = document.getElementById('searchForm');
  var input = document.getElementById('searchInput');
  var headerInput = document.getElementById('headerSearchInput');
  var peopleBox = document.getElementById('peopleResults');
  var postBox = document.getElementById('postResults');
  var countEl = document.getElementById('resultCount');
  var sourceEl = document.getElementById('dataSource');
  var emptyEl = document.getElementById('emptyState');

  function relabelSource() {
    sourceEl.textContent = data.live
      ? 'Showing people and posts from Campus Circle'
      : 'Demo data (not saved locally)';
    sourceEl.classList.toggle('is-fallback', !data.live);
  }
  relabelSource();

  function userHay(user) {
    return haystack([
      user.nickname,
      user.sid,
      user.bio,
      Array.isArray(user.tags) ? user.tags.join(' ') : ''
    ]);
  }

  function postHay(post) {
    var author = authors[post.authorId] || {};
    return haystack([
      post.text,
      post.topic,
      author.nickname,
      Array.isArray(author.tags) ? author.tags.join(' ') : ''
    ]);
  }

  function userCard(user) {
    var me = window.CampusData && CampusData.currentUser && CampusData.currentUser();
    var row = el('a', 'e-roster__item');
    row.href = me && me.id === user.id ? 'profile.html' : 'user.html?id=' + encodeURIComponent(user.id);
    var avatar = el('span', 'avatar avatar--sm', initial(user.nickname));
    if (safeImage(user.avatar) && user.avatar !== 'assets/avatar-default.svg') {
      var img = el('img', 'avatar avatar--sm');
      img.src = user.avatar;
      img.alt = '';
      avatar = img;
    }
    var copy = el('div', 'e-roster__copy');
    copy.append(
      el('strong', '', user.nickname),
      el('span', '', user.bio || (user.sid ? 'Student ID ' + user.sid : 'No bio yet'))
    );
    row.append(avatar, copy);
    var tag = (user.tags && user.tags[0]) || (user.role === 'admin' ? 'Admin' : '');
    if (tag) row.appendChild(el('span', 'tag tag--primary', tag));
    return row;
  }

  function postCard(post) {
    var author = authors[post.authorId] || { nickname: 'Campus user' };
    var card = el('article', 'card e-post');
    var head = el('header', 'card__header');
    var avatar = el('span', 'avatar avatar--sm', initial(author.nickname));
    var by = el('div', 'e-post__by');
    by.append(
      el('strong', '', author.nickname),
      el('span', 'card__meta', stamp(post.createTime))
    );
    head.append(avatar, by, el('span', 'tag tag--outline', visibilityLabel(post.visibility)));
    var body = el('div', 'card__body');
    body.appendChild(el('p', 'e-post__text', post.text));
    if (post.topic) body.appendChild(el('span', 'tag tag--primary', '# ' + post.topic));
    var images = Array.isArray(post.images) ? post.images.filter(safeImage) : [];
    if (images[0]) {
      var cover = el('div', 'e-post__cover');
      var img = el('img');
      img.src = images[0];
      img.alt = 'Post image by ' + author.nickname;
      img.loading = 'lazy';
      img.addEventListener('error', function () {
        img.replaceWith(el('p', 'text-muted text-sm mb-0', 'Image failed to load'));
      });
      cover.appendChild(img);
      body.appendChild(cover);
    }
    var foot = el('footer', 'card__footer');
    var likes = Array.isArray(post.likes) ? post.likes.length : 0;
    foot.append(
      el('span', 'text-subtle text-sm', 'Likes ' + likes),
      el('span', 'text-subtle text-sm', 'Comments ' + (replies[post.id] || 0))
    );
    var open = el('a', 'text-sm', 'View full post');
    open.href = 'post-detail.html?id=' + encodeURIComponent(post.id);
    foot.appendChild(open);
    card.append(head, body, foot);
    return card;
  }

  function search(keyword, persist) {
    var terms = termsOf(keyword);
    var people = data.users.filter(function (u) {
      return !terms.length || match(userHay(u), terms);
    });
    var posts = data.posts.filter(function (p) {
      return !terms.length || match(postHay(p), terms);
    });

    peopleBox.replaceChildren();
    postBox.replaceChildren();
    people.forEach(function (u) {
      peopleBox.appendChild(userCard(u));
    });
    posts.forEach(function (p) {
      postBox.appendChild(postCard(p));
    });

    var label = terms.length ? '"' + String(keyword).trim() + '"' : 'All accessible content';
    countEl.textContent =
      'Found ' + people.length + ' people, ' + posts.length + ' posts · ' + label;

    var none = !people.length && !posts.length;
    emptyEl.hidden = !none;
    document.getElementById('peopleSection').hidden = none || !people.length;
    document.getElementById('postSection').hidden = none || !posts.length;

    Array.prototype.forEach.call(document.querySelectorAll('[data-kw]'), function (chip) {
      var on = chip.getAttribute('data-kw') === String(keyword).trim();
      chip.classList.toggle('is-active', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    if (persist) writeQuery(keyword);
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    search(input.value, true);
  });

  input.addEventListener('input', function () {
    if (headerInput) headerInput.value = input.value;
    search(input.value, false);
  });

  document.getElementById('clearBtn').addEventListener('click', function () {
    input.value = '';
    if (headerInput) headerInput.value = '';
    search('', true);
    input.focus();
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-kw]'), function (chip) {
    chip.addEventListener('click', function () {
      input.value = chip.getAttribute('data-kw') || '';
      if (headerInput) headerInput.value = input.value;
      search(input.value, true);
    });
  });

  var initialQ = queryFromLocation();
  input.value = initialQ;
  if (headerInput) headerInput.value = initialQ;
  search(initialQ, false);

  function reloadData() {
    data = collect();
    authors = userMap(data.users);
    replies = commentCount(data.comments);
    relabelSource();
    search(input.value, false);
  }
  window.addEventListener('storage', reloadData);
  window.addEventListener('campus:posts', reloadData);
})();
