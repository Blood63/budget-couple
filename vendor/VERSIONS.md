# Bibliothèques embarquées (vendor/)

Chargées uniquement à la demande (aucun appel à un CDN, compatibles avec la CSP `script-src 'self'`).
Mettre à jour : remplacer le fichier, mettre à jour ce tableau (version + SHA-256), lancer toutes les suites de tests.

| Bibliothèque | Version | Fichiers | Licence | Source | Utilisation |
|---|---|---|---|---|---|
| pdf.js (Mozilla) | 6.4.299 (chaîne `version` du fichier) | `pdfjs/pdf.min.mjs`, `pdfjs/pdf.worker.min.mjs` | Apache-2.0 (`pdfjs/LICENSE`) | https://github.com/mozilla/pdf.js/releases | lecture des relevés et contrats PDF, avec `isEvalSupported: false` |
| tesseract.js + tesseract.js-core | 7.0.0 (seule version présente dans `tesseract.min.js`) | `tesseract/*.js`, `tesseract/*.wasm.js` | Apache-2.0 (`tesseract/LICENSE.md`) | https://github.com/naptha/tesseract.js | OCR local des documents scannés |
| Données OCR français | tessdata (fra) | `tesseract/lang/fra.traineddata.gz` | Apache-2.0 | https://github.com/tesseract-ocr/tessdata | langue de l’OCR |
| QR Code Generator (Kazuhiko Arase) | non versionnée dans le fichier | `qrcode.js` | MIT (en-tête du fichier) | https://github.com/kazuhikoarase/qrcode-generator | QR code de la feuille d’invitation |

## Empreintes SHA-256

```
57456c8e0c81e46be31174b499ef77f2b9f5ee46d04412ba627320a36755d4c2  pdfjs/pdf.min.mjs
9536359f1b8367850d485731ca1d5e45c159a7b7a0912325e539937aa21ceb18  pdfjs/pdf.worker.min.mjs
eef5f8b2f8e20e150680b20adaec4a60babafee3adbe8a94583c81fee46e8680  tesseract/tesseract-core-lstm.wasm.js
861a536cf9ef8e63cb644d57bab39c388f37f7d6b6f60024b741c5f6b39a59b3  tesseract/tesseract-core-relaxedsimd-lstm.wasm.js
c58b46a4c796c0b8afccf77591d5b875b6896b45d402bbce8caa6f5362447b38  tesseract/tesseract-core-simd-lstm.wasm.js
000c27d9cd0def655f77b36c72a389c0ab13793aa31cb4d7aab56d09c0afbc7e  tesseract/tesseract.min.js
576b7df7e3393e137e51849357c9adb53fe7ac1bb69bfa06cf3d61520f182c6d  tesseract/worker.min.js
d611139672b3752c7097e671e4a1d9209dfd37f2aeb081ef6487fba3351e9255  tesseract/lang/fra.traineddata.gz
18ae399f81182bc9de916e9c77b195df20cc58d6f2d55a62b085a299f1bf1780  qrcode.js
```
