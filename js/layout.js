/* Root pages load this deferred script before e-ui.js. */
window.campusHeaderReady = (async function loadHeader() {
  const slot = document.querySelector('[data-shared-header]');
  if (!slot) return;

  let header;
  if (location.protocol !== 'file:') {
    try {
      const response = await fetch('partials/header.html');
      if (!response.ok) throw new Error('Header request failed: ' + response.status);
      header = parseHeader(await response.text());
    } catch (error) {
      console.warn('Using the offline header.', error);
    }
  }
  if (!header) header = parseHeader(offlineHeader());

  const page = location.pathname.split('/').pop() || 'index.html';
  const section = page === 'post-detail.html' ? 'feed.html' : page;
  for (const link of header.querySelectorAll('.site-nav__link')) {
    if (link.getAttribute('href') === section) {
      link.classList.add('is-active');
      link.setAttribute('aria-current', section === page ? 'page' : 'location');
    }
  }
  slot.replaceWith(header);

  function parseHeader(html) {
    const template = document.createElement('template');
    template.innerHTML = html;
    return template.content.querySelector('#siteHeader');
  }

  // Browsers block fetch() for local files. Keep this fallback in sync with partials/header.html.
  function offlineHeader() {
    return `
<header class="site-header" id="siteHeader">
  <div class="container site-header__inner">
    <a class="site-brand" href="index.html" aria-label="Campus Circle — campus social platform, back to Home">
      <span class="site-brand__mark" aria-hidden="true">W</span>
      <span class="site-brand__text">
        Campus Circle
        <small>Campus Social</small>
      </span>
    </a>
    <nav class="site-nav" id="siteNav" aria-label="Primary navigation">
      <a class="site-nav__link" href="index.html">Home</a>
      <a class="site-nav__link" href="search.html">Discover</a>
      <a class="site-nav__link" href="compose.html">New Post</a>
      <a class="site-nav__link" href="user.html">Following</a>
      <a class="site-nav__link" href="profile.html">Profile</a>
      <a class="site-nav__link" href="feed.html">Post Feed</a>
    </nav>
    <div class="site-header__actions">
      <form class="header-search" action="search.html" method="get" role="search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.2-3.2"/></svg>
        <label class="sr-only" for="headerSearchInput">Search the site</label>
        <input id="headerSearchInput" type="search" name="q" placeholder="Search posts / people" autocomplete="off" />
      </form>
      <a class="header-user" href="login.html">
        <img class="avatar avatar--sm" src="assets/avatar-default.svg" alt="" data-user-avatar />
        <span class="header-user__name" data-user-nickname>Guest</span>
      </a>
      <button class="btn-icon" id="themeToggle" type="button" aria-label="Toggle dark mode" title="Toggle dark mode">
        <svg data-icon="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 14.5A8.5 8.5 0 1 1 9.5 3 7 7 0 0 0 21 14.5z"/></svg>
        <svg data-icon="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
      </button>
    </div>
    <button class="nav-toggle" id="navToggle" type="button"
            aria-label="Open navigation menu" aria-controls="siteNav" aria-expanded="false">
      <span class="nav-toggle__bar" aria-hidden="true"></span>
      <span class="nav-toggle__bar" aria-hidden="true"></span>
      <span class="nav-toggle__bar" aria-hidden="true"></span>
    </button>
  </div>
</header>`;
  }
})();
