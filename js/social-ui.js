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
      ? '本地存储空间不足，关注未保存，请腾出空间后重试。'
      : error.message || '暂时无法读取校园数据，请稍后重试。';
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
    const initial = Array.from(person.nickname || '同学')[0];
    const portrait = el('span', 'avatar d-avatar' + (large ? ' d-avatar-large' : ''), initial);
    portrait.setAttribute('role', 'img');
    portrait.setAttribute('aria-label', person.nickname + '的头像');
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
  function followButton(person, notify, keyPrefix = '') {
    const me = db.currentUser();
    if (me?.id === person.id) return link('编辑资料', 'profile.html', 'btn btn--secondary btn--sm');
    const followed = social.isFollowing(person.id);
    const mutual = followed && social.following(person.id).some(other => other.id === me?.id);
    let busy = false;
    const control = button(mutual ? '互相关注' : followed ? '已关注' : '＋ 关注',
      'btn btn--sm ' + (followed ? 'btn--secondary' : 'btn--primary'), async () => {
        if (busy) return;
        if ((db.currentUser()?.id || null) !== (me?.id || null)) {
          window.dispatchEvent(new Event('campus:session'));
          notify('登录身份已变化，请确认账号后重新操作。', !db.currentUser());
          return;
        }
        busy = true;
        control.setAttribute('aria-busy', 'true');
        try {
          // 提交按钮显示的意图；另一页已完成时保持幂等，不能反向切换。
          await social.setFollowing(person.id, !followed);
          notify(social.isFollowing(person.id) ? '已关注 ' + person.nickname : '已取消关注 ' + person.nickname);
        } catch (error) {
          notify(errorText(error), !db.currentUser());
        } finally {
          busy = false;
          control.removeAttribute('aria-busy');
        }
      }, keyPrefix + 'follow:' + person.id);
    control.setAttribute('aria-pressed', String(followed));
    control.setAttribute('aria-label', (followed ? '取消关注 ' : '关注 ') + person.nickname);
    return control;
  }
  function personRow(person, notify, keyPrefix = '') {
    const row = el('article', 'd-person');
    const identity = link('', social.profileURL(person.id), 'd-person-identity');
    identity.dataset.focus = keyPrefix + 'person:' + person.id;
    const copy = el('div', 'd-person-copy');
    copy.append(el('strong', '', person.nickname), el('p', '', person.bio || '这位同学还没有填写简介。'));
    identity.append(avatar(person), copy);
    row.append(identity, followButton(person, notify, keyPrefix));
    return row;
  }
  function localImage(src) {
    return /^https:\/\/www\.szu\.edu\.cn\/images\/my\/240626campusview(?:9|6|12)\.jpg$/.test(src)
      ? 'assets/szu-campus.png' : src;
  }
  function watchImages(root) {
    // C 点赞时会创建新卡片。仅适配 D 容器中新加入的配图，不改 C 或持久化数据。
    const observer = new MutationObserver(changes => {
      for (const change of changes) for (const node of change.addedNodes) {
        if (node.nodeType !== 1) continue;
        const images = node.matches('.post-gallery img') ? [node] : node.querySelectorAll('.post-gallery img');
        for (const image of images) {
          const src = image.getAttribute('src');
          const local = localImage(src);
          if (src !== local) image.src = local;
        }
      }
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }
  function postCard(post) {
    const wrapper = el('div', 'd-post');
    wrapper.dataset.postId = post.id;
    const person = social.user(post.authorId);
    // 与 B 的主页一致，已知校园种子图使用仓库内配图，保留用户其他图片。
    const displayed = { ...post, images: post.images.map(localImage) };
    wrapper.append(window.CampusPosts.card(displayed));
    // 链接置于 C 卡片之外，C 点赞替换卡片后仍能访问作者主页。
    wrapper.append(link('查看 ' + person.nickname + ' 的主页 →', social.profileURL(person.id), 'd-author-link'));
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
    if (login) node.append(document.createTextNode(' '), link('前往登录 →', 'login.html'));
  }

  function mountFeed(root, options = {}) {
    if (!root || root.nodeType !== 1) throw Error('请传入信息流容器元素。');
    // 重复挂载同一容器时先释放旧监听。
    feeds.get(root)?.destroy();
    let mode = options.initialMode === 'following' ? 'following' : 'all';
    let destroyed = false;
    root.classList.add('d-social');
    const controls = el('div', 'd-tabs');
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', '动态视图');
    const stream = el('div', 'd-stream');
    const status = el('p', 'd-feed-status');
    status.setAttribute('role', 'status');
    const tabs = [['all', '全站动态'], ['following', '关注动态']].map(([value, text]) => {
      const tab = button(text, 'd-tab', () => { mode = value; render(); });
      controls.append(tab);
      return { value, tab };
    });
    root.replaceChildren(controls, status, stream);
    const stopWatchingImages = watchImages(root);
    function render() {
      if (destroyed) return;
      preserveFocus(root, () => {
        try {
          const posts = social.feed(mode);
          tabs.forEach(({ value, tab }) => tab.setAttribute('aria-pressed', String(value === mode)));
          status.textContent = (mode === 'following' ? '关注动态' : '全站动态') + ' · ' + posts.length + ' 条';
          stream.replaceChildren(...posts.map(postCard));
          if (!posts.length) {
            const guest = mode === 'following' && !db.currentUser();
            stream.append(empty(guest ? '登录，看看关注的人在分享什么' : mode === 'following' ? '关注之后，故事就在这里相遇' : '还没有动态',
              guest ? '登录后即可关注同学，建立自己的校园动态流。' : mode === 'following' ? '先去认识几位同学，关注后他们的可见动态会出现在这里。' : '稍后回来看看新的校园日常。',
              link(guest ? '前往登录' : '认识校园同学', guest ? 'login.html' : 'user.html?view=people', 'btn btn--primary')));
          }
        } catch (error) {
          stream.replaceChildren(empty('暂时无法展示动态', errorText(error)));
          status.textContent = '加载失败';
        }
      });
    }
    const unsubscribe = subscribe(render);
    const api = { render, destroy() {
      destroyed = true;
      unsubscribe();
      stopWatchingImages();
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
    const notice = document.getElementById('social-notice');
    const notify = (text, login) => notifyInto(notice, text, login);
    const stopWatchingImages = watchImages(root);
    function render() {
      preserveFocus(root, () => {
        try {
          const me = db.currentUser();
          const person = requested !== null ? social.user(requested) : me;
          root.replaceChildren();
          if (!person && requested !== null) {
            document.title = '用户不可访问 · 校园圈';
            root.append(empty('这位同学暂时不可访问', '用户不存在或账号已停用，请从同学名录重新选择。',
              link('查看校园同学', 'user.html?view=people', 'btn btn--primary')));
            return;
          }
          if (!person || (!requested && view === 'people')) {
            document.title = '校园同学 · 校园圈';
            const heading = el('div', 'd-directory-heading');
            heading.append(el('span', 'd-eyebrow', 'CAMPUS CONNECTIONS'), el('h1', '', '从一句你好，开始认识。'),
              el('p', '', '同一座校园，不同的小日常。在这里，遇见一起学习、运动和记录生活的同学。'));
            root.append(heading);
            const directory = el('section', 'card d-directory');
            directory.setAttribute('aria-label', '校园同学名录');
            directory.append(...social.people().map(person => personRow(person, notify, 'directory:')));
            if (!directory.childElementCount) directory.append(empty('还没有同学', '稍后再回来看看。'));
            root.append(directory);
            return;
          }
          document.title = person.nickname + '的主页 · 校园圈';
          const mine = me?.id === person.id;
          const posts = social.profilePosts(person.id);
          const counts = social.counts(person.id);
          const layout = el('div', 'd-layout');
          const profile = el('aside', 'card d-profile');
          profile.setAttribute('aria-label', '同学资料');
          profile.append(el('div', 'd-cover'));
          const info = el('div', 'd-profile-body');
          info.append(avatar(person, true), el('span', 'd-eyebrow', '校园圈 · 同学档案'), el('h1', '', person.nickname),
            el('p', 'd-bio', person.bio || '这位同学还没有填写简介。'));
          const tags = el('div', 'd-tags');
          (person.tags || []).forEach(tag => tags.append(el('span', 'tag', '# ' + tag)));
          info.append(tags);
          const stats = el('div', 'd-stats');
          for (const [value, total, label] of [['posts', posts.length, '动态'], ['following', counts.following, '关注'], ['followers', counts.followers, '粉丝']]) {
            const control = button('', 'd-stat', () => { view = value; render(); }, 'stat:' + value);
            control.append(el('strong', '', total), el('span', '', label));
            control.setAttribute('aria-label', label + ' ' + total);
            control.setAttribute('aria-pressed', String(view === value));
            stats.append(control);
          }
          info.append(stats);
          const action = el('div', 'd-profile-action');
          action.append(followButton(person, notify, 'profile:'));
          if (mine) action.append(link('校园同学 →', 'user.html?view=people', 'd-secondary-link'));
          else if (!me) action.append(el('small', '', '游客可浏览，登录后即可关注。'));
          info.append(action, el('p', 'd-profile-foot', '在荔园，分享生活，也认识彼此。'));
          profile.append(info);
          const content = el('section', 'd-content');
          const header = el('div', 'd-content-header');
          const title = view === 'followers' ? (mine ? '我的粉丝' : 'TA 的粉丝') : view === 'following' ? (mine ? '我的关注' : 'TA 的关注') : view === 'people' ? '校园同学' : mine ? '我的动态' : 'TA 的动态';
          header.append(el('h2', '', title));
          if (view !== 'posts') header.append(button('返回动态', 'btn btn--ghost btn--sm', () => { view = 'posts'; render(); }, 'back-posts'));
          else header.append(el('span', 'd-count-note', posts.length + ' 条可见动态'));
          content.append(header);
          if (view === 'posts') {
            const stream = el('div', 'd-stream');
            stream.append(...posts.map(postCard));
            if (!posts.length) stream.append(empty('这里还没有可见动态', mine ? '分享一件校园小事，让同学认识你。' : '先关注这位同学，等待下一次分享。'));
            content.append(stream);
          } else {
            const people = view === 'followers' ? social.followers(person.id) : view === 'following' ? social.following(person.id) : social.people();
            const list = el('div', 'card d-directory');
            list.append(...people.map(person => personRow(person, notify, 'list:')));
            if (!people.length) list.append(empty('这里还没有同学', view === 'following' ? '关注同学后，关注列表会出现在这里。' : '新的相遇，正在路上。',
              link('认识校园同学', 'user.html?view=people', 'btn btn--primary')));
            content.append(list);
          }
          layout.append(profile, content);
          root.append(layout);
        } catch (error) {
          root.replaceChildren(empty('暂时无法展示主页', errorText(error)));
        }
      });
    }
    const unsubscribe = subscribe(render);
    render();
    return { render, destroy() { unsubscribe(); stopWatchingImages(); } };
  }
  const profile = document.querySelector('[data-social-page]');
  if (profile) mountProfile(profile);
  return { mountFeed, mountProfile };
})();
