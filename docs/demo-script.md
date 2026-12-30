# Demo Script - Campus Circle (Team01)

> Owner: Liu Mingzhi (team lead, Module E) - Team01 "World Wide Web Working Wright"
> Baseline: `main` @ `8c4b2a6`. All five modules (A-E) are merged into one `main`, and the whole
> site is English: 12 pages with `lang="en"` and **0 visible Chinese characters**.

The stage deck is `docs/ppt/Campus-Circle-Demo-4p-final.pptx` (4 slides) and the word-for-word
script with per-speaker markers is `docs/ppt/Team01_Demo_Script_ByRole.md`.

---

## 0. Before the demo - non-negotiable

**Do not double-click any `.html` file (`file://`).** localStorage does not carry across pages there,
and `crypto.subtle` needs a secure context, so sign-in and password hashing will fail.

```bash
python -m http.server 4173
```

Then open `http://127.0.0.1:4173/index.html`.
Do **not** use `npx serve` - it swallows `.html` and returns 404.

Thirty-second pre-flight check (must print `non-English pages: none`):

```bash
python - <<'PY'
import re, glob
bad = []
for f in sorted(glob.glob('*.html')):
    s = open(f, encoding='utf-8').read()
    lang = re.search(r'<html[^>]*lang="([^"]*)"', s)
    body = re.sub(r'<!--.*?-->', '', s, flags=re.S)
    body = re.sub(r'<(script|style)\b[^>]*>.*?</\1>', '', body, flags=re.S)
    zh = len(re.findall(r'[\u4e00-\u9fff]', re.sub(r'<[^>]+>', ' ', body)))
    if not lang or lang.group(1) != 'en' or zh:
        bad.append((f, lang.group(1) if lang else '-', zh))
print('non-English pages:', bad if bad else 'none')
PY
```

---

## 1. Running order - what to click, in order

### 1a. What actually happens on stage

The stage demo is a **recorded walkthrough**, not a live click-through. Do not click through the
site while the recording plays: the recording already narrates every action, and talking over it
turns two narrations into one muddle.

| # | Segment | Who speaks | Where | Time |
|---|---|---|---|---|
| 1 | Slide 1 - Cover | E (Liu Mingzhi) | live | 0:25 |
| 2 | Slide 2 - Architecture and team division | E hosts; A, B, C and D each say one line | live | 1:00 |
| 3 | Slide 3 - Three engineering decisions | E hosts; C, D and E each own one decision | live | 0:38 |
| 4 | Slide 4 - Recorded tour roadmap | E | live | 0:28 |
| 5 | Recording playback | **nobody** - the recording narrates it | recorded | 7:00 |
| 6 | Closing and questions | E | live | 0:08 |

The slide notes in the deck already carry the `[E] [A] [B] [C] [D]` speaker markers, and any slide
can be read by E alone if a member is missing.

### 1b. Emergency live fallback - page-by-page order

Use this only if the recording fails to play. It is also the order the recording itself follows.

| # | Page | Owner | What to show | Notes |
|---|---|---|---|---|
| 1 | `login.html` | B | Sign in with a seeded account | see section 2 |
| 2 | `search.html` | E | Search users and posts, live data-source line | E |
| 3 | `settings.html` | E | Night mode, survives a refresh | E |
| 4 | `checkin.html` | E | Check-in, streak, month calendar, one per day | E |
| 5 | `profile.html` | B | Own profile and own posts | |
| 6 | `index.html` | A | Public feed, topic filter | |
| 7 | `compose.html` / `post-detail.html` | C | Publish, like, comment | |
| 8 | `user.html` | D | Follow / unfollow, follower counts, following-only feed | |

> Earlier drafts of this file warned that `index.html`, `feed.html`, `compose.html` and
> `post-detail.html` might still 404 on `main`. **That is no longer true** - all four are merged and
> working. Do not use that excuse on stage; if a page does fail, fall back to section 4.

---

## 2. The demo accounts

Seeded by C in `js/data.js`. Password for every account is `Campus2026!` (stored only as its SHA-256
hash). Recovery code for every account is `Campus-recover-2026` (teaching seed only).

| Role | Student ID | Nickname | What they posted |
|---|---|---|---|
| Account 1 | `2026000001` | Lin Xiaoman | `p1`, `p5` - campus photos |
| Account 2 | `2026000002` | Peng Jianxin | `p2`, `p7` - study notes |
| Admin | `2026000005` | Campus Circle Admin | `p9` - welcome post |

`u1` and `u2` follow each other; `u3` follows `u1`. Post `p5` is `friends`-only, so it is visible
**only** to mutual followers - that is the cleanest way to demonstrate the privacy rule.

---

## 3. Recommended walkthrough

1. **Sign in.** `login.html`, student ID `2026000001`, password `Campus2026!`. You land on
   `profile.html`. The admin console for the admin account is `admin-users.html`.
