'use strict';
const a=require('assert'),P=require('../projects.js'),Pl=require('../plan.js');
const r2=x=>Math.round(x*100)/100;

// --- 3.2 apport appartement (vérifié à la main) ---
{const p=P.aptSim({price:250000,kind:'ancien',notary:'',extras:2000,deposit:40000,depositTarget:50000,buyAt:'now',
  rate:3.5,insurance:0.34,years:25,netIncome:5000,existingLoan:272.02,effort:800,month:'2026-11'});
 a.equal(p.notary,18750);           // 250000 × 7,5 %
 a.equal(p.total,270750);           // 250000 + 18750 + 2000
 a.equal(p.borrowed,230750);        // 270750 − 40000
 a.equal(p.payment,Pl.loanPayment(230750,3.5,300));
 a.equal(p.insMonthly,r2(230750*0.34/100/12));
 a.equal(p.monthly,r2(p.payment+p.insMonthly));
 a.equal(p.creditCost,r2(p.payment*300+p.insMonthly*300-230750));
 a.equal(p.debtRatio,r2((272.02+p.monthly)/5000*100));
 a.equal(p.conform,p.debtRatio<=35);
 a.equal(p.gap,10000);              // cible 50 000 − déjà 40 000
 a.equal(p.monthsToDeposit,13);     // 10000 / 800 → 13 mois
 a.equal(p.reachMonth,'2027-12');
 const n=P.aptSim({price:250000,kind:'neuf',notary:'',extras:0,deposit:0,rate:3.5,insurance:0,years:20,netIncome:0,existingLoan:0,effort:0,month:'2026-11'});
 a.equal(n.notary,6250);            // 2,5 %
 a.equal(n.maxLoan,0);a.equal(n.monthsToDeposit,0);
 console.log('3.2 apport OK',p.monthly,p.debtRatio,p.conform?'conforme':'dépassement')}

// --- 3.3 yen ---
{a.equal(P.toYen(1000,165),165000);a.equal(P.toEur(16500,165),100);a.equal(P.toEur(331,165),2.01);
 const tx=P.tripAmount({amount:16500,currency:'JPY',rate:165});a.equal(tx.eur,100);a.equal(tx.jpy,16500);
 const ty=P.tripAmount({amount:200,currency:'EUR'},165);a.equal(ty.jpy,33000);a.equal(ty.eur,200);
 const D=P.tripDash({rate:165,budgetEur:4000,env:{vols:1200,hebergement:1000}},[
   {amount:1200,currency:'EUR',cat:'vols',preDepart:true},
   {amount:16500,currency:'JPY',cat:'repas',rate:165,preDepart:false}],1800);
 a.equal(D.budgetJpy,660000);a.equal(D.spent.eur,1300);a.equal(D.spent.pre,1200);a.equal(D.spent.on,100);
 a.equal(D.leftEur,2700);a.equal(D.need,2200);a.equal(D.spent.by.vols.eur,1200);
 console.log('3.3 voyage ¥ OK')}

// --- 3.4 priorités, cascade, déjà atteint, sans date ---
{const G=[{id:'a',name:'Japon',target:1200},{id:'b',name:'Voiture',target:1200},{id:'c',name:'Apport',target:1200}];
 const R=P.projectGoals(G,{a:0,b:0,c:0},{a:400,b:200,c:100},'2026-11');
 a.deepEqual(R.independent.map(x=>x.months),[3,6,12]);
 a.deepEqual(R.cascade.map(x=>x.months),[3,4,6]);
 a.deepEqual(R.cascade.map(x=>x.gained),[0,2,6]);
 a.equal(R.cascade[0].reach,'2027-02');a.equal(R.cascade[2].reach,'2027-05');
 const done=P.projectGoals(G,{a:1200,b:0,c:0},{a:400,b:200,c:100},'2026-11');
 a.equal(done.independent[0].months,0);a.ok(done.independent[0].done);
 a.equal(done.cascade[0].months,0);
 a.equal(done.cascade[1].months,2); // 1200 / (200+400)
 a.equal(done.cascade[2].months,4);
 const nodate=P.projectGoals([{id:'x',name:'Sans date',target:500}],{x:100},{x:200},'2026-11');
 a.equal(nodate.independent[0].months,2);a.equal(nodate.cascade[0].months,2);
 // Un objectif moins prioritaire mais plus rapide est atteint avant le n° 1 : sa date reste la sienne
 // (et non « 0 mois »), puis son effort passe au n° 1. a : 6000 à 100/mois ; b : 600 à 300/mois.
 const fast=P.projectGoals([{id:'a',name:'Apport',target:6000},{id:'b',name:'Voiture',target:600}],{a:0,b:0},{a:100,b:300},'2026-11');
 a.deepEqual(fast.independent.map(x=>x.months),[60,2]);
 a.deepEqual(fast.cascade.map(x=>x.months),[17,2]); // mois 1-2 : 100 €/mois (200 €) ; dès le mois 3 : 5 800 € à 400 €/mois → 14,5 → 15 mois ; total 2 + 15 = 17
 a.deepEqual(fast.cascade.map(x=>x.gained),[43,0]);
 const L=P.setPriority(G,'c','up');a.deepEqual(L.map(g=>g.id),['a','c','b']);
 a.deepEqual(P.setPriority(L,'a','up').map(g=>g.id),['a','c','b']);
 console.log('3.4 priorités OK',done.cascade.map(x=>x.months))}

