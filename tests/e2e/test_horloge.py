"""Synchro (B3, B4) : un appareil dont l'horloge retarde de 10 minutes ne perd plus ses modifications,
et deux réglages modifiés en même temps sur deux téléphones (prénom de chacun, plafonds) sont tous gardés.
Supabase simulé (fake_supabase), données fictives, aucun réseau externe."""
import subprocess,time,json,sys,os
sys.path.insert(0,os.path.dirname(__file__));from fake_supabase import Fake
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(__file__),'..','..');PORT=18780
srv=subprocess.Popen(['python3','-m','http.server',str(PORT)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1);errs=[];F=Fake()
CFG={"url":"https://exemple-fictif.supabase.co","key":"sb_publishable_FICTIF","space":"Exemple-espace-horloge-0000"}
V={"version":15,"names":{"p1":"Alice","p2":"Bruno"},"ratio":50,"catBudget":{"courses":300,"resto":100},
   "fixed":[{"id":"f1","label":"Loyer fictif","amount":900,"day":5,"split":50,"u":1000,"c":1}],"updated":1000}
F.row={'data':V,'updated_at':F.ts()}
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  def dev(name,who,skew=0):
    c=b.new_context(viewport={'width':390,'height':844},locale='fr-FR',timezone_id='Europe/Paris')
    # horloge décalée de l'appareil (ms) : seul Date.now() sert aux horodatages
    c.add_init_script(f"(()=>{{const n=Date.now.bind(Date);Date.now=()=>n()+({skew})}})();"
      f"if(!sessionStorage.s){{localStorage.setItem('budget-couple-cfg',{json.dumps(json.dumps(CFG))});"
      f"localStorage.setItem('budget-couple-me','{who}');sessionStorage.s=1}}")
    c.route('**/*',lambda r:F.handle(r,name) if 'supabase.co' in r.request.url else
            (r.continue_() if r.request.url.startswith(f'http://localhost:{PORT}/') else r.abort()))
    pg=c.new_page();pg.on('pageerror',lambda e:errs.append(name+': '+str(e)));pg.on('dialog',lambda d:d.accept())
    pg.on('console',lambda m:m.type=='error' and 'Failed to load resource' not in m.text and errs.append(name+' console: '+m.text))
    pg.goto(f'http://localhost:{PORT}/');pg.wait_for_function("document.querySelector('#syncState').textContent.includes('✓')")
    return pg
  A=dev('A','p1');B=dev('B','p2',skew=-10*60*1000)
  sync=lambda:(A.evaluate("pullRemote()"),B.evaluate("pullRemote()"),A.wait_for_timeout(1500),
               A.evaluate("pullRemote()"),B.evaluate("pullRemote()"),A.wait_for_timeout(1200))
  # 1) A modifie le loyer, B le voit puis le corrige : la correction de B (horloge en retard) doit gagner
  A.evaluate("D.fixed[0].amount=950;save()");A.wait_for_timeout(1200);B.evaluate("pullRemote()");B.wait_for_timeout(1200)
  assert B.evaluate("D.fixed[0].amount")==950
  B.evaluate("D.fixed[0].amount=1000;save()");B.wait_for_timeout(1200);sync()
  for pg in (A,B):assert pg.evaluate("D.fixed[0].amount")==1000,pg.evaluate("D.fixed[0]")
  assert F.row['data']['fixed'][0]['amount']==1000;print('horloge en retard : modification conservée OK')
  # 2) hors ligne en parallèle : chacun change SON prénom et un plafond différent
  F.offline={'A','B'}
  A.evaluate("D.names={...D.names,p1:'Alicia'};D.catBudget={...D.catBudget,courses:350};save()")
  B.evaluate("D.names={...D.names,p2:'Bruno-Paul'};const c={...D.catBudget};delete c.resto;c.loisirs=50;D.catBudget=c;save()")
  A.wait_for_timeout(600);F.offline=set();sync()
  for pg in (A,B):
    d=pg.evaluate("({n:D.names,c:D.catBudget})")
    assert d['n']=={'p1':'Alicia','p2':'Bruno-Paul'},d;assert d['c']=={'courses':350,'loisirs':50},d
  assert A.evaluate("canon(D)")==B.evaluate("canon(D)");assert F.row['data']['names']['p1']=='Alicia'
  assert F.row['data']['version']==16 and 'names.p1' in F.row['data']['suk']
  print('réglages par sous-clé OK')
  # 3) suppression par l'appareil en retard
  B.evaluate("D.fixed=[];save()");B.wait_for_timeout(1000);sync()
  assert A.evaluate("D.fixed.length")==0 and B.evaluate("D.fixed.length")==0;print('suppression en retard OK')
  b.close()
finally:srv.kill()
assert not errs,errs
print('HORLOGE OK')
