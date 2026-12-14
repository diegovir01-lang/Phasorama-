/**
 * The cross-engine check's page script (cross-engine/run.mjs bundles it for the browser). It exposes the
 * golden digests of every registered simulation, computed by the browser's own JavaScript engine.
 */
import { catalogue } from "../src/index";
import { goldenOf, type Golden } from "./harness";

declare global {
  var phasoramaGolden: () => Golden[];
}

globalThis.phasoramaGolden = () => catalogue.map(goldenOf);
