/** Real component checks and a read-only launcher reference. No production account writes. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {extname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || '/root/easter-co-smp.github.io/node_modules/playwright/index.mjs');
const site=fileURLToPath(new URL('../site/',import.meta.url));
const launcher=process.env.EASTER_LAUNCHER_SITE || '/root/easter-co-smp.github.io/site';
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 try {
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/reference/') {
   const sheets=['styles.css','desktop.css','web.css','launcher-light.css','launcher-light-adapter.css','theme.css','launcher-bindings.css'];
   const text=(await readFile(join(launcher,'index.html'),'utf8')).match(/<header class="site-header">.*?<\/header>/s)[0];
   res.setHeader('Content-Type','text/html');
   res.end('<html class="web-mode" data-easter-theme="dark"><head>'+sheets.map(s=>`<link rel="stylesheet" href="/reference/${s}">`).join('')+'</head><body>'+text+'</body></html>');return;
  }
  const ref=path.startsWith('/reference/');const root=ref?launcher:site;
  let file=resolve(root,'.'+(ref?path.slice('/reference'.length):path));
  if(!file.startsWith(resolve(root)+'/')&&file!==resolve(root))throw Error('path');
  if((await stat(file)).isDirectory())file=join(file,'index.html');
  res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');res.end(await readFile(file));
 }catch{res.writeHead(404).end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const errors=[];
const learnLinks=JSON.parse(await readFile(new URL('../templates/header.json',import.meta.url),'utf8')).links;
const posts=JSON.parse(await readFile(new URL('../site/posts/posts.json',import.meta.url),'utf8'));
try {
 const context=await browser.newContext({viewport:{width:1440,height:1000},colorScheme:'dark',reducedMotion:'reduce'});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 // External account modules remain the real shared launcher modules; requests only read state.
 await page.goto(origin+'/reference/');
 const properties=['fontFamily','fontSize','fontWeight','lineHeight','paddingTop','paddingRight','borderRadius','color'];
 const measure=selector=>page.locator(selector).evaluate((el,properties)=>Object.fromEntries(properties.map(key=>[key,getComputedStyle(el)[key]])),properties);
 const expected=await measure('.site-header nav>button');
 const expectedMark=await measure('.site-wordmark');
 await page.goto(origin+'/learn/diana/');
 await page.locator('.web-account-nav').waitFor();
 assert.deepEqual(await measure('.ec-nav-trigger'),expected,'Nav button must match launcher source');
 assert.deepEqual(await measure('.ec-wordmark'),expectedMark,'Wordmark must match launcher source');
 assert.deepEqual(await measure('#nav-download .eserver-download-primary'),expected,'Download must match launcher source');
 assert.deepEqual(await page.locator('.ec-nav-heading>span').allTextContents(),['AI','Software']);
 assert.deepEqual(await page.locator('.ec-nav-group').first().locator('a').allTextContents(),learnLinks.filter(link=>link.group==='ai').map(link=>link.label));
 assert.deepEqual(await page.locator('.ec-nav-group').last().locator('a').allTextContents(),learnLinks.filter(link=>link.group==='software').map(link=>link.label));
 assert.equal(await page.locator('#learn-navigation .ec-nav-image').count(),5);
 assert.equal(await page.locator('#learn-navigation .ec-nav-symbol svg').count(),5);
 assert.ok(await page.locator('#learn-navigation img').evaluateAll(images=>images.every(img=>img.complete&&img.naturalWidth>0)),'Agent portraits must load');

 for(const theme of ['dark','light']) {
  for(const width of [1440,800,650,390,320]) {
   await page.setViewportSize({width,height:900});
   await page.evaluate(theme=>document.documentElement.dataset.easterTheme=theme,theme);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${theme} ${width} overflow`);
   const trigger=page.locator('.ec-nav-trigger');
   await trigger.focus();await page.keyboard.press('ArrowDown');
   assert.equal(await trigger.getAttribute('aria-expanded'),'true');
   assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Dexter');
   await page.keyboard.press('End');assert.equal(await page.evaluate(()=>document.activeElement.textContent),learnLinks.at(-1).label);
   await page.keyboard.press('Escape');
   assert.equal(await page.locator('#learn-navigation').evaluate(el=>el.matches(':popover-open')),false);
   assert.equal(await trigger.evaluate(el=>el===document.activeElement),true);
   await trigger.click();

   const ai=await page.locator('.ec-nav-group').first().boundingBox();
   const software=await page.locator('.ec-nav-group').last().boundingBox();
   if(width>520) assert.ok(software.x>ai.x&&Math.abs(software.y-ai.y)<1,'Desktop category columns');
   else assert.ok(software.y>ai.y,'Mobile category stack');
   const rect=await page.locator('#learn-navigation').boundingBox();
   assert.ok(rect.x>=0&&rect.x+rect.width<=width,`${width}: menu bounds`);
   await page.keyboard.press('Escape');
   await page.locator('#nav-download .eserver-download-primary').click();
   assert.equal(await page.locator('.ec-nav-menu:popover-open').count(),1);
   const download=page.locator('.eserver-download-menu:popover-open');
   const d=await download.boundingBox();assert.ok(d.x>=0&&d.x+d.width<=width,`${width}: download bounds`);
   await page.keyboard.press('Escape');
  }
 }
 // Product stories keep the shared header and remain readable on a narrow phone.
 for(const entry of learnLinks.filter(link=>['e-app','e-server','e-cloud','Everything'].includes(link.label))){
  for(const theme of ['dark','light']){
   await page.emulateMedia({colorScheme:theme});
   for(const width of [1440,320]){
    await page.setViewportSize({width,height:900});
    await page.goto(origin+entry.href);
    assert.equal(await page.locator('h1').textContent(),entry.label);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${entry.label} overflow`);
   }
  }
 }
 await page.setViewportSize({width:390,height:440});
 await page.locator('.ec-nav-trigger').focus();await page.keyboard.press('ArrowDown');
 await page.keyboard.press('End');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),learnLinks.at(-1).label);
 const endLink=await page.locator('#learn-navigation a').last().boundingBox();
 assert.ok(endLink.y>=0&&endLink.y+endLink.height<=440,'Last product remains reachable in short viewport');
 await page.keyboard.press('Escape');
 await page.setViewportSize({width:1440,height:1000});
 await page.goto(origin+'/learn/everything/');
 assert.equal(await page.locator('.story-system a').count(),3);
 await page.screenshot({path:'/tmp/everything-light.png'});
 await page.emulateMedia({colorScheme:'dark'});
 await page.goto(origin+'/learn/e-app/');
 await page.screenshot({path:'/tmp/e-app-dark.png'});
 await page.setViewportSize({width:1440,height:1000});
 await page.locator('.ec-nav-trigger').click();
 await page.locator('#nav-download .eserver-download-primary').click();
 assert.equal(await page.locator('#learn-navigation').evaluate(el=>el.matches(':popover-open')),false);
 assert.equal(await page.locator('.eserver-download-menu:popover-open').count(),1);
 await page.locator('h1').click();
 assert.equal(await page.locator('.ec-nav-menu:popover-open').count(),0);
 await page.evaluate(()=>document.documentElement.dataset.easterTheme='dark');
 await page.locator('.ec-nav-trigger').click();
 await page.screenshot({path:'/tmp/corporate-navigation-categories.png'});
 await page.keyboard.press('Escape');
 await page.locator('.ec-nav-trigger').click();
 await page.locator('#learn-navigation a').filter({hasText:'Everyone'}).click();
 await page.waitForURL('**/learn/everyone/');
 assert.equal(await page.locator('h1').textContent(),'Everyone');
 await page.locator('#nav-download .eserver-download-primary').click();
 // Preserve the installer dialog behaviour without transferring installer bytes.
 await page.route('https://github.com/oceaster/e-app/releases/**',route=>route.fulfill({status:204,body:''}));
 await page.locator('.eserver-download-menu:popover-open .download-desktop a').first().click();
 await page.locator('dialog.eserver-install[open]').waitFor();
 await page.keyboard.press('Escape');
 // Signed-in geometry uses the same shared account button with its existing face markup.
 await page.locator('.web-account-nav').waitFor();
 await page.locator('.web-account-nav').evaluate(el=>{
  el.classList.add('web-account-with-face');
  el.innerHTML='<span class="web-account-face">O</span><span class="web-account-name">Example account</span>';
 });
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 // Posts is a real gallery and article, reachable from every shared header.
 for(const theme of ['dark','light']){
  await page.emulateMedia({colorScheme:theme});
  for(const width of [1440,390,320]){
   await page.setViewportSize({width,height:900});
   await page.goto(origin+'/posts/');
   assert.equal(await page.locator('h1').textContent(),'Posts');
   await page.waitForFunction(()=>document.querySelector('.ec-nav-link[href="/posts/"]')?.getAttribute('aria-current')==='page');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Posts gallery width');
   assert.equal(await page.locator('.post-card').count(),posts.length);
   const bottomPosts=posts.filter(post=>post.placement==='last');
   if(bottomPosts.length) assert.equal(await page.locator('.post-card').last().getAttribute('href'),`/posts/${bottomPosts.at(-1).slug}/`);
   for(const post of posts){
    await page.locator(`.post-card[href="/posts/${post.slug}/"]`).click();
    await page.waitForURL(`**/posts/${post.slug}/`);
    assert.equal(await page.locator('h1').textContent(),post.title);
    if(post.estimated_target) assert.equal(await page.locator('.post-target strong').textContent(),post.estimated_target);
    else assert.equal(await page.locator('.post-target').count(),0);
    assert.equal(await page.locator('.post-opening').textContent(),post.introduction);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Post article width');
    await page.locator('.post-back').click();await page.waitForURL('**/posts/');
   }
  }
 }
 await page.setViewportSize({width:1440,height:1000});
 await page.goto(origin+'/posts/');
 await page.screenshot({path:'/tmp/posts-gallery-light.png'});
 const noJS=await browser.newContext({javaScriptEnabled:false});
 const staticPage=await noJS.newPage();await staticPage.goto(origin+'/learn/everyone/');
 await staticPage.locator('.ec-nav-trigger').click();
 assert.equal(await staticPage.locator('#learn-navigation a:visible').count(),learnLinks.length);
 await staticPage.goto(origin+'/posts/');
 await staticPage.locator('.post-card').first().click();
 await staticPage.waitForURL(`**/posts/${posts[0].slug}/`);
 assert.equal(await staticPage.locator('h1').textContent(),posts[0].title);
 assert.equal(await staticPage.locator('.post-target strong').textContent(),'2035');
 assert.deepEqual(errors,[]);
 console.log('PASS: launcher typography parity; both themes at five widths; keyboard, dismissal, links, installer, account geometry, no-JS navigation, product stories, category icons and layout, short-viewport scrolling, and Posts reading flow.');
} finally {await browser.close();await new Promise(done=>server.close(done));}
