// THE SERVER RACK. Every server is one unit: its height follows its plan, its lamp its state, its drive
// bays the storage used and its light strip this week's AI. Pulled out, it shows what it is doing, its
// hours and software, and what it costs. Nothing here is decoration standing in for a number.
const SIZES={nano:[1,2],basic:[1,4],personal:[2,6],plus:[2,8],pro:[3,12],ultimate:[4,16],development:[2,8]};
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const EXTRAS=[['paidAi','Extra AI'],['paidStorage','Cloud storage'],['fullSpeed','Overclock CPU'],['alwaysOn','Always on']];

const dollars=cents=>'$'+(cents/100).toFixed(2);
const day=value=>new Date(value).toLocaleDateString(undefined,{dateStyle:'medium'});
const hour=value=>new Date(2000,0,1,value%24).toLocaleTimeString(undefined,{hour:'numeric'});
const many=(count,one,more)=>count+' '+(count===1?one:more);
const gigabytes=bytes=>(bytes/1e9).toLocaleString(undefined,{maximumFractionDigits:bytes<1e10?1:0});

/** [1,2,3,4,5] as "1 AM to 6 AM", and [23,0,1] across midnight as one stretch. */
export function hours(list){
  const set=new Set(list);
  if(set.size===24)return 'All day';
  return [...set].sort((a,b)=>a-b).filter(at=>!set.has((at+23)%24)).map(start=>{
    let end=start;while(set.has(end%24))end++;
    return hour(start)+' to '+hour(end);
  }).join(', ');
}
const over=server=>(server.payment?.strike||0)>=2
  ||(!!server.deletion?.scheduledFor&&!server.deletion.switchesOffAt&&server.billing?.status==='none');

/** What the lamp says, in words and as a colour. `live` is the runtime answer, null when it failed. */
export function condition(server,live){
  if(server.setup)return server.setup.stage==='failed'?['fault','Could not be set up']:['busy','Setting up'];
  if(over(server))return ['fault','Switched off'];
  const [lamp,words]=live===undefined?['idle','Checking…']:live===null?['idle','Status unavailable']:{
    serving:['on','Awake'],starting:['busy','Waking up'],waking:['busy','Waking up'],
    stopping:['busy','Going to sleep'],sleeping:['asleep','Asleep'],
  }[live.derived?.status]||['idle','Not heard from yet'];
  return server.payment||server.billing?.status==='past_due'?['fault',words+', payment failed']:[lamp,words];
}
/** What is going to happen to it, or an empty string. */
export function notice(server){
  const {scheduledFor,switchesOffAt}=server.deletion||{},pay=server.payment;
  if(switchesOffAt)return 'Switches off on '+day(switchesOffAt)+' and is deleted a day later.';
  if(pay?.deletesAt)return (over(server)?'Switched off because a payment failed.':'A payment failed. It switches off on '+day(pay.switchesOffAt)+'.')
    +' It is deleted for good on '+day(pay.deletesAt)+(server.role==='owner'?'. Update the payment method to keep it.':'. Its owner can keep it by paying.');
  if(scheduledFor)return 'Deleted for good on '+day(scheduledFor)+'.';
  if(server.pendingPlan?.effectiveAt)return 'Changes to '+(server.pendingPlan.name||server.pendingPlan.key)+' on '+day(server.pendingPlan.effectiveAt)+'.';
  if(server.billing?.cancelAtPeriodEnd&&server.billing.currentPeriodEnd)return 'Its plan ends on '+day(server.billing.currentPeriodEnd)+'.';
  return '';
}

