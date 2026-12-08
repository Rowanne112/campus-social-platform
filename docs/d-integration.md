# D 互动与社交模块接入说明

交付范围：任务墙 D-1 他人主页、D-2 关注关系与人数、D-3 两种 feed 的独立组件。只新增 D 文件，不修改 A/B/C/E 的既有文件。首页由 A 挂载后完成全站联调。

## 文件

| 文件 | 用途 |
| --- | --- |
| `user.html` | 他人主页、本人社交主页、同学名录、关注/粉丝名单 |
| `js/social.js` | `CampusSocial` 数据接口与关注写入 |
| `js/social-ui.js` | 主页渲染与可挂载首页信息流 |
| `css/social.css` | `.d-social` 范围内的页面和卡片适配样式 |
| `tests/social.test.cjs` | 无额外依赖的关注与隐私行为测试 |
| `tests/social-ui.test.html` + `tests/social-ui.browser.js` | 在浏览器运行真实 DOM 的回归测试；不是产品演示页 |

## 运行与入口

通过 HBuilder 或 VS Code Live Server 从仓库根目录预览，所有页面使用同一协议、域名和端口，才能共享 localStorage。静态文件可直接打开，但不同浏览器的 file 协议存储行为有差异，联调优先使用本地 HTTP。

- `user.html?id=u1`：林小满的主页。
- `user.html`：登录后是本人的社交主页；游客看到校园同学名录。
- `user.html?view=people`：校园同学名录。
- `user.html?id=u1&view=followers` / `view=following`：打开对应名单。
- 无效/已停用的显式 id 显示不可访问，不会误显示当前用户。

现有教学账号：学号 `2026000002`，密码 `Campus2026!`（来自 C 的种子数据）。登录由 B 的 `login.html` 完成，成功后回到 `user.html?id=u1` 验证互相关注。这里没有新增登录系统或演示账号切换器。

## A：首页接入

在首页 `<head>` 中按顺序加入；已存在的脚本/样式不要重复加载。`defer` 脚本保持这里的先后顺序。

```html
<link rel="stylesheet" href="css/theme.css">
<!-- C 若提供 posts.css，在这里加载；social.css 仅补充 D 范围样式 -->
<link rel="stylesheet" href="css/social.css">
<script defer src="js/data.js"></script>
<script defer src="js/post-card.js"></script>
<script defer src="js/social.js"></script>
<script defer src="js/social-ui.js"></script>
<script defer src="js/home-social.js"></script>
```

在首页原动态区域放一个空容器（示例 id 可按 A 习惯调整）：

```html
<section aria-label="校园动态">
  <div id="social-feed"></div>
</section>
```

由 A 在 `js/home-social.js` 调用：

```js
const socialFeed = CampusSocialUI.mountFeed(
  document.getElementById('social-feed'),
  { initialMode: 'all' }, // 或 'following'
);
// 同标签页其他模块保存数据后，可主动刷新：socialFeed.render();
// 移除组件时释放监听：socialFeed.destroy();
```

该组件拥有这个容器中的“全站动态/关注动态”按钮、状态、列表和空态。A/C 的其他时间流脚本不要同时渲染这个容器或绑定这组按钮；首页其他区域不受影响。同一容器重复挂载会先释放旧监听。

若 A 保留自己现有的整套时间流 UI，只需要 `social.js`：

```js
const posts = CampusSocial.feed(mode); // mode = 'all' 或 'following'
stream.replaceChildren(...posts.map(post => CampusPosts.card(post)));
window.addEventListener('campus:follows', renderHomeFeed);
// 还应按下文处理 storage、会话和动态变化。
```

后一种接法的空态、按钮状态、作者链接和事件清理由 A 负责。使用完整挂载组件则由 D 处理。

## B：个人主页接入

不需要替换 B 的 `profile.html`。给个人资料区加一个“关注与粉丝”入口即可进入 D 的本人社交主页：

```html
<a href="user.html">关注与粉丝</a>
```

如需在 B 的主页直接显示两个数字，加载 `social.js` 后读取：

```js
const me = CampusData.currentUser();
if (me) {
  const { following, followers } = CampusSocial.counts(me.id);
  followingCount.textContent = following;
  followersCount.textContent = followers;
  // 数字可以链接到 CampusSocial.profileURL(me.id) + '&view=following' 等。
}
```

数字不要存回 users；它们始终由关注关系推导，更新时重新读取即可。

## C：卡片和详情的作者入口

D 使用 C 的 `CampusPosts.card()`，点赞、评论数、删除仍由 C 维护。D 在卡片外增加稳定的作者主页链接，所以 C 点赞时替换内部卡片不会丢失该入口。

D 将三条已知深大种子图片 URL 映射到现有 `assets/szu-campus.png`。挂载容器中的局部 `MutationObserver` 会在 C 重建卡片后重新应用映射；卸载组件时断开监听。适配只修改 D 容器里的展示节点，不改 `post.images` 或 C 的全局方法，其他上传/链接图片保持原样。C 最终若调整 `.post-gallery img` 结构，需对照此选择器联调。

C 若把头像/昵称本身改成链接，目标为：

```js
authorLink.href = 'user.html?id=' + encodeURIComponent(post.authorId);
// 或在加载 social.js 后：CampusSocial.profileURL(post.authorId)
```

## 数据与事件

