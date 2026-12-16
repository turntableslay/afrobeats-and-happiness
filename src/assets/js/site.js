(function () {
  'use strict';
  var CONFIG = {
    signupEndpoint: '/api/signup',
    inquiryEndpoint: '/api/inquiry',
    siteUrl: '', // e.g. 'https://afrobeatsandhappiness.com'. Empty = the current address.
    instagram: 'https://www.instagram.com/afrobeatsandhappiness/',
    eventbrite: 'https://www.eventbrite.com/o/culture-curators-18451732276' // organizer page: fallback for tickets + sections
  };
  // Cities offered in the Happy List form (event cities are added automatically from data/events.js).
  var CITIES = ['Atlanta', 'Austin', 'Charlotte', 'Chicago', 'Columbus', 'Dallas', 'Detroit', 'Houston', 'Kansas City', 'Los Angeles',
    'Miami', 'Minneapolis', 'Nashville', 'New York', 'Orlando', 'Philadelphia', 'Phoenix', 'Portland', 'San Diego', 'San Francisco',
    'Seattle', 'Tampa', 'Washington, DC'];
  var WRITE_IN = '__writein__';
  var $ = function (id) { return document.getElementById(id); };
  var PAGE_CITY = document.body.getAttribute('data-city') || '';
  var PAGE_SLUG = document.body.getAttribute('data-slug') || '';
  // Ad attribution: first touch this session (utm_* and Meta's fbclid), plus the page they landed on.
  var ATTR = (function () {
    var saved = null; try { saved = JSON.parse(sessionStorage.getItem('aah_attr') || 'null'); } catch (e) {}
    var q = new URLSearchParams(location.search), pick = function (k) { return (q.get(k) || '').slice(0, 200); };
    var now = { source: pick('utm_source'), medium: pick('utm_medium'), campaign: pick('utm_campaign'), content: pick('utm_content'),
      fbclid: pick('fbclid'), landing: PAGE_SLUG || (location.pathname.replace(/^\/|\.html$/g, '') || 'home') };
    var a = saved && (saved.source || saved.fbclid) && !(now.source || now.fbclid) ? saved : now;
    if (!saved || now.source || now.fbclid) { try { sessionStorage.setItem('aah_attr', JSON.stringify(a)); } catch (e) {} }
    return a;
  })();
  var inFrame = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function link(text, href, cls, external) { var a = el('a', cls, text); a.href = href; if (external) { a.target = '_blank'; a.rel = 'noopener'; } return a; }
  function https(u) { return /^https:\/\//.test(u || '') ? u : ''; }

  // ---------- Events ----------
  var today = new Date(); today.setHours(0, 0, 0, 0);
  var EVENTS = (window.AAH_EVENTS || []).filter(function (e) { return e && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.city; })
    .map(function (e) { var o = {}; for (var k in e) o[k] = e[k]; o.d = new Date(e.date + 'T12:00:00'); return o; });
  function daysUntil(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return Math.round((x - today) / 864e5); }
  var upcoming = EVENTS.filter(function (e) { return daysUntil(e.d) >= 0; }).sort(function (a, b) { return a.d - b.d; });
  var past = EVENTS.filter(function (e) { return daysUntil(e.d) < 0; }).sort(function (a, b) { return b.d - a.d; });
  var eventCities = [];
  EVENTS.slice().sort(function (a, b) { return a.d - b.d; }).forEach(function (e) { if (eventCities.indexOf(e.city) < 0) eventCities.push(e.city); });

  function fmt(d, opts) { return d.toLocaleDateString('en-US', opts); }
  function whenLabel(n) { return n === 0 ? 'Tonight' : n === 1 ? 'Tomorrow' : 'In ' + n + ' days'; }
  function place(e) { return e.city + (e.state ? ', ' + e.state : ''); }
  function calUrl(e) {
    var y = e.date.replace(/-/g, ''), n = new Date(e.d.getTime() + 864e5);
    var y2 = n.getFullYear() + String(n.getMonth() + 1).padStart(2, '0') + String(n.getDate()).padStart(2, '0');
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('Afrobeats & Happiness: ' + e.city) +
      '&dates=' + y + '/' + y2 + '&location=' + encodeURIComponent(e.venue + ', ' + place(e)) +
      '&details=' + encodeURIComponent('Afrobeats, R&B, Amapiano and Dancehall. ' + (e.time || '') + ' ' + (e.note || ''));
  }

  function ticketUrl(e) { return https(e.tickets) || CONFIG.eventbrite; }
  function eventCard(e, isPast) {
    var card = el('article', 'ev' + (isPast ? ' past' : ''));
    var date = el('time', 'ev-date'); date.setAttribute('datetime', e.date);
    date.appendChild(el('span', '', fmt(e.d, { weekday: 'short' }).toUpperCase()));
    date.appendChild(el('b', '', String(e.d.getDate())));
    date.appendChild(el('span', '', fmt(e.d, { month: 'short' }).toUpperCase()));
    var main = el('div');
    var n = daysUntil(e.d);
    main.appendChild(el('span', 'ev-tag' + (!isPast && n <= 7 ? ' soon' : ''), isPast ? 'Past · ' + e.d.getFullYear() : whenLabel(n)));
    main.appendChild(el('h3', '', place(e)));
    var p = el('p');
    if (e.venueName) p.appendChild(document.createTextNode(e.venueName + ' · '));
    if (https(e.venueUrl)) p.appendChild(link(e.venue, e.venueUrl, '', true)); else p.appendChild(document.createTextNode(e.venue));
    var extra = [e.time, e.note].filter(Boolean).join(' · ');
    if (extra) p.appendChild(document.createTextNode(' · ' + extra));
    main.appendChild(p);
    var cta = el('div', 'ev-cta');
    if (isPast) {
      if (https(e.recap)) cta.appendChild(link('See photos', e.recap, 'btn btn-sm', true));
      else cta.appendChild(link('Photos on Instagram', CONFIG.instagram, 'btn btn-sm btn-ghost', true));
    } else {
      cta.appendChild(link('Tickets & sections', ticketUrl(e), 'btn btn-sm', true));
      if (https(e.rsvp)) cta.appendChild(link('Free RSVP', e.rsvp, 'btn btn-sm btn-ghost', true));
      cta.appendChild(link('Add to calendar', calUrl(e), 'btn btn-sm btn-ghost', true));
    }
    card.appendChild(date); card.appendChild(main); card.appendChild(cta);
    return card;
  }
  function emptyBlock(title, body) {
    var b = el('div', 'ev-empty'); var t = el('div'); t.appendChild(el('strong', '', title)); t.appendChild(el('div', '', body));
    b.appendChild(t); b.appendChild(link('Join the Happy List', '#join', 'btn btn-sm')); return b;
  }
  document.querySelectorAll('[data-events]').forEach(function (box) {
    box.textContent = '';
    var kind = box.getAttribute('data-events');
    if (kind === 'city') {
      var mine = upcoming.filter(function (e) { return e.city === PAGE_CITY; });
      box.hidden = !mine.length;
      mine.forEach(function (e) { box.appendChild(eventCard(e, false)); });
      return;
    }
    var list = kind === 'past' ? past : kind === 'preview' ? upcoming.slice(0, 3) : upcoming;
    if (!list.length) {
      box.appendChild(kind === 'past' ? emptyBlock('No past parties listed yet.', 'Check Instagram for recaps.') : emptyBlock('No dates announced right now.', 'The Happy List hears about the next city first.'));
      return;
    }
    list.forEach(function (e) { box.appendChild(eventCard(e, kind === 'past')); });
  });
  // Book-a-section list
  document.querySelectorAll('[data-sections]').forEach(function (box) {
    box.textContent = '';
    if (!upcoming.length) { box.appendChild(link('See sections on Eventbrite', CONFIG.eventbrite, 'btn', true)); return; }
    upcoming.forEach(function (e) {
      var row = el('div', 'book-row');
      var d = el('div', 'book-date'); d.appendChild(el('span', '', fmt(e.d, { month: 'short' }).toUpperCase())); d.appendChild(el('b', '', String(e.d.getDate())));
      var info = el('div', 'book-info'); info.appendChild(el('strong', '', place(e))); info.appendChild(el('span', '', fmt(e.d, { weekday: 'short' }) + ' · ' + e.venue));
      var a = link('Book a section', ticketUrl(e), 'btn btn-sm', true); a.setAttribute('aria-label', 'Book a section for ' + place(e) + ' on Eventbrite');
      row.appendChild(d); row.appendChild(info); row.appendChild(a); box.appendChild(row);
    });
    box.appendChild(el('p', 'fine', 'Booking opens on Eventbrite in a new tab.'));
  });
  document.querySelectorAll('[data-count]').forEach(function (c) { c.textContent = String((c.getAttribute('data-count') === 'past' ? past : upcoming).length); });
  document.querySelectorAll('[data-been]').forEach(function (b) { b.textContent = ''; eventCities.forEach(function (c) { b.appendChild(el('span', '', c)); }); });
  var chip = document.querySelector('[data-next]');
  if (chip) {
    var nx = upcoming[0];
    chip.textContent = '';
    if (!nx) chip.hidden = true;
    else {
      chip.hidden = false;
      var when = el('span', 'when'); when.appendChild(el('span', '', fmt(nx.d, { month: 'short' }).toUpperCase())); when.appendChild(el('b', '', String(nx.d.getDate())));
      var txt = el('span', 'txt'); txt.appendChild(el('small', '', 'Next party · ' + whenLabel(daysUntil(nx.d)))); txt.appendChild(el('strong', '', place(nx) + ' · ' + nx.venue));
      chip.appendChild(when); chip.appendChild(txt); chip.setAttribute('aria-label', 'Next party: ' + place(nx) + ', ' + fmt(nx.d, { weekday: 'long', month: 'long', day: 'numeric' }) + ', ' + nx.venue + '. See all events.');
    }
  }

  // Ticker
  var tickBox = $('ticker');
  if (tickBox) {
    var tick = ['Afrobeats', 'R&B', 'Amapiano', 'Dancehall'].concat(upcoming.map(function (e) { return e.city + ' ' + (e.d.getMonth() + 1) + '.' + e.d.getDate(); }));
    if (tick.length < 7) tick.push('Dance all night', 'Leave happier');
    tick.concat(tick).forEach(function (t) { tickBox.appendChild(el('span', '', t)); });
  }
  var yr = $('year'); if (yr) yr.textContent = new Date().getFullYear();

  // Tabs (events page)
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  if (tabs.length) {
    var show = function (name, focus) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-tab') === name;
        t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
        $(t.getAttribute('aria-controls')).hidden = !on;
        if (on && focus) t.focus();
      });
    };
    var fromHash = function () { var h = location.hash.slice(1); return h === 'past' || h === 'upcoming' ? h : (upcoming.length ? 'upcoming' : 'past'); };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { var n = t.getAttribute('data-tab'); show(n); try { history.replaceState(null, '', '#' + n); } catch (e) {} });
      t.addEventListener('keydown', function (ev) {
        if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
        var next = tabs[(i + (ev.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; next.click(); next.focus();
      });
    });
    window.addEventListener('hashchange', function () { show(fromHash()); });
    show(fromHash());
  }

  // ---------- Happy List ----------
  function setErr(name, msg) {
    var e = $(name + '-err'); if (e) e.textContent = msg;
    var input = $(name); if (input && input.setAttribute) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  function busy(btn, on, label) { btn.disabled = on; if (label) btn.textContent = label; }
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function post(url, payload) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (res.ok && data.ok) return data;
          if ((res.status === 404 || res.status === 405) && inFrame) return { ok: true, preview: true };
          var err = new Error(data.error || 'Something went wrong. Please try again.'); err.user = true; throw err;
        });
      }, function () {
        if (inFrame) return { ok: true, preview: true };
        var err = new Error("We couldn't reach the server. Check your connection and try again."); err.user = true; throw err;
      });
  }
  function fakeCode() { var a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', s = ''; for (var i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }

  var sel = $('city');
  var stickyOff = false, updateSticky = function () {};
  if (sel && $('step1')) {
    var state = { token: null, code: null, name: '', city: '', preview: false };
    var addGroup = function (label, list) {
      if (!list.length) return; var og = document.createElement('optgroup'); og.label = label;
      list.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; og.appendChild(o); });
      sel.appendChild(og);
    };
    addGroup("Where we've been", eventCities.slice().sort());
    addGroup('More cities', CITIES.filter(function (c) { return eventCities.indexOf(c) < 0; }));
    var other = document.createElement('option'); other.value = WRITE_IN; other.textContent = 'Somewhere else'; sel.appendChild(other);
    var syncWriteIn = function () { $('writein-field').hidden = sel.value !== WRITE_IN; };
    sel.addEventListener('change', function () { setErr('city', ''); syncWriteIn(); });
    var prefill = function (c) {
      if (!c || $('step1').hidden) return;
      var found = Array.prototype.some.call(sel.options, function (o) { return o.value === c; });
      if (found) sel.value = c; else { sel.value = WRITE_IN; $('writein').value = c; }
      syncWriteIn();
    };

    var params = new URLSearchParams(location.search);
    var ref = (params.get('ref') || '').toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(ref)) ref = '';
    var utm = { source: ATTR.source, medium: ATTR.medium, campaign: ATTR.campaign, content: ATTR.content };
    prefill(params.get('city') || PAGE_CITY);

    document.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('[data-join-city]');
      if (!a) return;
      ev.preventDefault(); prefill(a.getAttribute('data-join-city'));
      $('join').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      setTimeout(function () { if (!$('step1').hidden) $('email').focus({ preventScroll: true }); }, 450);
    });

    $('step1').addEventListener('submit', function (e) {
      e.preventDefault();
      var email = $('email').value.trim(), city = sel.value, writein = $('writein').value.trim(), ok = true;
      ['email', 'city', 'writein', 'age'].forEach(function (n) { setErr(n, ''); }); $('step1-err').textContent = '';
      if (!EMAIL.test(email)) { setErr('email', 'Enter a valid email.'); ok = false; }
      if (!city) { setErr('city', 'Pick your city.'); ok = false; }
      if (city === WRITE_IN && writein.length < 2) { setErr('writein', 'Type your city.'); ok = false; }
      if (!$('age').checked) { setErr('age', 'Confirm you are 21 or older.'); ok = false; }
      if (!ok) { var f = document.querySelector('#step1 [aria-invalid="true"]'); if (f) f.focus(); return; }
      state.name = $('first').value.trim(); state.city = city === WRITE_IN ? writein : city;
      var btn = $('step1-btn'); busy(btn, true, 'Adding you…');
      post(CONFIG.signupEndpoint, { stage: 'signup', firstName: state.name, email: email, city: city === WRITE_IN ? 'Write-in' : city, writeIn: city === WRITE_IN ? writein : '', ageOk: true, ref: ref, utm: utm, fbclid: ATTR.fbclid, landing: ATTR.landing, website: $('website').value })
        .then(function (data) {
          state.preview = !!data.preview; state.token = data.token || null; state.code = data.code || fakeCode();
          track('Lead', { content_name: city === WRITE_IN ? 'Write-in' : city, content_category: ATTR.landing }, state.code);
          $('s2-city').textContent = state.city;
          $('step1').hidden = true; $('step2').hidden = false; $('phone').focus({ preventScroll: true });
          $('join').scrollIntoView({ block: 'start' });
        })
        .catch(function (err) { $('step1-err').textContent = err.user ? err.message : 'Something went wrong. Please try again.'; })
        .then(function () { busy(btn, false, 'Join the Happy List'); });
    });

    var toStep3 = function () {
      $('step2').hidden = true; $('step3').hidden = false;
      $('s3-name').textContent = state.name ? ', ' + state.name : '';
      var base = CONFIG.siteUrl || (state.preview ? 'https://your-domain.com/' : location.origin + location.pathname.replace(/[^/]*$/, ''));
      var url = base + '?ref=' + state.code + '&city=' + encodeURIComponent(state.city);
      $('share-url').value = url;
      var msg = 'Help bring Afrobeats & Happiness to ' + state.city + '. Join the Happy List: ' + url;
      $('sms-share').href = 'sms:?&body=' + encodeURIComponent(msg);
      if (navigator.share && !state.preview) { var ns = $('native-share'); ns.hidden = false; ns.onclick = function () { navigator.share({ title: 'Afrobeats & Happiness', text: msg, url: url }).catch(function () {}); }; }
      $('preview-note').hidden = !state.preview;
      $('join').scrollIntoView({ block: 'start' }); $('copy').focus({ preventScroll: true });
      stickyOff = true; updateSticky();
    };
    $('skip').addEventListener('click', toStep3);
    $('step2').addEventListener('submit', function (e) {
      e.preventDefault();
      var phone = $('phone').value.trim(), digits = phone.replace(/\D/g, '');
      setErr('phone', ''); $('step2-err').textContent = '';
      if (phone && (digits.length < 10 || digits.length > 15)) { setErr('phone', 'Enter a full mobile number, or leave it blank.'); $('phone').focus(); return; }
      if ($('sms').checked && !phone) { setErr('phone', 'Add your mobile number to get texts.'); $('phone').focus(); return; }
      if (state.preview || !state.token) { toStep3(); return; }
      var btn = $('step2-btn'); busy(btn, true, 'Saving…');
      post(CONFIG.signupEndpoint, { stage: 'details', token: state.token, phone: phone, smsOptIn: $('sms').checked, birthdayMonth: $('bmonth').value, heard: $('heard').value })
        .then(toStep3)
        .catch(function (err) { $('step2-err').textContent = err.user ? err.message : 'Something went wrong. Please try again.'; })
        .then(function () { busy(btn, false, 'Save'); });
    });
    $('copy').addEventListener('click', function () {
      var input = $('share-url'), btn = this;
      var done = function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy'; }, 2000); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(input.value).then(done, function () { input.select(); });
      else input.select();
    });
    $('again').addEventListener('click', function () {
      $('step1').reset(); $('step2').reset(); state = { token: null, code: null, name: '', city: '', preview: false };
      syncWriteIn(); $('step3').hidden = true; $('step1').hidden = false; stickyOff = false; updateSticky(); $('first').focus();
    });
  }

  // ---------- Sections & birthdays ----------
  var inq = $('inquiry');
  if (inq) {
    inq.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('q-name').value.trim(), email = $('q-email').value.trim(), phone = $('q-phone').value.trim(), digits = phone.replace(/\D/g, ''), ok = true;
      ['q-name', 'q-email', 'q-phone'].forEach(function (n) { setErr(n, ''); }); $('q-err').textContent = '';
      if (name.length < 2) { setErr('q-name', 'Add your name.'); ok = false; }
      if (!EMAIL.test(email)) { setErr('q-email', 'Enter a valid email.'); ok = false; }
      if (digits.length < 10 || digits.length > 15) { setErr('q-phone', 'Add a mobile number so a host can text you.'); ok = false; }
      if (!ok) { var f = inq.querySelector('[aria-invalid="true"]'); if (f) f.focus(); return; }
      var btn = $('q-btn'); busy(btn, true, 'Sending…');
      post(CONFIG.inquiryEndpoint, { name: name, email: email, phone: phone, occasion: $('q-occasion').value, groupSize: $('q-size').value, date: $('q-date').value, notes: $('q-notes').value.trim(), website: $('q-website').value })
        .then(function (data) {
          var done = $('q-done'); done.hidden = false; btn.hidden = true;
          if (data.preview) done.textContent = "Preview mode: this request wasn't sent. Requests save once the site is deployed.";
          done.setAttribute('tabindex', '-1'); done.focus();
        })
        .catch(function (err) { $('q-err').textContent = err.user ? err.message : 'Something went wrong. Please try again.'; busy(btn, false, 'Send request'); });
    });
    var qd = $('q-date');
    if (qd) upcoming.forEach(function (e) { var o = document.createElement('option'); o.value = place(e) + ' · ' + e.date; o.textContent = place(e) + ' · ' + fmt(e.d, { weekday: 'short', month: 'short', day: 'numeric' }); qd.insertBefore(o, qd.lastElementChild); });
  }

  // ---------- City landing pages: keep the status, header and closing buttons in step with the date ----------
  if (PAGE_CITY) {
    var cityNext = upcoming.filter(function (e) { return e.city === PAGE_CITY; })[0];
    var cityPast = past.some(function (e) { return e.city === PAGE_CITY; });
    var kick = document.querySelector('#city-kicker span');
    if (kick) kick.textContent = cityNext ? 'Tickets on sale' : cityPast ? 'Back soon' : 'Coming soon';
    [['head-cta', 'Get tickets', 'Join the list'], ['final-cta', 'Get tickets', 'Join the ' + PAGE_CITY + ' list']].forEach(function (b) {
      var a = $(b[0]); if (!a) return;
      if (cityNext) { a.href = ticketUrl(cityNext); a.target = '_blank'; a.rel = 'noopener'; a.textContent = b[1]; }
      else { a.href = '#join'; a.removeAttribute('target'); a.textContent = b[2]; }
    });
  }

  // ---------- Meta Pixel (only when META_PIXEL_ID is set on the Worker) ----------
  var pixelId = (document.querySelector('meta[name="aah-pixel"]') || {}).content || '';
  function track(name, params, eventId) {
    if (!window.fbq) return;
    try { window.fbq('track', name, params || {}, eventId ? { eventID: String(eventId) } : undefined); } catch (e) {}
  }
  if (/^\d{6,20}$/.test(pixelId)) {
    /* Standard Meta Pixel loader */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', pixelId);
    window.fbq('track', 'PageView');
    if (PAGE_CITY) track('ViewContent', { content_name: PAGE_CITY, content_category: upcoming.some(function (e) { return e.city === PAGE_CITY; }) ? 'on sale' : 'interest' });
  }
  // Ticket clicks: tell Meta, and tag the Eventbrite link so Eventbrite reports which page/ad sold it.
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href*="eventbrite."]');
    if (!a) return;
    try {
      var u = new URL(a.href);
      if (!u.searchParams.get('aff')) {
        var aff = ((ATTR.source || 'site') + '-' + (PAGE_SLUG || ATTR.landing || 'home')).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
        u.searchParams.set('aff', aff); a.href = u.toString();
      }
    } catch (e) {}
    track('InitiateCheckout', { content_name: PAGE_CITY || (a.getAttribute('aria-label') || 'tickets'), content_category: ATTR.landing });
  }, true);

  // ---------- Footer "Book a section": always the next party's Eventbrite page ----------
  var footBook = $('foot-book');
  if (footBook) {
    if (upcoming.length) {
      var nb = upcoming[0];
      footBook.href = ticketUrl(nb);
      footBook.target = '_blank'; footBook.rel = 'noopener';
      footBook.setAttribute('aria-label', 'Book a section for ' + nb.city + ', ' + fmt(nb.d, { weekday: 'short', month: 'short', day: 'numeric' }) + ' on Eventbrite');
    } else {
      footBook.removeAttribute('target'); footBook.removeAttribute('aria-label');
      footBook.href = (location.pathname.replace(/\/+$/, '') === '' || /index\.html$/.test(location.pathname)) ? '#sections' : 'index.html#sections';
    }
  }

  // ---------- Interactive city map ----------
  var mapPins = $('map-pins'), mapCard = $('map-card'), XY = window.AAH_CITY_XY || {};
  if (mapPins && mapCard) {
    var SMILEY = '<svg class="pin-face" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#F6CE2E" stroke="#170F10" stroke-width="6"/><rect x="20" y="30" width="26" height="17" rx="7" fill="#170F10"/><rect x="54" y="30" width="26" height="17" rx="7" fill="#170F10"/><rect x="44" y="34" width="12" height="4" fill="#170F10"/><path d="M30 59 Q50 80 70 59" fill="none" stroke="#170F10" stroke-width="7" stroke-linecap="round"/></svg>';
    var shortDate = function (e) { return fmt(e.d, { weekday: 'short', month: 'short', day: 'numeric' }); };
    var mmdd = function (e) { return String(e.d.getMonth() + 1).padStart(2, '0') + '.' + String(e.d.getDate()).padStart(2, '0'); };
    var spots = [], seen = {};
    upcoming.forEach(function (e) { if (!seen[e.city]) { seen[e.city] = 1; spots.push({ kind: 'up', city: e.city, e: e }); } });
    past.forEach(function (e) { if (!seen[e.city]) { seen[e.city] = 1; spots.push({ kind: 'past', city: e.city, e: e }); } });
    CITIES.forEach(function (c) { if (!seen[c]) { seen[c] = 1; spots.push({ kind: 'wish', city: c }); } });
    spots = spots.filter(function (s) { return XY[s.city]; });

    var showCard = function (s) {
      mapCard.textContent = '';
      var cta = el('div', 'mc-cta');
      if (s.kind === 'up') {
        var n = daysUntil(s.e.d);
        mapCard.appendChild(el('p', 'mc-kicker', shortDate(s.e) + ' · ' + whenLabel(n)));
        mapCard.appendChild(el('h3', 'mc-city', place(s.e)));
        mapCard.appendChild(el('p', 'mc-venue', s.e.venueName || s.e.venue));
        cta.appendChild(link('Tickets & sections', ticketUrl(s.e), 'btn', true));
        cta.appendChild(link('Add to calendar', calUrl(s.e), 'btn btn-ghost', true));
      } else if (s.kind === 'past') {
        mapCard.appendChild(el('p', 'mc-kicker', 'Last party · ' + shortDate(s.e)));
        mapCard.appendChild(el('h3', 'mc-city', place(s.e)));
        mapCard.appendChild(el('p', 'mc-venue', 'No new date yet. Happy List members hear first.'));
        var j = link('Get the next ' + s.city + ' date', '#join', 'btn'); j.setAttribute('data-join-city', s.city); cta.appendChild(j);
      } else {
        mapCard.appendChild(el('p', 'mc-kicker', 'Not on the map yet'));
        mapCard.appendChild(el('h3', 'mc-city', s.city));
        mapCard.appendChild(el('p', 'mc-venue', 'Enough signups and we pull up. Vote with the Happy List.'));
        var v = link('Vote for ' + s.city, '#join', 'btn'); v.setAttribute('data-join-city', s.city); cta.appendChild(v);
      }
      mapCard.appendChild(cta);
    };

    var nodes = [], active = null;
    var select = function (i) {
      if (active === i) return; active = i;
      nodes.forEach(function (n, k) { n.classList.toggle('is-active', k === i); });
      showCard(spots[i]);
    };
    var defaultIdx = 0;
    mapPins.textContent = '';
    spots.forEach(function (s, i) {
      var xy = XY[s.city], node;
      if (s.kind === 'up') {
        node = link('', ticketUrl(s.e), 'pin up', true);
        node.innerHTML = SMILEY;
        node.setAttribute('aria-label', s.city + ', ' + shortDate(s.e) + ': tickets and sections');
      } else {
        node = el('button', 'pin ' + s.kind); node.type = 'button';
        node.setAttribute('aria-label', s.kind === 'past' ? s.city + ': past party, get the next date' : s.city + ': no date yet, vote it in');
        node.addEventListener('click', function () { select(i); });
      }
      if (xy[0] > 78) node.classList.add('flip');
      node.style.setProperty('--x', xy[0] + '%'); node.style.setProperty('--y', xy[1] + '%');
      var lab = el('span', 'pin-label', s.city);
      if (s.kind !== 'wish') lab.appendChild(el('b', '', s.kind === 'up' ? mmdd(s.e) : 'Past'));
      node.appendChild(lab);
      node.addEventListener('mouseenter', function () { select(i); });
      node.addEventListener('focus', function () { select(i); });
      mapPins.appendChild(node); nodes.push(node);
    });
    if (spots.length) {
      if (spots[0].kind !== 'up') {
        mapCard.textContent = '';
        mapCard.appendChild(el('p', 'mc-kicker', 'No dates on the map yet'));
        mapCard.appendChild(el('h3', 'mc-city', 'Your city could be next'));
        var cj = el('div', 'mc-cta'); cj.appendChild(link('Join the Happy List', '#join', 'btn')); mapCard.appendChild(cj);
      } else select(defaultIdx);
    }
  }

  // ---------- Auto-scrolling gallery ----------
  var marquee = $('gal-marquee'), galToggle = $('gal-toggle');
  var galTracks = marquee ? Array.prototype.slice.call(marquee.querySelectorAll('.gal-track')) : [];
  if (marquee && galTracks.length && !reduceMotion) {
    galTracks.forEach(function (track) {
      Array.prototype.slice.call(track.children).forEach(function (it) {
        var copy = it.cloneNode(true);
        copy.setAttribute('aria-hidden', 'true');
        var im = copy.querySelector('img'); if (im) im.alt = '';
        track.appendChild(copy);
      });
    });
    var setSpeed = function () {
      // slow drift: about 28px per second on every screen
      galTracks.forEach(function (track) {
        track.style.setProperty('--dur', Math.max(40, track.scrollWidth / 2 / 28) + 's');
      });
    };
    marquee.classList.add('is-moving');
    setSpeed();
    window.addEventListener('resize', setSpeed);
    marquee.querySelectorAll('img').forEach(function (im) { im.addEventListener('load', setSpeed, { once: true }); });
    if (galToggle) {
      galToggle.hidden = false;
      galToggle.addEventListener('click', function () {
        var paused = marquee.classList.toggle('is-paused');
        galToggle.setAttribute('aria-pressed', paused ? 'true' : 'false');
        galToggle.setAttribute('aria-label', paused ? 'Play photo scroll' : 'Pause photo scroll');
      });
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          marquee.classList.toggle('is-off', !en.isIntersecting);
          if (en.isIntersecting) marquee.querySelectorAll('img[loading="lazy"]').forEach(function (im) { im.loading = 'eager'; });
        });
      }, { rootMargin: '300px 0px' }).observe(marquee);
    }
  }

  // ---------- Sticky CTA (phones) ----------
  var sticky = $('sticky-cta'), joinBox = $('join'), heroEl = document.querySelector('.pitch, .page-hero');
  if (sticky && joinBox && heroEl && 'IntersectionObserver' in window) {
    var formVisible = true, pastHero = false;
    updateSticky = function () { sticky.classList.toggle('show', pastHero && !formVisible && !stickyOff); };
    var joinObs = new IntersectionObserver(function (en) { formVisible = en[0].isIntersecting; updateSticky(); }, { threshold: 0.15 });
    var heroObs = new IntersectionObserver(function (en) { pastHero = !en[0].isIntersecting || en[0].boundingClientRect.top < 0; updateSticky(); });
    joinObs.observe(joinBox); heroObs.observe(heroEl);
  }
})();
