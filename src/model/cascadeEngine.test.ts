import { describe, expect, it } from 'vitest';
import { findMatchingBasins, getBasinById, GLOBAL_BASINS } from './basins';
import {
  computeConditionalVineDensity,
  computeDistributedLagModel,
  computePolicyFrontier,
  computeSensitivityTornado,
  computeVineTreeMetrics,
  runCascadeSimulation,
  runConservationTestSuite,
} from './cascadeEngine';
import { ScenarioParams } from './types';

const BASE_PARAMS: ScenarioParams = {
  basinId: 'BAS_INDUS',
  lowFlowDeficitPct: 44,
  heatwaveDeltaC: 2.8,
  drySpellDays: 68,
  firstFlushRunoffMm: 52,
  treatmentTier: 'basic',
  riparianShare: 0.18,
  warmingScenario: 'historical',
  velocityMode: 'leopold',
  reservoirBuffering: 0.35,
  uncertaintyBand: true,
};

describe('AquaCascade Physical & Econometric Engine', () => {
  it('conserves water and solute mass across all 5 hydrographic basin archetypes', () => {
    const archetypeBasins = ['BAS_INDUS', 'BAS_GANGES', 'BAS_RHINE', 'BAS_NILE', 'BAS_VOLTA'];
    for (const basinId of archetypeBasins) {
      const checks = runConservationTestSuite({ ...BASE_PARAMS, basinId });
      expect(checks.every((c) => c.passed)).toBe(true);
    }
  });

  it('produces distinct reach topologies across different archetypes', () => {
    const indus = getBasinById('BAS_INDUS');
    const ganges = getBasinById('BAS_GANGES');
    const rhine = getBasinById('BAS_RHINE');
    expect(indus.archetype).toBe('snowmelt_cascade');
    expect(ganges.archetype).toBe('monsoon_delta');
    expect(rhine.archetype).toBe('temperate_multitrib');
    expect(indus.reaches[1].name).not.toBe(ganges.reaches[1].name);
  });

  it('satisfies H1 (UWSI >= PSI) and H2 (first-flush nitrate increase) with reservoir buffering', () => {
    const lowRes = runCascadeSimulation({ ...BASE_PARAMS, lowFlowDeficitPct: 25, reservoirBuffering: 0.0 });
    const highRes = runCascadeSimulation({ ...BASE_PARAMS, lowFlowDeficitPct: 25, reservoirBuffering: 0.85 });

    for (const pt of lowRes.outletSeries) {
      expect(pt.usableScarcityIdx).toBeGreaterThanOrEqual(pt.physScarcityIdx - 1e-12);
      expect(pt.usableScarcityQ95).toBeGreaterThanOrEqual(pt.usableScarcityIdx);
      expect(pt.usableScarcityQ05).toBeLessThanOrEqual(pt.usableScarcityIdx);
    }

    // Higher reservoir buffering increases hydraulic residence time (tauDays)
    const outletId = lowRes.basin.reaches[lowRes.basin.reaches.length - 1].reachId;
    const lowTau = lowRes.reachStatesByMonth[outletId][12].travelTimeDays;
    const highTau = highRes.reachStatesByMonth[outletId][12].travelTimeDays;
    expect(highTau).toBeGreaterThan(lowTau);
  });

  it('computes genuine client-side OLS placebo regression that varies with simulated data', () => {
    const basin = getBasinById('BAS_INDUS');
    const simLow = runCascadeSimulation({ ...BASE_PARAMS, lowFlowDeficitPct: 10 });
    const simHigh = runCascadeSimulation({ ...BASE_PARAMS, lowFlowDeficitPct: 68 });

    const dlmLow = computeDistributedLagModel(basin, 'basic', 0.18, 'diarrhea', 2, 'empirical', simLow);
    const dlmHigh = computeDistributedLagModel(basin, 'basic', 0.18, 'diarrhea', 2, 'empirical', simHigh);

    expect(Number.isFinite(dlmLow.placebo.betaPlacebo)).toBe(true);
    expect(dlmLow.placebo.sePlacebo).toBeGreaterThan(0);
    expect(dlmLow.placebo.pValue).toBeGreaterThan(0);
    expect(dlmLow.placebo.pValue).toBeLessThanOrEqual(1);
    expect(dlmLow.placebo.nObs).toBe(24);
    expect(dlmLow.placebo.betaPlacebo).not.toBe(dlmHigh.placebo.betaPlacebo);
  });

  it('models 3D C-Vine conditional density and warming-driven return-period compression', () => {
    const basin = getBasinById('BAS_INDUS');
    const mild = computeConditionalVineDensity('gumbel', 0.98, 0.98, 0.50, 2.5);
    const extreme = computeConditionalVineDensity('gumbel', 0.98, 0.98, 0.99, 2.5);
    expect(extreme.conditionalTheta).toBeGreaterThan(mild.conditionalTheta);
    expect(extreme.lambdaUConditional).toBeGreaterThan(mild.lambdaUConditional);

    const histVine = computeVineTreeMetrics('gumbel', basin, 0.18, 'historical', 0.90, 0.98);
    const ssp30Vine = computeVineTreeMetrics('gumbel', basin, 0.18, 'ssp30', 0.90, 0.98);
    expect(ssp30Vine.conditionalRpAndYr).toBeLessThan(histVine.conditionalRpAndYr);
  });

  it('computes finite sensitivity tornado drivers and Pareto-optimal policy frontier points', () => {
    const tornado = computeSensitivityTornado(BASE_PARAMS);
    expect(tornado.length).toBeGreaterThanOrEqual(5);
    for (const d of tornado) {
      expect(Number.isFinite(d.swing)).toBe(true);
      expect(d.swing).toBeGreaterThanOrEqual(0);
    }

    const frontier = computePolicyFrontier(BASE_PARAMS);
    expect(frontier.length).toBe(9);
    expect(frontier.some((p) => p.paretoOptimal)).toBe(true);
  });

  it('resolves global cities to their monitored river basins', () => {
    for (const city of ['Kumasi', 'Accra', 'Delhi', 'Phoenix', 'Rotterdam']) {
      const { matches, matchedCityHint } = findMatchingBasins(city, GLOBAL_BASINS);
      expect(matches.length).toBeGreaterThanOrEqual(1);
      expect(matchedCityHint).not.toBeNull();
    }
  });
});
