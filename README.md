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
| `index.html` | The GitHub Pages version. Stores bookings in Firebase Firestore. |
| `firebase-config.js` | Your Firebase project's web settings (safe to publish). |
| `firestore.rules` | Database security rules: enforce the 7-seat limit and who may cancel. |
| `claude-artifact.html` | The claude.ai artifact version, which stores bookings in Claude's artifact database. |
| `logo.svg` | Sonitrol logo. |

## Firebase setup (once)

1. Go to https://console.firebase.google.com and **Add project** (Google Analytics not needed).
2. **Build > Firestore Database > Create database**, production mode, any US location.
3. **Firestore > Rules**: replace everything with the contents of `firestore.rules`, then **Publish**.
4. **Build > Authentication > Get started > Sign-in method**: enable **Anonymous**.
5. **Authentication > Settings > Authorized domains**: add `aahlqvist.github.io`.
6. **Project settings (gear) > General > Your apps**: add a **Web app** (`</>`), no hosting.
   Copy `apiKey`, `authDomain`, `projectId` and `appId` into `firebase-config.js`.

## GitHub Pages

Repository **Settings > Pages > Build and deployment**: Source **Deploy from a branch**,
branch **main**, folder **/ (root)**. On a free GitHub plan the repository must be public.

## Notes

- Anyone with the link can see the names booked and make bookings; there is no login.
- Each browser can only cancel its own bookings. To remove someone else's, delete it in the
  Firebase console: the document in `bookings`, and its name in that day's `days` document.
- Clearing browser data loses the ability to cancel bookings made earlier from that browser.
