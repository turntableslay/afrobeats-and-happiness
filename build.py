# Builds public/ (what Cloudflare serves) from src/.
#   python3 build.py                      -> production build (absolute URLs filled in by the Worker at request time)
#   SITE_URL=https://example.com python3 build.py   -> bake a fixed domain into canonical/OG/sitemap
#   PREVIEW=1 python3 build.py            -> links use .html file names (for static previews)
# Events come from src/assets/data/events.json. FAQ copy lives in FAQ below (it feeds the page and its structured data).
import html, json, os, pathlib, re, shutil
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

root = pathlib.Path(__file__).parent
src, out = root / 'src', root / 'public'
SITE = os.environ.get('SITE_URL', '').rstrip('/') or '__SITE_URL__'   # the Worker swaps the token for the live origin
PREVIEW = os.environ.get('PREVIEW') == '1'
EVENTBRITE = 'https://www.eventbrite.com/o/culture-curators-18451732276'
INSTAGRAM = 'https://www.instagram.com/afrobeatsandhappiness/'
BRAND = 'Afrobeats & Happiness'
GENRES = 'Afrobeats, R&B, Amapiano and Dancehall'
TODAY = datetime.now(ZoneInfo('America/Chicago')).date()
esc = lambda s: html.escape(str(s), quote=True)
https = lambda u: u if str(u or '').startswith('https://') else ''

# ---------- events ----------
events = json.loads((src / 'assets/data/events.json').read_text())
for e in events:
    e['d'] = date.fromisoformat(e['date'])
upcoming = sorted([e for e in events if e['d'] >= TODAY], key=lambda e: e['d'])
past = sorted([e for e in events if e['d'] < TODAY], key=lambda e: e['d'], reverse=True)
cities = []
for e in sorted(events, key=lambda e: e['d']):
    if e['city'] not in cities: cities.append(e['city'])
def join_words(xs): return xs[0] if len(xs) == 1 else ', '.join(xs[:-1]) + ' and ' + xs[-1] if xs else ''
place = lambda e: e['city'] + (', ' + e['state'] if e.get('state') else '')
ticket = lambda e: https(e.get('tickets')) or EVENTBRITE
venue_label = lambda e: e.get('venueName') or e['venue']
def when_label(n): return 'Tonight' if n == 0 else 'Tomorrow' if n == 1 else f'In {n} days'
def long_date(d): return d.strftime('%A, %B ') + str(d.day) + d.strftime(', %Y')
def cal_url(e):
    from urllib.parse import quote
    d2 = e['d'] + timedelta(days=1)
    return ('https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + quote(f'{BRAND}: {e["city"]}') +
            f'&dates={e["d"]:%Y%m%d}/{d2:%Y%m%d}&location=' + quote(f'{e["venue"]}, {place(e)}') +
            '&details=' + quote(f'{GENRES}. {e.get("time", "")} {e.get("note", "")}'))

def ext(href, text, cls):
    return f'<a class="{cls}" href="{esc(href)}" target="_blank" rel="noopener">{esc(text)}</a>'

def event_card(e, is_past):
    n = (e['d'] - TODAY).days
    tag_cls = 'ev-tag' + (' soon' if not is_past and n <= 7 else '')
    tag = f'Past · {e["d"].year}' if is_past else when_label(n)
    venue = (esc(e['venueName']) + ' · ' if e.get('venueName') else '') + (ext(e['venueUrl'], e['venue'], '') if https(e.get('venueUrl')) else esc(e['venue']))
    extra = ' · '.join(x for x in (e.get('time'), e.get('note')) if x)
    if extra: venue += ' · ' + esc(extra)
    if is_past:
        cta = ext(e['recap'], 'See photos', 'btn btn-sm') if https(e.get('recap')) else ext(INSTAGRAM, 'Photos on Instagram', 'btn btn-sm btn-ghost')
    else:
        cta = ext(ticket(e), 'Tickets & sections', 'btn btn-sm')
        if https(e.get('rsvp')): cta += ext(e['rsvp'], 'Free RSVP', 'btn btn-sm btn-ghost')
        cta += ext(cal_url(e), 'Add to calendar', 'btn btn-sm btn-ghost')
    dow, mon = e['d'].strftime('%a').upper(), e['d'].strftime('%b').upper()
    return (f'<article class="ev{" past" if is_past else ""}"><time class="ev-date" datetime="{e["date"]}">'
            f'<span>{dow}</span><b>{e["d"].day}</b><span>{mon}</span></time>'
            f'<div><span class="{tag_cls}">{esc(tag)}</span><h3>{esc(place(e))}</h3><p>{venue}</p></div><div class="ev-cta">{cta}</div></article>')