// --- 3.5 bilan N vs N-1 ---
{const d={ratio:60,incomes:[{person:'p1',type:'salaire',amount:2000,recurring:true},{person:'p2',type:'salaire',amount:1500,recurring:true},
    {person:'p1',type:'autre',amount:200,recurring:false,month:'2026-03'},{person:'p1',type:'autre',amount:50,recurring:false,month:'2025-08'}],
  months:[{month:'2026-01',a:100,b:50},{month:'2026-02',a:100,b:50},{month:'2025-11',a:80,b:40}],
  misc:[{date:'2026-01-10',amount:40,for:'common'},{date:'2025-06-10',amount:20,for:'common'}],
  fixed:[{amount:800,category:'logement'}],
  annuals:[{amount:900,paidYear:2026,month:10},{amount:480,paidYear:2025,month:3}],
  loans:[{label:'Prêt',owner:'common',principal:12000,rate:4.2,months:48,start:'2025-01',insurance:10}],
  interests:[]};
 const A=P.yearEnrich(d,2026,'2026-11-28'); // 11 mois
 a.equal(A.months,11);
 a.equal(A.incomes.p1,r2(2000*11+200));a.equal(A.incomes.p2,r2(1500*11));a.equal(A.incomes.total,r2(2000*11+1500*11+200));
 a.equal(A.annualPaid,900);a.equal(A.savings.total,300); // 150*2
 a.ok(A.loanInt.interest>0);a.equal(A.savingRate,r2(300/A.incomes.total*100));
 const B=P.yearEnrich(d,2025,'2026-11-28'); // 12 mois
 a.equal(B.months,12);a.equal(B.incomes.p1,r2(2000*12+50));a.equal(B.annualPaid,480);a.equal(B.savings.total,120);
 const Dlt=P.yearDelta(A,B);
 a.equal(Dlt.empty,false);a.equal(Dlt.annualPaid.eur,420);a.ok(Dlt.incomes.pct!=null);
 const empty=P.yearDelta(A,P.yearEnrich({ratio:50,incomes:[],months:[],misc:[],fixed:[],annuals:[],loans:[],interests:[]},2025,'2026-11-28'));
 a.equal(empty.empty,true);a.equal(empty.incomes.pct,null);
 const none=P.yearDelta(A,null);a.equal(none.empty,true);a.ok(none.savingRate.pct===null);
 console.log('3.5 bilan OK',A.loanInt,A.savingRate,Dlt.incomes)}

// --- 3.6 voiture ---
{const C=P.carCompare({price:20000,hold:48,resale:8000,opp:2,down:4000,rate:5.5,loanIns:0.8,loaUpfront:2000,loaRent:280,loaOption:7000,loaBuy:true});
 a.equal(C.opts.length,3);
 a.equal(C.opts[0].upfront,20000);a.equal(C.opts[0].detail.opportunity,r2(20000*0.02*4)); // 1600
 a.equal(C.opts[0].net,r2(20000+1600-8000)); // 13600
 const borrowed=16000,pay=Pl.loanPayment(16000,5.5,48),ins=r2(16000*0.8/100/12),m=r2(pay+ins);
 a.equal(C.opts[1].monthly,m);a.equal(C.opts[1].rav,m);
 a.equal(C.opts[1].detail.interest,r2(pay*48-16000));
 a.equal(C.opts[1].net,r2(4000+m*48-8000));
 a.equal(C.opts[2].net,r2(2000+280*48+7000-8000)); // 14440
 const R=P.carCompare({price:20000,hold:36,resale:9000,opp:0,down:0,rate:0,loanIns:0,loaUpfront:0,loaRent:300,loaOption:0,loaBuy:false});
 a.equal(R.opts[2].label,'LOA (restitution)');a.equal(R.opts[2].net,r2(300*36));a.equal(R.opts[2].resale,0);
 console.log('3.6 voiture OK',C.opts.map(o=>o.key+':'+o.net), 'best',C.best)}
