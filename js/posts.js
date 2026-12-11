(() => {
  'use strict';
  const db = CampusData;
  const { card, el, stamp, author, detail, change, errorText } = CampusPosts;
  const $ = (selector) => document.querySelector(selector);
  const page = document.body.dataset.page;
  const me = () => db.currentUser();
  const identity = () => {
    const node = $('#identity');
    if (node) node.textContent = me()?.nickname || '游客浏览';
  };
  function empty(message) {
    return el('p', 'card editor', message);
  }

  function timeline() {
    let mode = 'all',
      topic = '';
    const buttons = [...document.querySelectorAll('[data-mode]')];
    $('#today').textContent = new Date().toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    });
    function render() {
      const visible = db.visiblePosts();
      const counts = new Map();
      for (const post of visible) {
        if (post.topic)
          counts.set(post.topic, 1 + (counts.get(post.topic) || 0));
      }
      $('#topics').replaceChildren();
      for (const [name, total] of [...counts]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)) {
        const button = el('button', 'topic-row');
        button.append(
          el('span', 'hash', '#'),
          el('strong', '', name),
          el('small', '', total + ' 条'),
        );
        button.onclick = () => {
          topic = name;
          mode = 'all';
          render();
        };
        $('#topics').append(button);
      }
      $('#active-topic').replaceChildren();
      if (topic) {
        const clear = el('button', 'topic-clear', '# ' + topic + ' ×');
        clear.ariaLabel = '清除话题筛选';
        clear.onclick = () => {
          topic = '';
          render();
        };
        $('#active-topic').append(clear);
      }
      const posts = visible.filter(
        (p) =>
          (!topic || p.topic === topic) &&
          (mode !== 'photo' || p.images.length) &&
          (mode !== 'mine' || p.authorId === me()?.id),
      );
      $('#stream').replaceChildren(...posts.map((p) => card(p)));
      if (!posts.length)
        $('#stream').append(
          empty(
            mode === 'mine' && !me()
              ? '登录后可查看自己的动态。'
              : '这里还没有动态。',
          ),
        );
      buttons.forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.mode === mode)),
      );
    }
    buttons.forEach(
      (b) =>
        (b.onclick = () => {
          mode = b.dataset.mode;
          topic = '';
          render();
        }),
    );
    return render;
  }

  function detailPage() {
    const id = new URLSearchParams(location.search).get('id');
    const note = $('#reply-note');
    function render() {
      const post = db.visiblePosts().find((p) => p.id === id);
      $('#comments').hidden = !post;
      $('#article').replaceChildren(
        post ? card(post, true) : empty('这条动态已删除，或当前身份无权查看。'),
      );
      if (!post) return;
      const replies = db
        .read('comments')
        .filter((c) => c.postId === id)
        .sort((a, b) => Date.parse(a.createTime) - Date.parse(b.createTime));
      $('#reply-count').textContent = replies.length;
      $('#replies').replaceChildren(
        ...replies.map((c) => {
          const row = el('div', 'reply');
          row.append(
            el('strong', '', author(c.userId).nickname),
            stamp(c.createTime),
            el('p', '', c.text),
          );
          return row;
        }),
      );
      if (!replies.length)
        $('#replies').append(el('p', 'reply muted', '还没有评论。'));
      $('#reply-form button').disabled = $('#reply').disabled = !me();
      note.textContent = me() ? '' : '游客可浏览公开评论，登录后可发表评论。';
    }
    $('#reply-form').onsubmit = (event) => {
      event.preventDefault();
      const text = $('#reply').value.trim();
      if (!text) {
        note.textContent = '请输入评论内容。';
        return;
      }
      if (text.length > 500) {
        note.textContent = '评论最多 500 字。';
        return;
      }
      try {
        change(id, ({ me }) => {
          const replies = db.read('comments');
          replies.push({
            id: crypto.randomUUID(),
            postId: id,
            userId: me.id,
            text,
            createTime: new Date().toISOString(),
          });
          db.save('comments', replies);
        });
        $('#reply').value = '';
        render();
      } catch (e) {
        note.textContent = errorText(e);
      }
    };
    return render;
  }

  async function thumbnail(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      throw Error('请选择 JPG、PNG 或 WebP 图片。');
    if (file.size > 12 * 1024 * 1024) throw Error('请选择 12 MB 以内的图片。');
    const bitmap = await createImageBitmap(file);
    const ratio = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', 0.75);
  }
  function compose() {
    const content = $('#content'),
      photo = $('#photo'),
      link = $('#link'),
      note = $('#form-note');
    let upload = '',
      loading = false,
      revision = 0;
    function controls() {
      $('#publish').disabled = !me() || loading;
      if (!me()) note.textContent = '请先登录，再发布动态。';
    }
    function preview(src) {
      const box = $('#image-preview');
      box.replaceChildren();
      if (src) {
        const img = el('img');
        img.src = src;
        img.alt = '待发布配图预览';
        img.onerror = () =>
          img.replaceWith(el('p', 'muted', '无法预览图片，请检查链接。'));
        box.append(img);
      }
    }
    function urlValue() {
      if (!link.value.trim()) return '';
      const url = new URL(link.value.trim());
      if (!['https:', 'http:'].includes(url.protocol))
        throw Error('请输入 http 或 https 图片链接。');
      return url.href;
    }
    content.oninput = () => {
      $('#counter').textContent = content.value.length + ' / 2000';
    };
    photo.onchange = async () => {
      const turn = ++revision;
      upload = '';
      link.value = '';
      preview('');
      note.textContent = '';
      const file = photo.files[0];
      loading = !!file;
      controls();
      if (!file) return;
      try {
        const src = await thumbnail(file);
        if (turn === revision) {
          upload = src;
          preview(src);
        }
      } catch (e) {
        if (turn === revision) {
          photo.value = '';
          note.textContent =
            e.name === 'InvalidStateError'
              ? '这张图片无法解码，请重新选择。'
              : errorText(e);
        }
      } finally {
        if (turn === revision) {
          loading = false;
          controls();
        }
      }
    };
    link.oninput = () => {
      revision++;
      upload = '';
      photo.value = '';
      loading = false;
      controls();
      preview('');
    };
    link.onchange = () => {
      try {
        preview(urlValue());
      } catch {
        note.textContent = '请检查图片链接。';
      }
    };
    $('#compose').onsubmit = (event) => {
      event.preventDefault();
      try {
        const user = me(),
          text = content.value.trim();
        if (!user || loading) {
          controls();
          return;
        }
        if (!text) throw Error('请输入动态正文。');
        if (text.length > 2000) throw Error('动态最多 2000 字。');
        const image = upload || urlValue();
        const post = {
          id: crypto.randomUUID(),
          authorId: user.id,
          text,
          images: image ? [image] : [],
          topic: $('#topic').value.trim().replace(/^#+/, '').trim(),
          visibility: $('#visibility').value,
          createTime: new Date().toISOString(),
          likes: [],
        };
        db.save('posts', [post, ...db.read('posts')]);
        location.assign('post-detail.html?id=' + encodeURIComponent(post.id));
      } catch (e) {
        note.textContent = errorText(e);
      }
    };
    return controls;
  }
  const render =
    page === 'feed'
      ? timeline()
      : page === 'compose'
        ? compose()
        : page === 'detail'
          ? detailPage()
          : function () {};
  function refresh() {
    identity();
    render();
  }
  refresh();
  window.addEventListener('storage', refresh);
  window.addEventListener('campus:posts', refresh);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refresh();
  });
})();
