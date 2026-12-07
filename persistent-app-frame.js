(() => {
  if (window.parent === window) return;

  const parentWindow = window.parent;
  let shellReady = false;
  let shellToken = '';
  const pendingMapCalls = [];
  const forwardMapCall = (method, args = []) => {
    const message = {
      type: 'safaritrak:map-call',
      method,
      args,
    };
    if (!shellReady) {
      pendingMapCalls.push(message);
      return;
    }
    parentWindow.postMessage({ ...message, token: shellToken }, window.location.origin);
  };

  window.SafariTrakPageMap = {
    setFeatures: (...args) => forwardMapCall('setFeatures', args),
    focusFeatures: (...args) => forwardMapCall('focusFeatures', args),
    setSharedLocationFeatures: (...args) => forwardMapCall('setSharedLocationFeatures', args),
    setJourneyFeatures: (...args) => forwardMapCall('setJourneyFeatures', args),
    setUserLocation: (...args) => forwardMapCall('setUserLocation', args),
    showSearchLocation: (...args) => forwardMapCall('showSearchLocation', args),
    clearSearchLocation: (...args) => forwardMapCall('clearSearchLocation', args),
  };

  window.SafariTrakMapView = parentWindow.SafariTrakMapView;
  window.SafariTrakDashboardMap = {
    setPlannedRoute(start, destination, points) {
      forwardMapCall('showPlannedRoute', [start, destination, points]);
    },
    clearPlannedRoute() {
      forwardMapCall('clearPlannedRoute');
    },
    showSharedJourney(journey, points, fit) {
      forwardMapCall('showSharedJourney', [journey, points, fit]);
    },
    clearSharedJourney() {
      forwardMapCall('clearSharedJourney');
    },
  };

  document.addEventListener('DOMContentLoaded', () => {
    const featureData = document.getElementById('safariTrakMapFeatures');
    if (!featureData) return;
    try {
      const features = JSON.parse(featureData.textContent || '[]');
      if (Array.isArray(features)) forwardMapCall('setFeatures', [features]);
    } catch (error) {
      console.error('SafariTrak embedded map feature data is invalid.', error);
    }
  }, { once: true });

  window.addEventListener('message', event => {
    if (event.origin !== window.location.origin || event.source !== parentWindow) return;
    if (event.data?.type === 'safaritrak:shell-ready') {
      if (typeof event.data.token !== 'string' || !event.data.token) return;
      shellToken = event.data.token;
      shellReady = true;
      pendingMapCalls.splice(0).forEach(message => {
        parentWindow.postMessage({ ...message, token: shellToken }, window.location.origin);
      });
      return;
    }
    if (event.data?.token === shellToken && event.data?.type === 'safaritrak:rental-feature-click') {
      window.dispatchEvent(new CustomEvent(event.data.type, { detail: event.data.detail }));
    }
  });
})();
