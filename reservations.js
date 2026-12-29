import { neon } from '@neondatabase/serverless';
import { timingSafeEqual } from 'node:crypto';

let ready;
async function db() {
  const sql = neon(process.env.DATABASE_URL);
  ready ||= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS reservations (
      id serial PRIMARY KEY, name text NOT NULL, phone text NOT NULL,
      visit_date date NOT NULL, slot text NOT NULL, party text NOT NULL, note text,
      status text NOT NULL DEFAULT 'new', created timestamptz DEFAULT now())`;
  })().catch(e => { ready = null; throw e; });
  await ready;
  return sql;
}

function isAdmin(req) {
  const a = Buffer.from(req.headers['x-admin-key'] || '');
  const b = Buffer.from(process.env.ADMIN_KEY || '');
  return b.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

async function notify(text) {
  const { RESEND_API_KEY: key, NOTIFY_TO: to, NOTIFY_FROM: from } = process.env;
  if (!key || !to) return;
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: from || 'onboarding@resend.dev', to, subject: 'New reservation request', text })
  }).catch(console.error);
}

export default async function handler(req, res) {
  try {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: process.env.TIMEZONE || 'Asia/Kolkata' }).format();
    if (req.method === 'POST') {
      const get = (k, max) => String(req.body?.[k] ?? '').trim().slice(0, max);
      if (get('website', 10)) return res.status(200).json({ ok: true }); // spam trap
      const n = get('n', 80), p = get('p', 30), d = get('d', 10), t = get('t', 5), s = get('s', 12), m = get('m', 500);
      if (!n || !/^\+?[\d\s()-]{7,}$/.test(p) || !/^\d{4}-\d\d-\d\d$/.test(d) || d < today || !/^\d\d:\d\d$/.test(t) || !s)
        return res.status(400).json({ error: 'Please check your name, phone number, date and time.' });
      const sql = await db();
      await sql`INSERT INTO reservations (name, phone, visit_date, slot, party, note) VALUES (${n}, ${p}, ${d}, ${t}, ${s}, ${m})`;
      await notify(`${n} (${p}), party of ${s}, ${d} at ${t}\n${m}`);
      return res.status(201).json({ ok: true });
    }
    if (!isAdmin(req)) return res.status(401).json({ error: 'Wrong admin key.' });
    const sql = await db();
    if (req.method === 'GET')
      return res.json(await sql`SELECT id, name, phone, visit_date::text AS day, slot, party, note, status
        FROM reservations WHERE visit_date >= ${today} ORDER BY visit_date, slot`);
    if (req.method === 'PATCH') {
      const { id, status } = req.body || {};
      if (!['confirmed', 'declined'].includes(status)) return res.status(400).json({ error: 'Unknown status.' });
      await sql`UPDATE reservations SET status = ${status} WHERE id = ${Number(id)}`;
      return res.json({ ok: true });
    }
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Something went wrong. Please call us.' });
  }
}
