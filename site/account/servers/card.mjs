/** One server as a card, as the desktop app lists it (e-app desktop/shell.mjs rowNode, connections.css): the same
    facts in the same order, its actions, and the way in as the last row (Owen, 2026-12-31). */
const money=nano=>'$'+(nano/1e9).toFixed(2);
const size=bytes=>(bytes/1e9).toLocaleString(undefined,{maximumFractionDigits:2})+' GB';

export function card({el,setupBar,server,warn,off,actions,app,hint}){
  const root=el('li',null,'server'),info=el('div',null,'server-info'),badges=el('div',null,'server-badges');
  const owned=server.role==='owner',tier=el('span',server.badge||server.plan?.name||'Plan unavailable','tier');
  if(server.badge)tier.dataset.internal='true';
  badges.append(tier);
  if(!owned)badges.append(el('span',server.rank==='admin'?'Admin':'User'));
  info.append(el('h2',server.displayName),el('p',server.domain||'No address yet','quiet'),badges,
    el('p','Owner · '+(server.ownerName?server.ownerName+(owned?' (you)':''):owned?'You':'Unavailable'),'owner'));
  function meter(label,used,total,format){
    const line=el('div',null,'meter'),said=value=>Number.isFinite(value)?format(value):'—';
    line.append(el('span',label),el('span',said(used)+' / '+said(total)));
    if(Number.isFinite(used)&&total>0){
      const bar=el('progress');bar.max=total;bar.value=Math.min(used,total);bar.setAttribute('aria-label',label);line.append(bar);
    }
    info.append(line);
  }
  if(server.setup){const bar=el('div',null,'first-start');setupBar(bar,server);info.append(bar);}
  else{
    const usage=server.usage||{};
    meter('Weekly AI',usage.aiUsedNano,usage.aiTotalNano,money);
    meter('Storage',usage.storageUsed,usage.storageTotal,size);
  }
  if(warn){
    const line=el('p',warn,'quiet');
    if(server.payment||server.deletion?.scheduledFor)line.dataset.going='';
    info.append(line);
  }
  root.append(info);
  if(actions.length){const row=el('div',null,'server-actions');row.append(...actions);root.append(row);}
  app.className='connect';
  app.textContent=server.setup?(server.setup.stage==='failed'?'Not available':'Setting up…'):off?'Switched off':!server.origin?'Address unavailable':'Open in App';
  if(app.disabled)app.removeAttribute('aria-label');
  root.append(app,hint);
  return root;
}
