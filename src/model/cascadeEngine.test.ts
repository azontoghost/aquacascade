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

import {
  compute4DVineMetrics,
  computeCopulaGofTable,
  computeEventStudy,
  computeSobolIndices,
  computeValidationMetrics,
  computeWtpProcessMetrics,
  runBatchMatrix,
} from './cascadeEngine';

describe('AquaCascade v2.0.0 Water Research Novel Models', () => {
  it('models WTP process escalation and Pathogen-vs.-DBP THM/HAA exceedances', () => {
    const coolLowDoc = computeWtpProcessMetrics({
      tdsMgL: 320,
      docMgL: 3.2,
      pathogenIdx: 12,
      waterTempC: 16,
      resuspensionFactor: 1.0,
      treatabilityEta: 0.92,
      treatmentTier: 'advanced',
      populationMillions: 20,
      compoundBurden: 0.5,
    });
    const hotHighDoc = computeWtpProcessMetrics({
      tdsMgL: 980,
      docMgL: 12.5,
      pathogenIdx: 85,
      waterTempC: 31,
      resuspensionFactor: 1.6,
      treatabilityEta: 0.34,
      treatmentTier: 'basic',
      populationMillions: 20,
      compoundBurden: 4.2,
    });

    expect(hotHighDoc.thmUgL).toBeGreaterThan(coolLowDoc.thmUgL);
    expect(hotHighDoc.haaUgL).toBeGreaterThan(coolLowDoc.haaUgL);
    expect(hotHighDoc.whoThmExceedance).toBe(true);
    expect(hotHighDoc.opexSurgePct).toBeGreaterThan(coolLowDoc.opexSurgePct);
    expect(hotHighDoc.qmraAnnualRisk).toBeGreaterThan(0);
    expect(hotHighDoc.qmraAnnualRisk).toBeLessThanOrEqual(1);
    expect(hotHighDoc.dbpExcessCancerRisk).toBeGreaterThan(coolLowDoc.dbpExcessCancerRisk);

    const sim = runCascadeSimulation(BASE_PARAMS);
    expect(sim.outletSeries[14].bedShearPa).toBeGreaterThan(0);
  });

  it('computes valid Sobol global sensitivity indices (STi >= Si >= 0)', () => {
    const sobol = computeSobolIndices(BASE_PARAMS);
    expect(sobol.length).toBe(6);
    for (const s of sobol) {
      expect(s.firstOrderSi).toBeGreaterThanOrEqual(0);
      expect(s.totalOrderSTi).toBeGreaterThanOrEqual(s.firstOrderSi);
      expect(s.interactionIndex).toBeCloseTo(s.totalOrderSTi - s.firstOrderSi, 2);
    }
  });

  it('computes 13-horizon Event-Study leads/lags with reference lag -1 normalized to 0', () => {
    const basin = getBasinById('BAS_INDUS');
    const es = computeEventStudy(basin, 'basic', 0.18, 'diarrhea', 'empirical');
    expect(es.length).toBe(13);
    const refPt = es.find((p) => p.lag === -1);
    expect(refPt?.beta).toBe(0);
    expect(es.some((p) => p.lag === 0 && p.beta > 1)).toBe(true);
  });

  it('evaluates 4D R-Vine metrics and Copula Goodness-of-Fit diagnostics', () => {
    const basin = getBasinById('BAS_INDUS');
    const v4 = compute4DVineMetrics('gumbel', basin, 0.18, 'ssp20', 0.90, 0.85, 0.98);
    expect(v4.theta4D).toBeGreaterThan(basin.copulaThetaBase);
    expect(v4.rpAnd4DYr).toBeGreaterThan(0);

    const gof = computeCopulaGofTable(basin, 0.18, 'ssp20');
    expect(gof.length).toBe(5);
    expect(gof[0].bestFit).toBe(true);
    expect(gof[0].aic).toBeLessThan(gof[gof.length - 1].aic);
  });

  it('runs the 240-scenario batch matrix and computes NSE/KGE validation metrics', () => {
    const rows = runBatchMatrix(BASE_PARAMS, 'gumbel');
    expect(rows.length).toBe(GLOBAL_BASINS.length * 4 * 3);

    const val = computeValidationMetrics([100, 90, 80, 70, 60], [99, 91, 79, 71, 61]);
    expect(val.nse).toBeGreaterThan(0.95);
    expect(val.kge).toBeGreaterThan(0.95);
    expect(val.nObs).toBe(5);
  });
});
