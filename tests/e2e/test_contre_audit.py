"""v18.1 (contre-audit du 28/11/2026) : non-régression des 6 points.
1) compteurs animés : valeurs finales exactes après animation (et immédiates sous prefers-reduced-motion) ;
2) bilan annuel : carte du haut = bloc « Revenus, charges réelles et crédits » = somme des deux personnes ;
3) simulateur appartement : choix du moment de l'achat (apport cible par défaut) ;
4) mobile 390/360/320 : aucun nombre ni mot coupé, aucun libellé rogné, aucun débordement horizontal ;
5) priorités : les dates « avec report » correspondent au mois courant + durée.
Données 100 % fictives, appels Supabase/extérieurs bloqués, aucun lien avec le vrai projet."""
import subprocess,time,json,os,sys,re
from playwright.sync_api import sync_playwright
sys.path.insert(0,os.path.dirname(__file__))
from axeutil import add_axe
from shotutil import settle,new_context
ROOT=os.path.join(os.path.dirname(__file__),'..','..')
OUT=os.environ.get('OUT','/workspace/captures/v18_1-tests');os.makedirs(OUT,exist_ok=True)
PORT=18791
srv=subprocess.Popen(['python3','-m','http.server',str(PORT)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
URL=f'http://localhost:{PORT}/'
AX="axe.run(document,{runOnly:['wcag2a','wcag2aa']}).then(r=>r.violations.map(v=>v.id+':'+v.nodes.length+' '+v.nodes[0].target.join(' ')))"
SEED={"version":16,"names":{"p1":"Alice","p2":"Bruno"},"ratio":55,"reminderDay":1,
 "incomes":[{"id":"i1","person":"p1","type":"salaire","amount":2400,"recurring":True,"label":"Salaire fictif"},
            {"id":"i2","person":"p2","type":"salaire","amount":2600,"recurring":True,"label":"Salaire fictif"}],
 "fixed":[{"id":"f1","label":"Loyer fictif","amount":950,"day":5,"split":55,"category":"logement","paidBy":"joint"}],
 "months":[{"id":"s1","month":"2026-01","a":333.33,"b":111.11},{"id":"s2","month":"2026-02","a":405.16,"b":358.5},{"id":"s3","month":"2026-03","a":531,"b":500},{"id":"s4","month":"2026-10","a":400,"b":400}],
 "goals":[{"id":"g-jap","name":"Voyage au Japon","owner":"common","target":6000,"saved":2440,"date":"2027-09","priority":1},
          {"id":"g-apt","name":"Apport appartement","owner":"common","target":30000,"saved":9000,"date":"2029-06","priority":2},
          {"id":"g-car","name":"Voiture","owner":"common","target":8000,"saved":2900,"date":"2028-04","priority":3}],
 "carSim":{"price":20000,"hold":48,"resale":8000,"opp":2,"down":4000,"rate":5.5,"loanIns":0.8,"loaUpfront":2000,"loaRent":280,"loaOption":7000,"loaBuy":1},
 "aptSim":{"price":250000,"kind":"ancien","extras":2000,"deposit":40000,"depositTarget":50000,"rate":3.5,"insurance":0.34,"years":25,"effort":800,"netIncome":5000,"existingLoan":272.02},
 "placements":[],"accounts":[],"updated":1000}
norm=lambda s:s.replace('\u202f',' ').replace('\xa0',' ')
num=lambda s:float(re.sub(r'[^0-9,\-]','',s).replace(',','.'))
errs=[];axe_bad=[]
noise=lambda s:('Failed to load resource' in s) or s.startswith('Failed to load')
MOIS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre']
# aucun texte « nombre » ne doit tenir sur deux lignes ; aucun élément ne doit être rogné ; pas de défilement horizontal
WRAP_JS="""(sel)=>{const bad=[];document.querySelectorAll(sel).forEach(e=>{
  const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;const tops=new Set();
  while((n=w.nextNode())){if(!n.textContent.trim())continue;const r=document.createRange();r.selectNodeContents(n);
    [...r.getClientRects()].filter(x=>x.width>0).forEach(x=>tops.add(Math.round(x.top/6)));}
  if(tops.size>1)bad.push('2 lignes : '+e.textContent.trim().slice(0,40));});return bad}"""
CLIP_JS="""(root)=>{const bad=[],vw=document.documentElement.clientWidth;
  document.querySelectorAll(root+' *').forEach(e=>{const cs=getComputedStyle(e);
    if(cs.display==='none'||cs.visibility==='hidden')return;
    const b=e.getBoundingClientRect();if(!b.width)return;
    if(b.left<-0.5||b.right>vw+0.5)bad.push('hors écran : '+e.tagName+' '+(e.textContent||'').trim().slice(0,30));
    if((cs.overflowX==='hidden'||cs.overflowX==='clip')&&e.scrollWidth>e.clientWidth+1&&!e.closest('.sr-only')&&cs.position!=='absolute')bad.push('rogné : '+e.tagName+' '+(e.textContent||'').trim().slice(0,30));
  });
  if(document.documentElement.scrollWidth>vw+1)bad.push('défilement horizontal de la page');return bad}"""
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  def dev(w=390,h=900,reduced=True,scheme='light',view=None):
    kw=dict(viewport={'width':w,'height':h},color_scheme=scheme)
    c=new_context(b,**kw) if reduced else b.new_context(locale='fr-FR',timezone_id='Europe/Paris',**kw)
    c.add_init_script("if(!sessionStorage.s){localStorage.setItem('budget-couple-data',"+json.dumps(json.dumps(SEED))+
      ");localStorage.setItem('budget-couple-me','p1');sessionStorage.setItem('budget-couple-more','1');sessionStorage.s=1}")
    c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(URL) else r.abort())
    pg=c.new_page();pg.clock.install(time='2026-11-28T10:00:00+01:00')
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('console',lambda m:m.type=='error' and not noise(m.text) and errs.append(m.text))
    pg.on('dialog',lambda d:d.accept())
    pg.goto(URL);pg.wait_for_function('typeof go==="function"');pg.wait_for_timeout(300)
    if view:pg.evaluate(view);pg.wait_for_timeout(250)
    return c,pg
  VALS="[...document.querySelectorAll('#view .num[data-v]')].map(e=>[e.textContent,+e.dataset.v])"
  # ---------- 1) compteurs : cause = animation countUp ----------
  c,pg=dev(reduced=False,view="go('budget')")
  pg.evaluate("go('accueil')");pg.wait_for_timeout(200)
  mid=pg.evaluate(VALS)
  assert mid and any(abs(num(t)-v)>0.5 for t,v in mid if v),('l\'animation devrait être en cours à 200 ms',mid[:4])
  settle(pg)
  fin=pg.evaluate(VALS)
  assert all(abs(num(t)-v)<0.006 for t,v in fin),fin
  print('1) animation en cours à 200 ms :',[t for t,v in mid[:2]],'→ final',[t for t,v in fin[:2]])
  c.close()
  c,pg=dev(reduced=True,view="go('budget')")
  pg.evaluate("go('accueil')");pg.wait_for_timeout(60)
  fin=pg.evaluate(VALS)
  assert fin and all(abs(num(t)-v)<0.006 for t,v in fin),('prefers-reduced-motion : valeurs finales immédiates',fin)
  print('1) prefers-reduced-motion : valeurs finales immédiates OK')
  # ---------- 2) bilan annuel : une seule source ----------
  pg.evaluate("go('annuel')");pg.wait_for_timeout(300)
  hero=pg.evaluate("[...document.querySelectorAll('#view .hero .num')].map(e=>e.textContent)")
  enr=pg.evaluate("[...document.querySelectorAll('#yearEnriched li')].map(e=>e.innerText.replace(/\\s+/g,' '))")
  tot=[x for x in enr if x.startswith('Épargne totale')][0]
  t_hero,p1,p2=[num(x) for x in hero[:3]]
  t_enr=num(tot.replace('Épargne totale',''))
  print('2) hero',t_hero,'=',p1,'+',p2,'; bloc enrichi',t_enr)
  assert abs(t_hero-t_enr)<0.001,(t_hero,t_enr)
  assert abs(round(p1+p2,2)-t_hero)<0.001,(p1,p2,t_hero)
  assert abs(t_hero-round(333.33+111.11+405.16+358.5+531+500+400+400,2))<0.001
  # même contrôle pendant l'animation puis après : l'égalité vaut dès que l'animation est terminée
  c.close()
  c,pg=dev(reduced=False,view="go('annuel')")
  settle(pg)
  hero=pg.evaluate("[...document.querySelectorAll('#view .hero .num')].map(e=>e.textContent)")
  enr=[x for x in pg.evaluate("[...document.querySelectorAll('#yearEnriched li')].map(e=>e.innerText.replace(/\\s+/g,' '))") if x.startswith('Épargne totale')][0]
  assert abs(num(hero[0])-num(enr.replace('Épargne totale','')))<0.001
  c.close()
  # ---------- 3) simulateur appartement ----------
  c,pg=dev(view="go('appart')")
  assert pg.locator('#fApt [name=buyAt]').input_value()=='target','apport cible par défaut'
  t=norm(pg.locator('#aptResult').inner_text())
  assert '220 750,00 €' in t and 'Apport retenu' in t,t
  pg.select_option('#fApt [name=buyAt]','now');pg.click('#fApt .btn');pg.wait_for_timeout(300)
  t=norm(pg.locator('#aptResult').inner_text());assert '230 750,00 €' in t and '1 220,57 €' in t and '29,9 %' in t,t
  pg.select_option('#fApt [name=buyAt]','target');pg.click('#fApt .btn');pg.wait_for_timeout(300)
  t=norm(pg.locator('#aptResult').inner_text());assert '220 750,00 €' in t and '1 167,68 €' in t and '28,8 %' in t and 'Pour comparaison' in t,t
  assert 'conseil' in t.lower(),'mention non-conseil'
  assert pg.evaluate("JSON.parse(localStorage.getItem('budget-couple-data')).aptSim.buyAt")=='target'
  c.close()
  # ---------- 4) mobile : 390 / 360 / 320, clair et sombre ----------
  for scheme in ('light','dark'):
   for w in (390,360,320):
    for view,root in (('voiture','#carResult'),('appart','#aptResult'),('objectifs','#goalPrio')):
      c,pg=dev(w=w,scheme=scheme,view=f"go('{view}')")
      if view=='voiture':assert pg.locator('#carResult').count()==1
      for sel in ('.nw','td.num',f'{root} .bal-l b',f'{root} .pct'):
        bad=pg.evaluate(WRAP_JS,sel);assert not bad,(scheme,w,view,sel,bad)
      bad=pg.evaluate(CLIP_JS,'#view');assert not bad,(scheme,w,view,bad[:5])
      if view=='appart':
        bad=pg.evaluate(CLIP_JS,'#fApt');assert not bad,(w,'formulaire',bad[:5])
      pg.locator(root).scroll_into_view_if_needed()
      if scheme=='light':pg.locator(root).screenshot(path=os.path.join(OUT,f'{view}-{w}.png'))
      add_axe(pg);v=pg.evaluate(AX)
      if v:axe_bad.append((scheme,w,view,v))
      c.close()
  # grand écran : tableau classique, rien de coupé
  c,pg=dev(w=1280,h=800,view="go('voiture')")
  assert pg.evaluate("getComputedStyle(document.querySelector('#carResult tbody tr')).display")=='table-row'
  assert not pg.evaluate(WRAP_JS,'td.num'),'1280 : montants sur une ligne'
  c.close()
  # ---------- 5) priorités ----------
  c,pg=dev(w=390,view="go('objectifs')")
  cm=pg.evaluate('curMonth()');y0,m0=map(int,cm.split('-'))
  rows=pg.evaluate("[...document.querySelectorAll('#goalPrio tbody tr')].map(r=>({n:r.querySelector('th').innerText,c:[...r.querySelectorAll('td')].map(d=>d.innerText.replace(/\\s+/g,' ').replace(/^.*?\\n/,''))}))")
  assert len(rows)==3,rows
  def parse(txt):
    m=re.search(r'(\d+) mois \((\w+) (\d{4})\)',txt)
    if not m:return None
    n,mo,y=int(m.group(1)),m.group(2),int(m.group(3))
    return n,MOIS.index(mo)+1,y
  for r in rows:
    for txt in r['c'][:2]:
      pr=parse(txt)
      if pr:
        n,mo,y=pr;tot=y0*12+m0-1+n;assert (y,mo)==(tot//12,tot%12+1),(r['n'],txt,'attendu',cm,'+',n)
  jap=rows[0];assert jap['n']=='Voyage au Japon'
  assert jap['c'][0]==jap['c'][1] and '2027' in jap['c'][0] and jap['c'][2]=='0',jap   # n° 1 : jamais accéléré
  assert '2028' in rows[1]['c'][1] and rows[1]['c'][2]==f"{parse(rows[1]['c'][0])[0]-parse(rows[1]['c'][1])[0]} mois",rows[1]   # 2028 = l'appartement, mois gagnés = écart
  print('5) priorités',[(r['n'],r['c']) for r in rows])
  c.close()
  b.close()
finally:
  srv.kill()
assert not errs,errs
assert not axe_bad,axe_bad
print('test_contre_audit OK')
