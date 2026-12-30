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
      assert(notice.textContent.includes('account'), '应提示身份变化后重新操作');
    });
    await test('重复的旧关注按钮保持关注意图，不会反向取关', async () => {
      db.save('follows', []);
      profile();
      const stale = follow();
      // 模拟同一账号另一页先写入，storage 尚未重绘当前旧按钮。
      db.save('follows', [{ followerId: 'u2', followeeId: 'u1', createTime: '2026-12-01T00:00:00Z' }]);
      stale.click();
      await until(() => notice.textContent.includes('Following'));
      assert(CampusSocial.isFollowing('u1'), '关注意图被错误反转');
    });
    await test('关注与取关同时更新粉丝数、可见动态和焦点', async () => {
      profile();
      follow().focus();
      follow().click();
      await until(() => root.querySelector('[aria-label="Followers 1"]'));
      assert(root.querySelector('[aria-label="Followers 1"]'), '粉丝数未减少');
      assert(root.querySelectorAll('.d-post').length === 1, '好友动态没有隐藏');
      assert(document.activeElement === follow(), '关注按钮丢失焦点');
      follow().click();
      await until(() => root.querySelector('[aria-label="Followers 2"]'));
      assert(root.querySelector('[aria-label="Followers 2"]'), '粉丝数未恢复');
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
      root.querySelector('[aria-label="Followers 2"]').click();
      const identity = root.querySelector('a[href="user.html?id=u3"]');
      identity.focus();
      window.dispatchEvent(new StorageEvent('storage', { key: db.keys.follows }));
      assert(root.querySelector('h2').textContent === 'Followers', '名单视图丢失');
      assert(document.activeElement.getAttribute('href') === 'user.html?id=u3', '名单链接焦点丢失');
    });
    await test('两种 feed、跨页关系更新和动态按钮焦点', () => {
      feed();
      assert(root.querySelectorAll('.d-post').length === 9, '全站动态数量错误');
      [...root.querySelectorAll('.d-tab')].find(b => b.textContent === 'Following').click();
      assert(root.querySelectorAll('.d-post').length === 2, '关注动态数量错误');
      const like = root.querySelector('.like');
      like.focus();
      db.save('follows', [...db.read('follows'), { followerId: 'u2', followeeId: 'u3', createTime: '2026-12-01T00:00:00Z' }]);
      window.dispatchEvent(new StorageEvent('storage', { key: db.keys.follows }));
      assert(root.querySelectorAll('.d-post').length === 4, '跨页关注未刷新');
      assert(root.querySelector('.d-tab[aria-pressed="true"]').textContent === 'Following', '关注视图丢失');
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
      assert(root.textContent.includes('unavailable'), '无效用户未显示错误');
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
    await test('A malformed interests field cannot hide the profile', () => {
      const users = db.read('users');
      users[0].tags = 'invalid';
      db.save('users', users);
      profile();
      assert(root.querySelector('.d-profile'), 'Profile did not render');
    });
    await test('The selected list survives refresh and switching back to posts', () => {
      profile();
      root.querySelector('[data-focus="stat:following"]').click();
      assert(new URL(location.href).searchParams.get('view') === 'following', 'Missing list URL');
      mounted.destroy();
      profile();
      assert(root.querySelector('.d-person'), 'List was lost on reload');
      root.querySelector('[data-focus="back-posts"]').click();
      assert(!new URL(location.href).searchParams.has('view'), 'Stale list URL');
    });
    await test('A stale like cannot vote as the next account', () => {
      profile();
      const before = JSON.stringify(db.read('posts'));
      db.save('session', { userId: 'u4' });
      root.querySelector('.like').click();
      assert(JSON.stringify(db.read('posts')) === before, 'Changed another account’s likes');
    });
    await test('An outdated Like button cannot undo a like from another tab', () => {
      profile();
      const posts = db.read('posts');
      posts.find(post => post.id === 'p1').likes.push('u2');
      db.save('posts', posts);
      root.querySelector('.like').click();
      assert(db.read('posts').find(post => post.id === 'p1').likes.includes('u2'), 'Stale like reversed the vote');
      assert(root.querySelector('.like').getAttribute('aria-pressed') === 'true', 'Vote was not refreshed');
    });
    // Exercise the real entry points. A standalone mount cannot catch a missing toolbar binding.
    async function withPage(url, ready, check) {
      const frame = document.createElement('iframe');
      frame.hidden = true;
      frame.src = url;
      document.body.append(frame);
      try {
        await until(() => frame.contentDocument?.querySelector(ready));
        await check(frame.contentDocument);
      } finally {
        frame.remove();
      }
    }
    for (const url of ['index.html', 'feed.html']) {
      await test(url + ' switches the real stream and retains the author link after a like', async () => {
        await withPage(url, '#stream .like', async doc => {
          const ids = () => Array.from(doc.querySelectorAll('#stream [data-post-id]'), n => n.dataset.postId);
          assert(ids().length === 9, 'Expected nine visible posts');
          doc.querySelector('[data-mode="following"]').click();
          assert(ids().join(',') === 'p1,p5', 'Incorrect following feed');
          doc.querySelector('.like').click();
          await until(() => doc.querySelector('.like[aria-pressed="true"]'));
          assert(doc.querySelector('#stream .d-author-link')?.getAttribute('href') === 'user.html?id=u1', 'Missing profile link');
          doc.querySelector('[data-mode="all"]').click();
          assert(ids().length === 9, 'All posts did not return');
        });
      });
    }
    await test('Damaged comment storage remains intact on submit', async () => {
      localStorage.setItem(db.keys.comments, '[');
      await withPage('post-detail.html?id=p1', '#article .like', async doc => {
        const input = doc.querySelector('#reply');
        input.value = 'Keep my draft';
        doc.querySelector('#reply-form').requestSubmit();
        await until(() => !input.disabled);
        assert(input.value === 'Keep my draft', 'Draft lost');
        assert(localStorage.getItem(db.keys.comments) === '[', 'Damaged storage overwritten');
      });
    });
    await test('Comments are saved once and the next account cannot see a previous draft', async () => {
      await withPage('post-detail.html?id=p1', '#article .like', async doc => {
        const input = doc.querySelector('#reply');
        input.value = '   ';
        doc.querySelector('#reply-form').requestSubmit();
        assert(db.read('comments').length === 2, 'Blank comment was stored');
        input.value = 'One comment';
        doc.querySelector('#reply-form').requestSubmit();
        await until(() => doc.querySelector('#reply-count').textContent === '3');
        assert(db.read('comments').at(-1).userId === 'u2', 'Wrong comment author');
        input.value = 'Private draft';
        db.save('session', { userId: 'u3' });
        await until(() => input.value === '');
        const stamp = doc.querySelector('.reply time');
        assert(stamp.previousSibling.textContent.trim() === '·', 'Missing author and time separator');
      });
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
