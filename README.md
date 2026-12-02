# Sonitrol Orlando Office — desk booking

A single-page app for booking days in the Sonitrol Orlando office, which has room for 7 people.

- Week view, Monday to Friday, with 7 seats per day
- Book a day by entering a name; one person can book several names on the same day
- A day closes when all 7 seats are taken; the same name can't be booked twice on one day
- Cancel any booking you made; editors can remove any booking

It runs as a Claude artifact: bookings live in the artifact's shared database
(`claude.use("db")`), so `index.html` needs that runtime to load or save bookings.
Opened as a plain file it shows the layout but no data.
