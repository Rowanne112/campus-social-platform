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
      nickname: '林小满',
      avatar: 'assets/avatar-default.svg',
      bio: '喜欢带着相机散步',
      tags: ['校园随拍'],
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
      nickname: '彭坚鑫',
      avatar: 'assets/avatar-default.svg',
      bio: '在荔园写代码',
      tags: ['学习日常'],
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
      nickname: '阿禾',
      avatar: 'assets/avatar-default.svg',
      bio: '运动场见',
      tags: ['运动搭子'],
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
      nickname: '南风',
      avatar: 'assets/avatar-default.svg',
      bio: '收集好看的建筑',
      tags: ['校园随拍'],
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
      nickname: '校园圈管理员',
      avatar: 'assets/avatar-default.svg',
      bio: '校园圈值日生',
      tags: ['校园生活'],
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
      text: '从高处看，荔园藏着一片绿。绕着中央草坪走了一圈，把今天最喜欢的校园视角分享给大家。',
      images: [],
      createTime: '2026-12-03T08:00:00',
      likes: ['u3', 'u4'],
      topic: '校园随拍',
      visibility: 'public'
    },
    {
      id: 'p2',
      authorId: 'u2',
      text: '今晚的自习桌还空一个位置。准备复习 DOM 事件和本地存储，有一起写 Web 作业的吗？',
      images: [],
      createTime: '2026-12-03T07:00:00',
      likes: [],
      topic: '学习日常',
      visibility: 'public'
    },
    {
      id: 'p3',
      authorId: 'u3',
      text: '傍晚六点，田径场慢跑三公里。按自己的速度跑，结束后一起拉伸！',
      images: [],
      createTime: '2026-12-03T06:00:00',
      likes: [],
      topic: '运动搭子',
      visibility: 'public'
    },
    {
      id: 'p4',
      authorId: 'u4',
      text: '蓝天下的教学楼，转个弯就是另一幅画。',
      images: [],
      createTime: '2026-12-03T05:00:00',
      likes: [],
      topic: '校园随拍',
      visibility: 'public'
    },
    {
      id: 'p5',
      authorId: 'u1',
      text: '明天下午一起去拍校园建筑吧，老地方见。',
      images: [],
      createTime: '2026-12-03T04:00:00',
      likes: [],
      topic: '校园随拍',
      visibility: 'friends'
    },
    {
      id: 'p8',
      authorId: 'u3',
      text: '周末羽毛球双打还差一位，想来的同学评论里见。',
      images: [],
      createTime: '2026-12-03T01:00:00',
      likes: [],
      topic: '运动搭子',
      visibility: 'public'
    },
    {
      id: 'p9',
      authorId: 'u5',
      text: '欢迎来到校园圈！在这里记录第一条属于你的荔园日常吧。',
      images: [],
      createTime: '2026-12-03T00:00:00',
      likes: [],
      topic: '校园生活',
      visibility: 'public'
    }
  ];

  var comments = [
    {
      id: 'c0',
      postId: 'p1',
      userId: 'u3',
      text: '绕草坪那条！傍晚特别舒服。',
      createTime: '2026-12-03T08:10:00'
    },
    {
      id: 'c1',
      postId: 'p1',
      userId: 'u4',
      text: '这个视角好漂亮。',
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
