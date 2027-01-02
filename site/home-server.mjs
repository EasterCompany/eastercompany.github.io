/** THE FIRST CARD ON THE HOMEPAGE, SIGNED IN (Owen, 2027-01-02): the e-server this person opened last, or the
    Nano plan for somebody who has none. home-carousel.js puts it first; this file only makes it. */
import {createRack,marks,notice} from './account/servers/rack.mjs';
import {face,owned} from './account/servers/card.mjs';
import {createShop,ADVERTS,ART} from './account/servers/shop.mjs';
import {order} from './account/servers/client.mjs';

const SERVERS='/account/servers/';
function el(tag,content,style){
  const node=document.createElement(tag);
  if(content!=null)node.textContent=content;
  if(style)node.className=style;
  return node;
}
function button(label,action,style){
  const node=el('button',label,style);node.type='button';node.addEventListener('click',action);return node;
}
const price=plan=>new Intl.NumberFormat('en-GB',{style:'currency',currency:plan.currency,currencyDisplay:'narrowSymbol'}).format(plan.monthlyPence/100);

export function createHomeServer({section,client,seam}){
  const rack=createRack({el,button,setupBar(){},request:(...asked)=>client.portalRequest(...asked)});
  const shop=createShop({el,button,price});
  let shown=null,active=null,again=0;
  const put=card=>section.dispatchEvent(new CustomEvent('home-card',{detail:card}));
  function slide(kind,eyebrow,title,...rest){
    const root=el('article',null,'discovery-slide home-first home-'+kind),copy=el('div',null,'discovery-copy'),art=el('div',null,'discovery-art');
    root.dataset.background='default';root.setAttribute('role','group');root.setAttribute('aria-roledescription','slide');
    art.setAttribute('aria-hidden','true');
    copy.append(el('p',eyebrow,'home-eyebrow'),el('h2',title),...rest);root.append(copy,art);
    return {root,copy,art};
  }
  const link=(words,href)=>{const one=el('a',words,'button home-second');one.href=href;return one;};

  function serverCard(server,mine){
    const one=rack.single(server,mine),yours=owned(server),{root,copy,art}=slide('server',yours?'Your e-server':'Shared with you',server.displayName);
    const facts=server.badge||[server.plan?.name?server.plan.name+' plan':'',yours?'':'owned by '+(server.ownerName||'someone else')].filter(Boolean).join(', ');
    const lamp=el('i');lamp.setAttribute('aria-hidden','true');
    one.root.prepend(lamp);one.root.append(one.said);one.root.setAttribute('role','status');
    copy.append(one.root);
    if(facts)copy.append(el('p',facts,'discovery-summary'));
    const said=server.setup?.hint||notice(server);
    if(said){const line=el('p',said,'home-notice');if(server.payment||server.deletion?.scheduledFor)line.dataset.going='';copy.append(line);}
    const row=el('div',null,'home-actions');
    one.app.className='button home-primary';one.web.className='button home-second';
    if(server.setup)one.app.textContent=server.setup.stage==='failed'?'Not available':'Setting up…';
    if(one.app.disabled)one.app.removeAttribute('aria-label');
    row.append(one.app,one.web,link('My Servers',SERVERS));
    copy.append(row,one.hint);
    art.append(face(el,server),marks(el,server));
    return root;
  }
  function nanoCard(plans){
    const plan=plans?.find(one=>one.key==='nano'),[,headline,words]=ADVERTS.nano,{root,copy,art}=slide('nano','Nano e-server',headline);
    copy.append(el('p',words,'discovery-summary'));
    if(plan){
      const cost=el('p',null,'home-cost');cost.append(el('strong',shop.tag(plan)),' a month');
      copy.append(cost,el('p',shop.sizes(plan).join(', '),'home-facts'));
    }
    const row=el('div',null,'home-actions'),buy=el('a','Get Nano','button home-primary');
    buy.href=SERVERS+'#buy';
    // Straight to the checkout with Nano in it: the shop opens there when an order was left (portal.mjs).
    buy.addEventListener('click',()=>{if(plan)order.keep({plan:plan.key,back:'home'});});
    row.append(buy,link('See every plan',SERVERS+'#buy'));
    row.lastChild.addEventListener('click',()=>order.keep({back:''}));
    copy.append(row);
    art.innerHTML='<div class="home-advert"><svg viewBox="0 0 320 150">'+ART.nano+'</svg></div>';
    return root;
  }
  /** The place of the card while the answer is on its way, so nothing else is shown first and then taken away. */
  function waiting(){
    const {root,copy}=slide('waiting','Your e-server','Just a moment…');
    copy.append(el('p','Finding your servers.','discovery-summary'));
    return root;
  }
  // The one opened last; those never opened come after, the newest first.
  const when=value=>Date.parse(value||'')||0;
  const later=(a,b)=>when(b.openedAt)-when(a.openedAt)||when(b.joinedAt||b.createdAt)-when(a.joinedAt||a.createdAt);
  async function load(mine){
    try{
      const {instances}=await client.portalRequest('/v2/accounts/instances',mine);
      if(mine.aborted)return;
      const servers=instances.filter(one=>one.role==='owner'||one.role==='member').sort(later);
      if(servers.length){
        put(serverCard(servers[0],mine));
        // A first start moves along every few seconds.
        if(servers[0].setup&&servers[0].setup.stage!=='failed')again=setTimeout(()=>load(mine),8000);
        return;
      }
      rack.rest();
      let plans=null;try{plans=(await client.plans(mine)).plans;}catch{/* The advert stands without its price. */}
      if(!mine.aborted)put(nanoCard(plans));
    }catch{if(!mine.aborted)put(null);}
  }
  seam.ready.then(()=>seam.subscribe(({account})=>{
    const id=account&&!account.passwordRequired?account.id:null;
    if(id===shown)return;
    active?.abort();clearTimeout(again);rack.clear();shown=id;
    if(!account)client.forget();
    if(!id||!client.matches(id)){put(null);return;}
    active=new AbortController();put(waiting());load(active.signal);
  }));
}
