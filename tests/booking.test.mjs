import test from 'node:test';
import assert from 'node:assert/strict';
import { calendar,createBookings } from '../booking.mjs';
import { site } from '../server.mjs';

const date='2026-12-19';
const guest={date,time:'18:00',guests:'2',name:'Tester',email:'guest@example.test',
  phone:'(619) 555-0100',occasion:'Birthday',dietary:'Test diet',requests:'Test seat'};
function fixture(t, overrides={}) {
  const sent=[];
  const bookings=createBookings({
    staff:'team@example.test',file:':memory:',now:()=>new Date('2026-12-15T10:00Z'),
    schedule:{weekly:{6:{'18:00':4,'19:00':2}},closed:['2026-12-26'],dates:{'2026-12-20':{'12:00':6}}},
    send:async message=>sent.push(message),...overrides
  });
  t.after(()=>bookings.close());
  return {bookings,sent};
}

test('San Diego calendar accounts for Pacific midnight, daylight saving and opening',()=>{
  assert.equal(calendar(new Date('2026-12-15T09:00Z')).minimum,date);
  assert.equal(calendar(new Date('2026-12-20T07:59Z')).day,date);
  assert.equal(calendar(new Date('2026-12-20T08:00Z')).clock,'00:00');
  assert.equal(calendar(new Date('2027-06-01T07:00Z')).clock,'00:00');
});
test('closed dates, closed weekdays, exceptions and party limits', t=>{
  const {bookings:b}=fixture(t);
  for(const closed of ['2026-12-12','2026-12-26','2026-12-21','2026-12-40','2027-02-29',null]) {
    assert.deepEqual(b.available(closed,1),[]);
  }
  assert.equal(b.book({...guest,date:'2026-12-26'}).status,409);
  assert.deepEqual(b.available('2026-12-20',5),['12:00']);
  assert.deepEqual(b.available(date,3),['18:00']);
  assert.deepEqual(b.available(date,0),[]);
  assert.deepEqual(b.available(date,5),[]);
});
test('a service time expires even if the diner selected it earlier', t=>{
  const {bookings:b}=fixture(t,{now:()=>new Date('2026-12-20T02:00Z')});
  assert.deepEqual(b.available(date,1),['19:00']);
  assert.equal(b.book(guest).status,409);
});
test('a repeat submission has one reference and two distinct notifications',async t=>{
  const {bookings:b,sent}=fixture(t);
  const first=b.book(guest);
  assert.equal(first.status,201);
  assert.equal(b.book(guest).reference,first.reference);
  assert.deepEqual(b.available(date,3),[]);
  assert.deepEqual(b.available(date,2),['18:00','19:00']);
  await Promise.all([b.deliver(),b.deliver()]);
  await b.deliver();
  assert.equal(sent.length,2);
  const team=sent.find(m=>m.to==='team@example.test');
  const confirmation=sent.find(m=>m.to===guest.email);
  assert.match(team.text,/Birthday.*Test diet.*Test seat/s);
  assert.match(confirmation.text,/Saturday, December 19, 2026 at 6:00 PM Pacific Time/);
  assert.ok(confirmation.text.includes(first.reference));
  assert.ok(!confirmation.text.includes(guest.dietary));
  assert.equal(b.book({...guest,name:'Second'}).status,201);
  assert.equal(b.book({...guest,name:'Third'}).status,409);
  assert.deepEqual(b.available(date,1),['19:00']);
});
test('only failed delivery is retried',async t=>{
  const logs=t.mock.method(console,'error',()=>{});
  const attempts=[];
  const {bookings:b}=fixture(t,{send:async ({to})=>{
    attempts.push(to);
    if (attempts.length===1) throw Error('test outage');
  }});
  b.book(guest);
  await b.deliver();
  await b.deliver();
  await b.deliver();
  assert.equal(logs.mock.callCount(),1);
  assert.equal(attempts.length,3);
  assert.equal(attempts[0],attempts[2]);
});
test('invalid submissions do not reserve space or generate emails',async t=>{
  const {bookings:b,sent}=fixture(t);
  for (const patch of [{name:' '},{phone:'123'},{email:'a@b.com\nBcc:a@x.test'},{time:'6 PM'},
    {date:'2027-02-29'},{guests:-2},{guests:[]},{guests:8},{requests:'X'.repeat(501)},{occasion:'unknown'}]) {
    assert.equal(b.book({...guest,...patch}).status,400);
  }
  await b.deliver();
  assert.equal(sent.length,0);
  assert.deepEqual(b.available(date,4),['18:00']);
});
async function serve(t,bookings) {
  const server=site(bookings);
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>server.close());
  return 'http://127.0.0.1:'+server.address().port;
}
test('phone reservations disable sample availability and serve only public files', async t=>{
  const host=await serve(t);
  assert.equal((await fetch(host+'/api/availability')).status,404);
  assert.equal((await fetch(host+'/reservations.js')).status,404);
  assert.equal((await fetch(host+'/api/reservations',{method:'POST'})).status,503);
  assert.equal((await fetch(host+'/booking.mjs')).status,404);
  assert.equal((await fetch(host+'/output/pdf/indus-house-menu.pdf')).headers.get('content-type'),'application/pdf');
});
test('simultaneous reservations cannot overbook the last two seats',async t=>{
  const {bookings:b,sent}=fixture(t);
  const host=await serve(t,b);
  const responses=await Promise.all(['A','B','C'].map(name=>fetch(host+'/api/reservations',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...guest,time:'19:00',name})})));
  assert.deepEqual(responses.map(response=>response.status).sort(),[201,409,409]);
  assert.equal(sent.length,2);
});
