# Module E - Integration Notes

Owner: Liu Mingzhi (team lead, Module E) - Team01 "World Wide Web Working Wright".
This module delivers the innovation features on top of the shared `main` foundation
(`css/theme.css` + `js/data.js`). It is **not** a standalone demo build.

---

## Files

| File | Responsibility |
|---|---|
| `search.html` + `js/e-search.js` | Keyword search across users and posts, supports `?q=` |
| `settings.html` + `js/e-settings.js` | Night-mode switch and key-value display |
| `checkin.html` + `js/e-checkin.js` | Streak, monthly total, month calendar, one check-in per day |
| `js/e-theme.js` | Reads/writes `campus_theme`, writes `html[data-theme]` |
| `js/e-data.js` | Demo fallback only - never writes localStorage |
| `js/e-ui.js` | Shared header nickname and menu for the whole site |
| `css/e-innovation.css` | Component styles only - colours come from A's variables |
| `docs/demo-script.md` | Running order, test accounts, fallbacks, timing |

---

## Storage keys added by E (exactly two)

- `campus_theme` - `'light'` / `'dark'`
- `campus_checkin` - `{ version: 1, records: { "<userId>": ["YYYY-MM-DD"] } }`; guests use `_guest`

Untouched by E: `campus_users` / `campus_posts` / `campus_comments` / `campus_follows` /
`campus_session`.

---

## For A

```html
<script src="js/e-theme.js"></script>
<link rel="stylesheet" href="css/theme.css">
```

Night mode = setting `data-theme="dark"` on `<html>`. Do not build a second site-wide skin.

Sign-in, sign-up, profile and user management already load `e-theme.js`, so they share
`campus_theme` with search, settings and check-in.

---

## For C

Search reads `campus_users` / `campus_posts` / `campus_comments`. When they are empty it falls back
to the in-memory seed in `js/e-data.js`, and that fallback never writes to localStorage.

Seed data lives in `js/data.js`. Because it is written to localStorage on first run, E's seed
strings are kept in `previousDemo` so that a browser holding the older Chinese seed is migrated to
the English seed automatically on the next load.

---

## For B and D

E never renames your keys. Check-in records are bucketed by `campus_session.userId`, so a signed-in
student and a guest keep separate streaks.
