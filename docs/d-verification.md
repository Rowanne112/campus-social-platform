# Member D · Verification record

Base revision: `682e9c0` plus the local D changes. The team source uses its original sample records. English screenshots use an isolated rehearsal copy with the same IDs, initial relationships and visibility.

## Reproduction

1. Run `node --test` at the repository root. The full suite includes the shared data and reference checks.
2. Serve the repository over HTTP on an unused local port. Use a fresh browser profile with the initial sample data. Open `tests/social-ui.test.html` and wait for the result. The runner changes local records temporarily and restores snapshots in a finally block. Closing the tab early can skip restoration. Keep personal data and other active tabs off this test origin.
3. Repeat at widths 320, 768 and 1280. For an end-to-end run, use another fresh port and the login in [the integration guide](d-integration.md).

## Observed results

| Check | Result |
| --- | --- |
| Node | 22 passed, 0 failed |
| Chrome and Edge | 20 browser checks passed at each of the three widths in each browser |
| Width sweep | No horizontal document overflow on the tested profiles, lists, Post Feed and detail views at 320, 390, 700, 768, 1024 and 1280 CSS pixels |
| Guests | Public posts readable, follow and like request sign-in, reply disabled |
| User u2 on u1 | Unfollow changes followers and visible posts from 2 to 1. Follow restores both to 2 |
| Home and Post Feed | All posts 9, Following 2 (p1 and p5), With photos 3, My posts 2. Selecting Following clears the topic |
| Cross-tab updates | Unfollow empties the second tab’s Following list. Refollow restores it. Both simultaneous comment writes survive |
| Like and comment on p1 | With u2, likes and comments each move from 2 to 3 and survive reload. Author link and image survive card replacement |
| Reply input | Blank rejected, 500 characters retained after reload. A session switch or loss of access clears the draft. Damaged comment storage preserves the draft |
| Data and resilience | Duplicate or inactive relationships, malformed IDs, invalid tags, long interests, failed storage writes, stale buttons and account changes covered by regression tests |

## Limits for the team

- The site is a same-origin browser simulation. Shared storage cannot enforce server-side privacy or synchronize different devices.
- Web Locks require browser support and a secure context such as localhost. The fallback is synchronous in one tab. The shared card’s like and delete operations are outside the comment lock. Simultaneous likes or a deletion racing a reply still need transactional storage for a production site.
- The team’s existing sign-in and other modules may contain Chinese text. English rehearsal data is confined to the local rehearsal package.
- Chrome and Edge were exercised on desktop using resized viewports. Physical phones and Safari were not tested.
