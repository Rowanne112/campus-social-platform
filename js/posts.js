(async () => {
  'use strict';
  const db = CampusData;
  const { el, stamp, author, detail, change, errorText } = CampusPosts;
  const $ = (selector) => document.querySelector(selector);
  const page = document.body.dataset.page;
  const me = () => db.currentUser();
  // Home, Post Feed and detail share the profile's visibility and card adapter.
  if (page === 'feed' || page === 'detail') {
    const root = page === 'feed' ? $('#stream') : $('#article');
    try {
      if (!window.CampusSocial) await import('./social.js');
      if (!window.CampusSocialUI) await import('./social-ui.js');
    } catch {
      root.replaceChildren(empty('Could not load posts. Open the site over HTTP and reload.'));
      return;
    }
    CampusSocialUI.watchCards(root);
  }
  const identity = () => {
    const node = $('#identity');
    if (node) node.textContent = me()?.nickname || 'Browsing as a guest';
  };
  function empty(message) {
    return el('p', 'card editor', message);
  }

  function timeline() {
    let mode = 'all',
      topic = '';
    const all = $('[data-mode="all"]');
    if (!$('[data-mode="following"]')) {
      const following = el('button', all.className, 'Following');
      following.type = 'button';
      following.dataset.mode = 'following';
      all.after(following);
    }
    const buttons = [...document.querySelectorAll('[data-mode]')];
    $('#today').textContent = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    });
    function render() {
      const visible = CampusSocial.feed('all');
      const viewer = me();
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
          el('small', '', total + (total === 1 ? ' post' : ' posts')),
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
        clear.ariaLabel = 'Clear topic filter';
        clear.onclick = () => {
          topic = '';
          render();
        };
        $('#active-topic').append(clear);
      }
      const source = mode === 'following' ? CampusSocial.followedPosts(visible) : visible;
      const posts = source.filter(
        (p) =>
          (!topic || p.topic === topic) &&
          (mode !== 'photo' || p.images.length) &&
          (mode !== 'mine' || p.authorId === viewer?.id),
      );
      $('#stream').replaceChildren(...posts.map(post => CampusSocialUI.postCard(post)));
      if (!posts.length && mode === 'following') {
        const message = empty(viewer ? 'No posts from people you follow yet. ' : 'Sign in to see posts from people you follow. ');
        const link = el('a', '', viewer ? 'Find classmates' : 'Sign in');
        link.href = viewer ? 'user.html?view=people' : 'login.html';
        message.append(link);
        $('#stream').append(message);
      } else if (!posts.length)
        $('#stream').append(
          empty(
            mode === 'mine' && !me()
              ? 'Sign in to see your posts.'
              : 'No posts yet.',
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
    const input = $('#reply');
    let viewerId = me()?.id;
    let saving = false;
    function render() {
      const post = CampusSocial.feed().find(p => p.id === id);
      const current = me()?.id;
      if (!post || viewerId !== current) input.value = '';
      viewerId = current;
      $('#comments').hidden = !post;
      $('#article').replaceChildren(
        post ? CampusSocialUI.postCard(post, true) : empty('This post was deleted or is unavailable to you.'),
      );
      if (!post) {
        $('#replies').replaceChildren();
        $('#reply-count').textContent = '0';
        input.disabled = $('#reply-form button').disabled = true;
        note.textContent = '';
        return;
      }
      const replies = db
        .read('comments')
        .filter((c) => c?.postId === id)
        .sort((a, b) => Date.parse(a.createTime) - Date.parse(b.createTime));
      $('#reply-count').textContent = replies.length;
      $('#replies').replaceChildren(
        ...replies.map((c) => {
          const row = el('div', 'reply');
          row.style.overflowWrap = 'anywhere';
          row.append(
            el('strong', '', author(c.userId).nickname),
            ' · ', stamp(c.createTime),
            el('p', '', c.text),
          );
          return row;
        }),
      );
      if (!replies.length)
        $('#replies').append(el('p', 'reply muted', 'No comments yet.'));
      $('#reply-form button').disabled = input.disabled = !viewerId || saving;
      note.textContent = me() ? '' : 'Sign in to leave a comment.';
    }
    $('#reply-form').onsubmit = async (event) => {
      event.preventDefault();
      if (saving) return;
      const requester = viewerId;
      if (!requester || requester !== me()?.id) {
        render();
        note.textContent = 'Check your account before posting a comment.';
        return;
      }
      const text = input.value.trim();
      if (!text) {
        note.textContent = 'Please enter a comment.';
        return;
      }
      if (text.length > 500) {
        note.textContent = 'Comments can be up to 500 characters.';
        return;
      }
      const write = () => {
        if (requester !== me()?.id || !CampusSocial.feed().some(post => post.id === id))
          throw Error('Your account or access changed. Check the post and try again.');
        change(id, ({ me }) => {
          const replies = CampusSocial.recordsForUpdate('comments');
          replies.push({
            id: crypto.randomUUID(),
            postId: id,
            userId: me.id,
            text,
            createTime: new Date().toISOString(),
          });
          db.save('comments', replies);
        });
      };
      saving = input.disabled = $('#reply-form button').disabled = true;
      let failure = '';
      try {
        if (navigator.locks?.request) await navigator.locks.request('campus-comments-write', write);
        else write();
        input.value = '';
      } catch (e) {
        failure = errorText(e);
      } finally {
        saving = false;
        render();
        note.textContent = failure || note.textContent || 'Comment posted.';
        input.focus({ preventScroll: true });
      }
    };
    return render;
  }

  async function thumbnail(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      throw Error('Choose a JPG, PNG or WebP image.');
    if (file.size > 12 * 1024 * 1024) throw Error('Choose an image up to 12 MB.');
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
      const prompt = 'Sign in to publish a post.';
      if (!me()) note.textContent = prompt;
      else if (note.textContent === prompt) note.textContent = '';
    }
    function preview(src) {
      const box = $('#image-preview');
      box.replaceChildren();
      if (src) {
        const img = el('img');
        img.src = src;
        img.alt = 'Image preview';
        img.onerror = () =>
          img.replaceWith(el('p', 'muted', 'Image preview unavailable. Check the URL.'));
        box.append(img);
      }
    }
    function urlValue() {
      if (!link.value.trim()) return '';
      const url = new URL(link.value.trim());
      if (!['https:', 'http:'].includes(url.protocol))
        throw Error('Enter an HTTP or HTTPS image URL.');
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
              ? 'This image could not be read. Choose another file.'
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
      note.textContent = '';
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
        note.textContent = 'Check the image URL.';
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
        if (!text) throw Error('Please enter some text.');
        if (text.length > 2000) throw Error('Posts can be up to 2,000 characters.');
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
  if (page === 'detail' && location.hash === '#comments')
    $('#comments').scrollIntoView();
  window.addEventListener('storage', event => {
    if (!event.key || Object.values(db.keys).includes(event.key)) refresh();
  });
  for (const name of ['posts', 'comments', 'follows', 'session', 'users'])
    window.addEventListener('campus:' + name, refresh);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refresh();
  });
})();
