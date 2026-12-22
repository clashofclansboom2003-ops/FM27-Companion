export async function readProfileImage(file: File) {
  const { default: { createWorker, PSM } } = await import("tesseract.js");
  const base = new URL("/ocr/", location.origin);
  let fail!: (reason: unknown) => void;
  const failed = new Promise<never>((_, reject) => { fail = reject; });
  const worker = await Promise.race([
    createWorker("eng", 1, {
      workerPath: new URL("worker.min.js", base).href,
      corePath: base.href,
      langPath: base.href,
      errorHandler: fail,
    }),
    failed,
  ]);
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
    const { data } = await worker.recognize(file);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
