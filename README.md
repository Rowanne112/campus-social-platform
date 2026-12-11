# Campus Social Platform 校园生活交友平台

> 深圳大学《基于Web的编程》课程大作业 · **题目一：校园生活交友平台**
> 队名：**五 w 匠队 / World Wide Web Working Wright**（五个 W，wright = 工匠）
> 组长：E（唯一提交人） · 技术栈：HTML5 + CSS3 + JavaScript（纯前端，`localStorage` 模拟数据，无后端）

## 本地预览

不要双击 html。在仓库根目录：

```bash
python -m http.server 4173
```

打开 http://127.0.0.1:4173/ （首页动态流）。演示账号学号 `2026000001` / `2026000002`，密码 `Campus2026!`。

数据层自检：`node tests/data.test.js`

## 这是什么项目

一个类似微博 / 小红书的校园社交平台静态站点。游客可浏览公开动态；注册用户可发帖、点赞、评论、关注他人、切换信息流。五人各负责一个独立前端模块，最后整合成完整站点。

## 技术栈与约束

| 项 | 说明 |
|---|---|
| 前端 | 原生 HTML5 + CSS3 + JS，**不用 Vue / React / 任何框架** |
| 数据 | `localStorage` 模拟后端，统一在 `js/data.js` 定义字段与种子数据 |
| 编码 | 全站 UTF-8，防中文乱码 |
| 浏览器 | 至少 Chrome、Edge 可打开；适配桌面 / 平板 / 手机宽度 |
| 图片 | 优先用链接 URL 或 tiny 图转 base64；localStorage 约 5MB，勿塞大图 |

## 目录结构与分工

```
.
├── index.html            # 首页：Logo、导航、动态流（A 主责，E 接亮点）
├── css/
│   └── theme.css         # 全站 CSS 变量：色板/字体/按钮/卡片/栅格（A 主责）
├── js/
│   └── data.js           # 统一数据字段 + localStorage 键名 + 种子数据（C 主责）
├── CONTRIBUTING.md       # 协作规则：分支、PR、提交规范
└── (以下页面由各成员建在自己分支，合并后归入根目录)
    ├── register.html / login.html / profile.html / admin-users.html   (B)
    ├── compose.html / post-detail.html / 动态卡片组件                 (C)
    ├── user.html / 关注关系 / feed 切换逻辑                            (D)
    └── search.html / settings.html / checkin 或 recommend             (E)
```

| 成员 | 独立负责模块 | 主交付 |
|---|---|---|
| A | ① 游客首页 + 全站视觉规范 | `index.html`、`css/theme.css`、公共 header/footer |
| B | ② 用户系统 | 注册/登录/个人主页/管理员封禁 |
| C | ③ 动态发布与浏览 | 发布页、时间流、详情、点赞评论删除、动态卡片组件 |
| D | ④ 互动与社交 | 他人主页、关注取关、两种 feed 切换 |
| E（组长） | ⑤ 创新亮点 + 演示统筹 | 站内搜索、夜间模式、打卡/推荐、演示脚本 |

## 数据约定（联调命门，全组共用）

`js/data.js` 统一字段 + localStorage 键名，**定下后谁也不许私自改键名**：

| 对象 | 字段 |
|---|---|
| user | `id, sid(学号), nickname, avatar, bio, tags[], pwdHash, role(user/admin), status(active/banned), regTime, lastActive, views` |
| post | `id, authorId, text, images[], createTime, likes[], topic, visibility(public/friends/private)` |
| comment | `id, postId, userId, text, createTime` |
| follow | `followerId, followeeId, createTime` |

localStorage 键名：`campus_users` / `campus_posts` / `campus_comments` / `campus_follows` / `campus_session`。
种子数据：8–10 条动态 + 4–5 个用户（含 1 个管理员），覆盖有图/无图、公开/私密、多评论。

## 硬前置（解锁全组）

1. **A 在 12-02 前交 `css/theme.css`**：色板、字体、按钮、卡片、栅格变量 + 公共 header/footer。
2. **C 在 12-02 前交 `js/data.js`**：字段表 + localStorage 键名 + 种子数据。B、D 的用户数据与关注关系都按这份写。

## 排期（内部暂定，演示 12-30）

| 阶段 | 日期 | 内容 |
|---|---|---|
| 地基 | 11-30～12-02 | A 交 theme.css、C 交 data.js，群里贴出确认 |
| 并行开发 | 12-03～12-20 | 五人各做自己模块的可点击页面 |
| 联调 | 12-21～12-24 | 完整链路跑通：游客看首页→注册登录→发帖→点赞评论→关注切 feed→亮点 |
| 报告+演示 | 12-25～12-27 | 各人 6–8 页报告，组长出演示脚本 |
| 彩排 | 12-28 | 演示前完整走一遍 |
| 演示 | 12-30（暂定） | 每人讲自己那块 |
| 提交 | 第18周 | 仅组长交一份 zip（电子版 Blackboard + 纸质） |

## 参与协作

本仓库为小组共同开发，提交前请先阅读 [`CONTRIBUTING.md`](CONTRIBUTING.md)：一人一分支、不直接推 `main`、只改自己模块，通过 Pull Request 合并。
