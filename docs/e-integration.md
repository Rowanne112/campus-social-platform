# E 模块接入说明

本分支交付的是接上 main 地基后的创新亮点，**不是** 12-01 无 `theme.css` / `data.js` 时的独立演示版。

## 文件

| 文件 | 职责 |
|---|---|
| `search.html` + `js/e-search.js` | 用户 / 动态关键词搜索，支持 `?q=` |
| `settings.html` + `js/e-settings.js` | 夜间模式开关与键值展示 |
| `checkin.html` + `js/e-checkin.js` | 连续 / 累计 / 月历 / 今日不可重复 |
| `js/e-theme.js` | 读写 `campus_theme`，写 `html[data-theme]` |
| `js/e-data.js` | demo fallback only，不写 localStorage |
| `js/e-ui.js` | 全站 header 昵称与菜单 |
| `css/e-innovation.css` | 仅零件样式，颜色走 A 的变量 |
| `docs/demo-script.md` | 演示顺序、测试账号、待联调项 |

## 新增键（仅这两个）

- `campus_theme`：`'light'` / `'dark'`
- `campus_checkin`：`{ version: 1, records: { "<userId>": ["YYYY-MM-DD"] } }`；未登录用 `_guest`

不改：`campus_users` / `campus_posts` / `campus_comments` / `campus_follows` / `campus_session`。

## 给 A

```html
<script src="js/e-theme.js"></script>
<link rel="stylesheet" href="css/theme.css">
```

夜间模式 = 给 `<html>` 设置 `data-theme="dark"`。不要再做一套全站皮肤。

登录、注册、个人主页、用户管理已挂 `e-theme.js`，与搜索/设置/打卡共用 `campus_theme`。
