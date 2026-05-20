import { generateKeyBetween, generateNKeysBetween } from "fractional-indexing";

export function positionBetween(a: string | null, b: string | null) {
  return generateKeyBetween(a ?? null, b ?? null);
}

export function positionsBetween(
  a: string | null,
  b: string | null,
  n: number,
) {
  return generateNKeysBetween(a ?? null, b ?? null, n);
}

export function comparePos(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}
