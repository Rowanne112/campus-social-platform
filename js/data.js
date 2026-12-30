/* 全组共享：时间用 ISO 8601，id 为字符串，likes 存用户 id。
 * campus_session = { userId }；无会话即游客。好友定义为双向关注。
 * 教学种子用户的 pwdHash 为 Campus2026! 的 SHA-256 十六进制摘要。
 * 教学恢复码为 Campus-recover-2026（recoveryHash 同源算法）。
 * 校园配图来自深圳大学官网「校园风光 / 粤海校区」。
 */
window.CampusData = (() => {
  'use strict';
  const keys = Object.freeze({
    users: 'campus_users',
    posts: 'campus_posts',
    comments: 'campus_comments',
    follows: 'campus_follows',
    session: 'campus_session',
  });
  const base = Date.now() - 1000 * 60 * 18;
  const time = (hours) => new Date(base - hours * 3600000).toISOString();
  const users = [
    ['Lin Xiaoman', 'I take my camera on every walk.', 'CampusPhotos'],
    ['Peng Jianxin', 'Coding at Liyuan', 'Study'],
    ['Ahe', 'See you at the track!', 'Sports'],
    ['Nanfeng', 'I photograph buildings that catch my eye.', 'CampusPhotos'],
    ['Campus Circle Admin', 'Keeping Campus Circle running', 'CampusLife'],
  ].map(([nickname, bio, tag], i) => ({
    id: 'u' + (i + 1),
    sid: String(2026000001 + i),
    nickname,
    bio,
    tags: [tag],
    avatar: 'assets/avatar-default.svg',
    role: i === 4 ? 'admin' : 'user',
    pwdHash: 'c7477ec3bfa2aadb7452e8f08b606f024a036946fb2812fd5057c7a7e16bfc52',
    status: 'active',
    regTime: time(240),
    lastActive: time(i),
    views: 0,
    recoveryHash:
      '45b1c088f7007234e2018b4e1ba016e57b3e8d014d24480ece53e7a2ca4149d6',
  }));
  const posts = [
    [
      'u1',
      'Liyuan from above\nI took a walk around the central lawn today. This is my favorite view of campus. Which route do you take to class?',
      'CampusPhotos',
      'public',
      'https://www.szu.edu.cn/images/my/240626campusview9.jpg',
    ],
    [
      'u2',
      'One seat left at my study table tonight\nI’m reviewing DOM events and local storage. Anyone want to work on the web assignment together?',
      'Study',
      'public',
    ],
    [
      'u3',
      'Meet me at the track at 6 pm for an easy 3 km run. Go at your own pace and we’ll stretch together afterward!',
      'Sports',
      'public',
    ],
    [
      'u4',
      'Blue skies over the lecture halls. Every turn gives you a different view.',
      'CampusPhotos',
      'public',
      'https://www.szu.edu.cn/images/my/240626campusview6.jpg',
    ],
    ['u1', 'Let’s photograph the campus buildings tomorrow afternoon. Meet at our usual spot!', 'CampusPhotos', 'friends'],
    [
      'u4',
      'I always stop for one more photo when I pass the stone campus sign.',
      'CampusPhotos',
      'public',
      'https://www.szu.edu.cn/images/my/240626campusview12.jpg',
    ],
    [
      'u2',
      'Note to self: test photo uploads on a phone next time we run the site together.',
      'Study',
      'private',
    ],
    [
      'u3',
      'We need one more player for badminton doubles this weekend. Leave a comment if you’re in!',
      'Sports',
      'public',
    ],
    [
      'u5',
      'Welcome to Campus Circle! Share your first story from Liyuan here.',
      'CampusLife',
      'public',
    ],
  ].map(([authorId, text, topic, visibility, photo], i) => ({
    id: 'p' + (i + 1),
    authorId,
    text,
    topic,
    visibility,
    images: photo ? [photo] : [],
    createTime: time(i * 3),
    likes: i === 0 ? ['u3', 'u4'] : [],
  }));
  const comments = [
    ['u3', 'The path around the lawn! I love it in the evening.'],
    ['u4', 'What a beautiful view!'],
  ].map(([userId, text], i) => ({
    id: 'c' + i,
    postId: 'p1',
    userId,
    text,
    createTime: new Date(base + (i + 1) * 60000).toISOString(),
  }));
  const follows = [
    ['u1', 'u2'],
    ['u2', 'u1'],
    ['u3', 'u1'],
  ].map(([followerId, followeeId]) => ({
    followerId,
    followeeId,
    createTime: time(48),
  }));
  const save = (name, value) => {
    localStorage.setItem(keys[name], JSON.stringify(value));
  };
  const read = (name) => {
    try {
      let raw = localStorage.getItem(keys[name]);
      if (
        raw === null &&
        name === 'session' &&
        typeof sessionStorage !== 'undefined'
      ) {
        raw = sessionStorage.getItem(keys.session);
      }
      if (raw === null) return name === 'session' ? null : [];
      const value = JSON.parse(raw);
      if (name === 'session')
        return value && typeof value === 'object' && !Array.isArray(value)
          ? value
          : null;
      return Array.isArray(value) ? value : [];
    } catch (e) {
      return name === 'session' ? null : [];
    }
  };
  // Match each original demo field exactly so edited fields and custom records survive.
  const previousDemo = {
    users: {
      u1: { nickname: '林小满', bio: '喜欢带着相机散步', tags: ['校园随拍'] },
      u2: { nickname: '彭坚鑫', bio: '在荔园写代码', tags: ['学习日常'] },
      u3: { nickname: '阿禾', bio: '运动场见', tags: ['运动搭子'] },
      u4: { nickname: '南风', bio: '收集好看的建筑', tags: ['校园随拍'] },
      u5: { nickname: '校园圈管理员', bio: '校园圈值日生', tags: ['校园生活'] },
    },
    posts: {
      p1: { text: '从高处看，荔园藏着一片绿。\n绕着中央草坪走了一圈，把今天最喜欢的校园视角分享给大家。你平时从哪条路去上课？', topic: '校园随拍' },
      p2: { text: '今晚的自习桌还空一个位置\n准备复习 DOM 事件和本地存储，有一起写 Web 作业的吗？', topic: '学习日常' },
      p3: { text: '傍晚六点，田径场慢跑三公里。按自己的速度跑，结束后一起拉伸！', topic: '运动搭子' },
      p4: { text: '蓝天下的教学楼，转个弯就是另一幅画。', topic: '校园随拍' },
      p5: { text: '明天下午一起去拍校园建筑吧，老地方见。', topic: '校园随拍' },
      p6: { text: '路过校名石，总想再按一次快门。', topic: '校园随拍' },
      p7: { text: '给自己留个备忘：下次联调要试一下手机上传照片。', topic: '学习日常' },
      p8: { text: '周末羽毛球双打还差一位，想来的同学评论里见。', topic: '运动搭子' },
      p9: { text: '欢迎来到校园圈！在这里记录第一条属于你的荔园日常吧。', topic: '校园生活' },
    },
    comments: {
      c0: { text: '绕草坪那条！傍晚特别舒服。' },
      c1: { text: '这个视角好漂亮。' },
    },
  };

  function upgradeDemo(name, defaults) {
    const records = read(name);
    let changed = false;
    for (const record of records) {
      const seed = defaults.find(item => item.id === record?.id);
      if (!seed) continue;
      const old = previousDemo[name][seed.id];
      if (!old) continue;
      for (const [field, value] of Object.entries(old)) {
        if (JSON.stringify(record[field]) === JSON.stringify(value)) {
          record[field] = seed[field];
          changed = true;
        }
      }
    }
    if (changed) save(name, records);
  }

  for (const [name, records] of Object.entries({
    users,
    posts,
    comments,
    follows,
  })) {
    try {
      if (localStorage.getItem(keys[name]) === null) {
        save(name, records);
      } else if (previousDemo[name]) {
        upgradeDemo(name, records);
      }
    } catch (error) {
      // Keep existing records available if the browser cannot persist the upgrade.
      console.warn('Could not initialize demo data for ' + name, error);
    }
  }
  const seedRecovery =
    '45b1c088f7007234e2018b4e1ba016e57b3e8d014d24480ece53e7a2ca4149d6';
  {
    const storedUsers = read('users');
    let patched = false;
    for (const user of storedUsers) {
      if (user && /^u[1-5]$/.test(user.id) && !user.recoveryHash) {
        user.recoveryHash = seedRecovery;
        patched = true;
      }
    }
    if (patched) save('users', storedUsers);
  }
  function currentUser() {
    const session = read('session');
    if (!session || !session.userId) return null;
    const found = read('users').find((u) => u && u.id === session.userId);
    if (!found || found.status !== 'active') return null;
    return found;
  }
  function visiblePosts() {
    const me = currentUser()?.id;
    const follows = read('follows');
    const followsUser = (from, to) =>
      follows.some(
        (f) => f && f.followerId === from && f.followeeId === to,
      );
    return read('posts')
      .filter(
        (p) =>
          p &&
          (p.visibility === 'public' ||
            (me &&
              (p.authorId === me ||
                (p.visibility === 'friends' &&
                  followsUser(me, p.authorId) &&
                  followsUser(p.authorId, me))))),
      )
      .map((p) => ({
        ...p,
        text: typeof p.text === 'string' ? p.text : '',
        images: Array.isArray(p.images) ? p.images : [],
        likes: Array.isArray(p.likes) ? p.likes : [],
      }))
      .sort((a, b) => Date.parse(b.createTime) - Date.parse(a.createTime));
  }
  return { keys, read, save, currentUser, visiblePosts };
})();
