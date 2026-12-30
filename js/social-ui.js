/* D 的页面与可挂载 feed。首页只需调用 CampusSocialUI.mountFeed(root)。 */
window.CampusSocialUI = (() => {
  'use strict';
  const db = window.CampusData;
  const social = window.CampusSocial;
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function link(text, href, className = '') {
    const node = el('a', className, text);
    node.href = href;
    return node;
  }
  function button(text, className, action, key) {
    const node = el('button', className, text);
    node.type = 'button';
    node.onclick = action;
    if (key) node.dataset.focus = key;
    return node;
  }
  function errorText(error) {
    return error.name === 'QuotaExceededError'
      ? 'Browser storage is full. Free up space and try again.'
      : error.message || 'Campus data is unavailable. Please try again.';
  }
  function empty(title, text, action) {
    const box = el('div', 'd-empty card');
    const mark = el('span', 'd-empty-mark');
    mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = '<svg viewBox="0 0 24 24" focusable="false"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/></svg>';
    box.append(mark, el('h3', '', title), el('p', '', text));
    if (action) box.append(action);
    return box;
  }
  function avatar(person, large = false) {
    const initial = Array.from(person.nickname || '?')[0];
    const portrait = el('span', 'avatar d-avatar' + (large ? ' d-avatar-large' : ''), initial);
    portrait.setAttribute('role', 'img');
    portrait.setAttribute('aria-label', 'Avatar of ' + person.nickname);
    const value = person.avatar;
    if (typeof value !== 'string' || value === 'assets/avatar-default.svg' ||
        !/^(https?:\/\/|assets\/[\w./-]+$|data:image\/(png|jpeg|webp|gif);base64,)/i.test(value)) return portrait;
    const image = el('img');
    image.alt = '';
    image.loading = 'lazy';
    image.src = value;
    image.onerror = () => { portrait.textContent = initial; };
    portrait.replaceChildren(image);
    return portrait;
  }
  function followButton(person, { notify, refresh }, keyPrefix = '') {
    const me = db.currentUser();
    if (me?.id === person.id) return link('Edit profile', 'profile.html', 'btn btn--secondary btn--sm');
    const followed = social.isFollowing(person.id);
    let busy = false;
    const control = button(followed ? 'Unfollow' : '+ Follow',
      'btn btn--sm ' + (followed ? 'btn--secondary' : 'btn--primary'), async () => {
        if (busy) return;
        if ((db.currentUser()?.id || null) !== (me?.id || null)) {
          window.dispatchEvent(new Event('campus:session'));
          notify('Your account changed. Check the account and try again.', !db.currentUser());
          return;
        }
        busy = true;
        control.setAttribute('aria-busy', 'true');
        try {
          // 提交按钮显示的意图；另一页已完成时保持幂等，不能反向切换。
          await social.setFollowing(person.id, !followed);
          if (control.isConnected) refresh();
          notify(social.isFollowing(person.id) ? 'Following ' + person.nickname : 'Unfollowed ' + person.nickname);
        } catch (error) {
          notify(errorText(error), !db.currentUser());
        } finally {
          busy = false;
          control.removeAttribute('aria-busy');
        }
      }, keyPrefix + 'follow:' + person.id);
    control.setAttribute('aria-pressed', String(followed));
    control.setAttribute('aria-label', (followed ? 'Unfollow ' : 'Follow ') + person.nickname);
    return control;
  }
  function personRow(person, actions, keyPrefix = '') {
    const row = el('article', 'd-person');
    const identity = link('', social.profileURL(person.id), 'd-person-identity');
    identity.dataset.focus = keyPrefix + 'person:' + person.id;
    const copy = el('div', 'd-person-copy');
    copy.append(el('strong', '', person.nickname), el('p', '', person.bio || 'No bio yet.'));
    identity.append(avatar(person), copy);
    row.append(identity, followButton(person, actions, keyPrefix));
    return row;
  }
  function localImage(src) {
    return /^https:\/\/www\.szu\.edu\.cn\/images\/my\/240626campusview(?:9|6|12)\.jpg$/.test(src)
      ? 'assets/szu-campus.png' : src;
  }
  // The shared like handler replaces the article. Restore only the view decorations.
  function decorate(wrapper) {
    const actions = wrapper.querySelector('.post-actions');
    if (actions) actions.classList.add('row');
    const name = wrapper.querySelector('.author-meta strong');
    if (name && !name.closest('a')) {
      const author = link('', social.profileURL(wrapper.dataset.authorId), 'd-author-link');
      name.replaceWith(author);
      author.append(name);
    }
    for (const image of wrapper.querySelectorAll('.post-gallery img')) {
      const src = image.getAttribute('src');
      const local = localImage(src);
      if (src !== local) image.src = local;
    }
  }
  function watchCards(root) {
    const observer = new MutationObserver(changes => {
      for (const {target} of changes) {
        if (target.matches?.('.d-post')) decorate(target);
      }
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }
  function postCard(post, full = false) {
    const wrapper = el('div', 'd-post');
    wrapper.style.overflowWrap = 'anywhere';
    wrapper.dataset.postId = post.id;
    wrapper.dataset.authorId = post.authorId;
    const actor = db.currentUser()?.id;
    const displayed = { ...post, images: post.images.map(localImage) };
    wrapper.append(window.CampusPosts.card(displayed, full));
    decorate(wrapper);
    wrapper.addEventListener('click', event => {
      if (!event.target.closest('button.action')) return;
      if (db.currentUser()?.id !== actor || !social.user(post.authorId)) {
        event.stopPropagation();
        window.dispatchEvent(new Event('campus:session'));
        return;
      }
      const like = event.target.closest('.like');
      if (like && actor) {
        const current = social.profilePosts(post.authorId).find(item => item.id === post.id);
        const pressed = like.getAttribute('aria-pressed') === 'true';
        if (!current || current.likes.includes(actor) !== pressed) {
          event.stopPropagation();
          window.dispatchEvent(new Event('campus:posts'));
        }
      }
    }, true);
    return wrapper;
  }
  function subscribe(render) {
    const names = ['campus:follows', 'campus:posts', 'campus:comments', 'campus:users', 'campus:session'];
    const storage = event => {
      if (!event.key || Object.values(db.keys).includes(event.key)) render();
    };
    const pageshow = event => { if (event.persisted) render(); };
    names.forEach(name => window.addEventListener(name, render));
    window.addEventListener('storage', storage);
    window.addEventListener('pageshow', pageshow);
    return () => {
      names.forEach(name => window.removeEventListener(name, render));
      window.removeEventListener('storage', storage);
      window.removeEventListener('pageshow', pageshow);
    };
  }
  function preserveFocus(root, action) {
    const active = root.contains(document.activeElement) ? document.activeElement : null;
    const key = active?.dataset.focus;
    const post = active?.closest('[data-post-id]');
    const index = post ? [...post.querySelectorAll('a,button')].indexOf(active) : -1;
    const href = active?.tagName === 'A' ? active.getAttribute('href') : null;
    action();
    if (!active || active.isConnected) return;
    let replacement;
    if (key) replacement = [...root.querySelectorAll('[data-focus]')].find(node => node.dataset.focus === key);
    else if (post && index >= 0) {
      const nextPost = [...root.querySelectorAll('[data-post-id]')].find(node => node.dataset.postId === post.dataset.postId);
      replacement = nextPost?.querySelectorAll('a,button')[index];
    } else if (href) replacement = [...root.querySelectorAll('a')].find(node => node.getAttribute('href') === href);
    replacement?.focus({ preventScroll: true });
  }
  function notifyInto(node, text, login = false) {
    node.replaceChildren(document.createTextNode(text));
    if (login) node.append(document.createTextNode(' '), link('Sign in →', 'login.html'));
  }

  function mountFeed(root, options = {}) {
    if (!root || root.nodeType !== 1) throw Error('A feed container is required.');
    // 重复挂载同一容器时先释放旧监听。
    feeds.get(root)?.destroy();
    let mode = options.initialMode === 'following' ? 'following' : 'all';
    let destroyed = false;
    root.classList.add('d-social');
    const controls = el('div', 'd-tabs');
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', 'Feed filters');
    const stream = el('div', 'd-stream');
    const status = el('p', 'd-feed-status');
    status.setAttribute('role', 'status');
    const tabs = [['all', 'All posts'], ['following', 'Following']].map(([value, text]) => {
      const tab = button(text, 'd-tab', () => { mode = value; render(); });
      controls.append(tab);
      return { value, tab };
    });
    root.replaceChildren(controls, status, stream);
    const stopWatchingCards = watchCards(root);
    function render() {
      if (destroyed) return;
      preserveFocus(root, () => {
        try {
          const posts = social.feed(mode);
          tabs.forEach(({ value, tab }) => tab.setAttribute('aria-pressed', String(value === mode)));
          status.textContent = (mode === 'following' ? 'Following' : 'All posts') + ' · ' + posts.length + (posts.length === 1 ? ' post' : ' posts');
          stream.replaceChildren(...posts.map(post => postCard(post)));
          if (!posts.length) {
            const guest = mode === 'following' && !db.currentUser();
            stream.append(empty(guest ? 'Sign in to see your feed' : mode === 'following' ? 'No posts to show yet' : 'No posts yet',
              guest ? 'Follow classmates to see their posts here.' : mode === 'following' ? 'Posts from classmates you follow will appear here.' : 'Check back later for campus updates.',
              link(guest ? 'Sign in' : 'Find classmates', guest ? 'login.html' : 'user.html?view=people', 'btn btn--primary')));
          }
        } catch (error) {
          stream.replaceChildren(empty('Feed unavailable', errorText(error)));
          status.textContent = 'Could not load posts';
        }
      });
    }
    const unsubscribe = subscribe(render);
    const api = { render, destroy() {
      destroyed = true;
      unsubscribe();
      stopWatchingCards();
      if (feeds.get(root) === api) feeds.delete(root);
    } };
    feeds.set(root, api);
    render();
    return api;
  }
  const feeds = new WeakMap();

  function mountProfile(root) {
    const params = new URLSearchParams(location.search);
    const requested = params.get('id');
    let view = ['followers','following','people'].includes(params.get('view')) ? params.get('view') : 'posts';
    function selectView(next) {
      view = next;
      const url = new URL(location.href);
      if (view === 'posts') url.searchParams.delete('view');
      else url.searchParams.set('view', view);
      history.replaceState(history.state, '', url);
      render();
    }
    const notice = document.getElementById('social-notice');
    const notify = (text, login) => notifyInto(notice, text, login);
    const actions = { notify, refresh: render };
    const stopWatchingCards = watchCards(root);
    function render() {
      preserveFocus(root, () => {
        try {
          const me = db.currentUser();
          const person = requested !== null ? social.user(requested) : me;
          root.replaceChildren();
          if (!person && requested !== null) {
            document.title = 'Profile unavailable · Campus Circle';
            root.append(empty('Profile unavailable', 'This account is missing or inactive.',
              link('Find classmates', 'user.html?view=people', 'btn btn--primary')));
            return;
          }
          if (!person || (!requested && view === 'people')) {
            document.title = 'Classmates · Campus Circle';
            const heading = el('div', 'd-directory-heading');
            heading.append(el('span', 'd-eyebrow', 'CAMPUS CONNECTIONS'), el('h1', '', 'Meet your classmates'),
              el('p', '', 'Open a profile to see posts, or follow someone to add their updates to your feed.'));
            root.append(heading);
            const directory = el('section', 'card d-directory');
            directory.setAttribute('aria-label', 'Classmate directory');
            directory.append(...social.people().map(person => personRow(person, actions, 'directory:')));
            if (!directory.childElementCount) directory.append(empty('No classmates yet', 'Check back later.'));
            root.append(directory);
            return;
          }
          document.title = person.nickname + ' · Campus Circle';
          const mine = me?.id === person.id;
          const posts = social.profilePosts(person.id);
          const counts = social.counts(person.id);
          const layout = el('div', 'd-layout');
          const profile = el('aside', 'card d-profile');
          profile.setAttribute('aria-label', 'Student profile');
          profile.append(el('div', 'd-cover'));
          const info = el('div', 'd-profile-body');
          info.append(avatar(person, true), el('span', 'd-eyebrow', 'STUDENT PROFILE'), el('h1', '', person.nickname),
            el('p', 'd-bio', person.bio || 'No bio yet.'));
          const tags = el('div', 'd-tags');
          (Array.isArray(person.tags) ? person.tags : []).filter(tag => typeof tag === 'string' && tag.trim()).forEach(tag => tags.append(el('span', 'tag', '# ' + tag)));
          info.append(tags);
          const stats = el('div', 'd-stats');
          for (const [value, total, label] of [['posts', posts.length, 'Posts'], ['following', counts.following, 'Following'], ['followers', counts.followers, 'Followers']]) {
            const control = button('', 'd-stat', () => selectView(value), 'stat:' + value);
            control.append(el('strong', '', total), el('span', '', label));
            control.setAttribute('aria-label', label + ' ' + total);
            control.setAttribute('aria-pressed', String(view === value));
            stats.append(control);
          }
          info.append(stats);
          const action = el('div', 'd-profile-action');
          action.append(followButton(person, actions, 'profile:'));
          if (mine) action.append(link('Classmates →', 'user.html?view=people', 'd-secondary-link'));
          else if (!me) action.append(el('small', '', 'Sign in to follow this student.'));
          if (me && !mine && social.following(person.id).some(other => other.id === me.id))
            action.append(el('small', '', social.isFollowing(person.id) ? 'You follow each other' : 'Follows you'));
          info.append(action);
          profile.append(info);
          const content = el('section', 'd-content');
          const header = el('div', 'd-content-header');
          const title = { followers: 'Followers', following: 'Following', people: 'Classmates',
            posts: mine ? 'My posts' : 'Posts' }[view];
          header.append(el('h2', '', title));
          if (view !== 'posts') header.append(button('Back to posts', 'btn btn--ghost btn--sm', () => selectView('posts'), 'back-posts'));
          else header.append(el('span', 'd-count-note', posts.length + (posts.length === 1 ? ' visible post' : ' visible posts')));
          content.append(header);
          if (view === 'posts') {
            const stream = el('div', 'd-stream');
            stream.append(...posts.map(post => postCard(post)));
            if (!posts.length) stream.append(empty('No visible posts', mine ? 'Share a moment from campus life.' : 'New posts you can see will appear here.'));
            content.append(stream);
          } else {
            const people = view === 'followers' ? social.followers(person.id) : view === 'following' ? social.following(person.id) : social.people();
            const list = el('div', 'card d-directory');
            list.append(...people.map(person => personRow(person, actions, 'list:')));
            if (!people.length) list.append(empty('No connections yet', view === 'following' ? 'This list will show people this student follows.' : 'New followers will appear here.',
              link('Find classmates', 'user.html?view=people', 'btn btn--primary')));
            content.append(list);
          }
          layout.append(profile, content);
          root.append(layout);
        } catch (error) {
          root.replaceChildren(empty('Profile unavailable', errorText(error)));
        }
      });
    }
    const unsubscribe = subscribe(render);
    render();
    return { render, destroy() { unsubscribe(); stopWatchingCards(); } };
  }
  const profile = document.querySelector('[data-social-page]');
  if (profile) mountProfile(profile);
  return { mountFeed, mountProfile, postCard, watchCards };
})();
