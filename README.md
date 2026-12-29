# Hadiqa website
1. In this folder run `npx vercel` (or push it to GitHub and import it into Vercel).
2. In the Vercel project, open Storage and add Neon (Postgres). It sets `DATABASE_URL`.
3. Under Settings > Environment Variables add `ADMIN_KEY` (a long password).
   Optional email alerts: `RESEND_API_KEY`, `NOTIFY_TO`, `NOTIFY_FROM`.
4. Run `npx vercel --prod`.

- Bookings: `https://your-site/admin.html`
- Menu: edit `MENU` near the bottom of `public/index.html`.
- Address, hours and contacts: replace the bracketed text in `public/index.html`.
