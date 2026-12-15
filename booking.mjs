import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';

const zone = 'America/Los_Angeles';
const localDay = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const localTime = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const validDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
const validTime = t => typeof t === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);
const emailOK = s => /^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/.test(s);
const occasions = ['', 'Birthday', 'Anniversary', 'Business dinner', 'Other'];
export const opening = '2026-12-19';

export function calendar(now = new Date()) {
  const day = localDay.format(now);
  return { day, clock: localTime.format(now), minimum: day > opening ? day : opening };
}

// Each arrival has a separate, preallocated cover limit from the restaurant.
// Weekly keys are 0 (Sunday) through 6 (Saturday). An omitted day is closed.
export function createBookings({ file, schedule, staff, send, now = () => new Date() }) {
  if (!schedule.weekly || !emailOK(staff) || !send || !file) throw Error('Incomplete booking settings');
  const { weekly, dates = {}, closed = [] } = schedule;
  if (!closed.every(validDate) || !Object.keys(dates).every(validDate) ||
      !Object.keys(weekly).every(day => /^[0-6]$/.test(day))) throw Error('Invalid schedule dates');
  for (const slots of [...Object.values(weekly), ...Object.values(dates)]) {
    for (const [time, covers] of Object.entries(slots)) {
      if (!validTime(time) || !Number.isSafeInteger(covers) || covers < 0) throw Error('Invalid slot');
    }
  }
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS bookings (
      ref TEXT PRIMARY KEY, date TEXT, time TEXT, guests INTEGER, details TEXT,
      created TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(date,time,details)
    );
    CREATE INDEX IF NOT EXISTS service ON bookings(date,time);
    CREATE TABLE IF NOT EXISTS outbox (ref TEXT, kind TEXT, PRIMARY KEY(ref,kind));`);
  const count = db.prepare('SELECT coalesce(sum(guests),0) AS n FROM bookings WHERE date=? AND time=?');
  const find = db.prepare('SELECT ref FROM bookings WHERE date=? AND time=? AND details=?');
  const insert = db.prepare('INSERT INTO bookings (ref,date,time,guests,details) VALUES(?,?,?,?,?)');
  const queue = db.prepare('INSERT INTO outbox VALUES (?,?)');

  function available(date, guests) {
    const {day,clock,minimum} = calendar(now());
    if (!validDate(date) || date < minimum || closed.includes(date) || !/^[1-7]$/.test(String(guests))) return [];
    const slots = dates[date] ?? weekly[new Date(date).getUTCDay()] ?? {};
    return Object.keys(slots).sort().filter(time =>
      (day !== date || time > clock) && count.get(date,time).n + Number(guests) <= slots[time]);
  }

  function book(input) {
    const invalid = {status:400,error:'Please check your contact information, party size, date and time.'};
    if (!input || typeof input !== 'object') return invalid;
    const { date,time } = input;
    const info = {};
    for (const [key,max] of Object.entries({name:100,phone:25,email:160,occasion:30,dietary:250,requests:500})) {
      const value = input[key] ?? '';
      if (typeof value !== 'string' || value.length > max || value.includes('\0')) return invalid;
      info[key] = value.trim();
    }
    if (!validDate(date) || !validTime(time) || !info.name || !emailOK(info.email) ||
        !/^[0-9+() .-]+$/.test(info.phone) || info.phone.replace(/\D/g,'').length < 7 ||
        !occasions.includes(info.occasion) || !['string','number'].includes(typeof input.guests) ||
        !/^[1-7]$/.test(String(input.guests))) return invalid;
    info.guests = Number(input.guests);
    const details = JSON.stringify(info);
    db.exec('BEGIN IMMEDIATE');
    try {
      const existing = find.get(date,time,details);
      if (existing) {
        db.exec('COMMIT');
        return {status:200,confirmed:true,reference:existing.ref};
      }
      if (!available(date,info.guests).includes(time)) {
        db.exec('ROLLBACK');
        return {status:409,error:'This time is unavailable.'};
      }
      const ref = randomUUID().slice(0,12).toUpperCase();
      insert.run(ref,date,time,info.guests,details);
      queue.run(ref,'staff');
      queue.run(ref,'guest');
      db.exec('COMMIT');
      return {status:201,confirmed:true,reference:ref};
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }

  let sending = false;
  async function deliver() {
    if (sending) return;
    sending = true;
    try {
      const pending = db.prepare('SELECT * FROM outbox JOIN bookings USING(ref)').all();
      for (const {ref,kind,date,time,guests,details} of pending) {
        const info = JSON.parse(details);
        const [h,m] = time.split(':');
        const dateLabel = new Date(date).toLocaleDateString('en-US',{dateStyle:'full',timeZone:'UTC'});
        const when = dateLabel + ' at ' + (h%12 || 12) + ':' + m + (+h >= 12 ? ' PM' : ' AM') + ' Pacific Time';
        const summary = ['Indus House, San Diego',when,'Guests: ' + guests,'Confirmation: ' + ref];
        const team = kind === 'staff';
        const text = team ? [...summary,info.name,info.email,info.phone,'Occasion: '+info.occasion,
          'Dietary requirements: '+info.dietary,'Requests: '+info.requests] :
          ['Your table is reserved.', ...summary,'We look forward to welcoming you.'];
        try {
          await send({to:team ? staff : info.email, subject:team ? 'New reservation — '+ref : 'Indus House reservation confirmed — '+ref, text:text.join('\n')});
          db.prepare('DELETE FROM outbox WHERE ref=? AND kind=?').run(ref,kind);
        } catch {
          console.error('Delivery pending for',ref,kind);
        }
      }
    } finally { sending = false; }
  }
  return {available, book, deliver, close:() => db.close()};
}
