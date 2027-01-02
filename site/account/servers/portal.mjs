import {AccountClient} from 'https://launcher.easter.company/account-client.mjs';
import {createZonePicker} from './zones.mjs';
import {createCoupon} from './coupon.mjs';
import {rememberReturnTarget,forgetTarget} from 'https://launcher.easter.company/auth-return.mjs';
import {createRack,over} from './rack.mjs';
import {cardActions,deletionWords} from './card.mjs';
import {createShop} from './shop.mjs';

const instances='/v2/accounts/instances';
function el(tag,content,style){
  const node=document.createElement(tag);
  if(content!=null)node.textContent=content;
  if(style)node.className=style;
  return node;
}
function button(label,action,style){
  const node=el('button',label,style);
  node.type='button';
  node.addEventListener('click',action);
  return node;
}
function date(value){
  return new Date(value).toLocaleDateString(undefined,{dateStyle:'long'});
}
function price(plan){
  return new Intl.NumberFormat('en-GB',{style:'currency',currency:plan.currency,currencyDisplay:'narrowSymbol'}).format(plan.monthlyPence/100);
}

// AN ORDER BEING MADE, kept in this tab until it is paid, so signing in or up (Microsoft leaves the page), a reload
// or a closed payment page brings the person back to the checkout they left (Owen, 2026-12-31). It holds the plan,
// the server's name and the choices about extra usage: nothing about the account or the card.
// `back` is why the checkout opens by itself: 'signin', or 'stripe' while the payment page is open.
const ORDER='e-server-order';
const order={
  read(){try{const held=JSON.parse(sessionStorage.getItem(ORDER));return held&&Date.now()-held.at<864e5?held:null;}catch{return null;}},
  keep(change){try{sessionStorage.setItem(ORDER,JSON.stringify({...this.read(),...change,at:Date.now()}));}catch{/* Only the head start is lost. */}},
  drop(){try{sessionStorage.removeItem(ORDER);}catch{}},
};

// A SERVER'S OWN ADDRESS SENDS A BROWSER HERE with ?open=<its first part> (e-cloud hosting/door.html). Kept in this
// tab through signing in, and used once.
const OPEN='e-server-open';
const arriving={
  take(){try{const name=sessionStorage.getItem(OPEN);sessionStorage.removeItem(OPEN);return name;}catch{return null;}},
};
{
  const asked=new URL(location.href),name=asked.searchParams.get('open');
  if(name!==null){
    if(/^[a-z0-9][a-z0-9-]{0,62}$/.test(name))try{sessionStorage.setItem(OPEN,name);}catch{/* They choose it themselves. */}
    asked.searchParams.delete('open');history.replaceState(history.state,'',asked);
  }
}