2. **Discover (E).** Open `search.html`.
   - The line under the search box reads **"Showing people and posts from Campus Circle"** - that is
     the live-data indicator. A fallback would read "Demo data (not saved locally)".
   - Click the shortcut **Liyuan** -> hits Lin Xiaoman's post `p1`.
   - Click **Lin Xiaoman** -> student card plus that person's posts.
   - Click **Study** -> Peng Jianxin's posts.
   - Or open `search.html?q=CampusPhotos` directly.
   - Search results never include a banned author's posts (fixed in this release).
3. **Night mode (E).** `settings.html`, flip the switch. The header button reads
   "Switch to dark mode" / "Switch to light mode". Re-open `search.html` and `checkin.html` - the
   theme follows across pages. Refresh: it stays.
4. **Check-in (E).** `checkin.html`. Click **Check in today** -> the button becomes
   **Checked in today** and can no longer be clicked; today's cell in the month grid is marked
   **Done**; the line under the calendar reads `Today YYYY-MM-DD · Checked in`. `Current Streak` and
   `This Month` update. Refresh: still signed in for the day.
5. **Publish -> like -> follow.**
   - Publish: `compose.html` (sign in first).
   - Like / comment: a card on the home feed, or `post-detail.html?id=p1`.
   - Follow: `user.html?id=u2` while signed in as Lin Xiaoman.
   - `p5` is friends-only, so a non-mutual follower searching for it gets nothing back.

---

## 4. Fallback screenshots

If a page fails to load on the classroom machine, switch to the pre-captured images in
`docs/screenshots/` - desktop and mobile for 11 pages, 22 files, committed to this repository.
Regenerate them with `shot_web.py` against a local server on port 4173:

```bash
python -m http.server 4173      # in a second shell
python shot_web.py               # rewrites docs/screenshots/*.png
```

Every image was captured in a clean browser context against the English build:

- the interface is the English one, matching the live site;
- guarded pages are captured **signed in**, so they show real content instead of
  the sign-in redirect - the header shows the nickname `Lin Xiaoman`;
- `search` was captured with `?q=CampusPhotos`, so it shows actual results and the
  live-data line "Showing people and posts from Campus Circle";
- `checkin` was captured with a five-day streak, so it shows "Checked in today",
  the marked calendar cells and a non-zero streak;
- the script fails if any Chinese character is rendered, so the set cannot silently
  drift back to the old interface.

| Situation | File |
|---|---|
| Home feed | `index-desktop.png` |
| Sign-in page | `login-desktop.png` |
| Search results | `search-desktop.png` |
| Night mode | `settings-desktop.png` |
| Check-in calendar | `checkin-desktop.png` |
| Publish form | `compose-desktop.png` |
| Post detail | `post-detail-desktop.png` |
| Another user's page | `user-desktop.png` |
| Profile | `profile-desktop.png` |
| User management | `admin-users-desktop.png` |

Never present an old screenshot as if it were the live site.

One caveat: the "Choose file" button on the publish form is the browser's own file
picker, drawn by Chrome in the operating system's language. It is not part of the
page and cannot be translated by the site. If the classroom machine runs a Chinese
Chrome, use the "enter an image URL" field instead of the file picker.

---

## 5. Notes for the other members

- **A** - every page loads `js/e-theme.js` in `<head>` before `css/theme.css`. The shared header's
  `#themeToggle` is bound automatically. Colours come from the `[data-theme="dark"]` variables; do
  not build a second site-wide skin.
- **C** - search reads `campus_users` / `campus_posts` / `campus_comments` only. It falls back to an
  in-memory seed when they are empty, and the fallback never writes to localStorage.
- **B / D** - E never renames your keys. Check-in is bucketed by `campus_session.userId`.

---

## 6. Timing for the stage

| Segment | Duration |
|---|---|
| PPT, 4 slides, 355 spoken words | 2:22 @150 wpm / **2:32 @140** / 2:44 @130 wpm |
| Recorded walkthrough playback - the recording narrates it, nobody speaks | 7:00 |
| Closing line | 0:08 |
| **Total** | **9:29 / 9:40 / 9:52** |

The teacher's hard stop is 10:00. The recording is fixed at 7:00 (420 s, the measured length of the
delivered file), so only the live parts move with delivery speed - even the slowest case lands at
9:52, leaving 8 seconds of margin.

> The previous revision of this table read "8 slides, 642 spoken words, 4:36" with a 4:30 recording.
> That was the pre-recorded-demo plan and it no longer applies: the brief caps the deck at 3-4
> slides, and the recording is the 7:00 cut built on the new English narration.

Full per-slide, per-speaker timing and an emergency cut list live in
`docs/ppt/Team01_Demo_Script_ByRole.md`.

---

## 7. Current status of this module

| Area | State |
|---|---|
| `search.html` / `settings.html` / `checkin.html` | English, `lang="en"`, 0 visible Chinese |
| `js/e-search.js` / `e-checkin.js` / `e-settings.js` | 0 Chinese string literals |
| `js/e-theme.js` / `js/e-ui.js` | Chinese kept only as an unreachable fallback branch |
| Banned-author leak in search | Fixed - results are filtered by author status |
| Date formatting | `en-US` everywhere |
| Seed data | English; old Chinese cached seed is migrated automatically on load |
| Storage keys added by E | `campus_theme`, `campus_checkin` only |
