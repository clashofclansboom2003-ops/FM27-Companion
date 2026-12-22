const layouts = [
  {
    ability: [0.828, 0.902, 0.178, 0.202],
    potential: [0.906, 0.980, 0.178, 0.202],
  },
  // The supplied 1280 × 960 reference places the icons above the nominal boxes.
  {
    ability: [1046 / 1280, 1134 / 1280, 166 / 960, 185 / 960],
    potential: [1156 / 1280, 1244 / 1280, 166 / 960, 185 / 960],
  },
] as const;

function pixel(r: number, g: number, b: number) {
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  const value = max / 255;
  const saturation = max ? delta / max : 0;
  const hue = delta ? (360 + 60 * (max === r ? (g - b) / delta :
    max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta)) % 360 : 0;
  if (hue >= 28 && hue <= 58 && saturation > 0.42 && value > 0.50) return "gold";
  if (saturation < 0.22 && value > 0.62) return "white";
  return "empty";
}

function readStarStrip({ data, width, height }: Pick<ImageData, "data" | "width" | "height">, allowWhite: boolean) {
  let confidence = 0;
  const halves = Array.from({ length: 10 }, (_, slice) => {
    let gold = 0, white = 0, sampled = 0;
    for (let y = Math.floor(height * .36); y < Math.ceil(height * .64); y++) {
      // Sample just inside each half toward the thick center of the star.
      const [start, end] = slice % 2 === 0 ? [.46, .85] : [.15, .54];
      for (let x = Math.floor(width * (slice + start) / 10); x < Math.ceil(width * (slice + end) / 10); x++) {
        const i = (y * width + x) * 4;
        if (data[i + 3] < 200) continue;
        sampled++;
        const kind = pixel(data[i], data[i + 1], data[i + 2]);
        if (kind === "gold") gold++;
        if (kind === "white") white++;
      }
    }
    // Require a block of fill so thin outlines and isolated highlights do not count.
    if (!sampled) return "-";
    if (gold / sampled >= .45) {
      confidence += gold / sampled;
      return "g";
    }
    if (white / sampled >= .45) {
      confidence += white / sampled;
      return "w";
    }
    confidence -= (gold + white) / sampled;
    return "-";
  }).join("");
  if (!(allowWhite ? /^g*w{0,5}-*$/ : /^g*-*$/).test(halves)) return null;
  return { gold: (halves.split("g").length - 1) / 2, white: (halves.split("w").length - 1) / 2, confidence };
}

export function readProfileStars(image: ImageData) {
  const sample = (box: readonly number[], allowWhite: boolean) => {
    const [left, right, top, bottom] = box;
    const x = Math.round(left * image.width), y = Math.round(top * image.height);
    const width = Math.round(right * image.width) - x;
    const height = Math.round(bottom * image.height) - y;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let row = 0; row < height; row++) {
      const start = ((y + row) * image.width + x) * 4;
      data.set(image.data.subarray(start, start + width * 4), row * width * 4);
    }
    return readStarStrip({ data, width, height }, allowWhite);
  };
  const candidates = layouts.flatMap((layout) => {
    const ability = sample(layout.ability, false);
    const potential = sample(layout.potential, true);
    return ability && potential && (ability.gold || potential.gold || potential.white) ? [{
      ratings: { abilityGold: ability.gold, potentialGold: potential.gold, potentialWhite: potential.white },
      confidence: ability.confidence + potential.confidence,
    }] : [];
  });
  const best = candidates.sort((a, b) => b.confidence - a.confidence)[0];
  if (!best) throw new Error("The stars could not be read confidently.");
  return best.ratings;
}

export async function detectProfileStars(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width < 640 || bitmap.height < 450) throw new Error("Choose a full size iPad profile screenshot.");
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not read the screenshot.");
    context.drawImage(bitmap, 0, 0);
    return readProfileStars(context.getImageData(0, 0, canvas.width, canvas.height));
  } finally {
    bitmap.close();
  }
}
