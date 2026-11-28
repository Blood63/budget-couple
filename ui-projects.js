'use strict';
/* v18 phase 3 : affichage du reste à vivre net et des projets (branchement minimal depuis app.js). */
function ravLoad(m){return typeof livingLoad==='function'?livingLoad(D,m||curMonth()):{annual:0,annualP1:0,annualP2:0,loan:0,loanP1:0,loanP2:0,total:0,p1:0,p2:0}}
function summaryNet(k,m){const s=summary(k,m),L=ravLoad(m),extra=k==='p1'?L.p1:L.p2;
  s.ann=k==='p1'?L.annualP1:L.annualP2;s.loan=k==='p1'?L.loanP1:L.loanP2;
  s.rest=roundCents(s.rev-s.ch-s.ep-extra);return s}
function ravLines(s){const bits=[];
  if(s.ann)bits.push(`provision annuelle ${eur(s.ann)}`);
  if(s.loan)bits.push(`crédits ${eur(s.loan)}`);
  if(!bits.length)return'';
  return `<p class="rav-break mut">Dont ${bits.join(' · ')} (hors charges déjà saisies).</p>`}
function ravHeroDetail(c){if(!(c.ann||c.loan))return'';
  return `<p class="rav-break">Revenus ${eur(c.rev)} − charges ${eur(c.ch)}${c.ann?` − provision annuelle ${eur(c.ann)}`:''}${c.loan?` − crédits ${eur(c.loan)}`:''}${c.ep?` − épargne ${eur(c.ep)}`:''}
   = reste à vivre net.</p>`}
function coupleSummary(m){const a=summaryNet('p1',m),b=summaryNet('p2',m),L=ravLoad(m);
  const c={rev:a.rev+b.rev,ch:a.ch+b.ch,ep:a.ep+b.ep,mi:a.mi+b.mi,ann:L.annual,loan:L.loan};
  c.rest=roundCents(c.rev-c.ch-c.ep-L.total);c.pct=c.rev?c.ep/c.rev*100:0;return{a,b,c,L}}
