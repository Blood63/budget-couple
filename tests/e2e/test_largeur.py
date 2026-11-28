"""Mise en page étroite (B2) : à 320, 360 et 390 px, clair et sombre, la carte de chaque personne
(Budget › Revenus et Accueil) n'est jamais coupée ni ne déborde, même avec de gros montants.
Données fictives, réseau externe bloqué."""
import subprocess,time,json,os
from playwright.sync_api import sync_playwright
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
import pwpatch
ROOT=os.path.join(os.path.dirname(__file__),'..','..');PORT=18778
srv=subprocess.Popen(['python3','-m','http.server',str(PORT)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
URL=f'http://localhost:{PORT}/'
D={"version":15,"names":{"p1":"Alexandrine","p2":"Bartholomé"},"ratio":55,
 "incomes":[{"id":"i1","person":"p1","type":"salaire","amount":12345.67,"recurring":True,"label":"Salaire fictif"},
            {"id":"i2","person":"p2","type":"salaire","amount":23456.78,"recurring":True,"label":"Salaire fictif"}],
 "fixed":[{"id":"f1","label":"Loyer fictif","amount":3999.99,"day":5,"split":55,"category":"logement","paidBy":"joint"}],
 "months":[{"id":"s1","month":"2026-11","a":1234.56,"b":2345.67}],"updated":1000}
JS="""()=>{const out=[];const W=document.documentElement.clientWidth;
 if(document.documentElement.scrollWidth>W+1)out.push('page '+document.documentElement.scrollWidth+'>'+W);
 document.querySelectorAll('.pcard').forEach(c=>{const r=c.getBoundingClientRect();
  if(r.left<-1||r.right>W+1)out.push('carte hors écran '+Math.round(r.left)+'/'+Math.round(r.right));
  c.querySelectorAll('*').forEach(e=>{const q=e.getBoundingClientRect();
   if(q.width&&(q.right>r.right+1||q.left<r.left-1))out.push('déborde : '+e.textContent.trim().slice(0,30));
   if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=='visible')out.push('tronqué : '+e.textContent.trim().slice(0,30))})});
 return out}"""
errs=[];bad=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  for theme in ('dark','light'):
   for w in (320,360,390):
    c=b.new_context(viewport={'width':w,'height':800},locale='fr-FR',timezone_id='Europe/Paris',color_scheme=theme)
    c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(URL) else r.abort())
    c.add_init_script("if(!sessionStorage.s){localStorage.setItem('budget-couple-data',"+json.dumps(json.dumps(D))+
      ");localStorage.setItem('budget-couple-me','p1');sessionStorage.s=1}")
    pg=c.new_page();pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.clock.install(time='2026-11-28T10:00:00+01:00');pg.goto(URL);pg.wait_for_function('typeof RATES!=="undefined"')
    for view in ("budgetSeg='revenus';go('budget')","go('accueil')"):
      pg.evaluate(view);pg.wait_for_timeout(500)
      n=pg.locator('.pcard').count()
      r=pg.evaluate(JS)
      if r:bad.append((theme,w,view,r))
      if 'budget' in view and n!=2:bad.append((theme,w,'cartes',n))
      if 'budget' in view:
        cols=pg.evaluate("getComputedStyle(document.querySelector('.pcard').parentElement).gridTemplateColumns.split(' ').length")
        if (w<360 and cols!=1) or (w>=360 and cols!=2):bad.append((theme,w,'colonnes',cols))
    c.close()
  b.close()
finally:srv.kill()
assert not errs,errs
assert not bad,bad
print('LARGEUR OK')
