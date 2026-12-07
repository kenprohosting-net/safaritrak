(() => {
  const frame = document.getElementById('appContentFrame');
  if (!frame) return;

  const routePages = {
    'index.php': 'dashboard',
    'my-journeys.php': 'trips',
    'places.php': 'places',
    'tracking.php': 'trips',
    'live-tracking.php': 'trips',
    'groups.php': 'groups',
    'group-travel.php': 'groups',
    'car-hire.php': 'car-hire',
    'fleet.php': 'fleet',
    'school.php': 'school',
    'school-trips.php': 'school',
    'trusted-contacts.php': 'contacts',
    'notifications.php': 'notifications',
    'org-dashboard.php': 'organization',
    'org-travelers.php': 'org-travelers',
    'org-groups.php': 'org-groups',
    'org-reports.php': 'org-reports',
    'admin-dashboard.php': 'platform-admin',
    'admin-users.php': 'admin-users',
    'admin-organizations.php': 'admin-organizations',
    'admin-admins.php': 'admin-admins',
    'messages.php': 'messages',
    'settings.php': 'settings',
  };
  const mapPages = {
    'my-journeys.php': 'journeys',
    'tracking.php': 'journeys',
    'live-tracking.php': 'journeys',
    'view-journey.php': 'journeys',
    'watch-journey.php': 'journeys',
    'start-journey.php': 'journeys',
    'end-journey.php': 'journeys',
    'groups.php': 'groups',
    'group-travel.php': 'groups',
    'messages.php': 'messages',
    'car-hire.php': 'car-hire',
    'places.php': 'places',
    'settings.php': 'profile',
    'school.php': 'school',
    'school-trips.php': 'school',
  };
  const nativeRoutes = new Set(['login.php', 'logout.php', 'welcome.php', 'verify-email.php']);
  let navigating = false;
  let frameDocument = null;
  let frameSessionToken = null;
  let pageTransitionTimeout = null;

  function routeFor(url) {
    const routeUrl = new URL(url.href);
    routeUrl.searchParams.delete('app_frame');
    return `${routeUrl.pathname.split('/').pop()}${routeUrl.search}${routeUrl.hash}`;
  }

  function withFrameMode(url) {
    const next = new URL(url.href);
    next.searchParams.set('app_frame', '1');
    return next;
  }

  function updateNavigation(url) {
    const path = url.pathname.split('/').pop();
    const active = routePages[path] || (path === 'index.php' ? 'dashboard' : '');
    document.querySelectorAll('.app-navbar nav a[aria-current="page"], .mobile-bottom-nav a[aria-current="page"]').forEach(link => {
      link.removeAttribute('aria-current');
      link.classList.remove('active');
    });

    if (!active) {
      return;
    }
    const navTargets = {
      dashboard: 'index.php',
      places: 'places.php',
      trips: 'my-journeys.php',
      groups: 'groups.php',
      'car-hire': 'car-hire.php',
      fleet: 'fleet.php',
      school: 'school.php',
      contacts: 'trusted-contacts.php',
      notifications: 'notifications.php',
      organization: 'org-dashboard.php',
      'org-travelers': 'org-travelers.php',
      'org-groups': 'org-groups.php',
      'org-reports': 'org-reports.php',
      'platform-admin': 'admin-dashboard.php',
      'admin-users': 'admin-users.php',
      'admin-organizations': 'admin-organizations.php',
      'admin-admins': 'admin-admins.php',
      messages: 'messages.php',
      settings: 'settings.php',
    };
    const target = navTargets[active];
    document.querySelectorAll(`.app-navbar nav a[href="${target}"], .mobile-bottom-nav a[href="${target}"]`).forEach(link => {
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
    });
  }

  function updateShellUrl(url, replace = false) {
    const shellUrl = new URL('app.php', window.location.href);
    shellUrl.searchParams.set('route', routeFor(url));
    const method = replace ? 'replaceState' : 'pushState';
    window.history[method]({ route: url.href }, '', shellUrl);
  }

  function pageMap(url) {
    return mapPages[url.pathname.split('/').pop()] || 'default';
  }

  function syncFrameTheme() {
    if (!frameDocument?.documentElement) return;
    frameDocument.documentElement.dataset.theme = document.documentElement.dataset.theme || 'dark';
  }

  function installFrameStyles(doc) {
    if (doc.getElementById('persistent-app-frame-styles')) return;
    doc.documentElement.classList.add('app-frame');
    const style = doc.createElement('style');
    style.id = 'persistent-app-frame-styles';
    style.textContent = `
      html.app-frame, html.app-frame body {
        min-height: 100%;
        background: transparent !important;
      }
      html.app-frame[data-theme] {
        --app-glass-surface: color-mix(in srgb, var(--bg-panel-inner) 94%, transparent);
        --glass-surface-blur: blur(18px) saturate(135%);
      }
      html.app-frame body { overflow: auto !important; }
      html.app-frame #appMapBackground,
      html.app-frame #appMapControls,
      html.app-frame .app-map-attribution,
      html.app-frame .app-map-background-status,
      html.app-frame .app-map-panels-toggle,
      html.app-frame .app-navbar,
      html.app-frame .mobile-bottom-nav,
      html.app-frame .app-global-notifications,
      html.app-frame .app-sos-dialog,
      html.app-frame .explore-map {
        display: none !important;
      }
      html.app-frame body .app,
      html.app-frame body .app--map-layout {
        position: relative !important;
        z-index: auto !important;
        width: 100% !important;
        min-height: 100vh !important;
        margin: 0 !important;
        background: transparent !important;
        pointer-events: auto !important;
      }
      html.app-frame body .explore-dashboard {
        background: transparent !important;
      }
      html.app-frame body .app > main,
      html.app-frame body .app--map-layout > main {
        position: relative !important;
        width: 100% !important;
        height: auto !important;
        min-height: 100vh !important;
        margin: 0 !important;
        padding: 0 !important;
        overflow: visible !important;
        pointer-events: auto !important;
      }
      html.app-frame body .app > main > .app-header,
      html.app-frame body .app > main > footer {
        display: none !important;
      }
      html.app-frame body .app.app--map-layout > main > .content > *,
      html.app-frame body .app.app--map-layout > main > .content > .lower > *,
      html.app-frame body .app.app--map-layout > main > .content > .grid > *,
      html.app-frame body .app.app--map-layout > main > .content > .stat-grid > * {
        max-height: none !important;
        overflow: visible !important;
      }
      html.app-frame body .app.app--map-layout > main > .content > *:not(.lower):not(.grid):not(.stat-grid),
      html.app-frame body .app.app--map-layout > main > .content > .lower > *,
      html.app-frame body .app.app--map-layout > main > .content > .grid > *,
      html.app-frame body .app.app--map-layout > main > .content > .stat-grid > * {
        animation: safaritrak-panel-enter 520ms cubic-bezier(.16, 1, .3, 1) both;
      }
      html.app-frame body .app.app--map-layout > main > .content > :nth-child(2),
      html.app-frame body .app.app--map-layout > main > .content > .lower > :nth-child(2),
      html.app-frame body .app.app--map-layout > main > .content > .grid > :nth-child(2),
      html.app-frame body .app.app--map-layout > main > .content > .stat-grid > :nth-child(2) {
        animation-delay: 65ms;
      }
      html.app-frame body .app.app--map-layout > main > .content > :nth-child(3),
      html.app-frame body .app.app--map-layout > main > .content > .lower > :nth-child(3),
      html.app-frame body .app.app--map-layout > main > .content > .grid > :nth-child(3),
      html.app-frame body .app.app--map-layout > main > .content > .stat-grid > :nth-child(3) {
        animation-delay: 130ms;
      }
      html.app-frame body .app.app--map-layout > main > .content > :nth-child(4),
      html.app-frame body .app.app--map-layout > main > .content > .lower > :nth-child(4),
      html.app-frame body .app.app--map-layout > main > .content > .grid > :nth-child(4),
      html.app-frame body .app.app--map-layout > main > .content > .stat-grid > :nth-child(4) {
        animation-delay: 195ms;
      }
      @keyframes safaritrak-panel-enter {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @media (prefers-reduced-motion: reduce) {
        html.app-frame body .app.app--map-layout > main > .content > *,
        html.app-frame body .app.app--map-layout > main > .content > .lower > *,
        html.app-frame body .app.app--map-layout > main > .content > .grid > *,
        html.app-frame body .app.app--map-layout > main > .content > .stat-grid > * {
          animation: none !important;
          opacity: 1 !important;
          transform: none !important;
        }
      }
      html.app-frame body .app.app--map-layout :is(
          .card, .panel, [class$="-panel"], [class*="-panel "],
          [class$="-card"], [class*="-card "], .stat-card, .trip-card,
          .journey-card, .member-card, .contact-card, .chat-shell,
          .settings-section, .form-section, .empty-state, .dashboard-planner,
          .dashboard-map-panel, .explore-panel, .explore-panels, .app-bottom-sheet,
          .account-settings-grid, .fleet-rail, .fleet-profile-form, .rental-preview,
          .fleet-activity-sidebar, .messages-conversations, .messages-thread,
          .trusted-people-panel, .trusted-sharing-panel, .live-share-option
        ) {
          border-color: var(--glass-surface-border) !important;
          color: var(--text-primary) !important;
          background: var(--app-glass-surface) !important;
          box-shadow: var(--glass-shadow) !important;
          backdrop-filter: var(--glass-surface-blur) !important;
          -webkit-backdrop-filter: var(--glass-surface-blur) !important;
        }
        html.app-frame[data-theme="light"] body .app.app--map-layout :is(
          .card, .panel, [class$="-panel"], [class*="-panel "],
          [class$="-card"], [class*="-card "], .stat-card, .trip-card,
          .journey-card, .member-card, .contact-card, .chat-shell,
          .settings-section, .form-section, .empty-state, .dashboard-planner,
          .dashboard-map-panel, .explore-panel, .explore-panels, .app-bottom-sheet,
          .account-settings-grid, .fleet-rail, .fleet-profile-form, .rental-preview,
          .fleet-activity-sidebar, .messages-conversations, .messages-thread,
          .trusted-people-panel, .trusted-sharing-panel, .live-share-option
        ) :is(
          h1, h2, h3, h4, h5, p, b, strong, small, label, li, time, dt, dd,
          span:not([class*="icon"]):not([class*="badge"]):not([class*="status"]):not([class*="pill"])
        ):not(button *) {
          color: var(--text-primary) !important;
        }
        html.app-frame[data-theme="light"] body .app.app--map-layout :is(
          .card, .panel, [class$="-panel"], [class*="-panel "],
          [class$="-card"], [class*="-card "], .stat-card, .trip-card,
          .journey-card, .member-card, .contact-card, .chat-shell,
          .settings-section, .form-section, .empty-state, .dashboard-planner,
          .dashboard-map-panel, .explore-panel, .explore-panels, .app-bottom-sheet,
          .account-settings-grid, .fleet-rail, .fleet-profile-form, .rental-preview,
          .fleet-activity-sidebar, .messages-conversations, .messages-thread,
          .trusted-people-panel, .trusted-sharing-panel, .live-share-option
        ) :is(small, time, .muted, .meta, .description, .hint, .subtitle):not(button *) {
          color: var(--text-secondary) !important;
        }
        html.app-frame[data-theme="light"] body .app.app--map-layout :is(
          .card, .panel, [class$="-panel"], [class$="-card"], .messages-shell
        ) a:not(.btn-primary):not(.btn-secondary):not(.btn-ghost):not(.btn-outline) {
          color: var(--accent-primary) !important;
        }
        html.app-frame[data-theme="light"] body .app.app--map-layout :is(
          input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]),
          select, textarea
        ) {
          border-color: var(--glass-control-border) !important;
          color: var(--text-primary) !important;
          background: var(--glass-control) !important;
        }
        html.app-frame[data-theme="light"] body .app.app--map-layout :is(input, textarea)::placeholder {
          color: var(--text-muted) !important;
          opacity: 1;
        }
      html.app-frame body .explore-shortcuts { display: none !important; }
      html.app-frame body .tracking-layout > .map-panel { display: none !important; }
      html.app-frame body .tracking-layout > .panel {
        color: var(--text-primary) !important;
        background: var(--app-glass-surface) !important;
        border-color: var(--border-glass) !important;
        box-shadow: var(--glass-shadow) !important;
        backdrop-filter: var(--glass-surface-blur) !important;
        -webkit-backdrop-filter: var(--glass-surface-blur) !important;
      }
      html.app-frame body .tracking-layout .panel-header,
      html.app-frame body .tracking-layout .stat {
        color: var(--text-primary) !important;
        background: var(--app-glass-surface) !important;
        border-color: var(--border-glass) !important;
      }
      html.app-frame body .tracking-layout .route-information strong,
      html.app-frame body .tracking-layout .stat small {
        color: var(--text-secondary) !important;
      }
      html.app-frame body .tracking-road-status {
        margin: 0 18px 18px !important;
        padding: 11px 12px !important;
        border: 1px solid var(--border-glass) !important;
        border-radius: 10px !important;
        color: var(--text-secondary) !important;
        background: color-mix(in srgb, var(--bg-panel) 84%, transparent) !important;
        font-size: 10px !important;
        line-height: 1.45 !important;
      }
      html.app-frame body .app-map-attribution,
      html.app-frame body .maplibregl-ctrl-bottom-right {
        display: none !important;
      }
    `;
    doc.head.append(style);
    frameDocument = doc;
    syncFrameTheme();
  }

  function notifyPageReady(url) {
    const title = frameDocument?.title || 'SafariTrak';
    document.title = title.includes('SafariTrak') ? title : `${title} | SafariTrak`;
    const heading = frameDocument?.querySelector('h1:not(.visually-hidden)');
    const shellHeading = document.querySelector('.app--persistent-shell .header-title h1');
    if (heading && shellHeading) shellHeading.textContent = heading.textContent.trim();
    updateNavigation(url);
    const mapElement = document.getElementById('appMapBackground');
    if (mapElement) {
      mapElement.dataset.mapPage = pageMap(url);
      document.dispatchEvent(new CustomEvent('safaritrak:app-page-change', {
        detail: { mapPage: mapElement.dataset.mapPage },
      }));
    }
    frame.classList.remove('is-loading');
    frame.classList.remove('is-entering');
    void frame.offsetWidth;
    frame.classList.add('is-entering');
    const transitionDuration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 760;
    window.clearTimeout(pageTransitionTimeout);
    const transitionToken = frameSessionToken;
    pageTransitionTimeout = window.setTimeout(() => {
      if (frameSessionToken !== transitionToken) return;
      frame.classList.remove('is-entering');
      document.dispatchEvent(new CustomEvent('safaritrak:app-page-settled'));
      frame.contentWindow?.postMessage({
        type: 'safaritrak:page-settled',
        token: transitionToken,
      }, window.location.origin);
    }, transitionDuration);
  }

  function navigate(url, { replace = false } = {}) {
    if (url.origin !== window.location.origin) {
      window.location.assign(url.href);
      return;
    }
    if (nativeRoutes.has(url.pathname.split('/').pop())) {
      window.location.assign(url.href);
      return;
    }
    const target = withFrameMode(url);
    if (frame.contentWindow?.location.href === target.href) return;
    navigating = true;
    window.clearTimeout(pageTransitionTimeout);
    pageTransitionTimeout = null;
    frameSessionToken = null;
    document.body.classList.remove('map-focus-mode');
    frame.inert = false;
    frame.removeAttribute('aria-hidden');
    frame.classList.add('is-loading');
    updateShellUrl(url, replace);
    frame.src = target.href;
  }

  function onFrameLoad() {
    let url;
    try {
      frameDocument = frame.contentDocument;
      url = new URL(frame.contentWindow.location.href);
    } catch (error) {
      window.location.assign(frame.src);
      return;
    }

    const route = url.pathname.split('/').pop();
    if (nativeRoutes.has(route)) {
      window.location.assign(url.href);
      return;
    }
    if (url.origin !== window.location.origin) return;
    if (url.searchParams.get('app_frame') !== '1') {
      navigate(url, { replace: true });
      return;
    }

    installFrameStyles(frameDocument);
    frameSessionToken = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    frameDocument.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target.closest('a[href]');
      if (!anchor || anchor.target && anchor.target !== '_self' || anchor.hasAttribute('download')) return;
      const targetUrl = new URL(anchor.href, url);
      if (targetUrl.origin !== window.location.origin || targetUrl.hash && targetUrl.pathname === url.pathname && targetUrl.search === url.search) return;
      event.preventDefault();
      navigate(targetUrl);
    }, true);
    frameDocument.addEventListener('submit', event => {
      const form = event.target;
      if (!(form instanceof frameDocument.defaultView.HTMLFormElement) || form.target && form.target !== '_self') return;
      const action = new URL(form.action || url.href, url);
      if (action.origin !== window.location.origin) return;
      if (action.pathname.endsWith('/logout.php')) {
        event.preventDefault();
        window.location.assign(action.href);
        return;
      }
      action.searchParams.set('app_frame', '1');
      form.action = action.href;
    }, true);
    notifyPageReady(url);
    frame.contentWindow.postMessage({
      type: 'safaritrak:shell-ready',
      token: frameSessionToken,
    }, window.location.origin);
    if (navigating) navigating = false;
    const savedRoute = window.history.state?.route;
    const hasSavedRoute = typeof savedRoute === 'string' && savedRoute.length > 0;
    const routeChanged = !hasSavedRoute || routeFor(new URL(savedRoute)) !== routeFor(url);
    if (routeChanged) updateShellUrl(url, !hasSavedRoute);
  }
  frame.addEventListener('load', onFrameLoad);
  if (frame.contentDocument?.readyState === 'complete') onFrameLoad();

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target.closest('a[href]');
    if (!anchor || anchor.target && anchor.target !== '_self' || anchor.hasAttribute('download')) return;
    if (!anchor.closest('.app-navbar, .mobile-bottom-nav')) return;
    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    event.preventDefault();
    navigate(url);
  }, true);

  window.addEventListener('popstate', event => {
    const savedRoute = event.state?.route;
    if (!savedRoute) {
      navigate(new URL('index.php', window.location.href), { replace: true });
      return;
    }
    navigate(new URL(savedRoute), { replace: true });
  });

  window.addEventListener('message', event => {
    if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return;
    const message = event.data;
    if (!message || typeof message !== 'object' || message.token !== frameSessionToken) return;
    if (message.type === 'safaritrak:map-call') {
      const map = window.SafariTrakPageMap;
      const method = message.method;
      const args = Array.isArray(message.args) ? message.args : [];
      if (method === 'showPlannedRoute') {
        const [start, destination, points] = args;
        if (!start || !destination) return;
        let route = Array.isArray(points) ? points.map(point => [Number(point.lng), Number(point.lat)]) : [];
        const routeApproximate = route.length < 2;
        if (route.length < 2) {
          route = [[Number(start.lng), Number(start.lat)], [Number(destination.lng), Number(destination.lat)]];
        }
        map?.focusFeatures([
          { kind: 'start', lat: Number(start.lat), lng: Number(start.lng), route, routeColor: 'planned', routeApproximate },
          { kind: 'finish', lat: Number(destination.lat), lng: Number(destination.lng) },
        ]);
        return;
      }
      if (method === 'clearPlannedRoute' || method === 'clearSharedJourney') {
        map?.setJourneyFeatures([], { focus: false });
        map?.setFeatures([]);
        return;
      }
      if (method === 'showSharedJourney') {
        const [journey, points, fit] = args;
        const route = Array.isArray(points) ? points.map(point => [Number(point.lng), Number(point.lat)]) : [];
        const start = route[0];
        const end = route[route.length - 1];
        if (start && end) {
          map?.focusFeatures([
            { kind: 'start', lng: start[0], lat: start[1], route, routeColor: 'planned' },
            { kind: 'finish', lng: end[0], lat: end[1] },
          ]);
        }
        return;
      }
      const allowedMethods = new Set([
        'setFeatures',
        'focusFeatures',
        'setSharedLocationFeatures',
        'setJourneyFeatures',
        'setUserLocation',
        'showSearchLocation',
        'clearSearchLocation',
      ]);
      if (allowedMethods.has(method) && typeof map?.[method] === 'function') {
        map[method](...args);
      }
      return;
    }
    if (message.type === 'safaritrak:rental-feature-click') {
      frame.contentWindow.postMessage(message, window.location.origin);
    }
  });

  window.addEventListener('safaritrak:rental-feature-click', event => {
    frame.contentWindow?.postMessage({
      type: 'safaritrak:rental-feature-click',
      detail: event.detail,
      token: frameSessionToken,
    }, window.location.origin);
  });

  new MutationObserver(syncFrameTheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  document.getElementById('appMapFocus')?.addEventListener('click', () => {
    window.setTimeout(() => {
      const focused = document.body.classList.contains('map-focus-mode');
      frame.inert = focused;
      frame.setAttribute('aria-hidden', String(focused));
    });
  });
})();
