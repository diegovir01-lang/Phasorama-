/**
 * Deterministic math. ECMAScript leaves the accuracy of Math.sin, Math.exp and the other transcendental
 * functions to each engine, so the same code can produce different last bits in Chrome, Firefox and Safari.
 * These come from stdlib-js (Apache-2.0): pure-JavaScript ports of FreeBSD msun / fdlibm that use only
 * IEEE-754 arithmetic, which every engine must perform identically.
 *
 * Math.sqrt, abs, floor, ceil, round, trunc, sign, min, max, fround and imul are exact or correctly rounded
 * by the spec, so they are safe and re-exported here for convenience.
 */
import acos from "@stdlib/math-base-special-acos";
import asin from "@stdlib/math-base-special-asin";
import atan from "@stdlib/math-base-special-atan";
import atan2 from "@stdlib/math-base-special-atan2";
import cbrt from "@stdlib/math-base-special-cbrt";
import cos from "@stdlib/math-base-special-cos";
import cosh from "@stdlib/math-base-special-cosh";
import exp from "@stdlib/math-base-special-exp";
import expm1 from "@stdlib/math-base-special-expm1";
import hypot from "@stdlib/math-base-special-hypot";
import ln from "@stdlib/math-base-special-ln";
import log10 from "@stdlib/math-base-special-log10";
import log1p from "@stdlib/math-base-special-log1p";
import pow from "@stdlib/math-base-special-pow";
import sin from "@stdlib/math-base-special-sin";
import sinh from "@stdlib/math-base-special-sinh";
import tan from "@stdlib/math-base-special-tan";
import tanh from "@stdlib/math-base-special-tanh";

export const dmath = {
  PI: Math.PI,
  TAU: 2 * Math.PI,
  E: Math.E,

  sin,
  cos,
  tan,
  asin,
  acos,
  atan,
  atan2,
  sinh,
  cosh,
  tanh,
  exp,
  expm1,
  ln,
  log1p,
  log10,
  pow,
  cbrt,
  hypot,

  sqrt: Math.sqrt,
  abs: Math.abs,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  trunc: Math.trunc,
  sign: Math.sign,
  min: Math.min,
  max: Math.max,
} as const;

export type DMath = typeof dmath;