# ---------- city map ----------
CITY_XY = json.loads((src / 'assets/data/city-xy.json').read_text())
SMILEY = '''<svg class="pin-face" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#F6CE2E" stroke="#170F10" stroke-width="6"/><rect x="20" y="30" width="26" height="17" rx="7" fill="#170F10"/><rect x="54" y="30" width="26" height="17" rx="7" fill="#170F10"/><rect x="44" y="34" width="12" height="4" fill="#170F10"/><path d="M30 59 Q50 80 70 59" fill="none" stroke="#170F10" stroke-width="7" stroke-linecap="round"/></svg>'''
def map_pins():
    out = []
    for e in upcoming:
        xy = CITY_XY.get(e['city'])
        if not xy: print('map: no coordinates for', e['city']); continue
        out.append(f'<a class="pin up{" flip" if xy[0] > 78 else ""}" href="{esc(ticket(e))}" target="_blank" rel="noopener" data-city="{esc(e["city"])}" style="--x:{xy[0]}%;--y:{xy[1]}%" '
                   f'aria-label="{esc(e["city"])}, {e["d"]:%a %b} {e["d"].day}: tickets and sections">{SMILEY}<span class="pin-label">{esc(e["city"])}<b>{e["d"]:%m.%d}</b></span></a>')
    return ''.join(out)
def map_card():
    if not upcoming:
        return '<p class="mc-kicker">No dates on the map yet</p><h3 class="mc-city">Your city could be next</h3><div class="mc-cta"><a class="btn" href="#join">Join the Happy List</a></div>'
    e = upcoming[0]
    return (f'<p class="mc-kicker">Next up · {e["d"]:%a %b} {e["d"].day}</p><h3 class="mc-city">{esc(place(e))}</h3><p class="mc-venue">{esc(venue_label(e))}</p>'
            f'<div class="mc-cta">{ext(ticket(e), "Tickets & sections", "btn")}<a class="btn btn-ghost" href="events.html#upcoming">All events</a></div>')

def empty_block(title, body):
    return f'<div class="ev-empty"><div><strong>{esc(title)}</strong><div>{esc(body)}</div></div><a class="btn btn-sm" href="#join">Join the Happy List</a></div>'

def ev_list(kind):
    lst = past if kind == 'past' else upcoming[:3] if kind == 'preview' else upcoming
    if not lst:
        return empty_block('No past parties listed yet.', 'Check Instagram for recaps.') if kind == 'past' else empty_block('No dates announced right now.', 'The Happy List hears about the next city first.')
    return ''.join(event_card(e, kind == 'past') for e in lst)

def sections_list():
    if not upcoming: return ext(EVENTBRITE, 'See sections on Eventbrite', 'btn')
    rows = ''.join(
        f'<div class="book-row"><div class="book-date"><span>{e["d"].strftime("%b").upper()}</span><b>{e["d"].day}</b></div>'
        f'<div class="book-info"><strong>{esc(place(e))}</strong><span>{e["d"]:%a} · {esc(e["venue"])}</span></div>'
        f'<a class="btn btn-sm" href="{esc(ticket(e))}" target="_blank" rel="noopener" aria-label="Book a section for {esc(place(e))} on Eventbrite">Book a section</a></div>'
        for e in upcoming)
    return rows + '<p class="fine">Booking opens on Eventbrite in a new tab.</p>'

def next_chip():
    if not upcoming: return '', ' hidden'
    e = upcoming[0]
    inner = (f'<span class="when"><span>{e["d"].strftime("%b").upper()}</span><b>{e["d"].day}</b></span>'
             f'<span class="txt"><small>Next party · {when_label((e["d"] - TODAY).days)}</small><strong>{esc(place(e))} · {esc(e["venue"])}</strong></span>')
    label = f' aria-label="Next party: {esc(place(e))}, {esc(long_date(e["d"]))}, {esc(e["venue"])}. See all events."'
    return inner, label