不新增社交数据键。D 仅写 `campus_follows`，保留 `{ followerId, followeeId, createTime }`；读共享 users/posts/session。关系幂等保存，阻止自己关注自己；统计忽略重复、失效和封禁账号关系。用户文字用 `textContent`，头像仅允许 HTTP(S)、本地 assets 和指定图片 data URL。

`CampusSocial` 接口：

| 方法 | 返回/行为 |
| --- | --- |
| `user(id)` / `people()` | 正常账号或 null / 正常账号列表 |
| `follows()` | 去重后的有效关系列表 |
| `followers(id)` / `following(id)` | 用户对象列表 |
| `counts(id)` | `{ followers, following }` |
| `isFollowing(id)` | 当前登录用户是否关注目标 |
| `setFollowing(id, boolean)` | 返回 Promise；`await` 关注/取关；失败拒绝；只在成功更改后广播 |
| `profilePosts(id)` | 该作者对当前身份可见的动态 |
| `feed('all' / 'following')` | 当前可见全站动态 / 关注对象的可见动态 |
| `profileURL(id)` | URL 编码后的主页路径 |

隐私完全沿用 `CampusData.visiblePosts()`：公开可见，friends 要双向关注，private 只有本人。全站动态包括当前身份有权查看的动态；关注流不包含自己。封禁或已删除作者不进入 D 的流。展示的“动态数”是当前身份可见数。

正常数据继续调用共享 `visiblePosts()`。若存量关注数组含 null、缺少 ID 等异常条目，D 使用有效关系按现有三种可见范围做只读过滤，保证列表可打开且不会把异常关系当成好友；不会清洗或重写公共存储。这只是 D 列表的容错，C 自己的点赞/详情仍需在共享层统一验证异常数据。

编程调用关注时必须等待完成，之后再显示结果：

```js
try {
  await CampusSocial.setFollowing(targetId, true); // false 为取关
} catch (error) {
  notice.textContent = error.message;
}
```

Chrome/Edge 在安全上下文（HTTPS 或 localhost）中使用同源 Web Locks `campus-follows-write`，将多个标签页的关注读写串行化；拿到锁后再次核验请求时的登录身份。D 的按钮还核验渲染身份，并按显示的关注/取关意图提交，避免旧按钮反向操作。不支持 Web Locks 的环境会降级为单次同步写入，这种环境同时在多页操作同一个数组仍存在最后写入覆盖的限制；演示请使用 localhost 的新版 Chrome/Edge。

同标签页关注成功后，D 发出 `campus:follows`，`event.detail` 包含 `followerId/followeeId/following`。重复设置同一状态不会重复广播。`mountFeed` 和主页还监听 `campus:posts/comments/users/session`、浏览器 `storage`（跨标签）以及从历史缓存恢复的 `pageshow`。

`CampusData.save()` 本身不广播。同标签页 B/C 保存会话、用户、动态或评论后，可以发对应事件：

```js
window.dispatchEvent(new Event('campus:posts'));
// B 登录/退出或改资料：campus:session / campus:users
// C 新评论：campus:comments
```

`localStorage` 是课程用前端模拟，不是多设备同步或服务端授权机制。

## 当前仓库依赖与合并边界

截至本次基线 `9780efd`：A 的 `index.html`，C 的 `compose.html`、`post-detail.html`、`css/posts.css` 尚未在 main 中。D 主页和 feed 查询可独立验收；首页、发布、查看全文、跳转评论需要对应成员交齐后联合验收。D 不创建或覆盖这些页面。

页面复用已合入的 E `e-theme.js/e-ui.js`，主题切换仍由 E 维护。社交逻辑不依赖 E；若单独移植到未合入 E 的版本，可删去 D 页面对应的 E 脚本标签，由 A 提供页面壳交互。

提交前已执行 `git fetch origin --prune` 和 `git merge --ff-only origin/main`；远程 main 仍为 `9780efda558f9aefca0efd7549e1a95499962d05`。D 与 main 无分叉，新增路径不与 main 冲突。后续 main 推进后，仍应重新运行下列联调清单。

| 负责人 | 合并后需核对 | 当前状态 |
| --- | --- | --- |
| A | 在真实首页空容器挂载 feed；避免原首页脚本同时控制同一个容器；手机导航和全站主题一致 | 当前 main 缺 index.html，组件已在测试容器验收 |
| B | 本人主页入口指向 user.html；资料修改后发 campus:users 或刷新 D 页面；账号封禁/切换后权限重新计算 | 已用真实 login/profile 表单验证，包括 120 字符标签 |
| C | 交齐详情、发布和卡片样式；验证评论/全文路由；保持 card 返回 DOM 节点与现有配图结构；统一处理损坏存量数据 | 当前 card/data API 已复用测试；缺失页面不能视为已全站跑通 |
| E | 保留现有 e-theme/e-ui 加载顺序，复用 theme.css 的变量 | D 页面亮/暗色和手机菜单复用现有脚本 |

D 的样式均限定在 `.d-social`，长标签换行只覆盖 `.d-tags .tag`。没有重写公共 `.tag`，不影响其他模块。若 A 将 feed 挂在额外子目录，必须同步处理站点根路径；当前团队页面和文档示例都以仓库根目录为页面根。

## 设计参考

- [Mastodon 关系管理](https://docs.joinmastodon.org/user/contacts/)：关注、被关注与互相关注状态的清晰区分。
- [Connected 原生 JS 社交项目](https://github.com/webwithsufi/Connected)：主页统计和关注操作即时反馈的交互思路。

本模块按团队现有 API 独立编写，未复制上述项目代码或引入其依赖。
