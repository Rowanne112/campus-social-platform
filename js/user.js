(() => {
  'use strict';

  const db = window.CampusData;
  const main = document.querySelector('main');
  const page = main ? main.dataset.page : '';
  const byId = (id) => document.getElementById(id);
  const defaultAvatar = 'assets/avatar-default.svg';
  const rememberedKey = 'campus_remembered_sid';
  const defaultProfile = { avatar: defaultAvatar, bio: '', tags: [] };
  const visibilityLabels = {
    public: 'Public',
    friends: 'Friends only',
    private: 'Only me',
  };

  const users = () => db.read('users');
  const current = () => db.currentUser();

  function errorMessage(error) {
    if (error && error.name === 'QuotaExceededError') {
      return 'Browser storage is full. Please use a smaller image or clear some space.';
    }
    return (error && error.message) || 'Something went wrong. Please try again.';
  }

  function notify(text, isError = false) {
    const box = byId('notice');
    if (!box) return;
    box.classList.toggle('notice-error', Boolean(text && isError));
    box.textContent = text || '';
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
      try {
        const input = document.createElement('textarea');
        input.value = text;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.append(input);
        input.select();
        document.execCommand('copy');
        input.remove();
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  }

  function notifyRecovery(message, code, extraLink) {
    const box = byId('notice');
    if (!box) return;
    box.classList.remove('notice-error');
    const text = document.createElement('p');
    text.className = 'notice-text';
    text.textContent = message;

    const wrap = document.createElement('div');
    wrap.className = 'recovery-box';
    const codeEl = document.createElement('code');
    codeEl.className = 'recovery-code';
    codeEl.textContent = code;

    const actions = document.createElement('div');
    actions.className = 'recovery-actions';
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn--secondary btn--sm';
    copyBtn.textContent = 'Copy code';
    copyBtn.onclick = async () => {
      try {
        await copyText(code);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => {
          copyBtn.textContent = 'Copy code';
        }, 2000);
      } catch {
        copyBtn.textContent = 'Select & copy';
      }
    };
    actions.append(copyBtn);

    if (extraLink) {
      const link = document.createElement('a');
      link.href = extraLink.href;
      link.className = 'btn btn--primary btn--sm';
      link.textContent = extraLink.label;
      actions.append(link);
    }

    wrap.append(codeEl, actions);
    box.replaceChildren(text, wrap);
  }

  function saveSession(userId, remember) {
    const payload = JSON.stringify({ userId });
    if (remember) {
      localStorage.setItem(db.keys.session, payload);
      try {
        sessionStorage.removeItem(db.keys.session);
      } catch {
        /* ignore sessionStorage errors */
      }
    } else {
      sessionStorage.setItem(db.keys.session, payload);
      localStorage.removeItem(db.keys.session);
    }
    window.dispatchEvent(new Event('campus:session'));
  }

  function clearSession() {
    localStorage.removeItem(db.keys.session);
    try {
      sessionStorage.removeItem(db.keys.session);
    } catch {
      /* ignore sessionStorage errors */
    }
    window.dispatchEvent(new Event('campus:session'));
  }

  function clearSessionForUser(userId) {
    for (const storage of [localStorage, sessionStorage]) {
      try {
        const raw = storage.getItem(db.keys.session);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.userId === userId) {
          storage.removeItem(db.keys.session);
        }
      } catch {
        /* ignore storage errors */
      }
    }
  }

  async function syncHeaderUser() {
    if (window.campusHeaderReady) {
      try {
        await window.campusHeaderReady;
      } catch {
        /* ignore */
      }
    }
    const me = current();
    document.querySelectorAll('[data-user-nickname]').forEach((node) => {
      node.textContent = me ? me.nickname : 'Guest';
    });
    document.querySelectorAll('[data-user-avatar]').forEach((img) => {
      img.src = me && me.avatar ? safeAvatarSrc(me.avatar) : defaultAvatar;
      img.alt = me ? 'Avatar of ' + me.nickname : '';
    });
    const userLink = document.querySelector('.header-user');
    if (userLink) userLink.href = me ? 'profile.html' : 'login.html';
  }

  function requireUser(adminOnly = false) {
    const user = current();
    if (!user) location.replace('login.html');
    else if (adminOnly && user.role !== 'admin') location.replace('profile.html');
    else return user;
    throw Error('Redirecting...');
  }

  function update(id, changes) {
    const records = users();
    const user = records.find((record) => record && record.id === id);
    if (!user) throw Error('Account not found.');
    Object.assign(user, changes);
    db.save('users', records);
    window.dispatchEvent(new Event('campus:users'));
  }

  async function digest(value) {
    if (!crypto.subtle) {
      throw Error('Please open this site via a local HTTP server (e.g. http://127.0.0.1:4173) instead of opening the HTML file directly.');
    }
    try {
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
      return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
    } catch {
      throw Error('Please open this site via a local HTTP server (e.g. http://127.0.0.1:4173) instead of opening the HTML file directly.');
    }
  }

  function strongPassword(password) {
    if (password.length < 8 || !/[a-z]/i.test(password) || !/[0-9]/.test(password)) {
      throw Error('Password must be at least 8 characters and include both letters and numbers.');
    }
  }

  function isSafeDataImage(value) {
    return /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(value);
  }

  function isSafeAssetPath(value) {
    return /^assets\/[\w./-]+$/i.test(value);
  }

  function avatarURL(value) {
    if (!value || value === defaultAvatar) return defaultAvatar;
    if (isSafeAssetPath(value) || isSafeDataImage(value)) return value;
    let url;
    try {
      url = new URL(value);
    } catch {
      throw Error('Avatar must be a valid HTTP or HTTPS image URL.');
    }
    if (!['https:', 'http:'].includes(url.protocol)) {
      throw Error('Avatar must use an HTTP or HTTPS image URL.');
    }
    return url.href;
  }

  function safeAvatarSrc(value) {
    try {
      return avatarURL(value);
    } catch {
      return defaultAvatar;
    }
  }

  function safePostImage(src) {
    if (typeof src !== 'string') return '';
    if (!/^(https?:\/\/|assets\/[\w./-]+$|data:image\/(png|jpeg|webp|gif);base64,)/i.test(src)) {
      return '';
    }
    const seedPhoto = /^https:\/\/www\.szu\.edu\.cn\/images\/my\/240626campusview(?:9|6|12)\.jpg$/.test(src);
    return seedPhoto ? 'assets/szu-campus.png' : src;
  }

  function compressAvatar(file) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve('');
      if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
        return reject(Error('Please select a JPEG, PNG, or WebP image.'));
      }
      if (file.size > 5 * 1024 * 1024) {
        return reject(Error('Avatar image must be smaller than 5 MB.'));
      }
      const reader = new FileReader();
      reader.onerror = () => reject(Error('Could not read the selected image.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(Error('Could not decode the selected image.'));
        img.onload = () => {
          const maxSide = 256;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function profileValues(fields, fallbackAvatar = defaultAvatar) {
    const nickname = fields.nickname.trim();
    if (!nickname) throw Error('Please enter a nickname.');
    const avatarInput = (fields.avatar || '').trim();
    const resolvedAvatar = avatarInput ? avatarURL(avatarInput) : avatarURL(fallbackAvatar);
    return {
      nickname,
      avatar: resolvedAvatar,
      bio: (fields.bio || '').trim(),
      tags: [...new Set((fields.tags || '').split(/[,，、]/).map((tag) => tag.trim()).filter(Boolean))],
    };
  }

  function formatDateTime(value) {
    const time = Date.parse(value);
    if (Number.isNaN(time)) return 'Unknown';
    return new Date(time).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function formatDate(value) {
    const time = Date.parse(value);
    if (Number.isNaN(time)) return 'Unknown';
    return new Date(time).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  function bindPasswordToggles(root) {
    root.querySelectorAll('[data-toggle-password]').forEach((button) => {
      const name = button.dataset.togglePassword;
      const input = root.querySelector('input[name="' + name + '"]');
      if (!input) return;
      button.onclick = () => {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        button.textContent = show ? 'Hide' : 'Show';
        button.setAttribute('aria-pressed', String(show));
      };
    });
  }

  function bindAvatarUploader(fileInput, urlInput, previewImg, onChange) {
    if (!fileInput || !previewImg) return;
    previewImg.onerror = () => {
      previewImg.onerror = null;
      previewImg.src = defaultAvatar;
    };
    fileInput.onchange = async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressAvatar(file);
        if (urlInput) urlInput.value = '';
        previewImg.src = dataUrl;
        onChange(dataUrl);
        notify('');
      } catch (error) {
        fileInput.value = '';
        notify(errorMessage(error), true);
      }
    };
    if (urlInput) {
      urlInput.oninput = () => {
        const value = urlInput.value.trim();
        if (value) {
          fileInput.value = '';
          onChange('');
          try {
            previewImg.src = avatarURL(value);
          } catch {
            previewImg.src = defaultAvatar;
          }
        } else {
          previewImg.src = defaultAvatar;
        }
      };
    }
  }

  function submit(id, action) {
    const form = byId(id);
    if (!form) return;
    form.onsubmit = async (event) => {
      event.preventDefault();
      const button = form.querySelector('button[type="submit"], button:not([type])');
      if (button && button.disabled) return;
      if (button) button.disabled = true;
      notify('');
      try {
        await action(Object.fromEntries(new FormData(form)), form);
      } catch (error) {
        notify(errorMessage(error), true);
      } finally {
        if (button) button.disabled = false;
      }
    };
  }

  function activeFollowCounts(userId) {
    const activeIds = new Set(
      users()
        .filter((item) => item && typeof item.id === 'string' && item.id.trim() && item.status === 'active')
        .map((item) => item.id),
    );
    const seen = new Set();
    let followers = 0;
    let following = 0;
    for (const edge of db.read('follows')) {
      if (!edge || edge.followerId === edge.followeeId) continue;
      if (!activeIds.has(edge.followerId) || !activeIds.has(edge.followeeId)) continue;
      const key = JSON.stringify([edge.followerId, edge.followeeId]);
      if (seen.has(key)) continue;
      seen.add(key);
      if (edge.followeeId === userId) followers += 1;
      if (edge.followerId === userId) following += 1;
    }
    return { followers, following };
  }

  function register() {
    const form = byId('register');
    let uploadedAvatar = '';
    const preview = byId('avatar-preview');
    bindPasswordToggles(form);
    bindAvatarUploader(byId('avatar-file'), form.elements.avatar, preview, (dataUrl) => {
      uploadedAvatar = dataUrl;
    });

    submit('register', async (fields, targetForm) => {
      const sid = fields.sid.trim();
      if (!/^\d{10}$/.test(sid)) throw Error('Student ID must be exactly 10 digits.');
      strongPassword(fields.password);
      const profileData = profileValues(fields, uploadedAvatar || defaultAvatar);
      const code = crypto.randomUUID();
      const [pwdHash, recoveryHash] = await Promise.all([digest(fields.password), digest(code)]);
      const records = users();
      if (records.some((user) => user && user.sid === sid)) {
        throw Error('This student ID is already registered.');
      }
      const now = new Date().toISOString();
      records.push({
        id: crypto.randomUUID(),
        sid,
        ...profileData,
        pwdHash,
        recoveryHash,
        role: 'user',
        status: 'active',
        regTime: now,
        lastActive: now,
        views: 0,
      });
      db.save('users', records);
      window.dispatchEvent(new Event('campus:users'));
      targetForm.reset();
      uploadedAvatar = '';
      if (preview) preview.src = defaultAvatar;
      notifyRecovery(
        'Registration successful! Save your password recovery code before signing in:',
        code,
        { href: 'login.html', label: 'Go to Sign In' },
      );
    });
  }

  function login() {
    const form = byId('login');
    const resetForm = byId('reset');
    const showBtn = byId('show');
    const forgotBtn = byId('forgot');

    form.elements.sid.value = localStorage.getItem(rememberedKey) || '';
    form.elements.remember.checked = Boolean(form.elements.sid.value);

    showBtn.onclick = () => {
      const visible = form.elements.password.type === 'password';
      form.elements.password.type = visible ? 'text' : 'password';
      showBtn.textContent = visible ? 'Hide password' : 'Show password';
      showBtn.setAttribute('aria-pressed', String(visible));
    };

    bindPasswordToggles(resetForm);

    forgotBtn.onclick = () => {
      const nextHidden = !resetForm.hidden;
      resetForm.hidden = nextHidden;
      forgotBtn.setAttribute('aria-expanded', String(!nextHidden));
      if (!nextHidden) {
        resetForm.elements.sid.value = form.elements.sid.value;
        resetForm.elements.sid.focus();
      }
    };

    submit('login', async (fields) => {
      const sid = fields.sid.trim();
      const hash = await digest(fields.password);
      const user = users().find((item) => item && item.sid === sid && item.pwdHash === hash);
      if (!user) throw Error('Incorrect student ID or password.');
      if (user.status !== 'active') throw Error('This account has been banned.');
      update(user.id, { lastActive: new Date().toISOString() });
      const remember = Boolean(fields.remember);
      if (remember) localStorage.setItem(rememberedKey, user.sid);
      else localStorage.removeItem(rememberedKey);
      saveSession(user.id, remember);
      location.assign('profile.html');
    });

    submit('reset', async (fields, targetForm) => {
      strongPassword(fields.password);
      const sid = fields.sid.trim();
      const [recoveryHash, pwdHash] = await Promise.all([
        digest(fields.code.trim()),
        digest(fields.password),
      ]);
      const user = users().find(
        (item) => item && item.sid === sid && item.recoveryHash && item.recoveryHash === recoveryHash,
      );
      if (!user) throw Error('Incorrect student ID or recovery code.');
      if (user.status !== 'active') throw Error('This account has been banned.');
      const nextCode = crypto.randomUUID();
      const nextRecoveryHash = await digest(nextCode);
      update(user.id, { pwdHash, recoveryHash: nextRecoveryHash });
      targetForm.reset();
      targetForm.hidden = true;
      forgotBtn.setAttribute('aria-expanded', 'false');
      notifyRecovery(
        'Password reset successful! Save your new recovery code (the previous code is no longer valid):',
        nextCode,
      );
    });
  }

  function profile() {
    const user = requireUser();
    byId('account').hidden = false;

    const portrait = byId('portrait');
    portrait.onerror = () => {
      portrait.onerror = null;
      portrait.src = defaultAvatar;
    };
    portrait.src = safeAvatarSrc(user.avatar);

    byId('nickname').textContent = user.nickname || '';
    byId('sid').textContent = 'Student ID: ' + (user.sid || '');
    byId('bio').textContent = user.bio || 'No bio yet.';
    byId('role-badge').hidden = user.role !== 'admin';
    byId('admin-link').hidden = user.role !== 'admin';

    const tags = Array.isArray(user.tags) ? user.tags : [];
    const tagsEl = byId('tags');
    if (tags.length) {
      tagsEl.replaceChildren(
        ...tags.map((tag) => {
          const span = document.createElement('span');
          span.className = 'tag tag--primary';
          span.textContent = tag;
          return span;
        }),
      );
    } else {
      tagsEl.replaceChildren();
    }

    const myPosts = db.visiblePosts().filter((post) => post.authorId === user.id);
    const counts = activeFollowCounts(user.id);
    const profileHref = 'user.html?id=' + encodeURIComponent(user.id);
    byId('stat-posts').textContent = String(myPosts.length);
    byId('stat-followers').textContent = String(counts.followers);
    byId('stat-following').textContent = String(counts.following);
    byId('stat-views').textContent = String(Number.isFinite(user.views) ? user.views : 0);
    byId('stat-followers-link').href = profileHref + '&view=followers';
    byId('stat-following-link').href = profileHref + '&view=following';
    byId('public-profile-link').href = profileHref;

    const joined = formatDate(user.regTime);
    const lastActive = formatDateTime(user.lastActive || user.regTime);
    byId('activity-meta').textContent = 'Joined ' + joined + ' · Last active ' + lastActive;

    const form = byId('profile');
    const editBtn = byId('edit');
    const cancelBtn = byId('cancel-edit');
    const fileInput = byId('profile-avatar-file');
    const preview = byId('profile-avatar-preview');
    const existingUploadedAvatar = isSafeDataImage(user.avatar || '') ? user.avatar : '';
    let uploadedAvatar = existingUploadedAvatar;

    form.elements.nickname.value = user.nickname || '';
    form.elements.avatar.value =
      user.avatar === defaultAvatar || existingUploadedAvatar ? '' : user.avatar || '';
    form.elements.bio.value = user.bio || '';
    form.elements.tags.value = tags.join(', ');
    if (fileInput) fileInput.value = '';
    if (preview) preview.src = safeAvatarSrc(user.avatar);

    bindAvatarUploader(fileInput, form.elements.avatar, preview, (dataUrl) => {
      uploadedAvatar = dataUrl;
    });

    editBtn.onclick = () => {
      form.hidden = !form.hidden;
      editBtn.setAttribute('aria-expanded', String(!form.hidden));
      if (!form.hidden) form.elements.nickname.focus();
    };

    if (cancelBtn) {
      cancelBtn.onclick = () => {
        form.hidden = true;
        editBtn.setAttribute('aria-expanded', 'false');
      };
    }

    submit('profile', (fields) => {
      if (requireUser().id !== user.id) {
        throw Error('Signed-in account changed. Please refresh the page.');
      }
      const fallback = uploadedAvatar || defaultAvatar;
      update(user.id, profileValues(fields, fallback));
      form.hidden = true;
      editBtn.setAttribute('aria-expanded', 'false');
      profile();
      syncHeaderUser();
      notify('Profile updated.');
    });

    byId('recovery').onclick = async () => {
      try {
        if (!confirm('Generate a new recovery code? Your previous recovery code will stop working.')) {
          return;
        }
        const code = crypto.randomUUID();
        const recoveryHash = await digest(code);
        if (requireUser().id !== user.id) return;
        update(user.id, { recoveryHash });
        notifyRecovery(
          'New recovery code generated. Save it safely (the previous code is no longer valid):',
          code,
        );
      } catch (error) {
        notify(errorMessage(error), true);
      }
    };

    byId('logout').onclick = () => {
      clearSession();
      location.replace('login.html');
    };

    renderPhotoWall(myPosts);
    renderHistory(myPosts);
    syncHeaderUser();
  }

  function renderPhotoWall(myPosts) {
    const wall = byId('photo-wall');
    const countLabel = byId('photo-count');
    if (!wall || !countLabel) return;
    const photos = [];
    for (const post of myPosts) {
      for (const raw of post.images || []) {
        const src = safePostImage(raw);
        if (src) photos.push({ src, postId: post.id });
      }
    }
    countLabel.textContent = photos.length + (photos.length === 1 ? ' photo' : ' photos');
    if (!photos.length) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'No photos shared yet. Images from your posts will appear here.';
      wall.replaceChildren(empty);
      return;
    }
    wall.replaceChildren(
      ...photos.map(({ src, postId }) => {
        const link = document.createElement('a');
        link.className = 'photo-tile';
        link.href = 'post-detail.html?id=' + encodeURIComponent(postId);
        link.setAttribute('aria-label', 'Open post photo');
        const img = document.createElement('img');
        img.src = src;
        img.alt = 'Campus post photo';
        img.loading = 'lazy';
        link.append(img);
        return link;
      }),
    );
  }

  function renderHistory(myPosts) {
    const history = byId('history');
    if (!history) return;
    if (!myPosts.length) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'You have not published any posts yet.';
      history.replaceChildren(empty);
      return;
    }
    const commentsByPost = new Map();
    for (const comment of db.read('comments')) {
      if (!comment || !comment.postId) continue;
      commentsByPost.set(comment.postId, (commentsByPost.get(comment.postId) || 0) + 1);
    }

    history.replaceChildren(
      ...myPosts.map((post) => {
        const article = document.createElement('article');
        article.className = 'history-item';

        const meta = document.createElement('div');
        meta.className = 'history-meta';
        const time = document.createElement('time');
        time.dateTime = post.createTime || '';
        time.textContent = formatDateTime(post.createTime);
        meta.append(time);

        if (post.topic) {
          const topic = document.createElement('span');
          topic.className = 'tag tag--primary';
          topic.textContent = '#' + post.topic;
          meta.append(topic);
        }

        const scope = document.createElement('span');
        scope.className = 'tag';
        scope.textContent = visibilityLabels[post.visibility] || 'Public';
        meta.append(scope);

        const body = document.createElement('p');
        body.className = 'history-text';
        body.textContent = post.text;
        article.append(meta, body);

        const images = (post.images || []).map(safePostImage).filter(Boolean);
        if (images.length) {
          const gallery = document.createElement('div');
          gallery.className = 'history-gallery';
          for (const src of images) {
            const image = document.createElement('img');
            image.alt = 'Post attachment';
            image.loading = 'lazy';
            image.src = src;
            gallery.append(image);
          }
          article.append(gallery);
        }

        const footer = document.createElement('div');
        footer.className = 'history-footer';
        const stats = document.createElement('span');
        stats.className = 'history-stats';
        const likeCount = Array.isArray(post.likes) ? post.likes.length : 0;
        const commentCount = commentsByPost.get(post.id) || 0;
        stats.textContent =
          likeCount +
          (likeCount === 1 ? ' like' : ' likes') +
          ' · ' +
          commentCount +
          (commentCount === 1 ? ' comment' : ' comments');

        const detailLink = document.createElement('a');
        detailLink.className = 'history-link';
        detailLink.href = 'post-detail.html?id=' + encodeURIComponent(post.id);
        detailLink.textContent = 'View post →';

        footer.append(stats, detailLink);
        article.append(footer);
        return article;
      }),
    );
  }

  function admin() {
    requireUser(true);
    byId('management').hidden = false;

    const allUsers = users();
    const bannedCount = allUsers.filter((item) => item && item.status === 'banned').length;
    const activeCount = allUsers.length - bannedCount;
    const summary = byId('admin-summary');
    if (summary) {
      summary.textContent =
        allUsers.length +
        ' total · ' +
        activeCount +
        ' active · ' +
        bannedCount +
        ' banned';
    }

    const table = byId('users');
    table.replaceChildren();

    for (const user of allUsers) {
      const row = table.insertRow();
      const banned = user.status === 'banned';

      const userCell = row.insertCell();
      const userWrap = document.createElement('div');
      userWrap.className = 'admin-user';
      const avatar = document.createElement('img');
      avatar.className = 'avatar avatar--sm';
      avatar.src = safeAvatarSrc(user.avatar);
      avatar.alt = '';
      avatar.onerror = () => {
        avatar.onerror = null;
        avatar.src = defaultAvatar;
      };
      const nameSpan = document.createElement('span');
      nameSpan.textContent = user.nickname || 'Campus User';
      userWrap.append(avatar, nameSpan);
      userCell.append(userWrap);

      row.insertCell().textContent = user.sid || '';

      const roleCell = row.insertCell();
      const roleTag = document.createElement('span');
      roleTag.className = user.role === 'admin' ? 'tag tag--primary' : 'tag';
      roleTag.textContent = user.role === 'admin' ? 'Admin' : 'Student';
      roleCell.append(roleTag);

      row.insertCell().textContent = formatDateTime(user.lastActive || user.regTime);

      const statusCell = row.insertCell();
      const statusTag = document.createElement('span');
      statusTag.className = banned ? 'tag tag--danger banned' : 'tag tag--success';
      statusTag.textContent = banned ? 'Banned' : 'Active';
      statusCell.append(statusTag);

      const actionsCell = row.insertCell();
      if (user.role === 'admin') {
        actionsCell.textContent = 'Admin';
        continue;
      }

      const btnGroup = document.createElement('div');
      btnGroup.className = 'admin-actions';

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'btn btn--sm btn--secondary';
      resetBtn.textContent = 'Reset Profile';
      resetBtn.onclick = () => {
        try {
          requireUser(true);
          if (
            !confirm(
              'Reset profile for "' +
                user.nickname +
                '"? Their nickname, bio, avatar, and tags will be restored to defaults.',
            )
          ) {
            return;
          }
          update(user.id, { ...defaultProfile, nickname: 'Campus User' });
          admin();
          notify('Profile reset for ' + user.sid + '.');
        } catch (error) {
          notify(errorMessage(error), true);
        }
      };

      const statusBtn = document.createElement('button');
      statusBtn.type = 'button';
      statusBtn.className = 'btn btn--sm ' + (banned ? 'btn--secondary' : 'btn--danger');
      statusBtn.textContent = banned ? 'Unban' : 'Ban';
      statusBtn.onclick = () => {
        try {
          requireUser(true);
          const actionLabel = banned ? 'unban' : 'ban';
          if (!confirm('Are you sure you want to ' + actionLabel + ' "' + user.nickname + '"?')) {
            return;
          }
          const nextStatus = banned ? 'active' : 'banned';
          update(user.id, { status: nextStatus });
          if (nextStatus === 'banned') {
            clearSessionForUser(user.id);
          }
          admin();
          notify((banned ? 'Unbanned ' : 'Banned ') + user.nickname + '.');
        } catch (error) {
          notify(errorMessage(error), true);
        }
      };

      btnGroup.append(resetBtn, statusBtn);
      actionsCell.append(btnGroup);
    }
    syncHeaderUser();
  }

  function render() {
    try {
      const handlers = {
        login,
        register,
        profile,
        'admin-users': admin,
      };
      if (handlers[page]) handlers[page]();
    } catch (error) {
      notify(errorMessage(error), true);
    }
  }

  render();

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) location.reload();
  });

  window.addEventListener('storage', (event) => {
    if (
      !event.key ||
      event.key === db.keys.session ||
      event.key === db.keys.users ||
      event.key === db.keys.posts ||
      event.key === db.keys.follows ||
      event.key === db.keys.comments
    ) {
      if (page === 'profile' || page === 'admin-users') location.reload();
      else syncHeaderUser();
    }
  });

  for (const eventName of ['campus:follows', 'campus:posts', 'campus:comments']) {
    window.addEventListener(eventName, () => {
      if (page === 'profile') profile();
    });
  }
})();
