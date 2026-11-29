# 协作开发规则（共建说明）

> 本仓库为《基于Web的编程》小组课程大作业，多人协作。请每位成员按以下规则提交代码，避免冲突。

## 一、开始之前

1. 安装 Git，注册 GitHub 账号
2. 接受仓库协作者邀请（组长发送，邮件或通知里点 Accept）
3. 克隆仓库到本地（只需一次）：

```bash
git clone https://github.com/Rowanne112/campus-social-platform.git
cd campus-social-platform
```

## 二、每次提交的流程

**1. 建自己的分支**（分支名 = 代号+模块，见下表）：
```bash
git checkout -b a-home
```

**2. 只改自己模块的文件**，然后提交：
```bash
git add .
git commit -m "简短说明：你做了什么"
```

**3. 推送分支到远程**：
```bash
git push origin a-home
```

**4. 发 Pull Request**：去仓库网页点 **Compare & pull request**，标题写清模块名，发给组长合并。

## 三、三条硬规矩

| 规矩 | 原因 |
|---|---|
| **不要直接推 `main`**，一人一个分支 | 避免互相覆盖 |
| **只改自己模块的文件**，公共文件（`README.md`、`CONTRIBUTING.md`、`css/theme.css`、`js/data.js`）由负责人或组长统一改 | 作业本身是每人一块、不重叠 |
| **不确定放哪个目录，先在群里问** | 比提交后返工省时间 |

## 四、提交信息写法

- 好的写法：`add theme.css variables`、`fix login validation`、`add follow feed switch`
- 不好的写法：`update`、`123`、`改了改`

## 五、分工与分支对照表

| 成员 | 分支名 | 独立负责模块 | 主交付文件 |
|---|---|---|---|
| A | `a-home` | ① 游客首页 + 全站视觉规范 | `index.html`、`css/theme.css`、公共 header/footer |
| B | `b-user` | ② 用户系统 | `register.html`、`login.html`、`profile.html`、`admin-users.html` |
| C | `c-post` | ③ 动态发布与浏览 | `compose.html`、`post-detail.html`、动态卡片组件、`js/data.js` |
| D | `d-social` | ④ 互动与社交 | `user.html`、关注关系数据、feed 切换逻辑 |
| E（组长） | `e-innovation` | ⑤ 创新亮点 + 演示统筹 | `search.html`、`settings.html`、打卡/推荐、演示脚本 |

## 六、依赖顺序

```
A css/theme.css + C js/data.js（地基，12-02 前）
    → B 用户系统 / D 关注关系按 data.js 字段写
    → C 动态卡片被 A、D 复用
    → 全组联调
    → E 亮点接全站数据
    → 组长收齐打包
```

> 注意：E 的夜间模式依赖 A 的 CSS 变量、搜索依赖 C 的 post 数据——这两项须等地基交完再动手。
