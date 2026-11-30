// Mode picker (2026-11-30): the Modes button in the workspace header opens every mode as a card with working links,
// drill cards show the profile's best, the profile name is saved, and the dialog fits a phone.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:1400,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const url=process.env.SUTURE_TEST_URL??'http://127.0.0.1:5173/';
  await page.addInitScript(()=>{try{localStorage.setItem('suturehero.profile.v1','Ana');localStorage.setItem('suturehero.scores.v1',JSON.stringify([{drill:'targeting',profile:'Ana',score:420,stars:2,accuracy:70,seconds:90,at:'2026-11-30T00:00:00Z',build:'test',scoringVersion:1}]));}catch{}});
  await page.goto(url);
  await page.waitForSelector('#mode-picker',{state:'visible',timeout:20000});
  await page.click('#mode-picker');
  await page.waitForSelector('dialog.mode-picker[open]');
  const cards=await page.$$eval('.mode-card',links=>links.map(a=>({mode:a.dataset.mode,href:a.href,best:a.querySelector('em')?.textContent??''})));
  assert.deepEqual(cards.map(c=>c.mode),['sandbox','guided','micro','targeting','knots','daily','case','exam']);
  assert.ok(cards.every(c=>c.href.startsWith(new URL(url).origin)),'links stay on this site');
  assert.match(cards.find(c=>c.mode==='targeting').best,/best 420/);
  assert.match(cards.find(c=>c.mode==='case').href,/case=[a-z-]+/);
  await page.fill('#mode-profile','Dr Test');
  await page.press('#mode-profile','Tab');
  assert.equal(await page.evaluate(()=>localStorage.getItem('suturehero.profile.v1')),'Dr Test');
  assert.match(await page.$eval('.mode-card[data-mode=targeting] em',e=>e.textContent),/No score yet/,'bests follow the profile');
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>{const d=document.querySelector('dialog.mode-picker');return d.scrollWidth>d.clientWidth+1;}),false,'no sideways scroll on a phone');
  await page.goto(cards.find(c=>c.mode==='knots').href);
  await page.waitForFunction(()=>/Knot round 1\/3/.test(document.querySelector('#exercise-readout')?.textContent??''),{},{timeout:20000});
  assert.deepEqual(errors,[]);
  console.log('Passed: mode picker lists every mode with working links, shows profile bests, saves the profile and fits a phone.');
}finally{await browser.close();}
