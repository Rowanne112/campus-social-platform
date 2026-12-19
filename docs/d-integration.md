# Campus Circle · Interaction and social features

## Run the integrated site

Serve the repository root with `python -m http.server 4173 --bind 127.0.0.1`. Open http://127.0.0.1:4173/login.html in Chrome or Edge and use the repository's sample account `2026000002` with `Campus2026!`. Use the same host and port throughout. Opening HTML files directly prevents module loading and reliable cross-page storage.

| Page | Behaviour |
| --- | --- |
| `user.html` | Own social profile when signed in, classmate directory for a guest |
| `user.html?view=people` | Directory, including links to profiles |
| `user.html?id=u1` | Selected profile, posts visible to the current viewer, follow action and counts |
| `user.html?id=u1&view=following` | Outgoing connections. Use `view=followers` for incoming connections |
| `index.html#feed` and `feed.html` | All posts, Following, With photos, My posts and existing topic controls |
| `post-detail.html?id=p1#comments` | Shared card, comment thread and reply form |

An unavailable explicit ID never selects the viewer. Navigation labelled **Following** opens the social profile. **Following** in the feed toolbar filters posts.

## Dependencies and ownership

- The social page loads the shared theme and the scoped `css/social.css`, then the shared data and post card, `js/social.js`, the shared layout and UI, and `js/social-ui.js`. Keep the shared header slot and `#social-notice`.
- Home and Post Feed already load `js/posts.js` after `data.js` and `post-card.js`. This script imports the social modules on feed and detail pages. Serve JS with a JavaScript MIME type. Do not mount a second feed over `#stream`.
- The timeline reuses the existing `[data-mode="all"]` control, adds Following once and preserves the other filters. The supplied HTML and the shared post card require no edits. On detail pages the same adapter binds the author link, updates local sample images and guards stale actions.
- The shared card owns likes and deletion. The adapter expects `.author-meta strong`, `.post-gallery img`, `.post-actions`, `.action` and `.like`. A local observer restores the link and image after a card replacement. Only the three known campus sample URLs map to `assets/szu-campus.png`. Stored URLs remain intact.
- Existing shared keys and record schemas are unchanged. English interface text does not translate stored user content.

## Queries and state changes

`CampusSocial.people()`, `user(id)`, `followers(id)`, `following(id)`, `counts(id)`, `isFollowing(id)` and `profileURL(id)` provide profile data and navigation. Use `await CampusSocial.setFollowing(id, true)` or `false` to request a specific state. Each follow uses the existing followerId, followeeId and createTime fields.

`CampusSocial.feed('all')` and `profilePosts(id)` use the shared visible-post query and filter inactive authors. `feed('following')` narrows the visible set by outgoing follows. `followedPosts(visible)` accepts the already filtered list so the toolbar only queries it once. Friends-only posts require mutual follows. Private posts remain author-only.

For a separate two-mode widget, load the profile dependencies and use `const widget = CampusSocialUI.mountFeed(element, { initialMode: 'following' })`. Call `widget.destroy()` before discarding its container. The profile mounts automatically on `[data-social-page]`.

A successful follow emits `campus:follows`. Other tabs receive storage events. Persisted page restores trigger a refresh. A lock serializes participating follow writers and a separate lock serializes comment writers where Web Locks are available. Each checks the viewer again after waiting. Invalid stored arrays block these writes. Other storage writes are outside those locks.

See [verification and remaining risks](d-verification.md) before a rehearsal.
