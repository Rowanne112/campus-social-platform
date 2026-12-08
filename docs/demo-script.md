# 演示脚本（E · 创新亮点）

> 负责人：刘名芝（组长 E） · 队名：五 w 匠队 / World Wide Web Working Wright  
> 状态：**E 三个页面已接 main 的 `css/theme.css` + `js/data.js`，不是 12-01 的独立演示版。**  
> 全站联调尚未完成：`index.html`（A）以及 C 的 `feed.html` / `compose.html` / `post-detail.html` 远端仍可能 404。卡住时用文末备用截图位，不要现场假装首页已通。

建议用本地静态服务打开（避免 `file://` 下 localStorage 各页互不相通），例如在仓库根目录：

```bash
npx --yes serve -p 4173
```

然后访问 `http://127.0.0.1:4173/search.html`。

---

## 一、打开顺序

| 步 | 页面 | 谁的模块 | 预期 | 若 404 |
|---|---|---|---|---|
| 1 | `login.html` | B，已合入 main | 能登录种子账号 | — |
| 2 | `search.html` | E | 用户/动态可搜，有 C 种子时数据源显示 localStorage | — |
| 3 | `settings.html` | E | 一键夜间，刷新保持 | — |
| 4 | `checkin.html` | E | 签到、连续/累计、月历、今日不可重复 | — |
| 5 | `profile.html` | B | 登录后看自己的资料和历史动态 | — |
| 6 | `index.html` | A | **待联调** | 用备用截图「首页」 |
| 7 | `compose.html` → `feed.html` / `post-detail.html` | C 页面 | **待联调**（`js/data.js`、`js/posts.js` 已在，html 未到） | 用备用截图「发帖 / 点赞」 |
| 8 | `user.html` | D | **待联调** | 用备用截图「关注」 |

E 页顶栏仍保留「首页」「发动态」链接，方便以后接上；现在点进去 404 是预期，不是 E 的回归。

---

## 二、两个测试账号

种子来自 C 的 `js/data.js`。密码均为 `Campus2026!`（`pwdHash` 为该明文的 SHA-256）。

| 角色 | 学号 | 昵称 | 说明 |
|---|---|---|---|
| 账号 1 | `2026000001` | 林小满 | 发过「荔园」校园随拍；与彭坚鑫互关 |
| 账号 2 | `2026000002` | 彭坚鑫 | 发过「自习桌」学习日常 |

管理员备选：学号 `2026000005`，昵称「校园圈管理员」，同密码，用于 B 的 `admin-users.html`。

登录路径：打开 `login.html` → 填学号和密码 → 进入 `profile.html`。

---

## 三、推荐讲解路径（能点的先点）

1. **登录** 林小满（`2026000001` / `Campus2026!`）。
2. **发现**：打开 `search.html`，确认顶部数据源为「localStorage（C 的正式数据）」。
   - 点快捷词「荔园」→ 命中林小满的动态。
   - 点「林小满」→ 同学卡片 + 其动态。
   - 点「自习」→ 彭坚鑫的动态。
   - 也可直接打开 `search.html?q=校园随拍`。
3. **夜间**：`settings.html` 拨开关，或点顶栏「夜/日」。再开 `search.html`、`checkin.html`，配色应保持；刷新仍在。
4. **打卡**：`checkin.html` 点「今日签到」→ 连续 1 天、月历今天格「已签」、按钮变「今日已签到」且不可再点。刷新后仍在。
5. **发帖 → 点赞 → 关注**（C/D 页面未合入前不要硬走）：
   - 发帖：待 `compose.html`。种子里已有林小满/彭坚鑫的帖，搜索页可当「已经发过」展示。
   - 点赞：待 `post-detail.html` / `feed.html`。种子帖 `p1` 已被 u3、u4 点赞，搜索卡片上能看到赞数。
   - 关注：待 `user.html`。种子里 u1↔u2 互关，u3 关注 u1；好友可见帖 `p5` 仅互关双方能在搜索里看到。

---

## 四、卡住时备用截图位

演示现场若 A/C/D 页面 404，切到本仓库 `docs/screenshots/`（可先空着，彩排时补）：

| 文件名 | 拍什么 |
|---|---|
| `home-feed.png` | A 首页动态流（待 A） |
| `compose-publish.png` | C 发布页填好正文后的状态（待 C html） |
| `post-like.png` | 点赞后的动态卡片（待 C html） |
| `follow-user.png` | D 他人主页关注按钮（待 D） |
| `search-liyuan.png` | E 搜索「荔园」命中结果（本模块可先拍） |
| `theme-dark.png` | E 设置页夜间模式（本模块可先拍） |
| `checkin-today.png` | E 签到后的月历（本模块可先拍） |

不要用独立演示版的旧截图冒充全站联调。

---

## 五、给其他成员的一句话

- **A**：每个页面 `<head>` 加 `<script src="js/e-theme.js"></script>`（放在 `css/theme.css` 前）。公共 header 的 `#themeToggle` 会被自动绑定。换色已由你的 `[data-theme="dark"]` 变量完成。
- **C**：搜索只读 `campus_users` / `campus_posts` / `campus_comments`，空数组时才 fallback，fallback 不写库。
- **B/D**：E 不改你们的键名；签到按 `campus_session.userId` 分桶。
