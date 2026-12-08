/* 浏览器专用回归测试（不由 Node test runner 加载）。结束后恢复原始存储。 */
(async () => {
  'use strict';
  const db = CampusData;
  const root = document.getElementById('fixture');
  const notice = document.getElementById('social-notice');
  const originals = Object.fromEntries(Object.values(db.keys).map(key => [key, localStorage.getItem(key)]));
  const originalURL = location.href;
  const seedUsers = db.read('users');
  const seedPosts = db.read('posts');
  const seedComments = db.read('comments');
  let mounted;
  let passed = 0;
  let failed = 0;
  function assert(condition, message) { if (!condition) throw Error(message); }
  function reset() {
    mounted?.destroy();
    root.replaceChildren();
    notice.replaceChildren();
    history.replaceState(null, '', '?id=u1');
    db.save('users', seedUsers);
    db.save('posts', seedPosts);
    db.save('comments', seedComments);
    db.save('session', { userId: 'u2' });
    db.save('follows', [
      { followerId: 'u1', followeeId: 'u2', createTime: '2026-12-01T00:00:00Z' },
      { followerId: 'u2', followeeId: 'u1', createTime: '2026-12-01T00:00:00Z' },
      { followerId: 'u3', followeeId: 'u1', createTime: '2026-12-01T00:00:00Z' },
    ]);
  }
  function profile() { mounted = CampusSocialUI.mountProfile(root); }
  function feed() { mounted = CampusSocialUI.mountFeed(root); }
  const follow = () => root.querySelector('[data-focus="profile:follow:u1"]');
  async function until(predicate) {
    const deadline = Date.now() + 3000;
    while (!predicate()) {
      if (Date.now() > deadline) throw Error('等待界面更新超时');
      await new Promise(requestAnimationFrame);
    }
  }
  async function test(name, action) {
    try {
      reset();
      await action();
      passed++;
      const row = document.createElement('li');
      row.textContent = 'PASS ' + name;
      document.getElementById('results').append(row);
    } catch (error) {
      failed++;
      const row = document.createElement('li');
      row.textContent = 'FAIL ' + name + ': ' + error.message;
      document.getElementById('results').append(row);
    } finally { mounted?.destroy(); }
  }
  try {
    await test('游客点击关注时显示登录入口，不改变关系', async () => {
      db.save('session', null);
      profile();
      follow().click();
      await until(() => notice.querySelector('a'));
      assert(notice.querySelector('a')?.getAttribute('href') === 'login.html', '缺少登录入口');
      assert(db.read('follows').length === 3, '游客写入了关系');
    });
    await test('旧按钮不能替切换后的账号执行关注操作', () => {
      profile();
      const stale = follow();
      db.save('session', { userId: 'u3' });
      stale.click();
      assert(db.read('follows').some(f => f.followerId === 'u3' && f.followeeId === 'u1'), '旧按钮取消了新账号的关注');
      assert(notice.textContent.includes('身份'), '应提示身份变化后重新操作');
    });
    await test('重复的旧关注按钮保持关注意图，不会反向取关', async () => {
      db.save('follows', []);
      profile();
      const stale = follow();
      // 模拟同一账号另一页先写入，storage 尚未重绘当前旧按钮。
      db.save('follows', [{ followerId: 'u2', followeeId: 'u1', createTime: '2026-12-01T00:00:00Z' }]);
      stale.click();
      await until(() => notice.textContent.includes('已关注'));
      assert(CampusSocial.isFollowing('u1'), '关注意图被错误反转');
    });
    await test('关注与取关同时更新粉丝数、可见动态和焦点', async () => {
      profile();
      follow().focus();
      follow().click();
      await until(() => root.querySelector('[aria-label="粉丝 1"]'));
      assert(root.querySelector('[aria-label="粉丝 1"]'), '粉丝数未减少');
      assert(root.querySelectorAll('.d-post').length === 1, '好友动态没有隐藏');
      assert(document.activeElement === follow(), '关注按钮丢失焦点');
      follow().click();
      await until(() => root.querySelector('[aria-label="粉丝 2"]'));
      assert(root.querySelector('[aria-label="粉丝 2"]'), '粉丝数未恢复');
      assert(root.querySelectorAll('.d-post').length === 2, '互关动态未恢复');
    });
    await test('默认头像和损坏头像使用文字后备，不显示破图', () => {
      profile();
      let portrait = root.querySelector('.d-profile .d-avatar');
      assert(portrait?.textContent === '林', '默认头像应有文字后备');
      const users = db.read('users');
      users.find(u => u.id === 'u1').avatar = 'https://example.invalid/portrait.png';
      db.save('users', users);
      mounted.render();
      portrait = root.querySelector('.d-profile .d-avatar');
      portrait.querySelector('img').dispatchEvent(new Event('error'));
      assert(portrait.textContent === '林' && !portrait.querySelector('img'), '图片失败后没有显示文字后备');
    });
    await test('storage 重绘保留粉丝名单及当前用户链接焦点', () => {
      profile();
      root.querySelector('[aria-label="粉丝 2"]').click();
      const identity = root.querySelector('a[href="user.html?id=u3"]');
      identity.focus();
      window.dispatchEvent(new StorageEvent('storage', { key: db.keys.follows }));
      assert(root.querySelector('h2').textContent === 'TA 的粉丝', '名单视图丢失');
      assert(document.activeElement.getAttribute('href') === 'user.html?id=u3', '名单链接焦点丢失');
    });
    await test('两种 feed、跨页关系更新和动态按钮焦点', () => {
      feed();
      assert(root.querySelectorAll('.d-post').length === 9, '全站动态数量错误');
      [...root.querySelectorAll('.d-tab')].find(b => b.textContent === '关注动态').click();
      assert(root.querySelectorAll('.d-post').length === 2, '关注动态数量错误');
      const like = root.querySelector('.like');
      like.focus();
      db.save('follows', [...db.read('follows'), { followerId: 'u2', followeeId: 'u3', createTime: '2026-12-01T00:00:00Z' }]);
      window.dispatchEvent(new StorageEvent('storage', { key: db.keys.follows }));
      assert(root.querySelectorAll('.d-post').length === 4, '跨页关注未刷新');
      assert(root.querySelector('.d-tab[aria-pressed="true"]').textContent === '关注动态', '关注视图丢失');
      assert(document.activeElement === root.querySelector('.like'), '动态按钮焦点丢失');
    });
    await test('无关注空态和游客关注流分别给出正确入口', () => {
      db.save('follows', []);
      feed();
      root.querySelectorAll('.d-tab')[1].click();
      assert(root.querySelector('.d-empty a').getAttribute('href') === 'user.html?view=people', '无关注未引导名录');
      db.save('session', null);
      mounted.render();
      assert(root.querySelector('.d-empty a').getAttribute('href') === 'login.html', '游客未引导登录');
    });
    await test('无效用户不会回退到当前账号', () => {
      history.replaceState(null, '', '?id=missing');
      profile();
      assert(root.textContent.includes('不可访问'), '无效用户未显示错误');
      assert(!root.querySelector('.d-profile'), '无效用户回退到了账号主页');
    });
    await test('用户 HTML 当成文字显示，不创建可执行元素', () => {
      const users = db.read('users');
      users.find(u => u.id === 'u1').nickname = '<img src=x onerror=alert(1)>';
      users.find(u => u.id === 'u1').bio = '<script>alert(1)</script>';
      db.save('users', users);
      profile();
      assert(root.querySelector('h1').textContent === '<img src=x onerror=alert(1)>', '昵称未原样显示');
      assert(!root.querySelector('script,[onerror]'), '用户 HTML 被解释为元素');
    });
    await test('点赞重建卡片后仍使用本地种子配图且不修改存储 URL', async () => {
      profile();
      const originalImages = JSON.stringify(db.read('posts').find(p => p.id === 'p1').images);
      assert(root.querySelector('.post-gallery img').getAttribute('src') === 'assets/szu-campus.png', '初次渲染未使用本地图');
      root.querySelector('.like').click();
      await until(() => root.querySelector('.like').getAttribute('aria-pressed') === 'true');
      assert(root.querySelector('.post-gallery img')?.getAttribute('src') === 'assets/szu-campus.png', '点赞重绘把本地图片换回了远程地址');
      assert(JSON.stringify(db.read('posts').find(p => p.id === 'p1').images) === originalImages, 'D 改写了公共动态图片数据');
      assert(root.querySelector('.d-author-link'), '重绘后作者入口丢失');
    });
    await test('120 字符中英文兴趣标签完整换行，不撑出或被资料卡裁切', () => {
      const users = db.read('users');
      users.find(u => u.id === 'u1').tags = ['兴'.repeat(120), 'a'.repeat(120)];
      db.save('users', users);
      profile();
      const boundary = root.querySelector('.d-tags').getBoundingClientRect();
      for (const tag of root.querySelectorAll('.d-tags .tag')) {
        const rect = tag.getBoundingClientRect();
        assert(rect.right <= boundary.right + 1 && rect.left >= boundary.left - 1, '长标签超出了资料卡边界');
        assert(tag.scrollWidth <= tag.clientWidth + 1, '标签文字被横向裁切');
        assert(rect.height > parseFloat(getComputedStyle(tag).lineHeight) * 2, '长标签没有完整换行');
      }
    });
  } finally {
    mounted?.destroy();
    for (const [key, value] of Object.entries(originals)) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
    history.replaceState(null, '', originalURL);
    root.replaceChildren();
    notice.replaceChildren();
    document.getElementById('result').textContent = `${passed} passed / ${failed} failed`;
    document.title = `D UI: ${passed} passed / ${failed} failed`;
  }
})();
