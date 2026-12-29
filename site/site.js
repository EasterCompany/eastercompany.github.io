document.getElementById('year').textContent=new Date().getFullYear();
const form=document.getElementById('beta-form'),review=document.getElementById('application-review'),summary=document.getElementById('application-summary');
form.addEventListener('submit',event=>{
 event.preventDefault();for(const input of form.querySelectorAll('input,textarea'))input.value=input.value.trim();if(!form.reportValidity())return;
 const data=new FormData(form),company=String(data.get('company')),email=String(data.get('email')),useCase=String(data.get('useCase'));
 summary.replaceChildren();for(const [label,value] of [['Company',company],['Work email',email],['Enquiry',useCase]]){const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;row.append(dt,dd);summary.append(row);}
 const body=`Company: ${company}\nWork email: ${email}\n\nWe would like to talk to Easter Company about the following.\n\nEnquiry:\n${useCase}`;
 document.getElementById('send-request').href='mailto:contact@easter.company?subject='+encodeURIComponent('Business enquiry — '+company)+'&body='+encodeURIComponent(body);
 form.hidden=true;review.hidden=false;review.focus();
});
document.getElementById('edit-application').addEventListener('click',()=>{review.hidden=true;form.hidden=false;document.getElementById('company-name').focus();});
// THE HERO SUBTRACTS THE HEADER'S REAL HEIGHT. It used to be a number written into CSS (84px,
// then 119px below 650px) and the header has since become two rows with a download button and
// an account control mounted from launcher.easter.company — a height nobody can keep in a
// constant. So it is measured here, once and after any change (a font swap, the mounted pill,
// a resize, a rotation), and published as --header-h for the hero's min-height.
const header = document.querySelector('.site-header');
if (header) {
  const publishHeaderHeight = () => document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
  publishHeaderHeight();
  if ('ResizeObserver' in window) new ResizeObserver(publishHeaderHeight).observe(header);
  else addEventListener('resize', publishHeaderHeight);
  addEventListener('load', publishHeaderHeight);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(publishHeaderHeight);
}

// THE CARD LINKS POINT AT THE HERO'S OWN DOWNLOAD CONTROL (Owen, 2026-11-08: "the links should
// link to the hero download button and open the drop down options" ... "for both cards"). A card
// is not a second installer control: it names the hero's button as its target, scrolls it into
// view and clicks it, so ONE menu decides what a platform link does and the cards cannot drift
// from it. Scroll is instant on purpose — the popover positions itself from the host's rect at
// the moment it opens, so a smooth scroll would place the menu where the button used to be.
for (const link of document.querySelectorAll('[data-open-download]')) {
  const hero = document.getElementById('hero')?.hidden
    ? document.getElementById('nav-download') : document.getElementById('hero-download');
  if (!hero) continue;                       // no hero control: the link's own href still works
  link.addEventListener('click', event => {
    event.preventDefault();
    hero.scrollIntoView({block: 'center'});
    requestAnimationFrame(() => {
      const control = hero.querySelector('button:not([hidden]), summary');
      if (control) control.click();
    });
  });
}

// The education role picker writes the first line of the visitor's email for them.
const roleButtons = [...document.querySelectorAll('#roles button')];
const educationMail = document.getElementById('mail');
for (const button of roleButtons) button.addEventListener('click', () => {
  const chosen = button.getAttribute('aria-pressed') !== 'true';
  for (const other of roleButtons) other.setAttribute('aria-pressed', String(chosen && other === button));
  const role = chosen ? button.textContent : '';
  educationMail.href = 'mailto:contact@easter.company?subject=' +
    encodeURIComponent('Education partnership' + (role ? ' – ' + role : '')) +
    '&body=' + encodeURIComponent('Hi Easter Company,\n\nI’d like to talk about education tooling.' +
      (role ? '\nAbout me: ' + role : '') + '\n');
});