# ---------- FAQ (page + FAQPage structured data) ----------
nxt = upcoming[0] if upcoming else None
FAQ = [
    ('What is Afrobeats & Happiness?',
     f'A touring party for {GENRES}. Stops so far include {join_words(cities)}. Join the free <a href="#join">Happy List</a> to hear first when we come to your city.'),
    ('When is the next Afrobeats & Happiness party?',
     (f'{esc(place(nxt))} on {esc(long_date(nxt["d"]))} at {esc(venue_label(nxt))}. ' if nxt else 'New dates go to the Happy List first. ') + 'See every date on the <a href="events.html">events page</a>.'),
    ('What music do you play?', f'{GENRES}, mixed all night by DJs who keep the floor moving.'),
    ('How do I get tickets or book a section?', 'Tickets and sections are sold on Eventbrite. Pick your party in <a href="#sections">Book your section</a>. For birthdays or groups of 10+, send a request and a host will follow up.'),
    ('How do I get in free?', 'Most parties have a limited free RSVP list for early arrival. The Happy List gets the link first.'),
    ('What is the Happy List?', 'Our free email and text list. Members get RSVP links, early tickets and new-city announcements before anyone else.'),
    ('How do you pick new cities?', 'We look at Happy List signups. The cities with the most interest get dates first.'),
    ('Is there an age limit?', '21+ with a valid photo ID.'),
    ('Is there a dress code?', 'Dress to be seen. Any venue rules are on the ticket page.'),
    ('What do you do with my info?', 'We only use it to send Afrobeats &amp; Happiness news, RSVP links and ticket drops. We never sell it. Texts only go out if you opt in. Reply STOP or unsubscribe any time.'),
]
FAQ = [(q.replace('&', '&amp;'), a) for q, a in FAQ]
def faq_html():
    items = []
    for i, (q, a) in enumerate(FAQ):
        idattr = ' id="faq-privacy"' if q.startswith('What do you do with my info') else ''
        items.append(f'    <details{" open" if i == 0 else ""}{idattr}><summary>{q}</summary><p>{a}</p></details>')
    return '\n'.join(items)
strip = lambda s: html.unescape(re.sub(r'<[^>]+>', '', s))

# ---------- structured data ----------
ORG_ID, SITE_ID = SITE + '/#organization', SITE + '/#website'
org = {'@type': 'Organization', '@id': ORG_ID, 'name': BRAND, 'url': SITE + '/', 'logo': SITE + '/images/logo.png',
       'image': SITE + '/images/og.jpg', 'description': f'A touring party for {GENRES}.', 'sameAs': [INSTAGRAM, EVENTBRITE]}
website = {'@type': 'WebSite', '@id': SITE_ID, 'url': SITE + '/', 'name': BRAND, 'publisher': {'@id': ORG_ID}, 'inLanguage': 'en-US'}
def event_ld(e):
    loc = {'@type': 'Place', 'name': venue_label(e), 'address': {'@type': 'PostalAddress', 'addressLocality': e['city'], 'addressCountry': 'US'}}
    if e.get('state'): loc['address']['addressRegion'] = e['state']
    if https(e.get('venueUrl')): loc['sameAs'] = e['venueUrl']
    ld = {'@type': 'MusicEvent', 'name': f'{BRAND}: {place(e)}', 'startDate': e['date'],
          'eventStatus': 'https://schema.org/EventScheduled', 'eventAttendanceMode': 'https://schema.org/OfflineEventAttendanceMode',
          'location': loc, 'image': [SITE + '/images/og.jpg'], 'description': f'{GENRES} on one dance floor. 21+.',
          'organizer': {'@id': ORG_ID}, 'url': SITE + '/events',
          'offers': {'@type': 'Offer', 'url': ticket(e), 'category': 'Tickets and sections'}}
    return ld
def jsonld(graph):
    data = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False, indent=1).replace('</', '<\\/')
    return f'<script type="application/ld+json">\n{data}\n</script>'
faqpage = {'@type': 'FAQPage', '@id': SITE + '/#faq', 'mainEntity': [
    {'@type': 'Question', 'name': strip(q), 'acceptedAnswer': {'@type': 'Answer', 'text': strip(a)}} for q, a in FAQ]}
