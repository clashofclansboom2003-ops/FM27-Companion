import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/ocr", { recursive: true });
for (const path of [
  "tesseract.js/dist/worker.min.js",
  ...["", "simd-", "relaxedsimd-"].map((variant) => `tesseract.js-core/tesseract-core-${variant}lstm.wasm.js`),
  "tesseract.js-core/LICENSE",
  "tesseract.js/LICENSE.md",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
]) {
  copyFileSync(`node_modules/${path}`, `public/ocr/${path.split("/").at(-1)}`);
}
