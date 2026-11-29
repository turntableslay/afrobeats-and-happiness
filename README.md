# Afrobeats & Happiness — site

Promotional site (home + events pages) for the Afrobeats & Happiness party, built for **GitHub + Cloudflare** (Worker with static assets) with a **D1** database. Its main job: grow the Happy List by city, so you know where to go next. It also takes section and birthday requests.

```
public/                  <- what Cloudflare Pages serves (built by build.py; don't edit by hand)
src/
  index.body.html        <- home page content
  events.body.html       <- events page content (Upcoming / Past tabs)
  partials/              <- shared head + header, Happy List card, footer
  assets/data/events.js  <- THE EVENT LIST: edit this to add a party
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
tools/make_world_map.py  <- regenerates images/world-dots.svg (the drifting map in "Want us in your city?")
```

## Adding a party

Edit `src/assets/data/events.js` and add one line per date:

```js
{ date: '2027-01-16', city: 'Houston', state: 'TX', venue: '@venuehandle', venueUrl: 'https://www.instagram.com/venuehandle/',
  time: '10PM-2AM', note: 'Free RSVP before 11PM', rsvp: 'https://...', tickets: 'https://...', recap: 'https://...' }
```

Then run `python3 build.py`, commit and push. Upcoming vs past is worked out from the date, so a party moves to the Past tab the day after it happens. The home page shows the next three, the hero shows the next one with a countdown, and new cities are added to the Happy List city menu automatically. Without RSVP or ticket links, an upcoming card shows "Get the RSVP link", which pre-selects that city in the Happy List form. `recap` (optional) adds a "See photos" button to a past party.

The world map behind "Want us in your city?" has pulsing pins for Dallas, Austin and Phoenix. To add a city's pin, add it to `pins` in `tools/make_world_map.py` and run `pip install global-land-mask && python3 tools/make_world_map.py images/world-dots.svg`, then `python3 build.py`.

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
- Build command: *(empty)*
- Deploy command: `npx wrangler deploy`
- Root directory: `/`
- The Worker's name in Cloudflare must match `name` in `wrangler.toml` (`afrobeats-and-happiness`).

After the first successful deploy:
1. Settings → **Variables and Secrets** → add `ADMIN_TOKEN` as a **Secret** (24+ random characters). Optional: `NOTIFY_WEBHOOK`.
2. Settings → **Domains & Routes** → add the custom domain. Then set `CONFIG.siteUrl` in `src/assets/js/site.js`, run `python3 build.py`, commit and push.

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