crumbs = {'@type': 'BreadcrumbList', 'itemListElement': [
    {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE + '/'},
    {'@type': 'ListItem', 'position': 2, 'name': 'Events', 'item': SITE + '/events'}]}

up_bits = [f'{e["city"]} {e["d"]:%b} {e["d"].day}' for e in upcoming]
pages = {
    'index.html': dict(
        title=f'{BRAND} | Afrobeats, R&B, Amapiano & Dancehall Party',
        og_title=BRAND,
        desc=(f'{GENRES} on one dance floor. ' + (f'Next: {join_words(up_bits)}. ' if up_bits else '') + 'Join the free Happy List for RSVPs and early tickets.'),
        canonical=SITE + '/', body='index.body.html', cur='',
        graph=[org, website, {'@type': 'WebPage', '@id': SITE + '/#webpage', 'url': SITE + '/', 'name': BRAND, 'isPartOf': {'@id': SITE_ID}, 'about': {'@id': ORG_ID}},
               faqpage] + [event_ld(e) for e in upcoming]),
    'events.html': dict(
        title=f'{BRAND} Events | ' + (', '.join(e['city'] for e in upcoming[:3]) + ' & more' if upcoming else 'Upcoming & past parties'),
        og_title=f'{BRAND} Events',
        desc=('Upcoming and past Afrobeats & Happiness parties' + (': ' + ', '.join(up_bits) if up_bits else '') + '. Tickets and sections on Eventbrite.'),
        canonical=SITE + '/events', body='events.body.html', cur=' aria-current="page"',
        graph=[org, website, {'@type': 'CollectionPage', '@id': SITE + '/events#webpage', 'url': SITE + '/events', 'name': f'{BRAND} Events',
               'isPartOf': {'@id': SITE_ID}, 'breadcrumb': crumbs}, crumbs] + [event_ld(e) for e in sorted(events, key=lambda e: e['d'])]),
    '404.html': dict(
        title=f'Page not found | {BRAND}', og_title=BRAND, desc='This page moved or never existed. See upcoming parties or join the Happy List.',
        canonical=SITE + '/', body='404.body.html', cur='', graph=[org], noindex=True),
}


