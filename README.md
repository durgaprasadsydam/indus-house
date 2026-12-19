# Indus House

Open `index.html` directly for a static preview. Use `npm ci` and `npm start` with Node.js 22.18 or later for the local server at http://127.0.0.1:3000. The public site files also work without Node. Reservations are currently by phone; no sample booking form or times are shown.

## Review

- `npm test` checks Pacific time, closures, conflicting requests, duplicate submissions, form validation and email queuing.
- `npm run review` opens Chrome, checks navigation, reservations, directions, the menu disclaimer and responsive layouts at seven widths, and writes screenshots to `review/`. Set `CHROME_PATH` if Chrome is installed in a custom location.

## Smooth scrolling

`smooth-scroll.js` runs Locomotive Scroll 5 (Lenis underneath, vendored in `vendor/`, so no CDN or build step) on both pages. The page keeps its native scrollbar, sticky header and `scroll-padding-top`.

- Mouse wheel and trackpad scrolling are smoothed. Touch keeps native momentum scrolling.
- In-page links animate to their target below the header, update the URL hash and move keyboard focus to the target.
- Visitors who prefer reduced motion get plain native scrolling. The gallery dialog carries `data-lenis-prevent` so the page behind it stays still.
- Without JavaScript or the library, CSS `scroll-behavior: smooth` still animates in-page links.
- Add `data-scroll` attributes to elements for parallax or scroll-triggered effects. Locomotive's attributes are documented at https://scroll.locomotive.ca/docs.

## Content and media

- The brand colors in `site.css` are burgundy `#702833` and brown `#84522F`. The supplied RGB logo is `assets/logo-full.png`. Headings use an installed Caesura Bold with Georgia and Times fallbacks. To load a licensed webfont, add its URL and format to the Caesura font rule. The tagline uses ArialMT or Arial.
- Temporary images and their smaller versions are in `assets/house/`. Replace matching pairs and update the image descriptions and source widths in `index.html` when venue photos arrive. The temporarily hidden Signature Dishes, Art of Indian Cooking and Gallery sections remain in `index.html` for future reactivation.
- The homepage hero is a single still photograph (no slideshow): `assets/house/hero-wide.webp` for desktop and `assets/house/hero-portrait.webp` for phones and portrait screens, switched with a `<picture>` element in `index.html`. The photographs are already graded for evening light, so `.hero::before` in `site.css` uses only a light legibility gradient. Keep it light if the images change. The Visit Us photograph is `assets/house/entrance.webp`.
- The soft-opening announcement is the `.opening-banner` paragraph in the hero. Its `data-opening-ends` timestamp (San Diego time) makes it hide itself once the opening time passes; after launch, also delete the paragraph from `index.html`.
- The supplied eight-page menu PDF is preserved at `output/pdf/indus-house-menu.pdf`. Its 56 dishes, sections, descriptions, prices and dietary/allergy notes are also transcribed in `menu.html`.
- The supplied address, phone number and opening date are in the site. Confirmed hours, restaurant email, social links and the official domain were not provided. Add them and update the restaurant metadata and social image URLs once supplied.

## Live reservations

The site currently directs reservation inquiries to the restaurant by phone. Toast Tables integration can be added when the restaurant account and integration details are available. The legacy booking service code is not connected to the public site.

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
