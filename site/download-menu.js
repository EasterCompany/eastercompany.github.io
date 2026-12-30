/* Corporate presentation for the shared e-server installer control. */
(()=>{
 'use strict';
 const icons=['windows','ubuntu','arch','linux'];
 const onAndroid=navigator.userAgentData?.platform==='Android'||/Android/i.test(navigator.userAgent);
 const androidTemplate=document.getElementById('android-download-options');
 const androidInstall=document.getElementById('android-install');
 document.querySelectorAll('[data-eserver-download]').forEach((host,index)=>{
  const details=host.querySelector('.eserver-download-picker');
  const trigger=details.querySelector('summary');
  const original=host.querySelector('.eserver-download-primary');
  const primary=document.createElement('button');primary.type='button';primary.className=original.className;primary.textContent=original.textContent;original.replaceWith(primary);
  const svg=(path,cls)=>{const node=document.createElementNS('http://www.w3.org/2000/svg','svg');node.setAttribute('viewBox','0 0 24 24');node.setAttribute('fill','none');node.setAttribute('stroke','currentColor');node.setAttribute('stroke-width','2');node.setAttribute('stroke-linecap','round');node.setAttribute('stroke-linejoin','round');node.setAttribute('aria-hidden','true');node.classList.add(cls);const shape=document.createElementNS('http://www.w3.org/2000/svg','path');shape.setAttribute('d',path);node.append(shape);return node;};
  const chevron=()=>svg('m6 9 6 6 6-6','download-chevron-icon');
  if(host.id==='nav-download'){primary.append(chevron());trigger.hidden=true;}
  if(host.id==='hero-download'){
   const label=document.createElement('span');label.className='hero-download-label';label.textContent=primary.textContent;
   const sub=document.createElement('small');sub.textContent='Choose your platform';label.append(sub);
   primary.replaceChildren(svg('M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5','hero-download-icon'),label);
   trigger.replaceChildren(chevron());
  }
  const menu=details.querySelector('.eserver-download-menu');
  menu.classList.add('ec-nav-menu');
  menu.id=`download-platforms-${index}`;
  const title=document.createElement('p');title.className='download-menu-title';title.textContent='Easter Company';
  const heading=document.createElement('h2');heading.textContent='Choose your platform';
  const columns=document.createElement('div');columns.className='download-columns';
  const desktop=document.createElement('section');desktop.className='download-desktop';desktop.id=`download-desktop-${index}`;desktop.setAttribute('aria-label','Desktop downloads');
  const desktopHeading=document.createElement('h3');desktopHeading.textContent='Desktop';desktop.append(desktopHeading);
  const hideMenu=()=>{if(typeof menu.hidePopover==='function'&&menu.matches(':popover-open'))menu.hidePopover();else details.open=false;};
  menu.querySelectorAll('a').forEach((link,i)=>{
   link.classList.add('platform-option');
   const icon=document.createElement('img');icon.className='platform-icon';icon.src=`/assets/os/${icons[i]}.png`;icon.alt='';
   const label=document.createElement('span');label.append(...link.childNodes);
   link.append(icon,label);
   link.addEventListener('click',()=>{
    hideMenu();
    const note=document.querySelector('.eserver-install:not(#android-install) .eserver-install-note');
    if(note)note.textContent='The desktop app updates automatically. To install a newer Electron runtime, download a new installer.';
   });
   desktop.append(link);
  });
  const android=androidTemplate.content.firstElementChild.cloneNode(true);
  android.querySelector('.platform-apk').addEventListener('click',event=>{
   if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   setTimeout(()=>{
    hideMenu();
    androidInstall.showModal?.();
   },0);
  });
  // One App Store entry: one listing can serve iPhone, iPad and Mac.
  const apple=document.createElement('section');apple.className='download-apple';apple.id=`download-apple-${index}`;apple.setAttribute('aria-label','Apple downloads');
  const appleHeading=document.createElement('h3');appleHeading.textContent='Apple';
  const appStore=document.createElement('div');appStore.className='platform-option platform-store';appStore.setAttribute('role','group');appStore.setAttribute('aria-disabled','true');
  const appStoreLabel=document.createElement('span'),appStoreName=document.createElement('strong'),appStoreNote=document.createElement('small');
  appStoreName.textContent='App Store';appStoreNote.textContent='Coming soon';appStoreLabel.append(appStoreName,appStoreNote);
  const appStoreIcon=svg('M12 3 5 15M12 3l7 12M3 15h18M6 19l1-1.5M18 19l-1-1.5','platform-icon');appStoreIcon.setAttribute('stroke-width','1.75');
  appStore.append(appStoreIcon,appStoreLabel);apple.append(appleHeading,appStore);
  columns.append(desktop,android,apple);
  menu.append(title,heading,columns);
  if(onAndroid){
   const reveal=document.createElement('button');reveal.type='button';reveal.className='download-reveal';
   reveal.setAttribute('aria-controls',`${desktop.id} ${apple.id}`);
   function setDesktopVisible(visible){
    desktop.hidden=!visible;apple.hidden=!visible;
    columns.classList.toggle('android-only',!visible);
    reveal.setAttribute('aria-expanded',String(visible));
    reveal.textContent=visible?'Hide other platforms':'Show other platforms';
   }
   setDesktopVisible(false);
   reveal.addEventListener('click',()=>{
    setDesktopVisible(desktop.hidden);
    if(menu.popover)position();
   });
   menu.append(reveal);
  }
  const credit=document.createElement('a');credit.className='download-icon-credit';credit.href='https://icons8.com/icons';credit.target='_blank';credit.rel='noopener';credit.textContent='Desktop icons by Icons8';menu.append(credit);
  if(!HTMLElement.prototype.showPopover){primary.addEventListener('click',()=>{details.open=!details.open;});return;}
  menu.popover='auto';
  menu.setAttribute('role','dialog');
  menu.setAttribute('aria-label','Choose your e-app platform');
  menu.tabIndex=-1;
  document.body.append(menu);
  trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls',menu.id);trigger.setAttribute('aria-expanded','false');
  let anchor=trigger;
  const position=window.EasterNavigation.connect(menu,[primary,trigger],host);
  function open(event){event.preventDefault();event.stopImmediatePropagation();anchor=event.currentTarget;menu.togglePopover({source:anchor});position();}
  trigger.addEventListener('click',open);
  primary.setAttribute('aria-haspopup','dialog');primary.setAttribute('aria-controls',menu.id);primary.setAttribute('aria-expanded','false');primary.addEventListener('click',open);
  menu.addEventListener('toggle',event=>{const open=event.newState==='open';trigger.setAttribute('aria-expanded',String(open&&anchor===trigger));if(primary)primary.setAttribute('aria-expanded',String(open&&anchor===primary));if(open){position();menu.focus({preventScroll:true});}});
 });
})();
