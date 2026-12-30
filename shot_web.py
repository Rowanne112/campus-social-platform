"""Recapture the fallback screenshots in docs/screenshots/.

Usage:
    python -m http.server 4173      # in a second shell
    python shot_web.py               # rewrites docs/screenshots/*.png

Every page is captured in its own browser context, so localStorage starts
empty and the screenshot shows exactly the seeded English demo data that the
classroom machine will load on first visit.

The signed-in user is injected before any page script runs, so guarded pages
(profile, compose, admin console) are captured with real content instead of
the sign-in redirect.

The script also asserts that no Chinese character is visible in the rendered
text of any page, which is the same pre-flight check the demo script asks for.
"""

import json
import re
from datetime import date, timedelta
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:4173/'
OUT = Path('docs/screenshots')
OUT.mkdir(parents=True, exist_ok=True)

# The check-in page is captured with a five-day streak so the fallback image
# shows the state the demo script describes: "Checked in today", the marked
# cells in the calendar, and a non-zero streak counter.
STREAK_DAYS = [
    (date.today() - timedelta(days=offset)).isoformat()
    for offset in range(5)
]
CHECKIN_STORE = {'version': 1, 'records': {'u1': STREAK_DAYS}}

# (file stem, page URL, signed-in user id, extra localStorage entries)
PAGES = [
    ('index', 'index.html', 'u1', {}),
    ('login', 'login.html', None, {}),
    ('register', 'register.html', None, {}),
    ('compose', 'compose.html', 'u1', {}),
    ('post-detail', 'post-detail.html?id=p1', 'u1', {}),
    ('user', 'user.html?id=u2', 'u1', {}),
    ('profile', 'profile.html', 'u1', {}),
    ('search', 'search.html?q=CampusPhotos', 'u1', {}),
    ('settings', 'settings.html', 'u1', {'campus_checkin': CHECKIN_STORE}),
    ('checkin', 'checkin.html', 'u1', {'campus_checkin': CHECKIN_STORE}),
    ('admin-users', 'admin-users.html', 'u5', {}),
]

VIEWPORTS = [
    ({'width': 1440, 'height': 900}, 'desktop'),
    ({'width': 390, 'height': 844}, 'mobile'),
]

CJK = re.compile(r'[\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]')


def session_script(user_id, extra):
    return (
        "try {"
        " localStorage.setItem('campus_session', JSON.stringify({userId: %r}));"
        " %s"
        "} catch (e) {}"
        % (user_id, ''.join(
            "localStorage.setItem(%r, %r);" % (key, json.dumps(value))
            for key, value in extra.items()
        ))
    )


def main():
    problems = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', headless=True)
        for viewport, vp_name in VIEWPORTS:
            for stem, url, user_id, extra in PAGES:
                context = browser.new_context(
                    viewport=viewport, device_scale_factor=1
                )
                if user_id or extra:
                    context.add_init_script(session_script(user_id, extra))
                page = context.new_page()
                target = OUT / ('%s-%s.png' % (stem, vp_name))
                try:
                    page.goto(BASE + url, wait_until='networkidle', timeout=20000)
                    page.wait_for_timeout(700)
                    text = page.inner_text('body')
                    found = sorted(set(CJK.findall(text)))
                    if found:
                        problems.append(
                            (target.name, 'non-English text: ' + ''.join(found))
                        )
                    page.screenshot(path=str(target), full_page=True)
                    print('%-30s ok   %s' % (target.name, url))
                except Exception as exc:
                    problems.append((target.name, str(exc)[:160]))
                    print('%-30s FAIL %s' % (target.name, exc))
                finally:
                    page.close()
                    context.close()
        browser.close()

    if problems:
        print('\nPROBLEMS:')
        for name, detail in problems:
            print('  %-30s %s' % (name, detail))
        raise SystemExit(1)
    print('\nAll %d screenshots captured; no non-English text rendered.'
          % (len(PAGES) * len(VIEWPORTS)))


if __name__ == '__main__':
    main()
