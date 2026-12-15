# Indus House

Open `index.html` directly for a static preview. Use `npm ci` and `npm start` with Node.js 22.18 or later for the local server at http://127.0.0.1:3000. The default configuration runs in preview mode. It shows sample arrival times and never submits guest data. The public site files also work without Node.

## Review

- `npm test` checks Pacific time, closures, conflicting requests, duplicate submissions, form validation and email queuing.
- `npm run review` opens headless Chrome, tests the site at seven widths and writes screenshots to `review/`. It uses an in-memory database, simulated service and a local mail callback. Set `CHROME_PATH` if Chrome is installed in a custom location.

## Smooth scrolling

`smooth-scroll.js` runs Locomotive Scroll 5 (Lenis underneath, vendored in `vendor/`, so no CDN or build step) on both pages. The page keeps its native scrollbar, sticky header and `scroll-padding-top`.

- Mouse wheel and trackpad scrolling are smoothed. Touch keeps native momentum scrolling.
- In-page links animate to their target below the header, update the URL hash and move keyboard focus to the target.
- Visitors who prefer reduced motion get plain native scrolling. The gallery dialog carries `data-lenis-prevent` so the page behind it stays still.
- Without JavaScript or the library, CSS `scroll-behavior: smooth` still animates in-page links.
- Add `data-scroll` attributes to elements for parallax or scroll-triggered effects. Locomotive's attributes are documented at https://scroll.locomotive.ca/docs.

## Content and media

- The brand colors in `site.css` are burgundy `#702833` and brown `#84522F`. The supplied RGB logo is `assets/logo-full.png`. Headings use an installed Caesura Bold with Georgia and Times fallbacks. To load a licensed webfont, add its URL and format to the Caesura font rule. The tagline uses ArialMT or Arial.
- Nine temporary images and their smaller versions are in `assets/house/`. Replace matching pairs and update the image descriptions and source widths in `index.html` when venue photos arrive. The reservation uses `reserve-dish-clean.jpg` with a separate steam effect. The Craft uses the previous biryani image.
- An approved MP4 can be supplied in the homepage video's `data-film` attribute. The photographs remain available if playback fails or the guest prefers reduced motion.
- The six existing dishes are a preview. Align `menu.html`, the three homepage features and `output/pdf/indus-house-menu.pdf` with the approved print menu and prices before launch. The PDF should retain the allergy notice.
- The Visit section uses only the confirmed city and opening date. Add approved street address, service hours, contact information, Maps and social links when supplied. Update the restaurant metadata in `index.html` and the social image URLs on both pages with the production domain. Domain configuration and hosting remain separate.

## Live reservations

Static hosting preserves preview mode. The included booking server uses one Node process and a persistent SQLite file. It checks capacity at submission, saves the booking and queues two email deliveries in the same transaction. Unsent messages are retried once a minute and at startup. It does not synchronize with another reservation system.

Keep private data outside the public site directory. Configure the following environment variables on the server.

| Variable | Purpose |
| --- | --- |
| `BOOKING_DB` | Private persistent SQLite file path |
| `SERVICE_FILE` | Path to the restaurant's approved service schedule in JSON |
| `STAFF_EMAIL` | Staff notification address |
| `MAIL_FROM` | Verified sender email |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | Authenticated mail service |
| `SMTP_PORT` | Defaults to 465 for secure SMTP. Other ports require STARTTLS. |
| `BOOKINGS_LIVE` | Set to `yes` to enable reservations with the settings above |

The service file has a `weekly` object keyed by weekday from 0 for Sunday to 6 for Saturday. Each day maps 24-hour arrival times in San Diego to the number of guests allocated to that arrival. Omitted days are closed. The optional `dates` object replaces individual days by YYYY-MM-DD, and a `closed` array of dates overrides all service. The tests contain a sample fixture. Restart the process after schedule changes.

Allocate seats across arrival times with table turnover and other bookings in mind. The server counts guests per arrival and supports parties of one to seven, as in the previous site. Confirm these limits with the restaurant. Before accepting bookings, use HTTPS, verify both real mail deliveries and confirm the restaurant's handling of guest records and cancellations.
