import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { site } from '../server.mjs';

await mkdir('review', {recursive:true});
const server = site();
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'});
const errors = [];
try {
  for (const [width,height,name] of [[320,640,'small-mobile'],[390,844,'mobile'],[768,1024,'tablet'],[941,800,'narrow-desktop'],[1024,768,'desktop'],[1440,900,'wide-desktop'],[1920,1080,'large-desktop']]) {
    for (const path of ['', 'menu.html']) {
      const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce',timezoneId:'Asia/Calcutta',isMobile:width<900,hasTouch:width<900});
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type()==='error') errors.push(message.text()); });
      await page.goto(base + path);
      const state = await page.evaluate(async () => {
        await Promise.all([...document.images].filter(img=>img.getAttribute('src')).map(async img=>{img.loading='eager';try{await img.decode()}catch{}}));
        const nav = [...document.querySelectorAll('#navigation a')].map(a => a.textContent.trim());
        const allCallsUseTel = [...document.querySelectorAll('[data-reserve-call]')].every(a => a.getAttribute('href').startsWith('tel:'));
        const hiddenSections = ['signature','experience','gallery'].every(id => !document.getElementById(id) || document.getElementById(id).hidden);
        return {overflow:document.documentElement.scrollWidth > innerWidth,nav,allCallsUseTel,hiddenSections,
          brandColors:getComputedStyle(document.documentElement).getPropertyValue('--burgundy').trim()==='#702833',
          menuPreview:/Menu preview/i.test(document.body.innerText),hasOnlineForm:!!document.querySelector('form'),
          hasSlider:!!document.querySelector('.scenes,.slide-dots,.rotation-toggle,.counter'),
          heroSrc:document.querySelector('.hero-image img')?.currentSrc.split('/').pop(),
          banner:(()=>{const b=document.querySelector('.opening-banner');if(!b)return null;const r=b.getBoundingClientRect(),s=getComputedStyle(b);return {text:b.innerText.replace(/\s+/g,' ').trim(),visible:!b.hidden&&s.display!=='none'&&r.width>0&&r.right<=innerWidth&&r.left>=0&&r.top>=0&&r.bottom<=innerHeight,fontSize:parseFloat(s.fontSize)};})(),
          entrance:document.querySelector('#visit img')?.currentSrc.split('/').pop(),
          dishCount:document.querySelectorAll('.dish-grid article').length,hasPdfLink:!!document.querySelector('a[download][href*="indus-house-menu.pdf"]'),
          hasAllergyNotice:document.body.innerText.includes('Cross-contact is possible.'),
          phoneVisible:document.body.innerText.includes('858-255-2345'),
          hasDirections:[...document.links].some(a=>a.textContent.includes('Get Directions')&&a.href.includes('google.com/maps/dir')),
          badImage:[...document.images].some(img=>img.getAttribute('src')&&img.complete&&img.naturalWidth===0)};
      });
      assert.equal(state.overflow,false,`${width}px horizontal overflow on ${path||'home'}`);
      assert.deepEqual(state.nav,['Home','Our Story','Menu','Visit Us','Reservations']);
      assert.equal(state.allCallsUseTel,true);
      assert.equal(state.brandColors,true);
      assert.equal(state.menuPreview,false);
      assert.equal(state.hasOnlineForm,false);
      if (path) {
        assert.equal(state.hasAllergyNotice,true);
        assert.equal(state.dishCount,56);
        assert.equal(state.hasPdfLink,true);
        const pdf=await page.request.get(base+'output/pdf/indus-house-menu.pdf');
        assert.equal(pdf.headers()['content-type'],'application/pdf');
      }
      assert.equal(state.phoneVisible,true);
      assert.equal(state.badImage,false);
      if (!path) {
        assert.equal(state.hiddenSections,true);
        assert.equal(state.hasDirections,true);
        assert.equal(state.hasSlider,false);
        assert.equal(state.heroSrc,(width<=760||height>width)?'hero-portrait.webp':'hero-wide.webp');
        assert.equal(state.entrance,'entrance.webp');
        assert.equal(state.banner.text.toUpperCase(),'SOFT OPENING \u2013 SATURDAY, DECEMBER 19, 2026 AT 6 PM');
        assert.equal(state.banner.visible,true,`${width}px opening banner is not fully visible in the first screen`);
        assert.ok(state.banner.fontSize>=12,`${width}px opening banner text is too small`);
        if(width>=1024){
          await page.locator('.reserve-call').click();
          assert.equal(await page.locator('.call-dialog').evaluate(dialog=>dialog.open),true);
          assert.match(await page.locator('.dialog-phone').innerText(),/858-255-2345[\s\S]*Extension 2/);
        }
      }
      if(width===1440) await page.screenshot({path:`review/${path?'menu-':''}desktop.jpg`,quality:92,fullPage:true});
      if(width===390) await page.screenshot({path:`review/${path?'menu-':''}mobile.jpg`,quality:92,fullPage:true});
      await page.close();
    }
    console.log(`${width}px passed`);
  }
  // After the opening time the announcement removes itself.
  const later = await browser.newPage({viewport:{width:1440,height:900}});
  await later.clock.install({time:new Date('2026-12-19T18:00:01-08:00')});
  await later.goto(base);
  assert.equal(await later.locator('.opening-banner').isHidden(),true);
  await later.close();
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  server.close();
}
console.log('Navigation, single hero image, opening banner, hidden sections, phone reservations, directions, menu disclaimer and responsive layouts passed.');
