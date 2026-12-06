# Kizuna Sushi House

Restaurant website and local staff service-board demo for a sushi restaurant and omakase counter.

## Included

- Responsive restaurant homepage
- Premium hero section with local sushi artwork
- Menu section with working category filters
- Omakase and private dining sections
- Reservation form with a front-end-only confirmation state
- Offline-friendly SVG visual assets
- Staff dashboard with a selectable floor plan, table seating, shared orders, delivery status, table movement, and saved paid-check receipts
- Local Node.js API with persistent JSON demo data shared across devices on the restaurant Wi-Fi

## Run the restaurant site and staff board

Install Node.js, then start the server on the restaurant computer:

```bash
node server.js
```

Open `http://localhost:4173` for the guest site and `http://localhost:4173/staff` for the staff dashboard. Staff devices on the same trusted Wi-Fi can use the restaurant computer's local network address, for example `http://192.168.1.20:4173/staff`. Allow Node.js on private networks in the host computer's firewall if prompted. The port can be changed with `PORT`; `HOST` defaults to `0.0.0.0` so devices on the local network can connect.

The service board is initialized with a small, clearly labeled demo check. Table state, order events, and the latest paid receipts persist in `.kizuna-sushi/restaurant.json` under the host computer's user home folder. Set `KIZUNA_DATA_FILE` to choose another data-file location. The staff dashboard refreshes shared state periodically, and actions are written by the host server.

## Important limitations

This is a local demonstration, not production restaurant software. It has no staff authentication, role permissions, TLS, payment processing, tax/service-charge calculation, backups, database, or production deployment configuration. Anyone who can reach the server on the LAN can view and change the demo board. Use only on a trusted private network; do not port-forward it, expose it to the public internet, or use it for real payment or customer data. “Mark paid” records a demo receipt only and collects no payment details.

## Customize

Edit `index.html` for guest-facing content, `server.js` for the staff menu and floor setup, and `styles.css` / `staff.css` for guest and staff presentation.
