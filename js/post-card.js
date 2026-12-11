/* A / D 接入：依次加载 theme.css、posts.css、data.js、post-card.js。
 * CampusData.visiblePosts().forEach(post => list.append(CampusPosts.card(post)))。
 * 他人主页可按 authorId 过滤。删除后触发 campus:posts，用于刷新列表或统计。
 */
window.CampusPosts = (() => {
  const db = CampusData;
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function safeImage(value) {
    return (
      typeof value === 'string' &&
      /^(https?:\/\/|assets\/[\w./-]+$|data:image\/(png|jpeg|webp|gif);base64,)/i.test(
        value,
      )
    );
  }
  function author(id) {
    return (
      db.read('users').find((user) => user.id === id) || {
        nickname: '校园用户',
      }
    );
  }
  function avatar(user) {
    const span = el(
      'span',
      'post-avatar',
      Array.from(user.nickname || '我')[0],
    );
    if (safeImage(user.avatar) && user.avatar !== 'assets/avatar-default.svg') {
      const img = el('img');
      img.src = user.avatar;
      img.alt = '';
      span.replaceChildren(img);
    }
    return span;
  }
  function stamp(value) {
    const time = el(
      'time',
      'muted',
      new Date(value).toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    );
    time.dateTime = value;
    return time;
  }
  const detail = (id) => 'post-detail.html?id=' + encodeURIComponent(id);
  const scope = { public: '公开', friends: '好友可见', private: '仅自己' };
  function change(id, operation) {
    const me = db.currentUser();
    if (!me) throw Error('请先登录后再互动。');
    const posts = db.read('posts');
    const post = posts.find((p) => p.id === id);
    if (!post || !db.visiblePosts().some((p) => p.id === id))
      throw Error('这条动态已无法访问。');
    operation({ me, post, posts });
  }
  function errorText(error) {
    return error.name === 'QuotaExceededError'
      ? '本地存储空间不足，请缩小图片后重试。'
      : error.message;
  }
  function card(post, full = false) {
    post = {
      id: post && post.id,
      authorId: post && post.authorId,
      text: post && typeof post.text === 'string' ? post.text : '',
      images: post && Array.isArray(post.images) ? post.images : [],
      likes: post && Array.isArray(post.likes) ? post.likes : [],
      topic: (post && post.topic) || '',
      visibility: (post && post.visibility) || 'public',
      createTime: post && post.createTime,
    };
    const box = el('article', 'card card--post stream-card');
    const by = author(post.authorId);
    const header = el('header', 'byline');
    const meta = el('div', 'author-meta');
    meta.append(el('strong', '', by.nickname), stamp(post.createTime));
    header.append(
      avatar(by),
      meta,
      el('span', 'scope', scope[post.visibility]),
    );
    const body = el('div', 'post-copy');
    const [first, ...rest] = post.text.split('\n');
    if (rest.length && first.length < 45)
      body.append(el('h2', '', first), el('p', '', rest.join('\n')));
    else body.append(el('p', '', post.text));
    if (post.topic) body.append(el('span', 'topic-tag', '# ' + post.topic));
    box.append(header, body);
    const gallery = el('div', 'post-gallery');
    for (const src of post.images.filter(safeImage)) {
      const img = el('img');
      img.src = src;
      img.alt = by.nickname + '分享的动态配图';
      if (full) {
        gallery.append(img);
      } else {
        const link = el('a');
        link.href = detail(post.id);
        link.append(img);
        gallery.append(link);
      }
      img.addEventListener('error', () =>
        img.replaceWith(el('p', 'muted', '图片暂时无法加载')),
      );
    }
    if (gallery.childElementCount) box.append(gallery);
    const actions = el('div', 'post-actions');
    const me = db.currentUser();
    const liked = post.likes.includes(me?.id);
    const like = el(
      'button',
      'action like',
      (liked ? '♥ ' : '♡ ') + '点赞 ' + post.likes.length,
    );
    like.type = 'button';
    like.setAttribute('aria-pressed', String(liked));
    const notice = el('p', 'notice');
    notice.setAttribute('role', 'status');
    like.onclick = () => {
      try {
        change(post.id, ({ me, post, posts }) => {
          post.likes = post.likes.includes(me.id)
            ? post.likes.filter((id) => id !== me.id)
            : [...post.likes, me.id];
          db.save('posts', posts);
          const fresh = card(post, full);
          box.replaceWith(fresh);
          fresh.querySelector('.like').focus();
        });
      } catch (e) {
        notice.textContent = errorText(e);
      }
    };
    const count = db
      .read('comments')
      .filter((c) => c.postId === post.id).length;
    const replies = el('a', 'action', '评论 ' + count);
    replies.href = (full ? '' : detail(post.id)) + '#comments';
    actions.append(like, replies);
    if (me?.id === post.authorId) {
      const remove = el('button', 'action', '删除');
      remove.type = 'button';
      remove.onclick = () => {
        if (!confirm('删除这条动态及其全部评论？')) return;
        try {
          change(post.id, ({ me, post, posts }) => {
            if (me.id !== post.authorId) throw Error('只能删除自己的动态。');
            db.save(
              'posts',
              posts.filter((p) => p.id !== post.id),
            );
            db.save(
              'comments',
              db.read('comments').filter((c) => c.postId !== post.id),
            );
          });
          box.remove();
          window.dispatchEvent(new Event('campus:posts'));
        } catch (e) {
          notice.textContent = errorText(e);
        }
      };
      actions.append(remove);
    }
    if (!full) {
      const open = el('a', 'detail-link', '查看全文 →');
      open.href = detail(post.id);
      actions.append(open);
    }
    box.append(actions, notice);
    return box;
  }
  return { card, el, avatar, author, stamp, detail, change, errorText };
})();
