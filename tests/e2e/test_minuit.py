"""v18 phase 4 (B9) : à 31/12/2026 23:59:30, l'appli ouverte passe seule à janvier 2027 après 76 s.
Vérifie aussi <meta name="theme-color"> en clair / sombre. Données fictives, réseau externe bloqué."""
import subprocess,time,json,os,sys
from playwright.sync_api import sync_playwright
sys.path.insert(0,os.path.dirname(__file__))
from axeutil import add_axe
ROOT=os.path.join(os.path.dirname(__file__),'..','..');PORT=18783
srv=subprocess.Popen(['python3','-m','http.server',str(PORT)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
URL=f'http://localhost:{PORT}/'
SEED={"version":16,"names":{"p1":"Alice","p2":"Bruno"},"ratio":50,
 "incomes":[{"id":"i1","person":"p1","type":"salaire","amount":2000,"recurring":True,"label":"Salaire fictif"}],
 "fixed":[{"id":"f1","label":"Loyer fictif","amount":800,"day":5,"split":50,"category":"logement","paidBy":"joint"}],
 "months":[],"goals":[],"misc":[],"placements":[],"accounts":[],"updated":1000}
norm=lambda s:s.replace('\u202f',' ').replace('\xa0',' ')
errs=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  def dev(scheme,theme=None):
    c=b.new_context(viewport={'width':390,'height':844},locale='fr-FR',timezone_id='Europe/Paris',color_scheme=scheme)
    c.add_init_script("if(!sessionStorage.s){localStorage.setItem('budget-couple-data',"+json.dumps(json.dumps(SEED))+
      ");localStorage.setItem('budget-couple-me','p1');"+(f"localStorage.setItem('budget-couple-theme','{theme}');" if theme else '')+"sessionStorage.s=1}")
    c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(URL) else r.abort())
    pg=c.new_page();pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    return c,pg
  # ---------- 1) Bascule de minuit, appli laissée ouverte ----------
  c,pg=dev('dark')
  pg.clock.install(time='2026-12-31T23:59:30+01:00')
  pg.goto(URL);pg.wait_for_function('typeof RATES!=="undefined"');pg.wait_for_timeout(300)
  t0=norm(pg.locator('#view').inner_text())
  assert '31 décembre' in t0,t0[:200]
  pg.evaluate("budgetSeg='revenus'");pg.evaluate("go('budget')");pg.wait_for_timeout(200)
  assert pg.evaluate('revMonth')=='2026-12'
  assert 'décembre 2026' in norm(pg.locator('#view').inner_text())
  pg.clock.run_for(76000);pg.wait_for_timeout(300)
  assert pg.evaluate('todayIso()')=='2027-01-01'
  assert pg.evaluate('revMonth')=='2027-01',pg.evaluate('revMonth')
  t1=norm(pg.locator('#view').inner_text())
  assert 'janvier 2027' in t1 and 'décembre 2026' not in t1,t1[:300]
  assert pg.locator('#revMonth').input_value()=='2027-01'
  pg.evaluate("go('accueil')");pg.wait_for_timeout(200)
  assert '1 janvier' in norm(pg.locator('#view').inner_text())
  pg.screenshot(path='/tmp/minuit-apres.png')
  c.close()
  # ---------- 2) Retour sur l'appli après la veille (visibilitychange) ----------
  c,pg=dev('dark')
  pg.clock.install(time='2027-01-31T22:00:00+01:00')
  pg.goto(URL);pg.wait_for_function('typeof RATES!=="undefined"');pg.wait_for_timeout(300)
  pg.evaluate("budgetSeg='revenus'");pg.evaluate("go('budget')");pg.wait_for_timeout(200)
  pg.clock.pause_at('2027-02-01T08:00:00+01:00')  # minuteur non déclenché (veille)
  pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))");pg.wait_for_timeout(300)
  assert pg.evaluate('revMonth')=='2027-02',pg.evaluate('revMonth')
  assert 'février 2027' in norm(pg.locator('#view').inner_text())
  c.close()
  # ---------- 3) theme-color : clair, sombre, changement dans Réglages ----------
  for scheme,theme,exp in (('dark',None,'#0b0e14'),('light',None,'#f3f5fa'),('dark','light','#f3f5fa'),('light','dark','#0b0e14')):
    c,pg=dev(scheme,theme);pg.clock.install(time='2026-11-28T10:00:00+01:00')
    pg.goto(URL);pg.wait_for_function('typeof RATES!=="undefined"');pg.wait_for_timeout(200)
    got=pg.evaluate("document.querySelector('meta[name=theme-color]').content")
    assert got==exp,(scheme,theme,got)
    c.close()
  c,pg=dev('dark');pg.clock.install(time='2026-11-28T10:00:00+01:00')
  pg.goto(URL);pg.wait_for_function('typeof RATES!=="undefined"');pg.evaluate("go('reglages')");pg.wait_for_timeout(300)
  pg.locator('input[name=theme][value=light]').check(force=True);pg.wait_for_timeout(200)
  assert pg.evaluate("document.querySelector('meta[name=theme-color]').content")=='#f3f5fa'
  pg.locator('input[name=theme][value=dark]').check(force=True);pg.wait_for_timeout(200)
  assert pg.evaluate("document.querySelector('meta[name=theme-color]').content")=='#0b0e14'
  add_axe(pg)
  v=pg.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa']}).then(r=>r.violations.map(v=>v.id))")
  assert not v,v
  c.close();b.close()
 assert not errs,errs
 print('MINUIT OK')
finally:srv.kill()
