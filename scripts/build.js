'use strict';
/* Build minimaliste (outil de développement uniquement) : concatène les scripts de l'appli dans l'ordre
   de chargement et les minifie avec esbuild en un seul fichier app.bundle.min.js, chargé avec defer.
   - Les noms globaux (fonctions, constantes de premier niveau) sont conservés : les scripts partagent
     toujours la même portée globale, comme avec les balises <script> séparées.
   - vendor/ (pdf.js, tesseract.js, qrcode) reste chargé à la demande, hors du bundle.
   Usage : node scripts/build.js            → écrit app.bundle.js (lisible, ignoré par git) et app.bundle.min.js
           node scripts/build.js --check    → échoue si app.bundle.min.js n'est pas à jour (CI) */
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..');
// Ordre de chargement (celui des anciennes balises <script> de index.html)  ; le thème (clair/sombre) est un court script en ligne dans <head>, autorisé par son empreinte CSP.
const SOURCES = [
  'store.js', 'finance.js', 'accounts.js', 'insurance.js', 'interests.js', 'reports.js', 'quality.js',
  'statements.js', 'storage.js', 'debts.js', 'charts.js', 'insights.js', 'security.js', 'plan.js',
  'ui-plan.js', 'projects.js', 'ui-projects.js',
  // ex-app.js, découpé par responsabilité (même ordre, même code)
  'src/core.js', 'src/ui-budget.js', 'src/ui-goals.js', 'src/ui-placements.js', 'src/ui-settings.js', 'src/allocation.js',
  'src/sync.js', 'src/ui-home.js', 'src/ui-advice.js', 'src/nav.js', 'src/events.js', 'src/main.js',
  'pwa.js'
];
function concat() {
  return SOURCES.map(f => `/* ---- ${f} ---- */\n${fs.readFileSync(path.join(ROOT, f), 'utf8').trim()}\n;`).join('\n');
}
function build() {
  const src = concat();
  const out = esbuild.transformSync(src, {
    loader: 'js', minify: true, target: 'es2020', charset: 'utf8', legalComments: 'none', sourcefile: 'app.bundle.js'
  });
  const banner = `/* Budget Couple — bundle généré par scripts/build.js à partir de : ${SOURCES.join(', ')}. Ne pas modifier. */\n`;
  return { src, min: banner + out.code };
}
const { src, min } = build();
const target = path.join(ROOT, 'app.bundle.min.js');
/* Le script de thème en ligne de index.html doit correspondre exactement à l'empreinte sha256 de la CSP. */
function checkCspHash() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const crypto = require('crypto');
  for (const js of inline) {
    const h = crypto.createHash('sha256').update(js, 'utf8').digest('base64');
    if (!html.includes(`'sha256-${h}'`)) {
      console.error('Script en ligne sans empreinte CSP correspondante : sha256-' + h);
      process.exit(1);
    }
  }
}
checkCspHash();
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  if (cur !== min) {
    console.error('app.bundle.min.js n’est pas à jour : lancez « node scripts/build.js » et commitez le résultat.');
    process.exit(1);
  }
  console.log('Bundle à jour (' + SOURCES.length + ' fichiers, ' + Buffer.byteLength(min) + ' octets).');
} else {
  fs.writeFileSync(path.join(ROOT, 'app.bundle.js'), src);
  fs.writeFileSync(target, min);
  const raw = Buffer.byteLength(src), m = Buffer.byteLength(min);
  console.log(`app.bundle.min.js : ${SOURCES.length} fichiers, ${(raw / 1024).toFixed(0)} Ko → ${(m / 1024).toFixed(0)} Ko`);
}
module.exports = { SOURCES };
