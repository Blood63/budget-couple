// ESLint minimal : uniquement des règles qui attrapent de vrais bugs (variables non définies, globales
// accidentelles, code mort, doublons). On analyse app.bundle.js (concaténation lisible de tous les scripts,
// produite par scripts/build.js) : les scripts partageant la portée globale, chaque nom y est bien déclaré.
import globals from 'globals';
export default [
  {
    files: ['app.bundle.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      // Tesseract et qrcode : bibliothèques de vendor/ chargées à la demande
      globals: { ...globals.browser, module: 'readonly', require: 'readonly', Tesseract: 'readonly', qrcode: 'readonly' }
    },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      'no-undef': 'error',
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-dupe-args': 'error',
      'no-dupe-else-if': 'error',
      'no-duplicate-case': 'error',
      'no-func-assign': 'error',
      'no-const-assign': 'error',
      'no-unreachable': 'error',
      'no-self-assign': 'error',
      'no-unsafe-finally': 'error',
      'no-unused-vars': ['warn', { vars: 'local', args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }]
    }
  }
];
