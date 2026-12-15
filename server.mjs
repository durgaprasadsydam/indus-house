import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import nodemailer from 'nodemailer';
import { calendar, createBookings } from './booking.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript',
  '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.pdf':'application/pdf'};
const pages = new Set(['index.html','menu.html','site.css','site.js','reservations.js','steam.js','steam.css','smooth-scroll.js','vendor/locomotive-scroll.min.js','output/pdf/indus-house-menu.pdf']);

export function site(bookings) {
  const attempts = new Map();
  const timer = setInterval(() => { attempts.clear(); bookings?.deliver(); },60000);
  timer.unref();
  const server = createServer(async (req,res) => {
    const json = (code, data) => {
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify(data));
    };
    try {
      const url = new URL(req.url,'http://localhost');
      if (req.method === 'GET' && url.pathname === '/api/availability') {
        const query = url.searchParams;
        return json(200,{mode:bookings?'live':'preview',minimum:calendar().minimum,
          times:bookings?.available(query.get('date'),query.get('guests')) || []});
      }
      if (req.method === 'POST' && url.pathname === '/api/reservations') {
        if (!bookings) return json(503,{error:'Online booking is unavailable.'});
        if (req.headers['sec-fetch-site'] === 'cross-site' || req.headers['content-type']?.split(';')[0] !== 'application/json') return json(400,{error:'Invalid request.'});
        const key = req.socket.remoteAddress;
        attempts.set(key,(attempts.get(key) || 0)+1);
        if (attempts.get(key)>20) return json(429,{error:'Please wait a minute before trying again.'});
        let raw = '';
        req.setEncoding('utf8');
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 8192) return json(413,{error:'Please shorten your request.'});
        }
        let data;
        try { data = JSON.parse(raw); } catch { return json(400,{error:'Invalid request.'}); }
        const {status,...result} = bookings.book(data);
        json(status,result);
        if (result.confirmed) void bookings.deliver();
        return;
      }
      const file = url.pathname.slice(1) || 'index.html';
      if (['GET','HEAD'].includes(req.method) && (pages.has(file) || /^assets\/(?:[\w-]+\/)*[\w-]+\.(png|webp|jpg|mp4|woff2)$/.test(file))) {
        const buffer = readFileSync(root+file);
        const type = {'.mp4':'video/mp4','.woff2':'font/woff2', ...types}[extname(file)];
        res.writeHead(200,{'Content-Type':type,'Cache-Control':file.startsWith('assets/')?'public, max-age=86400':'no-cache'});
        return res.end(buffer);
      }
      res.writeHead(404); res.end('Not found');
    } catch (e) {
      if (!res.headersSent) json(e.code === 'ENOENT' ? 404 : 500,{error:'Unable to process this request.'});
    }
  });
  server.on('close',()=>clearInterval(timer));
  return server;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const env = process.env;
  let bookings;
  if (env.BOOKINGS_LIVE === 'yes') {
    for (const key of ['BOOKING_DB','SERVICE_FILE','SMTP_HOST','SMTP_USER','SMTP_PASS','MAIL_FROM','STAFF_EMAIL']) {
      if (!env[key]) throw Error('Missing ' + key);
    }
    const port = Number(env.SMTP_PORT || 465);
    const smtp = nodemailer.createTransport({host:env.SMTP_HOST,port,secure:port===465,
      requireTLS:true,auth:{user:env.SMTP_USER,pass:env.SMTP_PASS}});
    await smtp.verify();
    bookings = createBookings({file:env.BOOKING_DB, schedule:JSON.parse(readFileSync(env.SERVICE_FILE,'utf8')),
      staff:env.STAFF_EMAIL, send: mail => smtp.sendMail({...mail, from:env.MAIL_FROM})});
    void bookings.deliver();
  }
  const port = Number(env.PORT || 3000);
  site(bookings).listen(port,env.HOST || '127.0.0.1',()=>console.log('Indus House',bookings?'live':'preview','port',port));
}
