export const PACKAGES = { basic: 999, pro: 1999, premier: 3999 } as const;
export type PackageId = keyof typeof PACKAGES;
const CREDIT_CENTS = 999;
/** Credit applies first, then the plan discount on the remainder. */
export function price(pkg: PackageId, discountPct = 0, useCredit = false): number {
  const due = PACKAGES[pkg] - (useCredit ? CREDIT_CENTS : 0);
  return due - Math.floor((due * discountPct) / 100);
}
