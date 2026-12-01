const nf2 = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });

export const fmt = (n: number): string => nf2.format(n);

export const fmtQty = (n: number, unit: string): string =>
  `${unit === "Stk" ? nf0.format(n) : nf2.format(n)} ${unit}`;
