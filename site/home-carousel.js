/* Discovery is public editorial content. The account seam alone decides which hero is shown. */
(() => {
  const section=document.getElementById('member-hero');
  if(!section)return;
  const carousel=section.querySelector('.discovery-carousel');
  const slides=[...section.querySelectorAll('.discovery-slide')];
  const stage=section.querySelector('.discovery-stage');
  let own=null,moved=false;
  const status=section.querySelector('.discovery-status');
  const scenes=section.querySelectorAll('.discovery-backgrounds > [data-scene]');
  let current=0,start=null;
  function syncBackground(){
    const key=slides[current].dataset.background;
    for(const scene of scenes)scene.hidden=scene.dataset.scene!==key;
  }
  syncBackground();
  function show(index){
    const focusedInSlide=slides[current].contains(document.activeElement);
    current=(index+slides.length)%slides.length;
    slides.forEach((slide,i)=>{slide.hidden=i!==current;});
    syncBackground();
    if(focusedInSlide)slides[current].querySelector('a,button')?.focus({preventScroll:true});
    status.textContent=`${current+1} / ${slides.length} · ${slides[current].querySelector('h2').textContent}`;
  }
  // The person's own card, first in the row (home-server.mjs): it takes the place of the last one, and null takes it
  // away. Somebody who has already moved on stays where they are.
  section.addEventListener('home-card',({detail})=>{
    const at=slides[current],was=own;
    if(own){slides.splice(0,1);own.remove();}
    own=detail;
    if(own){slides.unshift(own);stage.prepend(own);}
    slides.forEach((slide,i)=>slide.setAttribute('aria-label',`${i+1} of ${slides.length}`));
    current=!moved||at===was?0:slides.indexOf(at);
    show(current);
  });
  const step=by=>{moved=true;show(current+by);};
  section.querySelector('[data-carousel-prev]').addEventListener('click',()=>step(-1));
  section.querySelector('[data-carousel-next]').addEventListener('click',()=>step(1));
  carousel.addEventListener('keydown',event=>{
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();step(event.key==='ArrowRight'?1:-1);
    }
  });
  stage.addEventListener('pointerdown',event=>{if(event.pointerType==='touch')start={x:event.clientX,y:event.clientY};});
  stage.addEventListener('pointercancel',()=>{start=null;});
  stage.addEventListener('pointerup',event=>{
    if(!start)return;
    const dx=event.clientX-start.x,dy=event.clientY-start.y;start=null;
    if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5)step(dx<0?1:-1);
  });
})();
