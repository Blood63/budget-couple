"""Aide pour les scripts de capture : l'accueil et les bilans animent leurs compteurs pendant ~650 ms
(countUp). Une capture prise trop tôt montre des montants à ~95 % de leur valeur (constaté dans le rapport de nuit
du 28/11/2026, faussement attribué à « l'horloge du matin »). Deux garde-fous :
  1) ouvrir le contexte avec reduced_motion='reduce' (l'appli coupe alors l'animation) ;
  2) appeler settle(page) avant de capturer : attend que chaque .num[data-v] affiche exactement sa valeur finale."""
FINAL_JS = """(() => [...document.querySelectorAll('.num[data-v]')].every(e => {
  const to = +e.dataset.v; if (!to) return true;
  const shown = e.textContent.replace(/[^0-9,\\-]/g, '').replace(',', '.');
  return Math.abs(parseFloat(shown) - to) < 0.006;
}))()"""
def settle(page, timeout=3000):
  end = timeout / 50
  i = 0
  while i < end:
    if page.evaluate(FINAL_JS): return True
    page.wait_for_timeout(50); i += 1
  raise TimeoutError('compteurs encore en animation')
def new_context(browser, **kw):
  kw.setdefault('reduced_motion', 'reduce')
  kw.setdefault('locale', 'fr-FR')
  kw.setdefault('timezone_id', 'Europe/Paris')
  return browser.new_context(**kw)
