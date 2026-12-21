import type { Worker, PSM } from "tesseract.js";
import { readTable, readProfile } from "./layouts";
export type Box = [number, number, number, number];
export type Token = {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  score: number;
};
export type Reader = {
  width: number;
  height: number;
  pixels: (box: Box) => ImageData;
  read: (
    box: Box,
    mode?: string,
    scale?: number,
    digits?: string,
  ) => Promise<Token[]>;
};

function canvas(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = Math.round(w);
  el.height = Math.round(h);
  const ctx = el.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw Error("Canvas unavailable. Close other tabs and retry.");
  return ctx;
}
function reader(
  source: CanvasRenderingContext2D,
  worker: Worker,
  signal: AbortSignal,
  language: { names: boolean },
): Reader {
  const { width, height } = source.canvas;

  return {
    width,
    height,
    pixels: (box) => source.getImageData(...box),
    async read([x, y, w, h], mode = "6", scale = 1, digits = "") {
      signal.throwIfAborted();
      if (w < 2 || h < 2) return [];
      const zoom = Math.min(scale, 4000 / Math.max(w, h));
      const ctx = canvas(w * zoom + 20, h * zoom + 20);
      try {
        ctx.fillStyle = "black";
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(source.canvas, x, y, w, h, 10, 10, w * zoom, h * zoom);
        const img = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height),
          p = img.data;
        // Green and yellow attribute digits need the same weight as white labels.
        for (let i = 0; i < p.length; i += 4) {
          const ink =
            digits === "badge"
              ? (i / 4) % img.width > 9 &&
                (i / 4) % img.width < img.width - 10 &&
                Math.max(p[i], p[i + 1], p[i + 2]) < 85 &&
                p[i + 2] < 22
                ? 255
                : 0
              : digits === "light" || digits.includes(".")
                ? Math.min(p[i], p[i + 1], p[i + 2])
                : Math.max(p[i + 1], (p[i] + p[i + 2]) / 2);
          p[i] = p[i + 1] = p[i + 2] = 255 - (ink - 104) * 2.35;
        }
        ctx.putImageData(img, 0, 0);
        if (language.names !== (digits === "name")) {
          language.names = digits === "name";
          await worker.reinitialize(language.names ? "por" : "eng", 1);
        }
        await worker.setParameters({
          tessedit_pageseg_mode: mode as PSM,
          tessedit_char_whitelist: digits.startsWith("0") ? digits : "",
        });
        signal.throwIfAborted();
        const { data } = await worker.recognize(
          ctx.canvas,
          {},
          { blocks: true },
        );
        return (data.blocks || []).flatMap((b) =>
          b.paragraphs.flatMap((p) =>
            p.lines.flatMap((l) =>
              l.words.map(({ text, bbox, confidence }) => ({
                text,
                x: x + (bbox.x0 - 10) / zoom,
                y: y + ((bbox.y0 + bbox.y1) / 2 - 10) / zoom,
                w: (bbox.x1 - bbox.x0) / zoom,
                h: (bbox.y1 - bbox.y0) / zoom,
                score: confidence,
              })),
            ),
          ),
        );
      } finally {
        ctx.canvas.width = ctx.canvas.height = 0;
      }
    },
  };
}

export async function extract(
  urls: string[],
  profile: boolean,
  linked: boolean,
  signal: AbortSignal,
  status: (s: string) => void,
  done: (index: number, rows: Awaited<ReturnType<typeof readTable>>) => void,
  start = 0,
) {
  status("Preparing local reader…");
  const { createWorker } = await import("tesseract.js");
  signal.throwIfAborted();
  const base = location.origin + "/ocr";
  let worker: Worker | undefined;
  let stop: () => void;
  const cancelled = new Promise<never>((_, reject) => {
    stop = () => reject(new DOMException("Cancelled", "AbortError"));
  });
  signal.addEventListener("abort", stop!, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const ready = createWorker("eng", 1, {
      workerPath: base + "/worker.min.js",
      corePath: base,
      langPath: base,
      errorHandler: () => {},
    });
    let expired = false;
    ready.then(
      (w) => {
        if (expired) void w.terminate();
      },
      () => {},
    );
    try {
      worker = await Promise.race([
        ready,
        cancelled,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () =>
              reject(
                Error(
                  "Reader failed to load. Check your connection and retry.",
                ),
              ),
            60000,
          );
        }),
      ]);
    } finally {
      expired = true;
      clearTimeout(timer);
    }
    const language = { names: false };
    for (let i = start; i < urls.length; i++) {
      signal.throwIfAborted();
      const report = (msg: string) =>
        status("Image " + (i + 1) + " of " + urls.length + " · " + msg);
      report("Opening screenshot…");
      const img = new Image();
      img.src = urls[i];
      try {
        await img.decode();
      } catch {
        throw Error("Cannot open image " + (i + 1) + ". Use PNG or JPEG.");
      }
      const ctx = canvas(img.naturalWidth, img.naturalHeight);
      try {
        ctx.drawImage(img, 0, 0);
        img.src = "";
        const scan = reader(ctx, worker, signal, language);
        const rows = await Promise.race([
          profile
            ? readProfile(scan, report)
            : readTable(scan, report, linked && i > 0),
          cancelled,
        ]);
        signal.throwIfAborted();
        done(i, rows);
      } finally {
        ctx.canvas.width = ctx.canvas.height = 0;
      }
    }
  } finally {
    signal.removeEventListener("abort", stop!);
    await worker?.terminate();
  }
}
