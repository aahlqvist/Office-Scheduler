# Sonitrol Orlando Office: desk booking

A single-page app for booking days in the Sonitrol Orlando office, which has room for 7 people.

- Week view, Monday to Friday, with 7 seats per day
- Book a day by entering a name; one person can book several names on the same day
- A day closes when all 7 seats are taken; the same name can't be booked twice on one day
- Cancel any booking made from your own browser

Live site: https://aahlqvist.github.io/Office-Scheduler/

## Files

| File | What it is |
| --- | --- |
| `index.html` | The GitHub Pages site. Talks to the Cloudflare Worker for bookings. |
| `worker/worker.js` | Cloudflare Worker: the booking API. |
| `worker/schema.sql` | D1 database table. |
| `worker/wrangler.toml` | Worker settings, including the D1 database id. |
| `claude-artifact.html` | The claude.ai artifact version, which stores bookings in Claude's artifact database. |
| `logo.svg` | Sonitrol logo. |
| `favicon.png` | Browser tab icon (72×72): the Sonitrol logo mark. |

## Cloudflare setup (once)

Needs Node.js 18+ and a free Cloudflare account. Run these from the `worker` folder:

```bash
npm install -g wrangler
wrangler login
wrangler d1 create office-scheduler
```

Paste the printed `database_id` into `worker/wrangler.toml`, then:

```bash
wrangler d1 execute office-scheduler --remote --file=schema.sql
wrangler deploy
```

`wrangler deploy` prints the Worker's address, e.g.
`https://office-scheduler.<your-subdomain>.workers.dev`. Put it in `index.html`:

```js
const API_URL = 'https://office-scheduler.<your-subdomain>.workers.dev';
```

## Admin

An admin can remove anyone's booking, past ones included. The password is a Worker secret,
never stored in this repository. Set or change it in the Cloudflare dashboard
(**Workers & Pages > office-scheduler > Settings > Variables and Secrets > Add**, type **Secret**,
name `ADMIN_KEY`, at least 12 characters), or from the `worker` folder with
`wrangler secret put ADMIN_KEY`. Admin mode stays off until it is set.

On the site, click **Admin** at the bottom of the page and enter the password. That browser stays
in admin mode until **Leave admin mode**. Removing someone else's booking takes a second
**Confirm** click.

## GitHub Pages

Repository **Settings > Pages > Build and deployment**: Source **Deploy from a branch**,
branch **main**, folder **/ (root)**. On a free GitHub plan the repository must be public.

## How it works

- `GET /bookings?since=YYYY-MM-DD` lists bookings; `POST /bookings` books;
  `DELETE /bookings/:id` cancels.
- The seat limit is checked inside the database insert, so two people can't both take the last seat.
- Each browser keeps a random id in local storage and sends it with every request. Only the
  browser that made a booking can cancel it. To remove someone else's booking, delete the row in
  the Cloudflare dashboard (D1 > office-scheduler > Console):
  `DELETE FROM bookings WHERE date = '2026-12-08' AND name = 'Name';`
- The Worker only accepts requests from `https://aahlqvist.github.io` (and `localhost:8000` for
  testing); change `ALLOWED_ORIGINS` in `worker.js` if the site moves.
- The page refreshes bookings every 15 seconds while it's open.

## Notes

- Anyone with the link can see the names booked and make bookings; there is no login.
- Clearing browser data loses the ability to cancel bookings made earlier from that browser.
