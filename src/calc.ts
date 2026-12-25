// Ported from alliance-street-consultancy-web/src/lib/magnets/calc.ts. Keep the two in step.
// UK: England, Wales and NI, 2026/27, £12,570 salary, the rest paid out as dividends.
// UAE: owner genuinely non-UK resident, company run from the UAE. 0% on first AED 375,000, 9% above.
export const FX = 4.86;
const DR = [0.1075, 0.3575, 0.3935], NR = [0.2, 0.4, 0.45];
const BRB = 37700, HRL = 125140, PA0 = 12570;

function corporationTax(tp: number) {
  if (tp <= 0) return 0;
  if (tp <= 50000) return 0.19 * tp;
  if (tp >= 250000) return 0.25 * tp;
  return 0.25 * tp - (3 / 200) * (250000 - tp);
}
function bandTax(start: number, amount: number, r: number[]) {
  const hi = start + amount;
  return [[0, BRB, r[0]], [BRB, HRL, r[1]], [HRL, 1e12, r[2]]]
    .reduce((t, [a, b, k]) => t + Math.max(0, Math.min(hi, b) - Math.max(start, a)) * k, 0);
}
export function ukKeep(profit: number) {
  const S = Math.min(PA0, profit), er = 0.15 * Math.max(0, S - 5000);
  const tp = profit - S - er, D = Math.max(0, tp - corporationTax(tp));
  const pa = Math.max(0, PA0 - Math.max(0, (S + D - 100000) / 2));
  const paS = Math.min(pa, S), paD = Math.min(pa - paS, D), ts = S - paS, td = D - paD;
  const da = Math.min(500, td);
  return S + D - bandTax(0, ts, NR) - bandTax(ts + da, td - da, DR);
}
export const uaeKeep = (profit: number) => profit - (0.09 * Math.max(0, profit * FX - 375000)) / FX;
