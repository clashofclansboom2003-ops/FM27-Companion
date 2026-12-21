import { mkdirSync, copyFileSync } from "node:fs";
mkdirSync("public/ocr", { recursive: true });
function copy(path) {
  copyFileSync("node_modules/" + path, "public/ocr/" + path.split("/").pop());
}
copy("tesseract.js/dist/worker.min.js");
for (const variant of ["", "simd-", "relaxedsimd-"])
  copy("tesseract.js-core/tesseract-core-" + variant + "lstm.wasm.js");
copy("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz");
copy("tesseract.js-core/LICENSE");
copy("tesseract.js/LICENSE.md");
copy("@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz");
