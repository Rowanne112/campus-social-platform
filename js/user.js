(() => {
  'use strict';
  const db = window.CampusData;
  const page = document.querySelector('main').dataset.page;
  const byId = id => document.getElementById(id);
  const notify = text => { byId('notice').textContent = text; };
  const defaultAvatar = 'assets/avatar-default.svg';
  const users = () => db.read('users');
  const current = () => db.currentUser();
  const remembered = 'campus_remembered_sid';
  const defaultProfile = { avatar: defaultAvatar, bio: '', tags: [] };

  function requireUser(admin = false) {
    const user = current();
    if (!user) location.replace('login.html');
    else if (admin && user.role !== 'admin') location.replace('profile.html');
    else return user;
    throw Error('正在跳转…');
  }

  function update(id, changes) {
    const records = users();
    const user = records.find(record => record.id === id);
    if (!user) throw Error('账号不存在。');
    Object.assign(user, changes);
    db.save('users', records);
  }

  async function digest(value) {
    if (!crypto.subtle) {
      throw Error('请用本地服务器打开本站（不要双击 html 文件），否则无法登录。');
    }
    try {
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
      return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      throw Error('请用本地服务器打开本站（不要双击 html 文件），否则无法登录。');
    }
  }

  function strong(password) {
    if (password.length < 8 || !/[a-z]/i.test(password) || !/[0-9]/.test(password))
      throw Error('密码至少 8 位，且包含字母和数字。');
  }

  function avatarURL(value) {
    if (!value || value === defaultAvatar) return defaultAvatar;
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol)) throw Error('头像请使用 HTTP 或 HTTPS 图片链接。');
    return url.href;
  }

  function profileValues(fields) {
    const nickname = fields.nickname.trim();
    if (!nickname) throw Error('请输入昵称。');
    return { nickname, avatar: avatarURL(fields.avatar.trim()), bio: fields.bio.trim(),
      tags: [...new Set(fields.tags.split(/[,，、]/).map(tag => tag.trim()).filter(Boolean))] };
  }

  function submit(id, action) {
    const form = byId(id);
    form.onsubmit = async event => {
      event.preventDefault();
      const button = form.querySelector('button:not([type=button])');
      if (button.disabled) return;
      button.disabled = true;
      notify('');
      try { await action(Object.fromEntries(new FormData(form)), form); }
      catch (error) { notify(error.message); }
      finally { button.disabled = false; }
    };
  }

  function nav() {
    const links = current() ? [['profile','个人主页']] : [['login','登录'],['register','注册']];
    if (current()?.role === 'admin') links.push(['admin-users','用户管理']);
    byId('user-nav').replaceChildren(...links.map(([target, title]) => {
      const link = document.createElement('a');
      link.href = target + '.html';
      link.textContent = title;
      link.className = 'btn btn--sm ' + (target === page ? 'btn--secondary' : 'btn--ghost');
      if (target === page) link.setAttribute('aria-current','page');
      return link;
    }));
  }

  function register() {
    submit('register', async (fields, form) => {
      const sid = fields.sid.trim();
      if (!/^\d{10}$/.test(sid)) throw Error('学号须为 10 位数字。');
      strong(fields.password);
      const profile = profileValues(fields);
      const code = crypto.randomUUID();
      const [pwdHash, recoveryHash] = await Promise.all([digest(fields.password), digest(code)]);
      const records = users();
      if (records.some(user => user.sid === sid)) throw Error('该学号已注册。');
      const now = new Date().toISOString();
      records.push({ id: crypto.randomUUID(), sid, ...profile, pwdHash, recoveryHash,
        role: 'user', status: 'active', regTime: now, lastActive: now, views: 0 });
      db.save('users', records);
      form.reset();
      notify('注册成功。请保存密码恢复码，然后前往登录：\n' + code);
    });
  }

  function login() {
    const form = byId('login');
    form.elements.sid.value = localStorage.getItem(remembered) || '';
    form.elements.remember.checked = !!form.elements.sid.value;
    byId('show').onclick = event => {
      const visible = form.elements.password.type === 'password';
      form.elements.password.type = visible ? 'text' : 'password';
      event.currentTarget.textContent = visible ? '隐藏密码' : '显示密码';
    };
    byId('forgot').onclick = () => {
      const reset = byId('reset');
      reset.hidden = !reset.hidden;
      reset.elements.sid.value = form.elements.sid.value;
      if (!reset.hidden) reset.elements.sid.focus();
    };
    submit('login', async fields => {
      const hash = await digest(fields.password);
      const user = users().find(item => item.sid === fields.sid.trim() && item.pwdHash === hash);
      if (!user) throw Error('学号或密码错误。');
      if (user.status !== 'active') throw Error('账号已封禁。');
      update(user.id, { lastActive: new Date().toISOString() });
      if (fields.remember) localStorage.setItem(remembered, user.sid);
      else localStorage.removeItem(remembered);
      db.save('session', { userId: user.id });
      location.assign('profile.html');
    });
    submit('reset', async (fields, reset) => {
      strong(fields.password);
      const [recoveryHash, pwdHash] = await Promise.all([digest(fields.code.trim()), digest(fields.password)]);
      const user = users().find(item => item.sid === fields.sid.trim() && item.recoveryHash === recoveryHash);
      if (!user) throw Error('学号或恢复码错误。');
      update(user.id, { pwdHash, recoveryHash: null });
      reset.reset();
      reset.hidden = true;
      notify('密码已重设。登录后可在个人主页生成新的恢复码。');
    });
  }

  function profile() {
    const user = requireUser();
    byId('account').hidden = false;
    const portrait = byId('portrait');
    portrait.onerror = () => { portrait.onerror = null; portrait.src = defaultAvatar; };
    try { portrait.src = avatarURL(user.avatar); } catch { portrait.src = defaultAvatar; }
    for (const name of ['nickname','sid','bio']) byId(name).textContent = user[name] || '';
    const tags = Array.isArray(user.tags) ? user.tags : [];
    byId('tags').replaceChildren(...tags.map(tag => {
      const span = document.createElement('span');
      span.textContent = tag;
      return span;
    }));
    const form = byId('profile');
    for (const key of ['nickname','avatar','bio','tags']) {
      form.elements[key].value = key === 'tags' ? tags.join('、') : (user[key] || '');
    }
    if (user.avatar === defaultAvatar) form.elements.avatar.value = '';
    byId('edit').onclick = () => { form.hidden = !form.hidden; if (!form.hidden) form.elements.nickname.focus(); };
    submit('profile', fields => {
      if (requireUser().id !== user.id) throw Error('登录账号已切换，请刷新。');
      update(user.id, profileValues(fields));
      form.hidden = true;
      profile();
      notify('资料已保存。');
    });
    byId('recovery').onclick = async () => {
      try {
        if (!confirm('生成新的恢复码？之前的恢复码将失效。')) return;
        const code = crypto.randomUUID();
        const recoveryHash = await digest(code);
        if (requireUser().id !== user.id) return;
        update(user.id, { recoveryHash });
        notify('请保存新的密码恢复码：\n' + code);
      } catch (error) { notify(error.message); }
    };
    byId('logout').onclick = () => { localStorage.removeItem(db.keys.session); location.replace('login.html'); };
    const history = byId('history');
    history.replaceChildren();
    for (const post of db.visiblePosts().filter(post => post.authorId === user.id)) {
      const article = document.createElement('article');
      const time = document.createElement('small');
      time.textContent = new Date(post.createTime).toLocaleString('zh-CN');
      const body = document.createElement('p');
      body.textContent = post.text;
      article.append(time, body);
      for (const src of post.images || []) {
        if (!/^(https?:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(src)) continue;
        const image = document.createElement('img');
        image.alt = '动态配图';
        image.loading = 'lazy';
        const seedPhoto = /^https:\/\/www\.szu\.edu\.cn\/images\/my\/240626campusview(?:9|6|12)\.jpg$/.test(src);
        image.src = seedPhoto ? 'assets/szu-campus.png' : src;
        article.append(image);
      }
      history.append(article);
    }
    if (!history.childElementCount) history.textContent = '还没有发布动态。';
  }

  function admin() {
    requireUser(true);
    byId('management').hidden = false;
    const table = byId('users');
    table.replaceChildren();
    for (const user of users()) {
      const row = table.insertRow();
      const banned = user.status === 'banned';
      for (const value of [user.nickname, user.sid, banned ? '已封禁' : '正常']) row.insertCell().textContent = value;
      if (banned) row.cells[2].className = 'banned';
      const actions = row.insertCell();
      if (user.role === 'admin') { actions.textContent = '管理员'; continue; }
      for (const label of ['重置资料', banned ? '解除封禁' : '封禁']) {
        const button = document.createElement('button');
        button.className = 'btn btn--sm ' + (label === '封禁' ? 'btn--danger' : 'btn--secondary');
        button.textContent = label;
        button.onclick = () => {
          try {
            requireUser(true);
            if (!confirm('确定对「' + user.nickname + '」执行' + label + '？')) return;
            const changes = label === '重置资料' ? { ...defaultProfile, nickname: '校园用户' } : { status: banned ? 'active' : 'banned' };
            update(user.id, changes);
            if (changes.status === 'banned') {
              const session = db.read('session');
              if (session && session.userId === user.id) {
                localStorage.removeItem(db.keys.session);
              }
            }
            admin();
            notify('已完成' + label + '。');
          } catch (error) { notify(error.message); }
        };
        actions.append(button);
      }
    }
  }
  function render() {
    try {
      nav();
      ({ login, register, profile, 'admin-users': admin })[page]();
    } catch (error) { notify(error.message); }
  }
  render();
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  window.addEventListener('storage', event => {
    if (!event.key || event.key === db.keys.session || event.key === db.keys.users) {
      if (page === 'profile' || page === 'admin-users') location.reload();
      else nav();
    }
  });
})();