// --- v18.1 point 3 : moment de l'achat (apport cible par défaut) ---
{const base={price:250000,kind:'ancien',notary:'',extras:2000,deposit:40000,depositTarget:50000,rate:3.5,insurance:0.34,years:25,netIncome:5000,existingLoan:272.02,effort:800,month:'2026-11'};
 const now=P.aptSim({...base,buyAt:'now'}),tg=P.aptSim(base),tg2=P.aptSim({...base,buyAt:'target'});
 a.equal(tg.buyAt,'target');a.equal(tg.depositUsed,50000);a.equal(tg.borrowed,220750);   // 270 750 − 50 000
 a.deepStrictEqual(tg,tg2);                                                            // défaut = cible
 a.equal(now.buyAt,'now');a.equal(now.depositUsed,40000);a.equal(now.borrowed,230750);
 a.equal(tg.payment,Pl.loanPayment(220750,3.5,300));a.equal(tg.insMonthly,r2(220750*0.34/100/12));
 a.equal(tg.monthly,r2(tg.payment+tg.insMonthly));
 a.equal(tg.debtRatio,r2((272.02+tg.monthly)/5000*100));a.ok(tg.debtRatio<now.debtRatio);a.ok(tg.monthly<now.monthly);
 a.equal(tg.monthsToDeposit,13);a.equal(now.monthsToDeposit,13);                       // l'échéance annoncée ne change pas
 // cible inférieure à l'apport actuel : on garde l'apport actuel (jamais d'apport fictif plus bas)
 const low=P.aptSim({...base,depositTarget:30000});a.equal(low.depositUsed,40000);a.equal(low.borrowed,230750);
 // pas de cible saisie : apport actuel
 const nt=P.aptSim({...base,depositTarget:''});a.equal(nt.depositUsed,40000);a.equal(nt.borrowed,230750);
 // valeur inconnue → cible (jamais d'exception)
 a.equal(P.aptSim({...base,buyAt:'zzz'}).borrowed,220750);
 console.log('v18.1 apport : emprunt cible',tg.borrowed,'maintenant',now.borrowed)}

// --- v18.1 point 5 : priorités, « avec report » (le n° 1 n'est jamais accéléré, dates = mois courant + durée) ---
{const goals=[{id:'g1',name:'Voyage au Japon',target:6000,priority:1},{id:'g2',name:'Apport appartement',target:30000,priority:2},{id:'g3',name:'Voiture',target:8000,priority:3}];
 const saved={g1:2440,g2:9000,g3:2900},effort={g1:356.46,g2:664.63,g3:318.24};
 const R=P.projectGoals(goals,saved,effort,'2026-11');
 const [j,ap,vo]=R.cascade;
 a.equal(j.months,10);a.equal(j.reach,'2027-09');a.equal(j.independent,10);a.equal(j.gained,0);   // Japon : septembre 2027, 0 mois gagné
 a.equal(R.independent[0].reach,'2027-09');
 a.equal(ap.independent,32);a.equal(ap.months,23);a.equal(ap.reach,'2028-10');a.equal(ap.gained,9); // 2028 = l'appartement, pas le Japon
 a.equal(vo.reach,'2028-04');a.equal(vo.gained,0);
 R.cascade.forEach((x,i)=>{a.equal(x.id,R.independent[i].id);                    // lignes alignées sur l'ordre des priorités
   if(x.months!=null){const t=2026*12+10+x.months;a.equal(x.reach,Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0'))}
   a.ok(x.gained==null||x.gained>=0);if(x.months!=null&&x.independent!=null)a.equal(x.gained,Math.max(0,x.independent-x.months))});
 console.log('v18.1 priorités OK')}

// --- v18.1 point 2 : une seule source pour l'épargne annuelle (carte du haut = bloc enrichi = somme des deux) ---
{const d={version:16,names:{p1:'A',p2:'B'},ratio:55,misc:[],fixed:[],placements:[],interests:[],movements:[],loans:[],annuals:[],incomes:[],
  months:[{month:'2026-01',a:333.33,b:111.11},{month:'2026-02',a:405.16,b:358.5},{month:'2026-03',a:531,b:500}]};
 const B=Pl.yearReport(d,'2026','2026-11-28'),E=P.yearEnrich(d,'2026','2026-11-28');
 a.equal(B.savings.total,r2(B.savings.p1+B.savings.p2));
 a.equal(E.savings.total,B.savings.total);a.equal(E.savings.p1,B.savings.p1);a.equal(E.savings.p2,B.savings.p2);
 a.equal(B.savings.p1,r2(333.33+405.16+531));a.equal(B.savings.p2,r2(111.11+358.5+500));
 console.log('v18.1 épargne annuelle OK',B.savings)}
console.log('test_projects OK');
