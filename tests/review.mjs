import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { site } from '../server.mjs';
import { createBookings } from '../booking.mjs';

await mkdir('review', {recursive:true});
await mkdir('tmp', {recursive:true});
const servers = [];
async function serve(bookings) {
  const server = site(bookings);
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  servers.push(server);
  return 'http://127.0.0.1:' + server.address().port + '/';
}
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'});
const errors = [];
let live;
async function openPage(width,height,url) {
  const page = await browser.newPage({viewport:{width,height}, reducedMotion:'reduce', timezoneId:'Asia/Kolkata',isMobile:width<900, hasTouch:width<900});
  page.setDefaultTimeout(6000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => { if (e.type()==='error') errors.push(e.text()); });
  page.on('response', res => { if (res.status()>=400) errors.push(res.url()+' '+res.status()); });
  await page.goto(url);
  return page;
}
async function checkPage(page) {
  const problems = await page.evaluate(async () => {
    const failed = [];
    const roots = getComputedStyle(document.documentElement);
    if (roots.getPropertyValue('--burgundy').trim() !== '#702833' ||
        roots.getPropertyValue('--brown').trim() !== '#84522F') failed.push('brand colors');
    if (getComputedStyle(document.querySelector('.nav-book')).backgroundColor !== 'rgb(112, 40, 51)') failed.push('reservation color');
    await Promise.all([...document.querySelectorAll('img[src]')].map(async image=>{
      image.loading = 'eager';
      try { await image.decode(); } catch { failed.push(image.src); }
    }));
    await document.fonts.ready;
    if (document.documentElement.classList.contains('lenis')) failed.push('smooth scrolling under reduced motion');
    if (document.documentElement.scrollWidth>innerWidth) failed.push('horizontal overflow '+innerWidth);
    for (const logo of document.querySelectorAll('img[src$="logo-full.png"]')) {
      if (Math.abs(logo.clientWidth/logo.clientHeight-logo.naturalWidth/logo.naturalHeight)>.025) failed.push('logo proportions');
    }
    const rect = el=>el.getBoundingClientRect();
    const brand = rect(document.querySelector('.brand'));
    const plate=document.querySelector('.rsv-photo');
    if (plate && innerWidth>760 && rect(plate).right>rect(document.querySelector('form')).x) failed.push('plate overlaps form');
    const hero=document.querySelector('.hero h1');
    if(hero && rect(hero).height>2.1*parseFloat(getComputedStyle(hero).lineHeight)) failed.push('hero headline wraps');
    for (const el of document.querySelectorAll('.mast nav a,.compact-book,.nav-toggle')) {
      const {width,x,right}=rect(el);
      if (width && (x<0 || right>innerWidth || x<brand.right && right>brand.x)) failed.push('nav overlap: '+el.textContent);
    }
    for (const el of document.querySelectorAll('h1,h2,h3,form,.hero-bar,.button')) {
      if (el.scrollWidth > el.clientWidth+1) failed.push('clipping: '+el.tagName+' '+el.textContent.trim().slice(0,24));
    }
    return failed;
  });
  assert.deepEqual(problems,[]);
}
async function links(page) {
  const failures = await page.evaluate(async ()=>{
    const problems=[], cache=new Map();
    for (const a of document.links) {
      const path=new URL(a.href).pathname;
      if (!cache.has(path)) {
        const response=await fetch(path);
        if(!response.ok) problems.push(path);
        if(a.download!==undefined && a.hasAttribute('download')) {
          if (response.headers.get('content-type')!=='application/pdf') problems.push('PDF type');
          continue;
        }
        cache.set(path,new DOMParser().parseFromString(await response.text(),'text/html'));
      }
      if(a.hash && !cache.get(path).getElementById(a.hash.slice(1))) problems.push(a.href);
    }
    return problems;
  });
  assert.deepEqual(failures,[]);
}
async function preview(page) {
  let sent=false;
  page.on('request', req=>{if(req.method()==='POST') sent=true;});
  await page.waitForSelector('#booking-note:text("Preview only")');
  await page.fill('input[name=date]','2030-12-21');
  await page.waitForSelector('select[name=time] option[value="18:00"]',{state:'attached'});
  assert.equal(await page.textContent('select[name=time] option:checked'),'6:00 PM');
  await page.click('form button');
  await page.waitForSelector('#reserve-status:text("No reservation was made")');
  assert.equal(sent,false);
}
async function capture(page,name) {
  await page.screenshot({path:'review/'+name+'.jpg',quality:92,fullPage:true});
}
try {
  const url = await serve();
  for (const [width,height,name] of [[1440,900,'desktop'],[390,844,'mobile'],[768,1024,'tablet'],[320,640],[941,800],[1024,768],[1920,1080]]) {
    const page = await openPage(width,height,url);
    await checkPage(page);
    if (name) {
      await capture(page,name);
      await page.screenshot({path:'tmp/'+name+'-intro.jpg',quality:90});
      for (const part of ['reserve','philosophy']) {
        await page.locator('#'+part).screenshot({path:'tmp/'+name+'-'+part+'.jpg',quality:90});
      }
    }
    if (width===1440) {
      await links(page);
      for (const photo of await page.locator('[data-full]').evaluateAll(photos=>photos.map(p=>p.dataset.full))) {
        assert.ok((await page.request.head(url+photo)).ok(),photo);
      }
    }
    if (name) {
      await page.click('.hero-bar [data-step="1"]');
      await page.waitForSelector('.scenes .current[data-src*="table"]');
      if(width<941) {
        await page.click('.nav-toggle');
        await page.click('#navigation a[href="#gallery"]');
        assert.equal(await page.getAttribute('.nav-toggle','aria-expanded'),'false');
      }
      await page.click('.strip button:first-child');
      await page.locator('dialog img').evaluate(image=>image.decode());
      if (name==='mobile') await page.screenshot({path:'tmp/dialog.jpg'});
      await page.keyboard.press('ArrowRight');
      await page.waitForSelector('dialog[open] span:text("Table for two")');
      await page.keyboard.press('Escape');
      await page.click('.gallery-heading [data-step="1"]');
      await page.waitForFunction(()=>document.querySelector('.strip').scrollLeft>0);
      await preview(page);
    }
    await page.goto(url+'menu.html');
    await checkPage(page);
    if(width===1440) await links(page);
    if(name && name!=='tablet') await capture(page,'menu-'+name);
    await page.close();
    console.log(width, 'passed');
  }
  const local = await openPage(1280,820,pathToFileURL('index.html').href);
  await preview(local);
  await local.emulateMedia({reducedMotion:'no-preference'});
  await local.reload();

  // Smooth scrolling (Locomotive Scroll) runs from file:// too, and respects the sticky header.
  // Real mouse clicks: Playwright's own click scrolls the page first, which a visitor never does.
  const tap = async selector => { const box = await local.locator(selector).boundingBox(); await local.mouse.click(box.x+box.width/2,box.y+box.height/2); };
  const settledAtHeader = id => local.waitForFunction(id=>Math.abs(document.querySelector(id).getBoundingClientRect().top-document.querySelector('.mast').offsetHeight)<2,id);
  await local.waitForFunction(()=>document.documentElement.classList.contains('lenis'));
  await local.mouse.move(640,400);
  await local.mouse.wheel(0,700);
  await local.waitForFunction(()=>scrollY>100);
  await tap('#navigation a[href="#visit"]');
  await settledAtHeader('#visit');
  assert.equal(await local.evaluate(()=>location.hash),'#visit');
  assert.equal(await local.evaluate(()=>document.activeElement.id),'visit');
  await tap('#navigation a[href="#gallery"]');
  await settledAtHeader('#gallery');
  await tap('.strip button:first-child');
  await local.waitForSelector('dialog[open]');
  const before = await local.evaluate(()=>scrollY);
  await local.mouse.wheel(0,600);
  await local.waitForTimeout(500);
  assert.equal(await local.evaluate(()=>scrollY),before,'the page must not scroll behind the open gallery');
  await local.keyboard.press('Escape');
  await tap('a.brand');
  await local.waitForFunction(()=>scrollY===0);
  assert.equal(await local.evaluate(()=>location.hash),'#top');

  await local.evaluate(()=>document.querySelector('#reserve').scrollIntoView({behavior:'instant'}));
  await local.waitForFunction(()=>!!document.querySelector('.rsv-fx.is-on') ||
    document.querySelector('.rsv-steam i').getAnimations().some(a=>a.playState==='running'));
  await local.locator('.rsv-photo img').evaluate(image=>image.decode());
  await local.locator('#reserve').screenshot({path:'tmp/animated.jpg',quality:92});
  await local.close();

  // Exercise the live interface entirely in memory. No contact with a mail server.
  const mail=[];
  live=createBookings({file:':memory:',staff:'team@example.test',send:async m=>mail.push(m),
    schedule:{weekly:{},dates:{'2030-12-21':{'18:00':2}}}});
  const page=await openPage(390,844,await serve(live));
  await page.waitForSelector('#booking-note:text("Select your date")');
  await page.fill('input[name=date]','2030-12-20');
  await page.waitForSelector('#reserve-status:text("choose another")');
  assert.ok(await page.isDisabled('form button'));
  await page.fill('input[name=date]','2030-12-21');
  await page.waitForSelector('form button:enabled');
  await page.selectOption('select[name=occasion]','Anniversary');
  for(const [name,value] of Object.entries({name:'Test Guest',email:'guest@example.test',phone:'(619) 555-0100',dietary:'Test diet',requests:'Test request'})) {
    await page.fill('[name="'+name+'"]',value);
  }
  await page.click('form button');
  await page.waitForSelector('#reserve-status:text("Your table is reserved")');
  assert.equal(mail.length,2);
  assert.match(mail.find(m=>m.to==='team@example.test').text,/Anniversary.*Test diet.*Test request/s);
  await page.fill('input[name=date]','2030-12-21');
  await page.waitForSelector('#reserve-status:text("choose another")');
  assert.ok(await page.isDisabled('form button'));
  assert.deepEqual(errors,[]);
  console.log('Local HTML, links, navigation, gallery, date restrictions, preview and simulated live reservation passed.');
} finally {
  await browser.close();
  for(const s of servers) s.close();
  live?.close();
  if(errors.length) console.log(errors);
}