# ---------- city ad landing pages (one per tour city; see src/assets/data/tour-cities.json) ----------
TOUR = json.loads((src / 'assets/data/tour-cities.json').read_text())
GALLERY = re.findall(r'^\s*<figure class="gal-item[^\n]*</figure>$', (src / 'index.body.html').read_text(), flags=re.M)
PORTRAITS = [m for m in re.findall(r'images/([a-z0-9-]+)\.jpg" alt="[^"]*" width="880"', (src / 'index.body.html').read_text())]
PORTRAITS = list(dict.fromkeys(PORTRAITS))
def city_place(c): return c['city'] if ',' in c['city'] else f"{c['city']}, {c['state']}"
def city_page(i, c):
    name, slug = c['city'], c['slug']
    ups = [e for e in upcoming if e['city'] == name]
    pasts = [e for e in past if e['city'] == name]
    mode = 'onsale' if ups else 'back' if pasts else 'soon'
    e = ups[0] if ups else None
    n = len(PORTRAITS)
    collage = ''.join(f'<img src="images/{PORTRAITS[(i * 3 + k) % n]}.jpg" alt="" width="880" height="1100"'
                      + (' fetchpriority="high"' if k == 0 else ' loading="lazy"') + (' class="extra"' if k == 4 else '') + '>' for k in range(5))
    g = len(GALLERY)
    gallery = '\n'.join(GALLERY[(i * 5 + k) % g].replace(' decoding="async"', ' loading="lazy" decoding="async"').replace('loading="lazy" loading="lazy"', 'loading="lazy"') for k in range(12))
    kicker = {'onsale': 'Tickets on sale', 'back': 'Back soon', 'soon': 'Coming soon'}[mode]
    if e:
        when_a = f'{esc(name)} is on: {esc(long_date(e["d"]))} at {esc(venue_label(e))}. Tickets and sections are on <a href="{esc(ticket(e))}" target="_blank" rel="noopener">Eventbrite</a>.'
    elif pasts:
        when_a = f'We last partied in {esc(name)} on {esc(long_date(pasts[0]["d"]))}. The next date goes to the {esc(name)} Happy List first.'
    else:
        when_a = f'No {esc(name)} date yet. Cities with the most Happy List signups get dates first, and the list hears before anyone else. Join and share your invite link to move {esc(name)} up.'
    faq = [
        (f'When is Afrobeats & Happiness coming to {name}?', when_a),
        ('What music do you play?', f'{GENRES}, mixed all night by DJs who keep the floor moving.'),
        ('How much are tickets?', 'Prices are on Eventbrite once a date is live. Happy List members get early tickets and free RSVP links first, when a party has them.'),
        ('Can I book a section or table?', 'Yes. Sections are sold on Eventbrite with the tickets. For birthdays or groups of 10+, send a request from our <a href="index.html#sections">home page</a> and a host will follow up.'),
        ('Is there an age limit or dress code?', '21+ with a valid photo ID. Dress to be seen. Any venue rules are on the ticket page.'),
        ('What do you do with my info?', 'We only use it to send Afrobeats &amp; Happiness news, RSVP links and ticket drops. We never sell it. Texts only go out if you opt in. Reply STOP or unsubscribe any time.'),
    ]
    faq = [(q.replace('&', '&amp;'), a) for q, a in faq]
    faq_block = '\n'.join(f'    <details{" open" if j == 0 else ""}><summary>{q}</summary><p>{a}</p></details>' for j, (q, a) in enumerate(faq))
    tix_btn = lambda cls, label: f'<a class="{cls}" id="{{ID}}" href="{esc(ticket(e))}" target="_blank" rel="noopener">{label}</a>'
    if mode == 'onsale':
        final, final_cta = f'See you in<br>{esc(name)}.', tix_btn('btn btn-dark btn-xl', 'Get tickets').replace('{ID}', 'final-cta')
        head_cta = tix_btn('btn btn-sm', 'Get tickets').replace('{ID}', 'head-cta')
    else:
        final = f'Put {esc(name)}<br>on the map.' if mode == 'soon' else f'{esc(name)},<br>round two?'
        final_cta = f'<a class="btn btn-dark btn-xl" id="final-cta" href="#join">Join the {esc(name)} list</a>'
        head_cta = '<a class="btn btn-sm" id="head-cta" href="#join">Join the list</a>'
    url = f'{SITE}/{slug}'
    if e:
        title = f'Afrobeats & Happiness {name} · {e["d"]:%b} {e["d"].day} | Tickets & Sections'
        desc = f'{GENRES} in {city_place(c)} on {long_date(e["d"])} at {venue_label(e)}. Tickets and sections on Eventbrite. 21+.'
    else:
        title = f'Afrobeats & Happiness {name} | Afrobeats, Amapiano & Dancehall in {city_place(c)}'
        desc = f'Afrobeats & Happiness is coming to {name}. Join the free {name} Happy List for the date, venue, free RSVPs and early tickets. {GENRES}. 21+.'
    graph = [org, website,
             {'@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': title, 'isPartOf': {'@id': SITE_ID}, 'about': {'@id': ORG_ID}},
             {'@type': 'FAQPage', '@id': url + '#faq', 'mainEntity': [{'@type': 'Question', 'name': strip(q), 'acceptedAnswer': {'@type': 'Answer', 'text': strip(a)}} for q, a in faq]}
             ] + [event_ld(x) for x in ups]
    fills_c = {
        '{{C_COLLAGE}}': collage, '{{C_KICKER}}': kicker, '{{C_CITY}}': esc(name), '{{C_LINE}}': esc(c['line']),
        '{{C_EVENTS}}': ''.join(event_card(x, False) for x in ups), '{{C_EV_HIDDEN}}': '' if ups else ' hidden',
        '{{C_GALLERY}}': gallery, '{{C_FAQ}}': faq_block, '{{C_FINAL}}': final, '{{C_FINAL_CTA}}': final_cta,
        '{{C_HOW_TITLE}}': {'onsale': 'How it works', 'back': 'Catch the next one', 'soon': f'How {esc(name)} gets a date'}[mode],
    }
    return dict(title=title, og_title=f'Afrobeats & Happiness {name}', desc=desc, canonical=url, body='city.body.html', cur='',
                graph=graph, city=c, mode=mode, head_cta=head_cta, fills=fills_c)
