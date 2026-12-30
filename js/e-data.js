/*
 * e-data.js — demo fallback only
 *
 * 仅当 C 的 campus_users / campus_posts 为空（或 js/data.js 未加载）时，
 * 搜索页在内存里读这份种子。字段对齐 README：user / post / comment。
 * 本文件绝不写 localStorage。
 */
(function (global) {
  'use strict';

  var users = [
    {
      id: 'u1',
      sid: '2026000001',
      nickname: 'Lin Xiaoman',
      avatar: 'assets/avatar-default.svg',
      bio: 'I take my camera on every walk.',
      tags: ['CampusPhotos'],
      pwdHash: 'demo-fallback-only',
      role: 'user',
      status: 'active',
      regTime: '2026-09-01T08:00:00',
      lastActive: '2026-12-03T09:00:00',
      views: 0
    },
    {
      id: 'u2',
      sid: '2026000002',
      nickname: 'Peng Jianxin',
      avatar: 'assets/avatar-default.svg',
      bio: 'Coding at Liyuan',
      tags: ['Study'],
      pwdHash: 'demo-fallback-only',
      role: 'user',
      status: 'active',
      regTime: '2026-09-01T08:00:00',
      lastActive: '2026-12-03T10:00:00',
      views: 0
    },
    {
      id: 'u3',
      sid: '2026000003',
      nickname: 'Ahe',
      avatar: 'assets/avatar-default.svg',
      bio: 'See you at the track!',
      tags: ['Sports'],
      pwdHash: 'demo-fallback-only',
      role: 'user',
      status: 'active',
      regTime: '2026-09-01T08:00:00',
      lastActive: '2026-12-03T11:00:00',
      views: 0
    },
    {
      id: 'u4',
      sid: '2026000004',
      nickname: 'Nanfeng',
      avatar: 'assets/avatar-default.svg',
      bio: 'I photograph buildings that catch my eye.',
      tags: ['CampusPhotos'],
      pwdHash: 'demo-fallback-only',
      role: 'user',
      status: 'active',
      regTime: '2026-09-01T08:00:00',
      lastActive: '2026-12-03T12:00:00',
      views: 0
    },
    {
      id: 'u5',
      sid: '2026000005',
      nickname: 'Campus Circle Admin',
      avatar: 'assets/avatar-default.svg',
      bio: 'Keeping Campus Circle running',
      tags: ['CampusLife'],
      pwdHash: 'demo-fallback-only',
      role: 'admin',
      status: 'active',
      regTime: '2026-09-01T08:00:00',
      lastActive: '2026-12-03T08:00:00',
      views: 0
    }
  ];

  var posts = [
    {
      id: 'p1',
      authorId: 'u1',
      text: 'Liyuan from above\nI took a walk around the central lawn today. This is my favorite view of campus. Which route do you take to class?',
      images: [],
      createTime: '2026-12-03T08:00:00',
      likes: ['u3', 'u4'],
      topic: 'CampusPhotos',
      visibility: 'public'
    },
    {
      id: 'p2',
      authorId: 'u2',
      text: 'One seat left at my study table tonight\nI’m reviewing DOM events and local storage. Anyone want to work on the web assignment together?',
      images: [],
      createTime: '2026-12-03T07:00:00',
      likes: [],
      topic: 'Study',
      visibility: 'public'
    },
    {
      id: 'p3',
      authorId: 'u3',
      text: 'Meet me at the track at 6 pm for an easy 3 km run. Go at your own pace and we’ll stretch together afterward!',
      images: [],
      createTime: '2026-12-03T06:00:00',
      likes: [],
      topic: 'Sports',
      visibility: 'public'
    },
    {
      id: 'p4',
      authorId: 'u4',
      text: 'Blue skies over the lecture halls. Every turn gives you a different view.',
      images: [],
      createTime: '2026-12-03T05:00:00',
      likes: [],
      topic: 'CampusPhotos',
      visibility: 'public'
    },
    {
      id: 'p5',
      authorId: 'u1',
      text: 'Let’s photograph the campus buildings tomorrow afternoon. Meet at our usual spot!',
      images: [],
      createTime: '2026-12-03T04:00:00',
      likes: [],
      topic: 'CampusPhotos',
      visibility: 'friends'
    },
    {
      id: 'p8',
      authorId: 'u3',
      text: 'We need one more player for badminton doubles this weekend. Leave a comment if you’re in!',
      images: [],
      createTime: '2026-12-03T01:00:00',
      likes: [],
      topic: 'Sports',
      visibility: 'public'
    },
    {
      id: 'p9',
      authorId: 'u5',
      text: 'Welcome to Campus Circle! Share your first story from Liyuan here.',
      images: [],
      createTime: '2026-12-03T00:00:00',
      likes: [],
      topic: 'CampusLife',
      visibility: 'public'
    }
  ];

  var comments = [
    {
      id: 'c0',
      postId: 'p1',
      userId: 'u3',
      text: 'The path around the lawn! I love it in the evening.',
      createTime: '2026-12-03T08:10:00'
    },
    {
      id: 'c1',
      postId: 'p1',
      userId: 'u4',
      text: 'What a beautiful view!',
      createTime: '2026-12-03T08:12:00'
    }
  ];

  function freezeAll(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.freeze(value);
      Object.keys(value).forEach(function (key) {
        freezeAll(value[key]);
      });
    }
    return value;
  }

  freezeAll(users);
  freezeAll(posts);
  freezeAll(comments);

  global.EFallback = {
    /* demo fallback only：只读，禁止写入 localStorage */
    label: 'demo fallback only',
    users: users,
    posts: posts,
    comments: comments,
    getUser: function (id) {
      return users.filter(function (u) {
        return u.id === id;
      })[0] || null;
    }
  };
})(window);