export function createRack({el,button,request,setupBar}){
  const open=new Set(),live=new Map(),detail=new Map(),waking=new Map();
  let units=[],timer=0,rounds=0,signal=null,pick=true,summary=null;
  const runs=server=>!server.setup&&!over(server);
  const manages=server=>!server.setup&&!server.development&&(server.role==='owner'||server.rank==='admin');
  const path=(server,what,root='/v2/accounts/instances/')=>root+encodeURIComponent(server.id)+'/'+what;

  function clear(){clearTimeout(timer);units=[];open.clear();live.clear();detail.clear();waking.clear();pick=true;}
  /** Ask again for what it costs and its hours: something was changed, or the person asked. */
  function stale(){detail.clear();}

  // -- the front of one unit ------------------------------------------------
  function bays(server,count){
    const root=el('div',null,'bays'),{storageUsed:used,storageTotal:total}=server.usage||{};
    const share=total>0?Math.min(1,(used||0)/total):0,row=el('span',null,'bay-row');
    row.setAttribute('aria-hidden','true');
    for(let at=0;at<count;at++){
      const bay=el('i');bay.style.setProperty('--fill',Math.max(0,Math.min(1,share*count-at))*100+'%');row.append(bay);
    }
    root.append(row,el('small',total>0?gigabytes(used||0)+' of '+gigabytes(total)+' GB used':'Storage not reported'));
    return root;
  }
  function strip(server){
    const root=el('div',null,'strip'),{aiUsedNano:used,aiTotalNano:total}=server.usage||{},bar=el('i');
    const share=total>0?Math.min(1,(used||0)/total):0;
    bar.setAttribute('aria-hidden','true');bar.style.setProperty('--fill',share*100+'%');
    root.append(bar,el('small',total>0?Math.round((used||0)/total*100)+'% of this week’s AI used':'No AI use this week'));
    return root;
  }
  function unit(server,actions){
    const [size,count]=SIZES[server.plan?.key]||[1,4],root=el('article',null,'unit'),face=el('div',null,'face');
    const name=el('h4'),toggle=button(server.displayName,()=>slide(one,!open.has(server.id)),'pull');
    const lamp=el('span',null,'lamp'),said=el('span',null,'said'),plate=el('div',null,'plate');
    const drawer=el('div',null,'drawer'),inside=el('div',null,'inside');
    root.style.setProperty('--units',size);drawer.id='unit-'+server.id;
    toggle.setAttribute('aria-controls',drawer.id);
    lamp.setAttribute('aria-hidden','true');
    name.append(toggle);
    plate.append(name,el('p',server.badge||server.plan?.name||'No plan'),said);
    face.append(lamp,plate);
    if(server.setup){const bar=el('div',null,'first-start');setupBar(bar,server);face.append(bar);}
    else{
      const handle=el('span',null,'handle');handle.setAttribute('aria-hidden','true');
      face.append(bays(server,count),strip(server),handle);
    }
    root.append(face);
    const warn=notice(server);
    if(warn)root.append(el('p',warn,'warn'));
    drawer.append(inside);root.append(drawer);
    const one={server,root,toggle,said,drawer,inside,actions};
    return one;
  }
  function slide(one,out){
    if(out){open.add(one.server.id);load(one);}else open.delete(one.server.id);
    paint(one);
  }

  // -- pulled out -----------------------------------------------------------
  function facts(title,rows){
    const root=el('section'),list=el('dl');
    root.append(el('h5',title),list);
    for(const [key,value] of rows){
      if(value==null||value==='')continue;
      const cell=el('dd');cell.append(value);
      list.append(el('dt',key),cell);
    }
    return root;
  }
  const answer=(value,read)=>value===undefined?'Loading…':value===null?'Could not be loaded':read(value);
  function now(one){
    const {server}=one,state=live.get(server.id),row=state?.runtime||{},awake=state?.derived?.status==='serving';
    return facts('Right now',[
      ['Status',condition(server,state)[1]],
      ['People connected',awake?String(row.client_connections??0):null],
      ['Agents working',awake?String(row.active_turns??0):null],
      ['Last heard from',!awake&&row.runtime_at?new Date(row.runtime_at).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}):null],
      ['Owner',server.role==='owner'?null:server.ownerName],
      ['Address',server.domain],
    ]);
  }
  function upkeep(one){
    const {schedule}=detail.get(one.server.id)||{},version=live.get(one.server.id)?.runtime?.version;
    if(!manages(one.server))return facts('Software',[['e-server',version||'Not reported']]);
    if(!schedule)return facts('Hours and software',[['Hours',answer(schedule,()=>'')],['e-server',version]]);
    const work=schedule.work,zone=String(schedule.zone||'').split('/').pop().replaceAll('_',' ');
    return facts('Hours and software',[
      ['Sleeps',schedule.alwaysOn?'Never, Always on is on':hours(schedule.sleep||[])],
      ['Kept awake',work&&!schedule.alwaysOn?hours(Array.from({length:work.hours},(_,at)=>(work.start+at)%24))+', '+work.days.map(at=>DAYS[at]).join(' '):null],
      ['Time zone',zone],
      ['e-server',schedule.version||version],
      ['Update',schedule.updating?'Installing '+schedule.update:schedule.update?schedule.update+' is ready':'Up to date'],
      ['Updates itself',schedule.autoUpdate?'Yes':'No'],
    ]);
  }
  function costs(one){
    const {bill}=detail.get(one.server.id)||{};
    if(!bill)return facts('Costs',[['Bill',answer(bill,()=>'')]]);
    const next=bill.history?.upcoming,card=bill.card;
    const spent={fullSpeed:bill.processor?.nanoUsd,alwaysOn:bill.alwaysOn?.nanoUsd};
    const root=facts('Costs',[
      ['Next bill',bill.history?next?dollars(next.totalCents)+(next.dueAt?' on '+day(next.dueAt):''):'None':'Could not be loaded'],
      ['Paid with',card?.last4?card.brand.replace(/^./,first=>first.toUpperCase())+' ending '+card.last4:null],
      ...EXTRAS.map(([key,name])=>{
        const kind=bill.spending?.[key];
        if(!kind||(key==='alwaysOn'&&!kind.enabled))return [name,null];
        const limit=kind.capCents>0?'up to '+dollars(kind.capCents)+' a month':'no limit';
        return [name,!kind.enabled?'Off':spent[key]!=null?dollars(spent[key]/1e7)+' so far, '+limit:'On, '+limit];
      }),
    ]);
    const paid=(bill.history?.invoices||[]).slice(0,3);
    if(paid.length){
      const list=el('ul',null,'bills');
      for(const invoice of paid){
        const item=el('li'),words=day(invoice.at)+', '+dollars(invoice.totalCents)+(invoice.status==='paid'?'':', '+invoice.status);
        let link=null;
        try{const target=new URL(invoice.url);if(target.protocol==='https:'&&target.hostname==='invoice.stripe.com')link=target.href;}catch{}
        if(link){const anchor=el('a',words);anchor.href=link;anchor.target='_blank';anchor.rel='noopener';item.append(anchor);}
        else item.textContent=words;
        list.append(item);
      }
      root.append(el('h6','Latest bills'),list);
    }
    return root;
  }
  function controls(one){
    const root=el('div',null,'actions'),{server}=one,state=live.get(server.id)?.derived?.status;
    if(runs(server)&&!server.development){
      const wake=button(waking.has(server.id)?'Waking up…':'Wake',()=>start(one));
      wake.disabled=waking.has(server.id)||state!=='sleeping';
      wake.title=state==='serving'?'It is already awake.':'';
      wake.setAttribute('aria-label',wake.textContent+' '+server.displayName);
      root.append(wake);
    }
    root.append(...one.actions);
    return root;
  }

  // The list is drawn again while a new server is set up, so an answer goes to the unit shown now.
  const shown=one=>units.find(each=>each.server.id===one.server.id)||one;
  function paint(asked){
    const one=shown(asked);
    const {server,root,toggle,said,drawer,inside}=one,out=open.has(server.id)&&!server.setup;
    const [lamp,words]=condition(server,live.get(server.id));
    root.dataset.lamp=waking.has(server.id)?'busy':lamp;
    said.textContent=waking.get(server.id)||words;
    toggle.disabled=!!server.setup;
    toggle.setAttribute('aria-expanded',String(out));
    root.dataset.out=String(out);drawer.inert=!out;
    if(!out)return;
    // The person may be on one of these controls: they keep their place when the numbers change.
    const held=[...inside.querySelectorAll('button,a')].indexOf(document.activeElement);
    const parts=[now(one),upkeep(one)];
    if(manages(server))parts.push(costs(one));
    const grid=el('div',null,'readings'),row=controls(one);
    grid.append(...parts);inside.replaceChildren(grid);
    if(row.childElementCount)inside.append(row);
    if(held>=0)[...inside.querySelectorAll('button,a')][held]?.focus({preventScroll:true});
  }
  function count(){
    if(!units.length){summary.textContent='You don’t own or belong to any e-servers yet.';return;}
    const lamps=units.map(one=>one.root.dataset.lamp),say=(lamp,words)=>{const found=lamps.filter(each=>each===lamp).length;return found?found+' '+words:null;};
    summary.textContent=[many(units.length,'server','servers'),say('on','awake'),say('asleep','asleep'),say('busy','starting'),say('fault','needing attention')].filter(Boolean).join(', ');
  }

  // -- asking ---------------------------------------------------------------
  async function load(one){
    const {server}=one,mine=signal;
    if(!manages(server)||detail.has(server.id))return;
    const held={};detail.set(server.id,held);
    await Promise.all([['bill','billing'],['schedule','schedule']].map(async([key,what])=>{
      try{held[key]=await request(path(server,what),mine);}
      catch{held[key]=null;}
      if(!mine.aborted&&detail.get(server.id)===held)paint(one);
    }));
    if(mine.aborted&&detail.get(server.id)===held)detail.delete(server.id);
  }
  async function look(one){
    const mine=signal,{id}=one.server;
    let found=null;
    try{found=await request(path(one.server,'runtime','/v2/instances/'),mine);}catch{}
    if(mine.aborted)return;
    live.set(id,found);
  }
  /** Every server's state, again and again while the page is in front of somebody. The service allows a
      session 120 of these in ten minutes, so a long rack is asked less often. */
  async function round(){
    clearTimeout(timer);
    const mine=signal,turn=++rounds,asked=units.filter(one=>runs(one.server));
    if(!document.hidden){
      await Promise.all(asked.map(async one=>{await look(one);if(!mine.aborted)paint(one);}));
      if(mine.aborted||turn!==rounds)return;
      count();
    }
    timer=setTimeout(round,Math.max(30,asked.length*6)*1000);
  }
  async function start(one){
    const {server}=one,mine=signal,until=Date.now()+300000;
    if(waking.has(server.id))return;
    const tell=words=>{waking.set(server.id,words);paint(one);count();};
    let failed='';
    tell('Waking up, usually under a minute');
    try{
      for(;;){
        const {state}=await request(path(server,'wake','/v2/instances/'),mine,{});
        if(state==='ready')break;
        if(Date.now()>until){failed='It is taking longer than usual. Look again in a few minutes.';break;}
        await new Promise(done=>setTimeout(done,4000));
        if(mine.aborted)break;
      }
    }catch(error){failed=error.status===409?'It can’t be started from here right now.':'It could not be woken. Try again.';}
    waking.delete(server.id);
    if(mine.aborted)return;
    await look(one);
    if(mine.aborted)return;
    paint(one);count();
    if(failed)shown(one).said.textContent=failed;
  }

  /** The rack for these servers. `actions` gives one server's own buttons. */
  function show(servers,mine,actions,refresh){
    signal=mine;clearTimeout(timer);
    const root=el('div',null,'rack'),head=el('header'),words=el('div');
    const again=button('',refresh,'refresh');
    again.title='Refresh';again.setAttribute('aria-label','Refresh');
    again.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7"/></svg>';
    summary=el('p');
    words.append(el('h1','Servers'),summary);head.append(words,again);root.append(head);
    units=[];
    const groups=[['owner','Yours'],['member','Shared with you']].map(([role,title])=>[title,servers.filter(server=>server.role===role)]).filter(([,rows])=>rows.length);
    for(const [title,rows] of groups){
      if(groups.length>1)root.append(el('h3',title));
      for(const server of rows){const one=unit(server,actions(server));units.push(one);root.append(one.root);}
    }
    const slot=el('a',null,'slot');slot.href='#buy';
    slot.append(el('strong',servers.length?'Empty slot':'Your rack is empty'),el('span',servers.length?'Add a server':'Buy your first server'));
    root.append(slot,el('div',null,'bare'));
    // One server on its own is what the person came to see.
    if(pick&&units.length===1&&!units[0].server.setup)open.add(units[0].server.id);
    if(units.length)pick=false;
    for(const one of units){if(open.has(one.server.id))load(one);paint(one);}
    count();
    round();
    return root;
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&signal&&!signal.aborted&&units.some(one=>one.root.isConnected))round();});
  return {show,clear,stale};
}