for i, c in enumerate(TOUR):
    pages[c['slug'] + '.html'] = city_page(i, c)
CITY_SLUGS = [c['slug'] for c in TOUR]

part = lambda n: (src / 'partials' / n).read_text()
chip_inner, chip_attr = next_chip()
def foot_book():
    if not upcoming: return 'index.html#sections', ''
    e = upcoming[0]
    return esc(ticket(e)), f' target="_blank" rel="noopener" aria-label="Book a section for {esc(e["city"])}, {e["d"]:%a %b} {e["d"].day} on Eventbrite"'
FOOT_HREF, FOOT_ATTR = foot_book()

fills = {
    '{{FOOT_BOOK}}': FOOT_HREF, '{{FOOT_BOOK_ATTR}}': FOOT_ATTR,
    '{{MAP_PINS}}': map_pins(), '{{MAP_CARD}}': map_card(),
    '{{CITIES}}': esc(join_words(cities)), '{{EV_PREVIEW}}': ev_list('preview'), '{{EV_UPCOMING}}': ev_list('upcoming'),
    '{{EV_PAST}}': ev_list('past'), '{{SECTIONS}}': sections_list(), '{{NEXT_CHIP}}': chip_inner, '{{NEXT_HIDDEN}}': chip_attr,
    '{{COUNT_UPCOMING}}': str(len(upcoming)), '{{COUNT_PAST}}': str(len(past)),
    '{{BEEN}}': ''.join(f'<span>{esc(c)}</span>' for c in cities), '{{FAQ}}': faq_html(),
}

if out.exists(): shutil.rmtree(out)
out.mkdir()
# Version stamps so every deploy loads fresh CSS/JS instead of a cached copy
import hashlib
def stamp(*paths): return hashlib.sha1(b''.join(x.read_bytes() for x in paths)).hexdigest()[:10]
VER = {'css/site.css': stamp(src / 'assets' / 'css' / 'site.css'), 'js/site.js': stamp(src / 'assets' / 'js' / 'site.js'),
       'data/events.js': stamp(src / 'assets' / 'data' / 'events.json', src / 'assets' / 'data' / 'city-xy.json')}
for name, p in pages.items():
    head = part('head.html')
    for k, v in {'{{TITLE}}': esc(p['title']), '{{OG_TITLE}}': esc(p['og_title']), '{{DESC}}': esc(p['desc']), '{{CANONICAL}}': p['canonical'],
                 '{{SITE}}': SITE, '{{CUR_EVENTS}}': p['cur'], '{{JSONLD}}': jsonld(p['graph'])}.items():
        head = head.replace(k, v)
    if p.get('noindex'): head = head.replace('content="index, follow, max-image-preview:large"', 'content="noindex"')
    join = part('join.html')
    if p.get('city'):
        c = p['city']
        head = re.sub(r'\s*<nav class="nav".*?</nav>', '', head, flags=re.S)   # ad landing pages: no menu to leak clicks
        head = head.replace('<a class="btn btn-sm" href="#join">Join the Happy List</a>', p['head_cta'])
        head = head.replace('<body>', f'<body class="city-page" data-city="{esc(c["city"])}" data-slug="{c["slug"]}">')
        join = join.replace('<h2 class="display">Join the Happy List</h2>', f'<h2 class="display">Join the {esc(c["city"])} Happy List</h2>')
        note = (f'Get ticket drops, RSVP links and the next {esc(c["city"])} date first.' if p['mode'] == 'onsale'
                else f'Be first to know when we land in {esc(c["city"])}. RSVP links and early tickets go to the list first.')
        join = join.replace('Be first to know when we land in your city. RSVP links and early tickets go to the list first.', note)
    body = (src / p['body']).read_text().replace('{{JOIN}}', join)
    for k, v in p.get('fills', {}).items(): body = body.replace(k, v)
    doc = head + body + part('footer.html')
    for k, v in fills.items(): doc = doc.replace(k, v)
    for f, h in VER.items(): doc = doc.replace(f + '"', f + '?v=' + h + '"')
    if not PREVIEW:
        doc = doc.replace('href="events.html', 'href="/events').replace('href="index.html', 'href="/')
        doc = re.sub(r'href="(' + '|'.join(CITY_SLUGS) + r')\.html', r'href="/\1', doc)
        doc = doc.replace('href="css/', 'href="/css/').replace('src="js/', 'src="/js/').replace('src="data/', 'src="/data/') \
                 .replace('href="images/', 'href="/images/').replace('src="images/', 'src="/images/').replace('href="site.webmanifest', 'href="/site.webmanifest')
    left = re.findall(r'\{\{[A-Z_]+\}\}', doc)
    assert not left, (name, left)
    (out / name).write_text(doc)

