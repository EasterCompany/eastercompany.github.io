/** Render static sharing PNGs from post content and the existing gallery's vector artwork. */
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || '/root/easter-co-smp.github.io/node_modules/playwright/index.mjs');
const site=fileURLToPath(new URL('../site/',import.meta.url));
const records=JSON.parse(await readFile(join(site,'posts/previews/manifest.json'),'utf8'));
const template=await readFile(new URL('../templates/posts/preview.html',import.meta.url),'utf8');
const styles=await readFile(new URL('../templates/posts/preview.css',import.meta.url),'utf8');
const gallery=await readFile(join(site,'posts/index.html'),'utf8');
const logo='data:image/svg+xml;base64,'+(await readFile(join(site,'assets/ec-logo.svg'))).toString('base64');
const font='data:font/woff2;base64,'+(await readFile(join(site,'assets/fonts/inter-latin.woff2'))).toString('base64');
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try {
 const page=await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1,reducedMotion:'reduce'});
 const art=await page.evaluate(gallery=>{
  const document=new DOMParser().parseFromString(gallery,'text/html');
  return Object.fromEntries([...document.querySelectorAll('.post-card')].map(card=>[card.getAttribute('href'),card.querySelector('.post-art svg').outerHTML]));
 },gallery);
 for(const record of records){
  const values={styles:styles.replace('{{font}}',font),logo,
   title:escape(record.title.replace(/^Mission Statement: /,'')),description:escape(record.description),
   category:escape(record.category),footer:escape(record.footer),
   illustration:art[record.path] || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 3v18M3 12h18M5.5 5.5l13 13m-13 0 13-13"/><circle cx="12" cy="12" r="8"/></svg>'};
  await page.setContent(template.replace(/\{\{(\w+)\}\}/g,(_,key)=>values[key]));
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(image=>image.decode()));await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));});
  const fits=await page.evaluate(()=>document.documentElement.scrollHeight===630&&document.documentElement.scrollWidth===1200);
  if(!fits)throw Error('Preview overflows: '+record.title);
  const file=join(site,record.image);
  await mkdir(join(site,'posts/previews'),{recursive:true});
  let png;
  for(let attempt=0;attempt<3;attempt++){
   try{png=await page.screenshot({type:'png',animations:'disabled'});break;}
   catch(error){if(attempt===2||!error.message.includes('Unable to capture screenshot'))throw error;await page.evaluate(()=>new Promise(done=>requestAnimationFrame(done)));}
  }
  await writeFile(file,png);
  console.log('Rendered',record.image,png.length+' bytes');
 }
} finally {await browser.close();}
