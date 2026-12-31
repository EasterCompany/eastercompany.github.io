import {AccountClient} from 'https://launcher.easter.company/account-client.mjs';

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
  return new Intl.NumberFormat('en-GB',{style:'currency',currency:plan.currency}).format(plan.monthlyPence/100);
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
  matches(id){return this.#session?.id===id;}
  portalRequest(path,signal,body,method=body?'POST':'GET'){
    if(!this.#session)throw Error('Sign in again.');
    return this.call(path,{token:this.#session.token,signal,method,body,timeout:30000});
  }
}

export function createPortal(root){
  const client=new PortalClient({client:'website/1'});
  const find=selector=>root.querySelector(selector);
  const state=find('#account-state'),workspace=find('#workspace'),view=find('#view');
  const notice=find('#notice'),dialog=find('dialog');
  let identity=null,active=null,busy=false;
  function reset(){
    active?.abort();
    dialog.close();
    dialog.querySelector('p').textContent='';
    dialog.onclose=null;
    workspace.hidden=true;
    notice.textContent='';
    view.replaceChildren();
    identity=null;
    busy=false;
  }
  function mount(seam){
    async function connect(){
      await seam.ready;
      seam.subscribe(({account})=>{
        if(!account||account.passwordRequired){
          reset();
          if(!account)client.forget();
          state.textContent=account?'Finish setting up your account in the profile menu.':'Sign in to see your e-servers and buy a plan.';
          return;
        }
        if(account.id===identity)return;
        reset();
        if(!client.matches(account.id)){
          state.textContent='Reload this page to verify your session.';
          state.append(' ',button('Reload',()=>location.reload()));
          return;
        }
        identity=account.id;
        state.textContent=account.name;
        workspace.hidden=false;
        render();
      });
    }
    connect();
    window.addEventListener('hashchange',()=>{if(identity&&!busy)render();});
    window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
    window.addEventListener('pagehide',reset);
  }

  async function render(message=''){
    active?.abort();
    active=new AbortController();
    const {signal}=active;
    const buy=location.hash==='#buy';
    for(const link of workspace.querySelectorAll('nav a')){
      if(link.hash===(buy?'#buy':'#servers'))link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    notice.textContent=message||({'#checkout-return':'Thank you. Your payment was made.',
      '#checkout-cancelled':'Checkout was closed. Nothing was created or charged.'}[location.hash]||'');
    view.replaceChildren(el('p',buy?'Loading plans…':'Loading e-servers…'));
    try{
      const data=await client.portalRequest(buy?'/v2/accounts/instance-plans':instances,signal);
      if(signal.aborted)return;
      view.replaceChildren();
      if(buy)checkout(data,signal);
      else list(data.instances,signal);
    }catch(error){
      if(signal.aborted)return;
      view.replaceChildren(el('p',error.status===401?'Your session expired. Sign in again.':'We couldn’t load this view.'),button('Try again',()=>render()));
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
    const servers=withBought(all).filter(server=>['owner','member'].includes(server.role));
    if(servers.some(server=>server.setup&&server.setup.stage!=='failed'))setTimeout(()=>{if(!signal.aborted&&!busy)watch();},4000);
    const bar=el('div',null,'section-bar');
    bar.append(el('h2','Servers'),button('Refresh',()=>render()));
    view.append(bar);
    if(!servers.length)view.append(el('p','You don’t own or belong to any e-servers yet.'));
    for(const role of ['owner','member']){
      const rows=servers.filter(server=>server.role===role);
      if(!rows.length)continue;
      view.append(el('h3',role==='owner'?'Owned':'Joined'));
      for(const server of rows){
        const item=el('article'),info=el('div');
        info.append(el('h4',server.displayName));
        if(server.domain)info.append(el('p',server.domain));
        const billing=server.billing,scheduled=server.deletion?.scheduledFor;
        const facts=[server.plan?.name,server.state];
        if(server.pendingPlan?.effectiveAt)facts.push('Changes to '+(server.pendingPlan.name||server.pendingPlan.key)+' on '+date(server.pendingPlan.effectiveAt));
        if(billing?.status&&billing.status!==server.state)facts.push('Billing: '+billing.status);
        if(role==='member')facts.push('Owned by '+server.ownerName);
        if(scheduled)facts.push('Deletion scheduled for '+date(scheduled));
        else if(billing?.currentPeriodEnd)facts.push('Period ends '+date(billing.currentPeriodEnd));
        if(server.setup)setupBar(info,server);
        else info.append(el('p',facts.filter(Boolean).join(' · ')));
        item.append(info);
        if(role==='owner'&&!server.setup&&!server.development){
          const actions=el('div',null,'actions');
          if(scheduled)actions.append(button('Undo deletion',()=>undo(server,signal)));
          else actions.append(button('Change plan',()=>changePlan(server,signal)));
          // Off because its plan ended: there is no subscription left for a card to pay.
          if(!scheduled||billing?.status!=='none')actions.append(button('Payment method',()=>paymentMethod(server,signal)));
          if(server.pinConfigured===false&&!scheduled&&!billing?.cancelAtPeriodEnd)
            actions.append(button('Cancel and delete',()=>confirmDelete(server,signal),'danger'));
          for(const one of actions.children)one.setAttribute('aria-label',one.textContent+' for '+server.displayName);
          item.append(actions);
        }
        view.append(item);
      }
    }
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
    const {percent,step,steps,hint}=server.setup;
    if(percent!=null){
      const bar=el('progress');bar.max=100;bar.value=percent;bar.setAttribute('aria-label','Setting up '+server.displayName);
      info.append(el('p','Step '+step+' of '+steps+' · '+percent+'%'),bar);
    }
    info.append(el('p',hint));
    if(percent!=null)info.append(el('p','You can leave. It carries on without you.'));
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
    409:'This e-server has no paid plan that can be changed right now.',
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
    choices.append(el('legend',title));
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

  function confirmDelete(server,signal){
    if(busy||signal.aborted)return;
    dialog.returnValue='stay';
    const term=server.billing?.currentPeriodEnd;
    const timing=term?'Your subscription ends on '+date(term)+'. The server and its files are permanently deleted a day later.':
      'Without a subscription, the server and its files are deleted immediately. With a subscription, deletion takes place a day after the paid period ends.';
    dialog.querySelector('p').textContent='“'+server.displayName+'” has no PIN. '+timing;
    dialog.onclose=async()=>{
      if(dialog.returnValue!=='delete'||signal.aborted||busy)return;
      busy=true;
      view.inert=true;
      notice.textContent='Checking the PIN and cancelling…';
      try{
        const answer=await client.portalRequest(instances+'/'+encodeURIComponent(server.id)+'/cancel-unpinned',signal,{});
        if(!signal.aborted)await render(answer?'Cancellation scheduled. Check the deletion date below.':'Server deleted.');
      }catch(error){
        if(!signal.aborted)await render(error.status===409?'Server status changed. Check the refreshed list.':'We couldn’t confirm cancellation. Check the refreshed list.');
      }finally{
        view.inert=false;
        busy=false;
      }
    };
    dialog.showModal();
  }

  /** EXTRA USAGE, CHOSEN BEFORE PAYING. The service sends the words, the prices and the defaults
      (e-cloud api/purchase_usage.py) and saves the choice on the new server. */
  function usageOptions(options=[]){
    const root=el('details',null,'usage'),said=el('small'),head=el('summary','Advanced options ');
    head.append(said);root.append(head);root.hidden=!options.length;
    let plan='';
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
    }
    draw();
    // A box that needs an answer must be on screen for the browser to point at it.
    root.addEventListener('invalid',()=>{root.open=true;},true);
    return {root,draw,choice:()=>rows.length?{spending:Object.fromEntries(rows.map(({option,on,cap})=>
      [option.key,{enabled:on.checked,capCents:cap.checkValidity()?Math.round(Number(cap.value)*100):0}]))}:{}};
  }

  function checkout(data,signal){
    if(!data.configured||!data.plans?.length){
      view.append(el('p','Plans are currently unavailable.'),button('Try again',()=>render()));
      return;
    }
    const form=el('form'),fields=el('div',null,'fields');
    const total=el('strong');
    const submit=el('button','Continue to checkout','primary');
    submit.type='submit';
    const usage=usageOptions(data.usage);
    const choices=planChoices(data.plans,'Choose your e-server plan',null,
      plan=>{total.textContent=price(plan)+' per month before tax and extra usage';usage.draw(plan.key);});
    function field(title,name,placeholder,maxLength){
      const label=el('label',title),input=el('input');
      input.name=name;input.required=true;input.placeholder=placeholder;input.maxLength=maxLength;
      input.autocomplete='off';
      label.append(input);fields.append(label);
      return input;
    }
    field('Server name','displayName','My studio',80);
    fields.append(el('p','Your e-server gets its own web address, made for you.'));
    const summary=el('div',null,'summary');
    summary.append(total,submit);
    const error=el('p');error.role='alert';
    form.append(choices,fields,usage.root,summary,el('p','Review taxes and confirm your subscription on Stripe. '+(data.usageNote||'Extra usage is billed separately.')),error);
    if(data.mode==='test')form.prepend(el('p','Test checkout · No live payment'));
    view.append(form);
    form.onsubmit=async event=>{
      event.preventDefault();
      if(busy||signal.aborted)return;
      const order=Object.fromEntries(new FormData(form));
      busy=true;submit.disabled=true;submit.textContent='Opening checkout…';error.textContent='';
      try{
        const result=await client.portalRequest(instances,signal,{...order,...usage.choice(),source:'website'});
        if(signal.aborted)return;
        if(result.instance)sessionStorage.setItem(BOUGHT,JSON.stringify({id:result.instance.id,name:result.instance.displayName,at:Date.now()}));
        openStripe(result.checkout.url);
      }catch(failure){
        if(signal.aborted)return;
        busy=false;
        error.textContent=failure.status===422||failure.status===409?failure.message:
          'Checkout could not be confirmed. Check My Servers before trying again.';
        submit.disabled=false;submit.textContent='Continue to checkout';
      }
    };
  }
  return {client,mount};
}
