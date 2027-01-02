// My Servers' "Open in Browser" follows what each server's owner allows. Run: scripts/browser_gate.sh node scripts/open_in_browser.mjs [screenshot folder]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'/root/easter-co-smp.github.io/node_modules/playwright/index.mjs');
const site=new URL('../site/',import.meta.url),shots=process.argv[2];
const index=await readFile(new URL('account/servers/index.html',site),'utf8');
const styles=[...index.matchAll(/<link[^>]+rel="?stylesheet"?[^>]*>/g)].map(found=>found[0]).filter(tag=>!tag.includes('https:')).join('').replaceAll('"./','"/account/servers/');
const html='<!doctype html><html data-theme="dark"><head><meta name="viewport" content="width=device-width">'+styles+`</head><body><main id="server-account"><div id="view"></div></main><script type="module">
import {createRack} from '/account/servers/rack.mjs';
import {cardActions} from '/account/servers/card.mjs';
const el=(tag,text,style)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;if(style)node.className=style;return node;};
const button=(label,act,style)=>{const node=el('button',label,style);node.type='button';node.onclick=act;return node;};
window.opened=[];window.open=(...args)=>{opened.push(args);return args[0]?null:{location:{replace:to=>opened.push(['tab',to])},close(){opened.push(['closed']);}};};window.asked=[];window.wakes=[];
window.runtime={anyone:['internet','serving'],nobody:['none','serving'],home:['tailnet','serving'],asleep:['internet','sleeping'],stuck:['internet','sleeping'],old:[undefined,'serving'],over:['internet','sleeping']};
const names={anyone:'Anyone',nobody:'Nobody',home:'Easter Server',asleep:'Asleep',stuck:'Stuck',old:'Unanswered',over:'Switched off'};
const servers=Object.entries(names).map(([id,displayName])=>({id,displayName,role:id==='nobody'?'member':'owner',origin:location.origin+'/opened/'+id,domain:id+'.example.com',ownerName:'Owner',plan:{key:'personal',name:'Personal'},development:id==='home',tailnet:id==='home'?location.origin+'/tailnet/home':'',payment:id==='over'?{strike:2}:null}));
const request=async(path,signal,body)=>{
  if(body?.opened){(window.noted??=[]).push(path);return {};}
  const id=path.split('/')[3];
  if(path.endsWith('/runtime')){const [browsers,status]=runtime[id];return {runtime:{browsers},derived:{status}};}
  if(path.endsWith('/browser')){asked.push(id);if(window.refuse)throw Object.assign(Error(),{status:409});return {url:servers.find(one=>one.id===id).origin+'/?pass'};}
  if(path.endsWith('/wake')){wakes.push(id);if(id==='stuck')throw Object.assign(Error(),{status:500});return {state:wakes.length<2?'starting':'ready'};}
  throw Error(path);
};
const rack=createRack({el,button,request,setupBar(){}});
const draw=()=>document.querySelector('#view').replaceChildren(rack.show(servers,new AbortController().signal,server=>cardActions({button,server,does:{}}),draw));
draw();window.rack=rack;
</script></body></html>`;
const kinds={'.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const web=createServer(async(ask,answer)=>{
  const path=new URL(ask.url,'http://x').pathname;
  if(path==='/'||path.startsWith('/opened/'))return answer.setHeader('content-type','text/html').end(path==='/'?html:'opened');
  try{const body=await readFile(new URL('.'+path,site));answer.setHeader('content-type',kinds[extname(path)]||'application/octet-stream');answer.end(body);}catch{answer.statusCode=404;answer.end();}
}).listen(0,'127.0.0.1');
await new Promise(done=>web.once('listening',done));
const at='http://127.0.0.1:'+web.address().port+'/',browser=await chromium.launch();
try{
  for(const [name,viewport] of [['desktop',{width:1400,height:900}],['phone',{width:390,height:844}]])for(const layout of ['grid','list']){
    const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(layout=>{try{localStorage.setItem('e-server-layout',layout);}catch{}},layout);
    await page.goto(at);
    const unit=id=>page.locator(layout==='grid'?`[data-instance="${id}"]`:`[data-server="${id}"]`),button=id=>unit(id).getByText('Open in Browser');
    if(layout==='list')await page.evaluate(()=>document.querySelectorAll('.pull:not(:disabled)').forEach(one=>{if(one.getAttribute('aria-expanded')!=='true')one.click();}));
    if(layout==='list')assert.equal(await unit('anyone').locator('.address').textContent(),'anyone.example.com');
    await page.waitForFunction(()=>![...document.querySelectorAll('button')].some(one=>one.title==='Checking…'));
    const read=id=>button(id).evaluate(one=>[one.disabled,one.title]),click=id=>button(id).evaluate(one=>one.click());
    assert.deepEqual(await read('anyone'),[false,'']);
    const refused=await read('nobody');assert(refused[0]&&refused[1].includes('Its owner can allow them'),refused);
    const home=await read('home');assert(!home[0]&&home[1].includes('tailnet'),home);
    assert((await read('old'))[0]);
    if(layout==='grid')assert((await read('over'))[0]);
    await click('anyone');await page.waitForFunction(()=>opened.length===2);await click('home');
    assert.deepEqual(await page.evaluate(()=>opened),[['','_blank'],['tab',at+'opened/anyone/?pass'],[at+'tailnet/home','_blank','noopener']]);
    assert.deepEqual(await page.evaluate(()=>noted),['/v2/accounts/instances/home'],'opening on the tailnet is noted; the pass notes the other');
    assert.deepEqual(await page.evaluate(()=>asked),['anyone'],'a pass is for the internet alone');
    await page.evaluate(()=>{refuse=true;opened.length=0;});await click('anyone');await page.waitForFunction(()=>opened.length===2);
    assert.deepEqual(await page.evaluate(()=>{refuse=false;return opened;}),[['','_blank'],['closed']]);
    assert.match(await unit('anyone').locator('.hint').textContent(),/not allowed/);
    assert.match(await unit('home').locator('.hint').textContent(),/tailnet/);
    if(shots)await page.screenshot({path:`${shots}/${name}-${layout}.png`,fullPage:true});
    await click('stuck');
    await page.waitForFunction(()=>[...document.querySelectorAll('.hint')].some(one=>one.textContent.startsWith('It did not wake up')));
    assert.equal((await read('stuck'))[0],false,'it can be tried again');
    await page.evaluate(()=>{wakes.length=0;});
    await click('asleep');assert.equal((await read('asleep'))[0],true,'not pressed twice');
    await page.waitForURL(at+'opened/asleep/?pass',{timeout:9000});
    await page.goto(at);
    const said=name=>page.evaluate(name=>{const words=[];return rack.arrive(name,text=>words.push(text)).then(()=>words);},name);
    assert.match((await said('elsewhere'))[0],/None of your servers/);
    assert.deepEqual(errors,[]);await page.close();
    console.log('PASS',name,layout);
  }
}finally{await browser.close();web.close();}
