/** Homepage journeys use real account modules, a synthetic account, and local API fixtures only. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {extname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || '/root/easter-co-smp.github.io/node_modules/playwright/index.mjs');
const site=fileURLToPath(new URL('../site/',import.meta.url));
const launcher=process.env.EASTER_LAUNCHER_SITE || '/root/easter-co-smp.github.io/site';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json'};
const server=createServer(async(req,res)=>{
 try{let file=resolve(site,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(site)&&file!==resolve(site))throw Error('path');if((await stat(file)).isDirectory())file=join(file,'index.html');res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404).end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin=`http://127.0.0.1:${server.address().port}`;
const account={id:901,username:'review-reader',displayName:'Review Reader',roles:[],passwordRequired:false,microsoftLinked:false,providers:[]};
const saved=()=>({token:'fixture-home-session',expiresAt:Date.now()+3600000,account});
const key='easter-company-web-session-v1';
const errors=[];
async function screenshot(page,path){
 await page.evaluate(async()=>{await document.fonts.ready;await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));});
 for(let attempt=0;attempt<3;attempt++){try{await page.screenshot({path});return;}catch(error){if(attempt===2||!error.message.includes('Unable to capture screenshot'))throw error;await page.evaluate(()=>new Promise(done=>requestAnimationFrame(done)));}}
}
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
async function setup({signedIn=false,theme='dark',expiresSoon=false}={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000},colorScheme:theme,reducedMotion:'reduce',hasTouch:true});
 context.on('page',page=>page.on('pageerror',error=>errors.push(error.message)));
 await context.route('https://launcher.easter.company/**',async route=>{
  try{const file=join(launcher,new URL(route.request().url()).pathname);await route.fulfill({contentType:mime[extname(file)]||'text/javascript',headers:{'access-control-allow-origin':'*'},body:await readFile(file)});}catch{await route.fulfill({status:404,body:''});}
 });
 await context.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
 await context.route('https://fonts.gstatic.com/**',route=>route.fulfill({status:404,body:''}));
 await context.route('https://api.github.com/**',route=>route.fulfill({contentType:'application/json',body:'[]'}));
 await context.route('https://jyjshd22z3.execute-api.us-east-2.amazonaws.com/**',async route=>{
  const request=route.request();
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type,accept','access-control-allow-methods':'GET,PUT,POST,OPTIONS'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  const path=new URL(request.url()).pathname;
  let body={};
  if(path==='/v2/accounts/me')body={account};
  if(path==='/v2/accounts/settings')body={settings:{theme},revision:1,updatedAt:null};
  if(path==='/v2/accounts/logout')return route.fulfill({status:204,headers});
  await route.fulfill({contentType:'application/json',headers,body:JSON.stringify(body)});
 });
 await context.addInitScript(({signedIn,account,key,expiresSoon,origin})=>{
  if(location.origin!==origin)return;
  if(signedIn&&!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({token:'fixture-home-session',expiresAt:Date.now()+(expiresSoon?5000:3600000),account}));
 },{signedIn,account,key,expiresSoon,origin});
 return context;
}
try {
 for(const theme of ['dark','light']){
  const context=await setup({theme});const page=await context.newPage();await page.goto(origin+'/');
  await page.waitForFunction(()=>document.documentElement.dataset.homeAudience==='visitor',null,{timeout:6000});
  assert.equal(await page.locator('#hero').isVisible(),true);assert.equal(await page.locator('#member-hero').isVisible(),false);
  for(const width of [1440,800,390,320]){
   await page.setViewportSize({width,height:1000});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Visitor overflow ${theme} ${width}`);
  }
  await page.setViewportSize({width:1440,height:1000});
  await screenshot(page,`/tmp/home-visitor-${theme}.png`);
  // The existing enquiry still reaches review and supports editing.
  await page.locator('#company-name').fill('Example Studio');await page.locator('#work-email').fill('reader@example.test');await page.locator('#use-case').fill('A private workspace for a small team.');
  await page.locator('#beta-form button[type=submit]').click();assert.equal(await page.locator('#application-review').isVisible(),true);
  await page.locator('#edit-application').click();assert.equal(await page.locator('#beta-form').isVisible(),true);
  await context.close();
  const members=await setup({theme,signedIn:true});const member=await members.newPage();await member.goto(origin+'/');
  await member.waitForFunction(()=>document.documentElement.dataset.homeAudience==='member');
  assert.equal(await member.locator('#hero').isVisible(),false);assert.equal(await member.locator('#member-hero').isVisible(),true);
  const slides=member.locator('.discovery-slide');assert.equal(await slides.count(),JSON.parse(await readFile(join(site,'posts/posts.json'),'utf8')).length+JSON.parse(await readFile(new URL('../templates/header.json',import.meta.url),'utf8')).links.length);
  const titles=await member.locator('.discovery-slide h2').allTextContents();
  assert.equal(titles[0],'Dexter');
  assert.equal(await member.locator('.discovery-slide:not([hidden])').getAttribute('data-background'),'hero');
  assert.equal(await member.locator('.discovery-slide:not([hidden]) .discovery-story-backdrop.agent-dexter .story-orbits').count(),1);
  assert.equal(await member.locator('.discovery-default-background').isVisible(),false);
  assert.equal(await member.locator('.discovery-slide:not([hidden]) h2').textContent(),titles[0]);
  await member.locator('[data-carousel-next]').click();assert.equal(await member.locator('.discovery-slide:not([hidden]) h2').textContent(),titles[1]);
  assert.equal(await member.locator('.discovery-default-background').isVisible(),true);
  const backgroundFrame=member.frameLocator('iframe.discovery-default-loop');
  await backgroundFrame.locator('#stage').waitFor({state:'attached'});
  await member.waitForFunction(theme=>document.querySelector('iframe.discovery-default-loop').contentDocument?.documentElement.dataset.theme===theme,theme);
  await screenshot(member,`/tmp/home-post-background-${theme}.png`);
  await member.locator('.discovery-carousel').focus();await member.keyboard.press('ArrowRight');assert.equal(await member.locator('.discovery-slide:not([hidden]) h2').textContent(),titles[2]);
  assert.equal(await member.locator('.discovery-default-background').isVisible(),false);
  assert.equal(await member.locator('.discovery-slide:not([hidden]) .discovery-story-backdrop').count(),1);
  await member.locator('[data-carousel-prev]').click();assert.equal(await member.locator('.discovery-slide:not([hidden]) h2').textContent(),titles[1]);
  const backgroundCount=await member.locator('.discovery-slide[data-background=hero] .story-orbits').count();
  assert.equal(backgroundCount,JSON.parse(await readFile(new URL('../templates/header.json',import.meta.url),'utf8')).links.length);
  const links=new Set(await member.locator('.discovery-slide a').evaluateAll(links=>links.map(link=>new URL(link.href).pathname)));
  assert.ok(links.has('/learn/e-app/')&&links.has('/learn/dexter/')&&links.has('/posts/mission-statement-morals-and-ethics/'));
  for(const width of [1440,800,390,320]){
   await member.setViewportSize({width,height:1000});
   assert.ok(await member.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Member overflow ${theme} ${width}`);
  }
  const stage=member.locator('.discovery-stage');
  await stage.dispatchEvent('pointerdown',{pointerType:'touch',clientX:230,clientY:80});await stage.dispatchEvent('pointerup',{pointerType:'touch',clientX:110,clientY:90});
  assert.equal(await member.locator('.discovery-slide:not([hidden])').count(),1);
  await member.setViewportSize({width:1440,height:1000});await screenshot(member,`/tmp/home-member-${theme}.png`);
  // Download links lower on the page must use the visible navigation control.
  await member.locator('.plan-start [data-open-download]').click();await member.locator('.eserver-download-menu:popover-open').waitFor();await member.keyboard.press('Escape');
  // Account sign-out uses the real shared control and updates the hero immediately.
  await member.locator('.web-account-nav').click();
  const loggedOut=member.waitForResponse(response=>response.url().endsWith('/v2/accounts/logout')&&response.request().method()==='POST');
  await member.getByRole('button',{name:'Sign out',exact:true}).click();await loggedOut;
  await member.waitForFunction(()=>document.documentElement.dataset.homeAudience==='visitor');assert.equal(await member.locator('#hero').isVisible(),true);
  // Another tab signing in/out follows the same account subscription.
  const other=await members.newPage();await other.goto(origin+'/posts/');
  await other.evaluate(({key,saved})=>localStorage.setItem(key,JSON.stringify(saved)),{key,saved:saved()});
  await member.waitForFunction(()=>document.documentElement.dataset.homeAudience==='member');
  await other.evaluate(key=>localStorage.removeItem(key),key);
  await member.waitForFunction(()=>document.documentElement.dataset.homeAudience==='visitor');
  await members.close();
 }
 const expiry=await setup({signedIn:true,expiresSoon:true});const expiring=await expiry.newPage();await expiring.goto(origin+'/');
 await expiring.waitForFunction(()=>document.documentElement.dataset.homeAudience==='member');await expiring.waitForFunction(()=>document.documentElement.dataset.homeAudience==='visitor');await expiry.close();
 const noJS=await browser.newContext({javaScriptEnabled:false});const staticPage=await noJS.newPage();await staticPage.goto(origin+'/');assert.equal(await staticPage.locator('#hero').isVisible(),true);assert.equal(await staticPage.locator('#member-hero').isVisible(),false);assert.equal(await staticPage.locator('.home-product').count(),3);await noJS.close();
 assert.deepEqual(errors,[]);console.log('PASS: signed-in/out heroes, carousel buttons/keyboard/touch, themes, four widths, form, visible downloads, sign-out, cross-tab changes, expiry and no-JS fallback.');
}catch(error){console.log('Errors:',errors);throw error;}finally{await browser.close();await new Promise(done=>server.close(done));}
