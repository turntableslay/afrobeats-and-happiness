# Afrobeats & Happiness — site

Promotional site (home + events pages) for the Afrobeats & Happiness party, built for **GitHub + Cloudflare** (Worker with static assets) with a **D1** database. Its main job: grow the Happy List by city, so you know where to go next. It also takes section and birthday requests.

```
public/                  <- what Cloudflare serves (built by build.py; don't edit by hand)
src/
  index.body.html        <- home page content
  events.body.html       <- events page content (Upcoming / Past tabs)
  404.body.html          <- not-found page
  partials/              <- shared head + header, Happy List card, footer
  assets/data/events.json <- THE EVENT LIST: edit this to add a party
  assets/data/city-xy.json <- map pin positions (% of the US map) for ~50 cities; add one if a new city has no pin
  assets/css/site.css    <- all styles
  assets/js/site.js      <- events rendering, Happy List form, booking form
worker/index.js          <- Worker entry: serves public/, routes /api/*
functions/api/
  signup.js              <- POST /api/signup   (Happy List + optional details)
  inquiry.js             <- POST /api/inquiry  (section & birthday requests)
  results.js             <- GET  /api/results  (admin summary JSON, or CSV exports)
schema.sql               <- D1 tables
wrangler.toml            <- Worker config, static assets, D1 binding
build.py                 <- rebuilds public/ from src/ and images/
tools/make_brand_images.js <- regenerates images/og.jpg (social preview), logo.png, apple-touch-icon.png
tools/make_world_map.py  <- regenerates images/world-dots.svg (the drifting map in "Want us in your city?")
```

## Adding a party

Edit `src/assets/data/events.json` and add one entry per date:

```json
{ "date": "2027-01-16", "city": "Houston", "state": "TX", "venue": "@venuehandle", "venueName": "Venue Name",
  "venueUrl": "https://www.instagram.com/venuehandle/", "time": "10PM-2AM", "note": "Free RSVP before 11PM",
  "tickets": "https://www.eventbrite.com/e/...", "rsvp": "https://...", "recap": "https://..." }
```

Required: `date`, `city`, `state`, `venue`. Then run `python3 build.py`, commit and push.

One file feeds everything: the event cards (written into the HTML so search engines see them without JavaScript), the hero countdown, the ticker, the Happy List city menu, the section-booking list, the FAQ answer to "When is the next party?", the `MusicEvent` structured data, the page titles and descriptions, and `llms.txt`. Upcoming vs past is worked out from the date; the browser re-checks on every visit, and a rebuild refreshes the HTML. `tickets` should be the party's Eventbrite page; without it, buttons use the organizer page.

## SEO and AEO

