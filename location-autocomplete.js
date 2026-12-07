(() => {
  let nextId = 0;

  async function reverseGeocode(lat, lng) {
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || !Number.isFinite(longitude) || longitude < -180 || longitude > 180
    ) {
      throw new TypeError('A valid current location is required to find its name.');
    }

    const url = new URL('https://photon.komoot.io/reverse');
    url.search = new URLSearchParams({
      lat: String(latitude),
      lon: String(longitude),
      lang: 'en',
    }).toString();
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Location name lookup failed (HTTP ${response.status}).`);
      const payload = await response.json();
      const properties = payload.features?.[0]?.properties;
      if (!properties) throw new Error('No named place was found at your current location.');

      const addressLine = [properties.housenumber, properties.street]
        .filter(part => typeof part === 'string' && part.trim()).join(' ');
      const seen = new Set();
      const parts = [
        properties.name,
        addressLine,
        properties.neighbourhood,
        properties.locality,
        properties.suburb,
        properties.district,
        properties.city,
        properties.county,
        properties.state,
        properties.country,
      ].filter(part => {
        if (typeof part !== 'string' || !part.trim()) return false;
        const normalized = part.trim().toLocaleLowerCase();
        if (seen.has(normalized)) return false;
        seen.add(normalized);
        return true;
      }).map(part => part.trim());
      if (!parts.length) throw new Error('No named place was found at your current location.');
      return parts.join(', ');
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('Looking up your current location timed out. Please try again.');
      }
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  window.SafariTrakLocationAutocomplete = { reverseGeocode };

  document.querySelectorAll('[data-location-autocomplete]').forEach(input => {
    const wrapper = input.parentElement;
    if (!wrapper) return;
    wrapper.classList.add('location-autocomplete');

    const list = document.createElement('div');
    list.className = 'location-suggestions';
    list.id = `location-suggestions-${++nextId}`;
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    wrapper.append(list);
    const status = document.createElement('div');
    status.className = 'location-suggestion-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.hidden = true;
    wrapper.append(status);
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', 'false');

    let timer;
    let requestId = 0;
    let activeController = null;
    let options = [];
    let activeIndex = -1;

    const setStatus = message => {
      status.textContent = message;
      status.hidden = !message;
    };

    const close = () => {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      activeIndex = -1;
    };

    const coordinateFields = () => {
      const form = input.closest('form');
      return input.id === 'startPoint'
        ? [document.getElementById('startLat'), document.getElementById('startLng')]
        : input.id === 'endPoint'
          ? [document.getElementById('endLat'), document.getElementById('endLng')]
          : [form?.querySelector('[name="end_lat"]'), form?.querySelector('[name="end_lng"]')];
    };

    const clearCoordinates = () => coordinateFields().filter(Boolean).forEach(field => { field.value = ''; });

    const applySelection = suggestion => {
      input.value = suggestion.label;
      const fields = coordinateFields();
      if (fields[0]) fields[0].value = String(suggestion.lat);
      if (fields[1]) fields[1].value = String(suggestion.lng);
      close();
      input.dispatchEvent(new CustomEvent('safaritrak-location-selected', {
        bubbles: true,
        detail: suggestion,
      }));
    };

    const select = option => {
      const currentRequest = ++requestId;
      const button = list.querySelector(`[data-option-index="${option.index}"]`);
      if (button) button.disabled = true;
      try {
        if (currentRequest !== requestId) return;
        if (!Number.isFinite(Number(option.lat)) || !Number.isFinite(Number(option.lng))) {
          throw new Error('That place does not have usable map coordinates.');
        }
        applySelection(option);
      } catch (error) {
        console.error('The selected location could not be resolved.', error);
        setStatus('Could not load that place. Please choose another suggestion.');
        input.dispatchEvent(new CustomEvent('safaritrak-location-suggestion-error', {
          bubbles: true,
          detail: { message: 'Could not load that place. Please choose another suggestion.' },
        }));
      }
    };

    const render = suggestions => {
      options = suggestions.map((suggestion, index) => ({ ...suggestion, index }));
      list.replaceChildren();
      if (!options.length) {
        close();
        setStatus('No matching places. Try a longer or different search.');
        return;
      }
      setStatus('');
      options.forEach(option => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'location-suggestion';
        button.id = `${list.id}-option-${option.index}`;
        button.dataset.optionIndex = String(option.index);
        button.setAttribute('role', 'option');
        button.setAttribute('aria-selected', 'false');
        const icon = document.createElement('i');
        const category = String(option.category || '').toLowerCase();
        icon.className = `fa-solid ${
          /apartment|building|house/.test(category) ? 'fa-building'
            : /street|road/.test(category) ? 'fa-road'
              : /city|town|village|locality|district|suburb|area/.test(category) ? 'fa-city'
                : 'fa-location-dot'
        }`;
        icon.setAttribute('aria-hidden', 'true');
        const copy = document.createElement('span');
        copy.className = 'location-suggestion-copy';
        const name = document.createElement('span');
        name.className = 'location-suggestion-name';
        name.textContent = option.name || option.label;
        copy.append(name);
        if (option.detail) {
          const detail = document.createElement('span');
          detail.className = 'location-suggestion-detail';
          detail.textContent = option.detail;
          copy.append(detail);
        }
        if (option.type) {
          const type = document.createElement('span');
          type.className = 'location-suggestion-type';
          type.textContent = option.type;
          button.append(icon, copy, type);
        } else {
          button.append(icon, copy);
        }
        button.setAttribute('aria-label', [option.name, option.detail, option.type].filter(Boolean).join(', '));
        button.title = option.label;
        button.addEventListener('mousedown', event => event.preventDefault());
        button.addEventListener('click', () => select(option));
        list.append(button);
      });
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    };

    const fetchJson = async (url, signal, timeoutMilliseconds = 12000) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMilliseconds);
      const abortRequest = () => controller.abort();
      if (signal?.aborted) abortRequest();
      signal?.addEventListener('abort', abortRequest, { once: true });
      try {
        const response = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(`Location search failed (HTTP ${response.status}).`);
        }
        return payload;
      } finally {
        clearTimeout(timeout);
        signal?.removeEventListener('abort', abortRequest);
      }
    };

    const uniqueParts = values => {
      const seen = new Set();
      return values
        .filter(value => typeof value === 'string' && value.trim())
        .map(value => value.trim())
        .filter(value => {
          const normalized = value.toLocaleLowerCase();
          if (seen.has(normalized)) return false;
          seen.add(normalized);
          return true;
        });
    };

    const formatPlaceType = properties => {
      const value = String(properties.osm_value || properties.type || '').replace(/[_-]+/g, ' ').trim();
      if (!value) return '';
      if (properties.osm_key === 'building' && value.toLowerCase() === 'apartments') {
        return 'Apartment building';
      }
      return value.replace(/\b\w/g, character => character.toUpperCase());
    };

    const fetchPhotonSuggestions = async (query, signal) => {
      const url = new URL('https://photon.komoot.io/api/');
      url.search = new URLSearchParams({
        q: query,
        limit: '10',
        lang: 'en',
        countrycode: 'KE',
      }).toString();
      ['house', 'street', 'locality', 'district', 'city', 'county', 'state', 'country', 'other']
        .forEach(layer => url.searchParams.append('layer', layer));
      const payload = await fetchJson(url, signal, 6000);
      const suggestions = (payload.features || []).flatMap(feature => {
        const coordinates = feature?.geometry?.coordinates;
        const properties = feature?.properties || {};
        const lat = Number(coordinates?.[1]);
        const lng = Number(coordinates?.[0]);
        const addressLine = [properties.housenumber, properties.street]
          .filter(part => typeof part === 'string' && part.trim()).join(' ');
        const parts = uniqueParts([
          properties.name,
          addressLine,
          properties.neighbourhood,
          properties.locality,
          properties.suburb,
          properties.district,
          properties.city,
          properties.county,
          properties.state,
          properties.postcode,
          properties.country,
        ]);
        const label = parts.join(', ');
        const name = parts[0] || '';
        return label && Number.isFinite(lat) && Number.isFinite(lng)
          ? [{
            label,
            name,
            detail: parts.slice(1).join(', '),
            type: formatPlaceType(properties),
            category: properties.osm_value || properties.type || '',
            lat,
            lng,
          }]
          : [];
      });
      if (!suggestions.length) throw new Error('No matching places from Photon.');
      return suggestions;
    };

    const fetchOpenMeteoSuggestions = async (query, signal) => {
      const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
      url.search = new URLSearchParams({
        name: query,
        count: '7',
        language: 'en',
        countryCode: 'KE',
      }).toString();
      const payload = await fetchJson(url, signal);
      const suggestions = (payload.results || []).filter(item => item
        && typeof item.name === 'string'
        && Number.isFinite(Number(item.latitude))
        && Number.isFinite(Number(item.longitude)))
        .map(item => {
          const parts = uniqueParts([item.name, item.admin2, item.admin1, item.country]);
          return {
            label: parts.join(', '),
            name: parts[0] || item.name,
            detail: parts.slice(1).join(', '),
            type: 'Area',
            category: 'area',
            lat: Number(item.latitude),
            lng: Number(item.longitude),
          };
        });
      if (!suggestions.length) throw new Error('No matching places from Open-Meteo.');
      return suggestions;
    };

    const fetchServerSuggestions = async (query, signal) => {
      const url = new URL('backend/api/places/suggest.php', window.location.href);
      url.searchParams.set('q', query);
      const payload = await fetchJson(url, signal, 8000);
      if (!payload.success || !Array.isArray(payload.suggestions)) {
        throw new Error(payload.message || 'The server could not find matching places.');
      }
      return payload.suggestions
        .filter(item => item && typeof item.label === 'string'
          && Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng)))
        .map(item => ({
          label: item.label,
          name: item.name || item.label,
          detail: item.detail || '',
          type: item.type || '',
          category: item.category || item.type || '',
          lat: Number(item.lat),
          lng: Number(item.lng),
        }));
    };

    const fetchSuggestions = async query => {
      const currentRequest = ++requestId;
      activeController?.abort();
      activeController = new AbortController();
      const { signal } = activeController;
      let suggestions = [];
      let lastError = null;
      try {
        try {
          suggestions = await fetchPhotonSuggestions(query, signal);
        } catch (error) {
          lastError = error;
        }
        if (!signal.aborted && !suggestions.length) {
          try {
            suggestions = await fetchOpenMeteoSuggestions(query, signal);
          } catch (error) {
            lastError = error;
          }
        }
        if (!signal.aborted && !suggestions.length) {
          try {
            suggestions = await fetchServerSuggestions(query, signal);
            lastError = null;
          } catch (error) {
            lastError = error;
          }
        }
        if (signal.aborted || currentRequest !== requestId) return;
        if (suggestions.length) {
          render(suggestions);
        } else if (lastError) {
          console.error('Photon, Open-Meteo, and server location suggestions failed.', lastError);
          render([]);
          setStatus(lastError.message || 'Location suggestions are unavailable. Please try again shortly.');
          input.dispatchEvent(new CustomEvent('safaritrak-location-suggestion-error', {
            bubbles: true,
            detail: { message: lastError.message || 'Location suggestions are unavailable. Please try again shortly.' },
          }));
        } else {
          render([]);
        }
      } finally {
        if (currentRequest === requestId) activeController = null;
      }
    };

    input.addEventListener('input', () => {
      requestId += 1;
      activeController?.abort();
      activeController = null;
      clearCoordinates();
      options = [];
      close();
      setStatus('');
      clearTimeout(timer);
      const query = input.value.trim();
      if (query.length < 3) {
        setStatus(query ? 'Type at least 3 characters to search.' : '');
        return;
      }
      setStatus('Searching for places…');
      timer = setTimeout(() => fetchSuggestions(query), 250);
    });

    input.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        close();
        return;
      }
      if (event.key === 'Enter') {
        if (list.hidden || !options.length) {
          if (input.closest('#dashboardPlanner')) {
            event.preventDefault();
            setStatus('Choose a place from the suggestions before finding a route.');
          }
          return;
        }
        event.preventDefault();
        select(options[activeIndex >= 0 ? activeIndex : 0]);
        return;
      }
      if (!options.length || list.hidden) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        activeIndex = (activeIndex + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length;
        list.querySelectorAll('[role="option"]').forEach((option, index) => {
          const selected = index === activeIndex;
          option.setAttribute('aria-selected', String(selected));
          if (selected) {
            input.setAttribute('aria-activedescendant', option.id);
            option.scrollIntoView({ block: 'nearest' });
          }
        });
      }
    });
    input.addEventListener('blur', () => window.setTimeout(close, 120));
  });

  document.addEventListener('safaritrak-location-selected', event => {
    const point = event.detail;
    if (window.SafariTrakPageMap?.showSearchLocation) {
      window.SafariTrakPageMap.showSearchLocation(point);
    } else {
      window.SafariTrakDashboardMap?.showSearchLocation(point);
    }
  });
})();