for d in ('css', 'js'):
    shutil.copytree(src / 'assets' / d, out / d)
(out / 'data').mkdir()
public_events = [{k: v for k, v in e.items() if k != 'd'} for e in events]
(out / 'data' / 'events.js').write_text('/* Generated by build.py from src/assets/data/events.json. Edit that file, not this one. */\nwindow.AAH_EVENTS = ' + json.dumps(public_events, indent=1) + ';\nwindow.AAH_CITY_XY = ' + json.dumps(CITY_XY, separators=(',', ':')) + ';\n')
shutil.copytree(root / 'images', out / 'images')

# ---------- crawler + app files ----------
(out / 'robots.txt').write_text(f"""# Search engines and AI answer engines are welcome.
User-agent: *
Allow: /
Disallow: /api/

Sitemap: {SITE}/sitemap.xml
""")
(out / 'sitemap.xml').write_text(f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>{SITE}/</loc><lastmod>{TODAY}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>
  <url><loc>{SITE}/events</loc><lastmod>{TODAY}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>
{chr(10).join(f'  <url><loc>{SITE}/{s}</loc><lastmod>{TODAY}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>' for s in CITY_SLUGS)}
</urlset>
""")
def ev_line(e):
    bits = [e['d'].strftime('%a, %b ') + str(e['d'].day) + f', {e["d"].year}', place(e), venue_label(e) + (f' ({e["venue"]})' if e.get('venueName') else '')]
    if e.get('time'): bits.append(e['time'])
    return '- ' + ' · '.join(bits) + (f' · Tickets and sections: {ticket(e)}' if e['d'] >= TODAY else '')
(out / 'llms.txt').write_text(f"""# {BRAND}

> {BRAND} is a touring party for {GENRES}. Stops so far: {join_words(cities)}. Tickets and sections are sold on Eventbrite. Fans join the free Happy List (email and text) to hear first about RSVP links, early tickets and new cities.

## Pages
- [Home]({SITE}/): next party, the sound, Happy List signup, section booking and FAQ
- [Events]({SITE}/events): upcoming and past parties with dates, cities and venues
- [Tickets and sections on Eventbrite]({EVENTBRITE})
- [Instagram]({INSTAGRAM})

## City pages
{chr(10).join(f'- [{c["city"]}]({SITE}/{c["slug"]}): date, venue and tickets when confirmed; Happy List signup for {c["city"]}' for c in TOUR)}

## Upcoming events (as of {TODAY})
{chr(10).join(ev_line(e) for e in upcoming) or '- New dates are announced to the Happy List first.'}

## Past events
{chr(10).join(ev_line(e) for e in past) or '- None listed yet.'}

## FAQ
{chr(10).join(f'- **{strip(q)}** {strip(a)}' for q, a in FAQ)}
""")
(out / 'site.webmanifest').write_text(json.dumps({
    'name': BRAND, 'short_name': 'A&H', 'start_url': '/', 'display': 'browser', 'background_color': '#170F10', 'theme_color': '#170F10',
    'icons': [{'src': '/images/logo.png', 'sizes': '512x512', 'type': 'image/png'}, {'src': '/images/apple-touch-icon.png', 'sizes': '180x180', 'type': 'image/png'}]}, indent=1))
(out / '_headers').write_text("""/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=()
/images/*
  Cache-Control: public, max-age=604800
/css/*
  Cache-Control: public, max-age=3600
/js/*
  Cache-Control: public, max-age=3600
""")
print('built', TODAY, '| city pages:', len(TOUR), '| upcoming:', [e['city'] for e in upcoming], '| past:', [e['city'] for e in past], '| site:', SITE)