- **Titles and descriptions** are generated per page from the event list (e.g. "Next: Austin Dec 19 and Phoenix Dec 26").
- **Canonical, Open Graph and Twitter cards** with `images/og.jpg` (1200x630).
- **Structured data (JSON-LD):** `Organization`, `WebSite`, `FAQPage` and upcoming `MusicEvent`s on the home page; `CollectionPage`, `BreadcrumbList` and every `MusicEvent` on the events page. Test with Google's Rich Results Test.
- **Server-rendered content:** event cards, section list and FAQ are in the HTML, so crawlers and AI answer engines read them without running JavaScript.
- **Crawler files:** `robots.txt` (everything allowed except `/api/`), `sitemap.xml`, and `llms.txt` (a plain summary of the brand, events and FAQ for AI assistants).
- **Absolute URLs** are written as `__SITE_URL__` and filled in by the Worker with `SITE_URL` (if set) or the live address. Once the custom domain is connected, add `SITE_URL` (e.g. `https://afrobeatsandhappiness.com`) under Settings → Variables: canonical tags then always point to it and `*.workers.dev` redirects there.
- **API responses** send `X-Robots-Tag: noindex`; unknown URLs get the branded 404 page with a real 404 status.
- After launch: submit `https://YOUR-DOMAIN/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

To change the FAQ, edit the `FAQ` list in `build.py` (it feeds both the page and the `FAQPage` data).

## How signups work

1. **Join the Happy List:** city (or write-in), first name, email, 21+ checkbox. Saves immediately.
2. **Optional:** mobile + SMS opt-in, birthday month, how they found you. Fans can skip it.
3. **Share:** personal invite link `?ref=CODE&city=Austin`. Signups through it are credited to the sharer (`ref_by`) and pre-select the city.

Also captured automatically: `utm_source / utm_medium / utm_campaign` from flyer and ad links, Cloudflare country/region. One row per email.

Sections are sold on Eventbrite. Each event's `tickets` link (its Eventbrite page) powers the "Tickets & sections" and "Book a section" buttons; without one they go to the Eventbrite organizer page set as `CONFIG.eventbrite` in `src/assets/js/site.js`. Birthdays and groups of 10+ can still send a request (name, email, mobile, occasion, group size, date, notes), which goes to the `inquiries` table. Set `NOTIFY_WEBHOOK` (Slack, Discord or Zapier webhook URL) to get pinged for each new request.

Spam protection: hidden honeypot field + server-side validation. Add Cloudflare Turnstile later if bots show up.

## Deploy (Cloudflare Worker + static assets)

The site runs as a Cloudflare **Worker**: `worker/index.js` serves `public/` and routes `/api/*` to the handlers in `functions/api/`. `wrangler.toml` holds the config and the D1 binding.

Already done:
- D1 database **`aah-signups`** (id `701883d4-3228-4a04-a3a4-a08f40b3bbeb`) with the `signups` and `inquiries` tables.
- GitHub repo connected to a Cloudflare Worker that builds on every push to `main`.

Worker build settings (Settings → Build):
- Build command: `python3 build.py` (optional but recommended: refreshes upcoming/past, titles and structured data on every deploy)
- Deploy command: `npx wrangler deploy`
- Root directory: `/`
- The Worker's name in Cloudflare must match `name` in `wrangler.toml` (`afrobeats-and-happiness`).

After the first successful deploy:
1. Settings → **Variables and Secrets** → add `ADMIN_TOKEN` as a **Secret** (24+ random characters). Optional: `NOTIFY_WEBHOOK`.
2. Settings → **Domains & Routes** → add the custom domain. Then add the variable `SITE_URL` (e.g. `https://afrobeatsandhappiness.com`) and set `CONFIG.siteUrl` in `src/assets/js/site.js` to the same value, run `python3 build.py`, commit and push.

Every push to `main` redeploys. Always run `python3 build.py` before committing so `public/` matches `src/`.

## Reading results

```
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://YOUR-DOMAIN/api/results
curl -H "Authorization: Bearer $ADMIN_TOKEN" "https://YOUR-DOMAIN/api/results?format=csv" -o signups.csv
curl -H "Authorization: Bearer $ADMIN_TOKEN" "https://YOUR-DOMAIN/api/results?format=csv&type=inquiries" -o requests.csv
```

The summary shows list size, **signups by city** (use it to pick the next stop), signups in the last 7 days, SMS opt-ins, birthday months (plan birthday promos a month ahead), how people heard about you, which UTM links bring signups, top referrers and section/birthday requests by occasion.

The CSVs import straight into HubSpot, Airtable or an email/SMS platform. Only text rows with `sms_opt_in = 1`.

## Local testing

```
npx wrangler d1 execute aah-signups --local --file schema.sql
echo "ADMIN_TOKEN=local-test-token-change-me-123456" > .dev.vars
npx wrangler dev
```

## Before launch, confirm

- 21+ age policy (form and FAQ say 21+)
- Instagram handle `@afrobeatsandhappiness`
- The perks promised: RSVP links and early tickets go to the list first; sections include bottle service, priority entry and a DJ birthday shout-out
- Eventbrite event links (`tickets`) and set times for Austin (12.19) and Phoenix (12.26) in `events.js`
- The Eventbrite organizer page in `CONFIG.eventbrite` (currently Culture Curators)
- Privacy wording in the FAQ; a full privacy policy page is recommended before running paid ads or SMS
- SMS consent copy reviewed against your SMS provider's requirements

## City ad landing pages (Meta Ads)

Every tour city in `src/assets/data/tour-cities.json` gets its own page at `/<slug>` (for example `/atlanta`, `/new-york`, `/washington-dc`). Each page has its own headline, copy, photos, FAQ and a Happy List form already set to that city. The page switches itself by date:

- **Coming soon** (no date yet): collects interest for that city.
- **Tickets on sale** (an upcoming event in `events.json` for that city): shows the date, venue and Eventbrite button; the header and closing buttons become "Get tickets".
- **Back soon** (only past events): collects interest for the next date.

To add a city: add a row to `tour-cities.json` (`city` must match the name used in `events.json` and the form's city list in `site.js`).

**Meta Pixel:** in Cloudflare, add a variable `META_PIXEL_ID` (digits only) to the Worker. No code change is needed. Pages then send `PageView`, `ViewContent` (city pages), `Lead` (Happy List signup, with the referral code as the event ID) and `InitiateCheckout` (any Eventbrite click).

**Ad links:** use `https://afrobeatsandhappiness.com/atlanta?utm_source=facebook&utm_medium=paid&utm_campaign=atl-interest&utm_content={{ad.name}}`. Each signup stores `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `fbclid` and the `landing` page (first touch). `/api/results` shows signups by landing page and ad; the CSV export includes the new columns. Eventbrite links get an `aff=` code (for example `facebook-atlanta`) so Eventbrite's sales report shows which page sold the tickets.
