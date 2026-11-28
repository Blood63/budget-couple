"""CSP (S6) : aucune violation dans la console sur 14 écrans, le QR d'invitation et une synchro simulée.
Données fictives, réseau externe limité à l'origine locale et au faux Supabase."""
import subprocess,time,json,os,sys
sys.path.insert(0,os.path.dirname(__file__))
import pwpatch
from fake_supabase import Fake
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(__file__),'..','..');PORT=18781
srv=subprocess.Popen(['python3','-m','http.server',str(PORT)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1);URL=f'http://localhost:{PORT}/'
CFG={"url":"https://exemple-fictif.supabase.co","key":"sb_publishable_FICTIF","space":"Exemple-espace-csp-0000"}
D={"version":15,"names":{"p1":"Alice","p2":"Bruno"},"ratio":55,"updated":1000,
   "incomes":[{"id":"i1","person":"p1","type":"salaire","amount":2400,"recurring":True,"label":"Salaire fictif"}],
   "fixed":[{"id":"f1","label":"Loyer fictif","amount":950,"day":5,"split":55,"category":"logement","paidBy":"joint"}],
   "goals":[{"id":"g1","name":"Voyage fictif","owner":"common","target":6000,"saved":1800,"date":"2027-09"}]}
F=Fake();F.row={'data':D,'updated_at':F.ts()}
VIEWS=[('accueil',None),('budget','revenus'),('budget','fixes'),('budget','comptes'),('budget','diverses'),
       ('epargne',None),('objectifs',None),('placements',None),('patrimoine',None),('annuel',None),
       ('assurances',None),('bilans',None),('activite',None),('reglages',None)]
csp=[];errs=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  c=b.new_context(viewport={'width':390,'height':860},locale='fr-FR',timezone_id='Europe/Paris')
  def route(r):
    u=r.request.url
    if 'supabase.co' in u:return F.handle(r,'A')
    if u.startswith(URL):return r.continue_()
    return r.abort()
  c.route('**/*',route)
  c.add_init_script("if(!sessionStorage.s){localStorage.setItem('budget-couple-cfg',"+json.dumps(json.dumps(CFG))+
    ");localStorage.setItem('budget-couple-data',"+json.dumps(json.dumps(D))+
    ");localStorage.setItem('budget-couple-me','p1');sessionStorage.s=1}")
  pg=c.new_page()
  def on_cons(m):
    t=m.text or ''
    if m.type in ('error','warning') and ('Content Security Policy' in t or 'Refused to' in t):
      csp.append(t)
    elif m.type=='error' and 'Failed to load resource' not in t:
      errs.append(t)
  pg.on('console',on_cons);pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.clock.install(time='2026-11-28T10:00:00+01:00')
  pg.goto(URL);pg.wait_for_function('typeof RATES!=="undefined"');pg.wait_for_timeout(800)
  # la balise CSP est bien présente
  pol=pg.evaluate("document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]').content")
  assert "script-src 'self'" in pol and "unsafe-eval" not in pol.replace('wasm-unsafe-eval','')
  assert "connect-src 'self' https://*.supabase.co" in pol
  for v,seg in VIEWS:
    if seg:pg.evaluate(f"budgetSeg='{seg}'")
    pg.evaluate(f"go('{v}')");pg.wait_for_timeout(250)
  # QR d'invitation (charge vendor/qrcode.js)
  pg.evaluate("go('reglages')");pg.wait_for_timeout(300)
  pg.evaluate("showInvite('link')")
  pg.wait_for_selector('#invitePanel svg[aria-label^="QR"]',timeout=8000)
  # synchro (faux Supabase)
  pg.evaluate("pullRemote()");pg.wait_for_timeout(1200)
  c.close();b.close()
finally:srv.kill()
assert not csp,csp
# les erreurs hors CSP (404 de ressources optionnelles) ne font pas échouer, mais on les affiche
if errs:print('autres erreurs (hors CSP)',errs[:8])
print('CSP OK')
