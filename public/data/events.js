/* Afrobeats & Happiness events.
   Add one entry per party. Upcoming vs past is worked out from the date automatically.
   Required: date (YYYY-MM-DD), city, state, venue.
   Optional: venueUrl, time ('10PM–2AM'), note ('Free RSVP before 11PM'), rsvp, recap (https links only),
   tickets: the party's Eventbrite page (tickets + sections). Without it, buttons go to the Eventbrite organizer page set in js/site.js. */
window.AAH_EVENTS = [
  { date: '2026-11-28', city: 'Dallas',  state: 'TX', venue: '@backyarddtx',    venueUrl: 'https://www.instagram.com/backyarddtx/' },
  { date: '2026-12-19', city: 'Austin',  state: 'TX', venue: '@twinsnightclub', venueUrl: 'https://www.instagram.com/twinsnightclub/' },
  { date: '2026-12-26', city: 'Phoenix', state: 'AZ', venue: '@stadiumphx',     venueUrl: 'https://www.instagram.com/stadiumphx/' }
];
