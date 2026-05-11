/**
 * Client confessions (Services page marquee) — shared via localStorage.
 * Key: kamaan_client_confessions_v1
 */
(function (global) {
  var STORAGE_KEY = 'kamaan_client_confessions_v1';

  function getDefaults() {
    return [
      {
        id: 'def-1',
        text:
          "Since launching the new site, bounce dropped and conversions improved significantly. The team blended strategy and execution perfectly.",
        cite: 'Yuri Pereira — Marketing & Growth',
        variant: 'cream',
      },
      {
        id: 'def-2',
        text:
          'Their creativity is not just aesthetic — it directly drives business value and momentum for our team.',
        cite: 'Jeff Mziray — CEO, DashQ',
        variant: 'red',
      },
      {
        id: 'def-3',
        text:
          'Thoughtful, collaborative, and fast. They translated our direction into a digital experience that actually feels like us.',
        cite: 'Shannon Hill — Sr. Director of Marketing',
        variant: 'cream',
      },
      {
        id: 'def-4',
        text:
          'We experienced a surge in client acquisition after launch — their brand and web work finally feels like us.',
        cite: 'Matan Slagter — CEO, Armadillo',
        variant: 'red',
      },
      {
        id: 'def-5',
        text:
          'They combine strong design with digital execution — our deck and site finally tell one coherent story.',
        cite: 'Mike Weber — Chief Growth Officer',
        variant: 'cream',
      },
      {
        id: 'def-6',
        text:
          "The team is epic to work with. Creativity that doesn't just look good — it drives outcomes.",
        cite: 'Jeff Mziray — CEO',
        variant: 'red',
      },
    ];
  }

  function normalizeItem(raw) {
    if (!raw || typeof raw.text !== 'string' || typeof raw.cite !== 'string') return null;
    var v = raw.variant === 'red' ? 'red' : 'cream';
    return {
      id: String(raw.id || ''),
      text: raw.text.trim(),
      cite: raw.cite.trim(),
      variant: v,
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return getDefaults().slice();
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) return getDefaults().slice();
      var out = [];
      for (var i = 0; i < parsed.length; i++) {
        var n = normalizeItem(parsed[i]);
        if (n && n.text && n.cite) {
          if (!n.id) n.id = 'c-' + Date.now().toString(36) + '-' + i;
          out.push(n);
        }
      }
      return out.length ? out : getDefaults().slice();
    } catch (e) {
      return getDefaults().slice();
    }
  }

  function save(items) {
    if (!Array.isArray(items)) return;
    var clean = [];
    for (var i = 0; i < items.length; i++) {
      var n = normalizeItem(items[i]);
      if (n && n.text && n.cite) {
        if (!n.id) n.id = 'c-' + Date.now().toString(36) + '-' + i;
        clean.push(n);
      }
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  }

  function newId() {
    return 'c-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function createCardEl(item) {
    var art = document.createElement('article');
    art.className =
      'services-v2-quote-card ' + (item.variant === 'red' ? 'is-red' : 'is-cream');
    art.setAttribute('data-confession-id', item.id);
    var q = document.createElement('span');
    q.className = 'services-v2-qmark';
    q.setAttribute('aria-hidden', 'true');
    q.textContent = '\u201c';
    var p = document.createElement('p');
    p.textContent = item.text;
    var cite = document.createElement('cite');
    cite.textContent = item.cite;
    art.appendChild(q);
    art.appendChild(p);
    art.appendChild(cite);
    return art;
  }

  function normalizeFromApiRow(row) {
    if (!row || typeof row.text !== 'string' || typeof row.cite !== 'string') return null;
    var v = row.variant === 'red' ? 'red' : 'cream';
    return {
      id: String(row.id != null ? row.id : ''),
      text: row.text.trim(),
      cite: row.cite.trim(),
      variant: v,
    };
  }

  function renderItemsIntoTrack(track, items) {
    track.innerHTML = '';
    var set1 = document.createElement('div');
    set1.className = 'services-v2-marquee-set';
    var set2 = document.createElement('div');
    set2.className = 'services-v2-marquee-set';
    set2.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < items.length; i++) {
      set1.appendChild(createCardEl(items[i]));
      set2.appendChild(createCardEl(items[i]));
    }
    track.appendChild(set1);
    track.appendChild(set2);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kamaan:confessions-rendered'));
    }
  }

  function renderIntoMarquee(marqueeEl, apiUrl) {
    if (!marqueeEl) return;
    var track = marqueeEl.querySelector('.services-v2-marquee-track');
    if (!track) return;
    var url = apiUrl || './api/confessions.php';
    fetch(url, { credentials: 'same-origin' })
      .then(function (r) {
        if (!r.ok) throw new Error('bad status');
        return r.json();
      })
      .then(function (data) {
        if (!Array.isArray(data) || data.length === 0) throw new Error('empty');
        var items = [];
        for (var j = 0; j < data.length; j++) {
          var n = normalizeFromApiRow(data[j]);
          if (n && n.text && n.cite) {
            if (!n.id) n.id = 'c-' + j;
            items.push(n);
          }
        }
        if (!items.length) throw new Error('no valid rows');
        renderItemsIntoTrack(track, items);
      })
      .catch(function () {
        renderItemsIntoTrack(track, load());
      });
  }

  global.KamaanConfessions = {
    STORAGE_KEY: STORAGE_KEY,
    getDefaults: getDefaults,
    load: load,
    save: save,
    newId: newId,
    renderIntoMarquee: renderIntoMarquee,
    createCardEl: createCardEl,
  };
})(typeof window !== 'undefined' ? window : this);
