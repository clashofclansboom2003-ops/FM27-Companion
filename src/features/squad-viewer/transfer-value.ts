const amount = String.raw`£\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*[KMB]?`;
const range = String.raw`${amount}(?:\s*[-–—]\s*${amount})?`;

export function findTransferValue(text: string) {
  return text.match(new RegExp(range, "i"))?.[0].replace(/\s/g, "");
}

export function transferValuePounds(text = "") {
  if (!new RegExp(`^${range}$`, "i").test(text.trim())) return undefined;
  const amounts = text.split(/[-–—]/).map((part) => {
    const unit = part.trim().slice(-1).toUpperCase();
    const multiplier = { K: 1e3, M: 1e6, B: 1e9 }[unit] ?? 1;
    return Number(part.replace(/[£,KMB\s]/gi, "")) * multiplier;
  });
  const value = amounts.reduce((sum, amount) => sum + amount, 0) / amounts.length;
  return Number.isFinite(value) ? value : undefined;
}