// The launcher owns sign-in, session storage and expiry. Use the client it authenticates
// for this document only. No additional session store or token in page state.
class PortalClient extends AccountClient{
  #session;
  async me(token,signal){
    const account=await super.me(token,signal);
    this.#session={id:account.companyId,token};
    return account;
  }
  signed(created){
    const result=super.signed(created);
    this.#session={id:result.account.companyId,token:result.session.token};
    return result;
  }
  forget(){this.#session=null;}
  /** The plans are the same for everybody, signed in or not. */
  plans(signal){return this.call('/v2/accounts/instance-plans',{token:this.#session?.token,signal,method:'GET',timeout:30000});}
  /** What a discount code takes off. Anybody may ask; someone signed in also hears that they have used it. */
  coupon(code,signal){return this.call('/v2/accounts/instance-coupons/check',{token:this.#session?.token,signal,method:'POST',body:{code},timeout:30000});}
  matches(id){return this.#session?.id===id;}
  portalRequest(path,signal,body,method=body?'POST':'GET'){
    if(!this.#session)throw Error('Sign in again.');
    return this.call(path,{token:this.#session.token,signal,method,body,timeout:30000});
  }
}

export function createPortal(root){
  const client=new PortalClient({client:'website/1'});
  const find=selector=>root.querySelector(selector);
  const state=find('#account-state'),title=find('#account-title'),workspace=find('#workspace'),view=find('#view');
  const notice=find('#notice'),dialog=find('dialog');
  // `identity` is the account shown, or who else is looking: 'out' (signed out) or 'setup' (half signed up).
  let identity=null,active=null,busy=false,watching=0,signIn=()=>{},expired=false;
  const visitor=()=>identity==='out'||identity==='setup';
  const rack=createRack({el,button,setupBar,request:(...asked)=>client.portalRequest(...asked)});
  const shop=createShop({el,button,price});
  function reset(){
    active?.abort();
    dialog.close();
    dialog.querySelector('p').textContent='';
    dialog.onclose=null;
    workspace.hidden=true;
    title.hidden=state.hidden=false;
    notice.textContent='';
    view.replaceChildren();
    rack.clear();
    identity=null;
    busy=false;
  }
  let leave=async()=>{};
  function mount(seam,openSignIn=()=>{}){
    // On its way to a sign-in or payment page this page does nothing more: a late answer must not touch the order.
    let left=false;
    signIn=openSignIn;leave=()=>seam.signOut();
    async function connect(){
      await seam.ready;
      seam.subscribe(({account})=>{
        if(left)return;
        if(!account)client.forget();
        if(!account||account.passwordRequired){
          const who=account?'setup':'out';
          if(identity===who)return;
          reset();identity=who;workspace.hidden=false;
          render(expired?'Your session expired. Sign in again to carry on.':'');expired=false;
          return;
        }
        if(account.id===identity)return;
        const arrived=visitor();
        reset();
        if(!client.matches(account.id)){
          state.textContent='Reload this page to verify your session.';
          state.append(' ',button('Reload',()=>location.reload()));
          return;
        }
        identity=account.id;
        // Signed in, the page is the rack or the shop and nothing above it.
        workspace.hidden=false;
        forgetTarget();
        render(arrived&&location.hash==='#buy'&&(history.state?.plan||order.read()?.back)?'You’re signed in. Check your order, then continue to payment.':'');
      });
    }
    connect();
    window.addEventListener('hashchange',()=>{if(identity&&!busy)render();});
    window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
    window.addEventListener('pagehide',()=>{left=true;reset();});
  }

  async function render(message=''){
    active?.abort();
    active=new AbortController();
    rack.stale();
    const {signal}=active;
    if(location.hash==='#checkout-return')order.drop();
    // The payment page was closed on a new server's order: back to that checkout, not to the list.
    if(location.hash==='#checkout-cancelled'&&order.read()?.back==='stripe'){
      history.replaceState(null,'','#buy');
      message='Checkout was closed. Nothing was created or charged. Your order is still here.';
    }
    const buy=location.hash==='#buy';
    document.title=(buy?'Buy a server':'Servers')+' | Easter Company';
    // Signed in, or in the shop, the page is the rack or the store and nothing above it.
    title.hidden=state.hidden=buy||!visitor();
    for(const link of document.querySelectorAll('header :is([data-servers],[data-buy])')){
      if((link.hash==='#buy')===buy)link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    notice.textContent=message||({'#checkout-return':'Thank you. Your payment was made.',
      '#checkout-cancelled':'Checkout was closed. Nothing was created or charged.',
      '#card-saved':'Your card is saved and now pays for this e-server. If a payment was owed, it is being tried again.',
      '#card-unchanged':'Your card was not changed.'}[location.hash]||'');
    if(visitor()&&!buy){
      const shop=el('a','See the plans','door');shop.href='#buy';
      state.textContent=identity==='setup'?'Finish setting up your account to see your e-servers.':'Sign in to see your e-servers.';
      const actions=el('div',null,'actions');
      actions.append(button(identity==='setup'?'Finish setting up':'Sign in',()=>signIn(),'primary'),shop);
      view.replaceChildren(actions);
      return;
    }
    view.replaceChildren(el('p',buy?'Loading plans…':'Loading e-servers…'));
    try{
      const data=await (buy?client.plans(signal):client.portalRequest(instances,signal));
      if(signal.aborted)return;
      view.replaceChildren();
      if(buy)checkout(data,signal);
      else list(data.instances,signal);
    }catch(error){
      if(signal.aborted)return;
      view.replaceChildren(el('p',error.status===401?'Your session expired. Sign in again.':'We couldn’t load this view.'),button('Try again',()=>render()));
    }
  }

  /** The button on the rack: everything asked again, with the rack left standing meanwhile. */
  async function refresh(event){
    const {signal}=active,control=event.currentTarget;
    if(control.getAttribute('aria-busy')==='true')return;
    control.setAttribute('aria-busy','true');notice.textContent='';
    try{
      const data=await client.portalRequest(instances,signal);
      if(signal.aborted||busy)return;
      rack.stale();view.replaceChildren();list(data.instances,signal);
      view.querySelector('.refresh').focus({preventScroll:true});
    }catch(error){
      if(signal.aborted)return;
      control.removeAttribute('aria-busy');
      notice.textContent=error.status===401?'Your session expired. Sign in again.':'We couldn’t refresh your servers. Try again.';
    }
  }

  /** Read the list again without clearing the page, while something on it is still being set up. */
  async function watch(){
    const {signal}=active;
    let data;
    try{data=await client.portalRequest(instances,signal);}
    catch{if(!signal.aborted&&!busy)setTimeout(()=>{if(!signal.aborted)watch();},8000);return;}
    if(signal.aborted||busy)return;
    view.replaceChildren();
    list(data.instances,signal);
  }

  function list(all,signal){
    const servers=withBought(all).filter(server=>['owner','member','pending'].includes(server.role));
    if(servers.some(server=>server.setup&&server.setup.stage!=='failed')){
      clearTimeout(watching);watching=setTimeout(()=>{if(!signal.aborted&&!busy)watch();},4000);
    }
    view.append(rack.show(servers,signal,server=>controls(server,signal),refresh));
    const wanted=arriving.take();
    if(wanted)rack.arrive(wanted,words=>{if(!signal.aborted)notice.textContent=words;});
  }
  /** What this person can do to one server from here: the same buttons as in the apps (card.mjs). */
  function controls(server,signal){
    const answer=action=>()=>change(server,signal,action==='accept'?'Joining “'+server.displayName+'”…':'Declining…',async()=>{
      await client.portalRequest(address(server,'invitations'),signal,{inviteId:server.inviteId,action});
      return (action==='accept'?'Joined “':'Declined the invitation to “')+server.displayName+'”.';
    });
    return cardActions({button,server,off:over(server),does:{accept:answer('accept'),decline:answer('decline'),
      plan:()=>changePlan(server,signal),card:()=>paymentMethod(server,signal),undo:()=>undo(server,signal),
      delete:()=>confirmDelete(server,signal),leave:()=>confirmLeave(server,signal)}});
  }

  // A NEW SERVER'S FIRST START (Owen, 2026-12-29). Paying creates it, and the service says how far it is; this
  // page only watches. The browser remembers what was bought until the list names it.
  const BOUGHT='e-server-bought';
  function bought(){
    if(location.hash!=='#checkout-return')return null;
    try{const held=JSON.parse(sessionStorage.getItem(BOUGHT));return held&&Date.now()-held.at<18e5?held:null;}catch{return null;}
  }
  function withBought(rows){
    const held=bought();
    if(!held||rows.some(row=>row.id===held.id)){if(held)sessionStorage.removeItem(BOUGHT);return rows;}
    return [...rows,{id:held.id,displayName:held.name,role:'owner',setup:{stage:'payment',percent:4,step:1,steps:5,
      hint:'Payment approved. Waiting for the bank’s confirmation to reach us.'}}];
  }
  function setupBar(info,server){
    const {percent,step,steps,hint}=server.setup,line=el('div',null,'server-meter server-setup');
    line.append(el('span',step?'Step '+step+' of '+steps:'Not finished','server-meter-label'));
    if(percent!=null){
      const bar=el('progress');bar.max=100;bar.value=percent;bar.setAttribute('aria-label','Setting up '+server.displayName);
      line.append(el('span',Math.round(percent)+'%','server-meter-value'),bar);
    }
    info.append(line,el('p',hint,'server-billing'));
    if(percent!=null)info.append(el('p','You can leave. It carries on without you.','server-billing'));
  }

  function openStripe(address){
    const target=new URL(address);
    if(target.origin!=='https://checkout.stripe.com'||target.username||target.password)throw Error();
    location.assign(target.href);
  }

  // THE ONE PLACE PLANS AND CARDS ARE MANAGED ON ANDROID (Owen, 2026-12-29): the app sends its owners here.
  const address=(server,action)=>instances+'/'+encodeURIComponent(server.id)+'/'+action;
  // By status, because the shared client keeps neither the code nor the sentence of an answer it does not know.
  const REFUSALS={
    402:'Your payment did not go through, so your plan has not changed. Check your card and try again.',
    403:'Only this e-server’s owner can change its plan and payment.',
    409:'This e-server cannot be changed like that right now.',
    422:'That plan is not for sale right now. Nothing was changed.',
    429:'Too many tries. Wait a few minutes, then try again.',
    503:'That could not be done right now. Nothing was changed. Try again.',
  };
  /** One change to a server: nothing else can be pressed meanwhile, and a refusal says why. */
  async function change(server,signal,saying,work){
    if(busy||signal.aborted)return;
    busy=true;view.inert=true;notice.textContent=saying;
    let message;
    try{message=await work();}
    catch(error){
      message=REFUSALS[error.status]||'We couldn’t confirm that. Check the refreshed list before trying again.';
    }finally{view.inert=false;busy=false;}
    if(message!=null&&!signal.aborted)await render(message);
  }
  const paymentMethod=(server,signal)=>change(server,signal,'Opening the payment page…',async()=>{
    openStripe((await client.portalRequest(address(server,'payment-method'),signal,{})).url);
  });
  const undo=(server,signal)=>change(server,signal,'Keeping “'+server.displayName+'”…',async()=>{
    const {url}=await client.portalRequest(address(server,'undo'),signal,{});
    if(!url)return '“'+server.displayName+'” is staying. Nothing was charged.';
    openStripe(url);
  });

  async function changePlan(server,signal){
    if(busy||signal.aborted)return;
    view.replaceChildren(el('p','Loading plans…'));
    let data;
    try{data=await client.portalRequest('/v2/accounts/instance-plans',signal);}
    catch{if(!signal.aborted)render('We couldn’t load the plans. Nothing was changed.');return;}
    if(signal.aborted)return;
    const held=data.plans?.find(plan=>plan.key===server.plan?.key);
    if(!data.configured||!data.plans?.length){render('Plans are currently unavailable.');return;}
    if(data.planChangesPaused){
      const title=el('h1','Plan for '+server.displayName),later=server.pendingPlan,name=later&&data.plans.find(plan=>plan.key===later.key)?.name;
      title.tabIndex=-1;
      view.replaceChildren(title,shop.current(held,data.planChangesPaused,name&&'The change to '+name+' you already booked still happens on '+date(later.effectiveAt)+'.'),
        button('Back',()=>render()));
      title.focus();return;
    }
    const form=el('form'),timing=el('p'),submit=el('button','Change plan','primary');
    submit.type='submit';submit.disabled=true;
    const choices=planChoices(data.plans,'Change plan for '+server.displayName,server.plan?.key,plan=>{
      submit.disabled=plan.key===server.plan?.key;
      timing.textContent=submit.disabled?'This is your plan now.':held&&plan.monthlyPence<held.monthlyPence?
        price(plan)+' per month before tax and extra usage. It starts when the period you have paid for ends.':
        price(plan)+' per month before tax and extra usage. It starts now, and your card is charged now for the rest of this period.';
    });
    const summary=el('div',null,'summary'),actions=el('div',null,'actions');
    actions.append(button('Back',()=>render()),submit);summary.append(timing,actions);
    form.append(choices,summary);
    view.replaceChildren(form);
    form.onsubmit=event=>{
      event.preventDefault();
      const plan=data.plans.find(one=>one.key===new FormData(form).get('plan'));
      if(!plan||submit.disabled)return;
      change(server,signal,'Changing the plan…',async()=>{
        const answer=await client.portalRequest(address(server,'plan'),signal,{plan:plan.key},'PATCH');
        const later=answer.instance?.pendingPlan?.effectiveAt;
        return '“'+server.displayName+'” '+(later?'changes to '+plan.name+' on '+date(later)+'.':'is now on '+plan.name+'.');
      });
    };
    choices.querySelector('input').focus();
  }

  /** The plans as one choice. `chosen` is picked first, or the first plan when there is none. */
  function planChoices(plans,title,chosen,pick){
    const choices=el('fieldset');
    const legend=el('legend');legend.append(el('h1',title));choices.append(legend);
    for(const plan of plans){
      const option=el('label'),radio=el('input'),details=el('span');
      radio.type='radio';radio.name='plan';radio.value=plan.key;radio.required=true;
      radio.onchange=()=>pick(plan);
      if(chosen?plan.key===chosen:plan===plans[0]){radio.checked=true;pick(plan);}
      details.append(el('strong',plan.name),el('small',plan.description));
      if(plan.includedTokensBillions!=null)details.append(el('small',plan.includedTokensBillions+' billion tokens included'));
      option.append(radio,details,el('strong',price(plan)+'/mo'));
      choices.append(option);
    }
    return choices;
  }

  /** One question before something that cannot be taken back lightly. */
  function ask(title,words,stay,go,then){
    if(busy||active.signal.aborted)return;
    dialog.returnValue='stay';
    dialog.querySelector('h2').textContent=title;dialog.querySelector('p').textContent=words;
    dialog.querySelector('[value=stay]').textContent=stay;dialog.querySelector('[value=delete]').textContent=go;
    dialog.onclose=()=>{if(dialog.returnValue==='delete')then();};
    dialog.showModal();
  }
  function confirmDelete(server,signal){
    const now=!!server.deletion?.scheduledFor,one=instances+'/'+encodeURIComponent(server.id);
    ask('Delete “'+server.displayName+'”?',deletionWords(server),'Keep server',now?'Delete now':'Delete',()=>change(server,signal,'Deleting…',async()=>{
      const answer=now?await client.portalRequest(one+'/delete-now',signal,{}):await client.portalRequest(one,signal,undefined,'DELETE');
      const when=!now&&answer?.deletion?.scheduledFor;
      return when?'Deletion scheduled for “'+server.displayName+'” on '+date(when)+'.':'“'+server.displayName+'” was deleted.';
    }));
  }
  function confirmLeave(server,signal){
    ask('Leave “'+server.displayName+'”?','Your files on it are deleted for good. Your messages, and anything you added to Media, stay.','Stay','Leave',()=>change(server,signal,'Leaving…',async()=>{
      await client.portalRequest(instances+'/'+encodeURIComponent(server.id)+'/members/me',signal,undefined,'DELETE');
      return 'You left “'+server.displayName+'”.';
    }));
  }

  /** EXTRA USAGE, CHOSEN BEFORE PAYING. The service sends the words, the prices and the defaults
      (e-cloud api/purchase_usage.py) and saves the choice on the new server. */
  function usageOptions(options=[],outside){
    const root=el('details',null,'usage'),said=el('small'),head=el('summary','Advanced options ');
    head.append(said);root.append(head);
    root.hidden=!options.length&&!outside;
    let plan='';
    // Who may connect to it besides the apps (Owen, 2027-01-01). Left alone, it is the service's default.
    const who=el('select'),meaning=el('p');
    if(outside){
      const row=el('section'),label=el('label','Outside connections','zone-choice');
      for(const one of outside.choices){const option=new Option(one.name,one.key);option.disabled=!one.available;who.append(option);}
      who.value=outside.default;label.append(who);
      row.append(label,meaning);root.append(row);
      who.onchange=()=>draw();
    }
    const rows=options.map(option=>{
      const row=el('section'),toggle=el('label',null,'usage-head'),on=el('input'),limit=el('label','Most to spend each month, in dollars','usage-cap'),cap=el('input'),hint=el('small');
      on.type='checkbox';on.checked=option.enabled===true;
      cap.type='number';cap.min='0';cap.max='10000';cap.step='0.01';cap.inputMode='decimal';cap.value=((option.capCents||0)/100).toFixed(2);
      toggle.append(on,el('strong',option.name));limit.append(cap);
      row.append(toggle,el('p',option.description),limit,hint);root.append(row);
      on.onchange=cap.oninput=()=>draw();
      return {option,on,cap,hint};
    });
    function draw(chosen=plan){
      plan=chosen;
      let cents=0,any=false;const unlimited=[];
      const picked=outside?.choices.find(one=>one.key===who.value);
      meaning.textContent=picked?picked.description+' You can change it later.':'';
      for(const {option,on,cap,hint} of rows){
        const included=(option.includedIn||[]).includes(plan);
        on.disabled=included;cap.disabled=included||!on.checked;cap.required=!cap.disabled;
        hint.textContent=included?'Your plan always runs at full speed, so this is never charged.':'0 means no limit.';
        if(cap.disabled)continue;
        any=true;
        if(Number(cap.value)>0)cents+=Math.round(Number(cap.value)*100);else unlimited.push(option.name);
      }
      said.textContent=!any?'Extra usage is off':unlimited.length?'No spending limit on '+unlimited.join(' and ')
        :'Extra usage up to $'+(cents/100).toFixed(2)+' a month';
      if(picked&&picked.key!==outside.default)said.textContent+=' · '+picked.name;
    }
    /** What is in the boxes as typed, and putting it back. A cleared box stays cleared: it must not come back as 0, no limit. */
    const typed=()=>({...Object.fromEntries(rows.map(({option,on,cap})=>[option.key,[on.checked,cap.value]])),outside:who.value});
    function restore(held={}){
      for(const {option,on,cap} of rows)if(held?.[option.key]){on.checked=held[option.key][0]===true;cap.value=held[option.key][1];}
      if(outside?.choices.some(one=>one.available&&one.key===held?.outside))who.value=held.outside;
      draw();
    }
    draw();
    // A box that needs an answer must be on screen for the browser to point at it.
    root.addEventListener('invalid',()=>{root.open=true;},true);
    return {root,draw,typed,restore,choice:()=>({...(outside?{outsideAccess:who.value}:{}),...(rows.length?{spending:Object.fromEntries(rows.map(({option,on,cap})=>
      [option.key,{enabled:on.checked,capCents:cap.checkValidity()?Math.round(Number(cap.value)*100):0}]))}:{})})};
  }

  function checkout(data,signal){
    if(!data.configured||!data.plans?.length){
      view.append(el('p','Plans are currently unavailable.'),button('Try again',()=>render()));
      return;
    }
    const form=el('form',null,'counter'),till=el('div'),taken=el('aside'),fields=el('div',null,'fields');
    const heading=el('h2'),total=el('strong'),plan=el('input');
    plan.type='hidden';plan.name='plan';heading.tabIndex=-1;
    const SUBMIT={out:'Sign in to continue',setup:'Finish setting up your account'}[identity]||'Continue to payment';
    const submit=el('button',SUBMIT,'primary');
    submit.type='submit';
    const usage=usageOptions(data.usage,data.outside);
    function field(title,name,placeholder,maxLength){
      const label=el('label',title),input=el('input');
      input.name=name;input.required=true;input.placeholder=placeholder;input.maxLength=maxLength;
      input.autocomplete='off';
      label.append(input);fields.append(label);
      return input;
    }
    const called=field('Server name','displayName','My studio',80),kept=order.read();
    called.value=kept?.name||'';usage.restore(kept?.usage);
    const coupon=createCoupon({el,button,ask:code=>client.coupon(code,signal),changed:()=>{const one=data.plans.find(one=>one.key===plan.value);if(one)sum(one);keep();}});
    const keep=change=>order.keep({plan:plan.value,name:called.value,coupon:coupon.typed(),usage:{...usage.typed(),zone:zone.choice.value},...change});
    fields.append(el('p','Your e-server gets its own web address, made for you.'));
    // Needed, and already answered (Owen, 2026-12-31): this device's own timezone, or UTC when it has none.
    const zone=createZonePicker({el}),where=el('div');
    if(kept?.usage?.zone)zone.pick(kept.usage.zone);
    where.append(zone.label,zone.clock);
    fields.append(where,el('p','Your e-server sleeps and updates overnight in this timezone. You can change it later.'));
    const summary=el('div',null,'summary');
    summary.append(total,submit);
    const error=el('p');error.role='alert';
    if(visitor())fields.append(el('p',identity==='setup'?'One step is left on your account. Your order will be here when you’re done.':
      'You’ll sign in or create an account first. Your order will be here when you’re done.'));
    till.append(heading,plan,fields,usage.root,coupon.root,summary,el('p','Review taxes and confirm your subscription on Stripe. '+(data.usageNote||'Extra usage is billed separately.')),error);
    if(data.mode==='test')till.prepend(el('p','Test checkout · No live payment'));
    form.append(taken,till);
    form.addEventListener('input',()=>keep());
    const front=el('div',null,'shop');
    const aisle=el('div');aisle.append(shop.head(),shop.products(data.plans,(one,card)=>{
      history.pushState({plan:one.key},'');shop.carry(()=>show(one),card);
    }),shop.promises(data.usage));
    /** What it costs: with a code, now and afterwards. */
    function sum(one){
      const [now,until]=coupon.price(one.monthlyPence)||[],after=shop.tag(one)+' a month';
      total.replaceChildren(until?shop.tag({...one,monthlyPence:now})+' '+until:after,
        el('small',(until&&until!=='a month'?'then '+after+', ':'')+'before tax and extra usage'));
    }
    /** The products, or the checkout with one of them. The form is one form, so a changed mind keeps what was typed. */
    function show(one){
      const from=plan.value;
      plan.value=one?.key||'';error.textContent='';
      if(!one){
        front.replaceChildren(aisle);
        const card=[...aisle.querySelectorAll('.stand')].find(card=>card.dataset.plan===from);
        if(card){card.querySelector('.side:not([inert]) .take').focus({preventScroll:true});card.scrollIntoView({block:'center'});}
        return;
      }
      heading.textContent='Checkout: '+one.name;
      sum(one);
      usage.draw(one.key);
      taken.replaceChildren(shop.card(one),button('Choose another',()=>{if(!busy){order.keep({back:''});history.back();}},'put-back'));
      front.replaceChildren(form);
      scrollTo(0,0);heading.focus({preventScroll:true});
    }
    const held=()=>data.plans.find(one=>one.key===history.state?.plan);
    // The browser's own Back puts the card back too.
    window.addEventListener('popstate',()=>{if(location.hash==='#buy'&&!busy)shop.carry(()=>show(held()));},{signal});
    // Coming back from a sign-in or the payment page: the store goes under the checkout, so Back leads to it.
    if(kept?.back&&!held()&&data.plans.some(one=>one.key===kept.plan)){
      history.replaceState(null,'');history.pushState({plan:kept.plan},'');
    }
    if(!visitor())order.keep({back:''});
    view.append(front);show(held());
    if(kept?.coupon)coupon.restore(kept.coupon);
    form.onsubmit=async event=>{
      event.preventDefault();
      if(busy||signal.aborted)return;
      if(visitor()){
        keep({back:'signin'});
        rememberReturnTarget('?next='+encodeURIComponent(location.origin+'/account/servers/#buy'));
        signIn();
        return;
      }
      const wanted=Object.fromEntries(new FormData(form));
      busy=true;submit.disabled=true;submit.textContent='Opening checkout…';error.textContent='';
      const code=await coupon.settle();
      if(signal.aborted)return;
      if(code===null){busy=false;submit.disabled=false;submit.textContent=SUBMIT;return;}
      try{
        const result=await client.portalRequest(instances,signal,{...wanted,timezone:zone.choice.value,...(code?{coupon:code}:{}),...usage.choice(),source:'website'});
        if(signal.aborted)return;
        if(result.instance)sessionStorage.setItem(BOUGHT,JSON.stringify({id:result.instance.id,name:result.instance.displayName,at:Date.now()}));
        keep({back:'stripe'});
        openStripe(result.checkout.url);
      }catch(failure){
        if(signal.aborted)return;
        busy=false;
        if(failure.status===401){
          // The service ended the session, and this page still shows it: sign out here, and the checkout stays.
          keep({back:'signin'});expired=true;
          await leave().catch(()=>{});
          return;
        }
        error.textContent=failure.status===422||failure.status===409?failure.message:
          'Checkout could not be confirmed. Check Servers before trying again.';
        submit.disabled=false;submit.textContent=SUBMIT;
      }
    };
  }
  return {client,mount};
}
