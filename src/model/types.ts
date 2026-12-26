export type TreatmentTier = 'basic' | 'conventional' | 'advanced';

export type OutcomeMetric = 'diarrhea' | 'outages' | 'labor';

export type CopulaFamily = 'gumbel' | 'bb7' | 'clayton' | 'frank';

export type WorkspaceTab = 'cascade' | 'econometrics' | 'copulas' | 'pipeline';

export type WarmingScenario = 'historical' | 'ssp15' | 'ssp20' | 'ssp30';

export type VelocityMode = 'leopold' | 'constant';

export type SeEstimator = 'river_conley' | 'conley' | 'cluster';

export type BasinArchetype =
  | 'monsoon_delta'
  | 'snowmelt_cascade'
  | 'temperate_multitrib'
  | 'arid_endorheic'
  | 'tropical_savanna';

export type Hemisphere = 'north' | 'south' | 'equatorial';

export type AudienceMode = 'technical' | 'policy';

export type EconometricsMode = 'empirical' | 'illustrative';

export type RiskCardAspect = '16:9' | '1:1' | 'a4';

export interface ReachNode {
  reachId: string;
  name: string;
  role: 'headwater' | 'agricultural' | 'urban' | 'reservoir' | 'confluence' | 'intake';
  upstreamIds: string[];
  /** Normalized SVG coordinates on a 780 x 375 canvas */
  x: number;
  y: number;
  lengthKm: number;
  velocityMs: number;
  baseLocalRunoffM3s: number;
  baseWithdrawalM3s: number;
  baseTempC: number;
  /** Stores point_source_mult for exact Python formula parity */
  baseLoadTds: number;
  /** Stores nonpoint_base_mult for exact Python formula parity */
  baseLoadNitrate: number;
  /** Stores runoff weight */
  baseLoadPathogen: number;
  wastewaterShare: number;
}

export interface BasinProfile {
  basinId: string;
  name: string;
  metroCity: string;
  regionIso: string;
  climateZone: string;
  archetype: BasinArchetype;
  hemisphere: Hemisphere;
  monsoonPeakMonth: number;
  reservoirBufferingDefault: number;
  /** Geographic coordinates for Equal Earth Global Risk Map */
  lat: number;
  lon: number;
  hydroAtlasAreaKm2: number;
  populationMillions: number;
  defaultTreatmentTier: TreatmentTier;
  defaultRiparianShare: number;
  baseUpperTailDep: number;
  copulaThetaBase: number;
  reaches: ReachNode[];
  baseBetaLowFlow: number;
  baseBetaQual: number;
  baseBetaCompound: number;
  nObsPanel: number;
  isCustom?: boolean;
}

export interface ScenarioParams {
  basinId: string;
  lowFlowDeficitPct: number;
  heatwaveDeltaC: number;
  drySpellDays: number;
  firstFlushRunoffMm: number;
  treatmentTier: TreatmentTier;
  riparianShare: number;
  warmingScenario: WarmingScenario;
  velocityMode: VelocityMode;
  reservoirBuffering: number;
  uncertaintyBand: boolean;
}

export interface ScenarioBookmark {
  id: string;
  label: string;
  savedAt: string;
  params: ScenarioParams;
}

export interface ReachStepState {
  reachId: string;
  monthIndex: number;
  year: number;
  month: number;
  dischargeM3s: number;
  withdrawalM3s: number;
  waterTempC: number;
  effectiveVelocityMs: number;
  travelTimeDays: number;
  drySpellDays: number;
  runoffMm: number;
  tdsMgL: number;
  nitrateMgL: number;
  pathogenIdx: number;
  docMgL: number;
  resuspensionFactor: number;
  bedShearPa: number;
  etaTds: number;
  etaNitrate: number;
  etaPathogen: number;
  treatabilityEta: number;
  physScarcityIdx: number;
  usableScarcityIdx: number;
  underestimationPct: number;
  lowFlowShock: number;
  qualSpikeShock: number;
  dominantConstituent: 'TDS' | 'Nitrate' | 'Pathogen' | 'Nominal';
  status: 'Nominal' | 'Stressed' | 'Critical';
}

export interface BasinTimeSeriesPoint {
  monthIndex: number;
  label: string;
  year: number;
  month: number;
  phase: 'Baseline' | 'Drought' | 'Compound Peak' | 'First-Flush' | 'Recovery';
  outletDischargeM3s: number;
  outletTempC: number;
  drySpellDays: number;
  runoffMm: number;
  tdsMgL: number;
  nitrateMgL: number;
  pathogenIdx: number;
  docMgL: number;
  resuspensionFactor: number;
  bedShearPa: number;
  treatabilityEta: number;
  physScarcityIdx: number;
  usableScarcityIdx: number;
  usableScarcityQ05: number;
  usableScarcityQ95: number;
  additiveBaselineBurden: number;
  compoundActualBurden: number;
  compoundBurdenQ05: number;
  compoundBurdenQ95: number;
  wtp: WtpProcessMetrics;
}

export interface WtpProcessMetrics {
  coagulantDoseMgL: number;
  membraneEnergyKwhM3: number;
  opexUsdM3: number;
  baselineOpexUsdM3: number;
  opexSurgePct: number;
  chlorineDoseMgL: number;
  thmUgL: number;
  haaUgL: number;
  whoThmExceedance: boolean;
  epaHaaExceedance: boolean;
  annualUtilityCostUsdM: number;
  dalysPerYear: number;
  qmraAnnualRisk: number;
  dbpExcessCancerRisk: number;
}

export interface HypothesisStatus {
  h1UnderestimationPct: number;
  h1Confirmed: boolean;
  h2FirstFlushRatio: number;
  h2Confirmed: boolean;
  h3AsymmetryRatio: number;
  h3Confirmed: boolean;
}

export interface CascadeSimulationResult {
  basin: BasinProfile;
  params: ScenarioParams;
  reachStatesByMonth: Record<string, ReachStepState[]>;
  outletSeries: BasinTimeSeriesPoint[];
  hypotheses: HypothesisStatus;
  massBalanceErrorPct: number;
}

export interface LagPoint {
  lag: number;
  betaLowFlow: number;
  seLowFlowCluster: number;
  seLowFlowConley: number;
  seLowFlowRiverConley: number;
  betaQual: number;
  seQualCluster: number;
  seQualConley: number;
  seQualRiverConley: number;
  betaCompound: number;
  seCompoundCluster: number;
  seCompoundConley: number;
  seCompoundRiverConley: number;
}

export interface PlaceboTestResult {
  betaPlacebo: number;
  sePlacebo: number;
  tStat: number;
  pValue: number;
  nObs: number;
  passed: boolean;
  methodLabel: string;
}

export interface SensitivityDriver {
  id: string;
  label: string;
  perturbationLabel: string;
  lowUwsi: number;
  highUwsi: number;
  baselineUwsi: number;
  swing: number;
}

export interface PolicyFrontierPoint {
  id: string;
  treatmentTier: TreatmentTier;
  riparianShare: number;
  costIndex: number;
  peakUwsi: number;
  uwsiReductionPct: number;
  compoundBurdenReductionPct: number;
  paretoOptimal: boolean;
}

export interface VineTreeMetrics {
  uTemp: number;
  tauFlowQual: number;
  tauFlowTemp: number;
  tauQualTemp: number;
  lambdaUFlowQual: number;
  lambdaUConditional: number;
  conditionalTheta: number;
  conditionalRpAndYr: number;
}

export interface HeterogeneityCell {
  treatmentTier: TreatmentTier;
  riparianBand: 'Low (<15%)' | 'Moderate (15-40%)' | 'Restored (>40%)';
  compoundElasticity: number;
  seConley: number;
  upperTailDep: number;
  relativeRiskMultiplier: number;
}

export interface BasinCopulaSummary {
  basinId: string;
  name: string;
  metroCity: string;
  regionIso: string;
  lat: number;
  lon: number;
  treatmentTier: TreatmentTier;
  riparianForestShare: number;
  scarcityAmpRatio: number;
  cumBetaCompRaw: number;
  seCompRaw: number;
  thetaCompMean: number;
  thetaCompQ05: number;
  thetaCompQ95: number;
  rpMarginalYr: number;
  rpJointAndYr: number;
  rpIndependentYr: number;
  upperTailDep: number;
  compoundBurdenMean: number;
  compoundBurdenQ05: number;
  compoundBurdenQ95: number;
}

export interface RiverWqPanelRow {
  basin_id: string;
  reach_id: string;
  region_iso: string;
  year: number;
  month: number;
  discharge_m3s: number;
  water_temp_c: number;
  tds_mg_l: number;
  nitrate_mg_l: number;
  pathogen_idx: number;
  dry_spell_days: number;
  phys_scarcity_idx: number;
  usable_scarcity_idx: number;
  low_flow_shock: number;
  qual_spike_shock: number;
  treatment_tier: TreatmentTier;
  riparian_forest_share: number;
}

export interface CompoundCausalImpactRow {
  basin_id: string;
  treatment_tier: TreatmentTier;
  cum_beta_lowflow: number;
  se_lowflow: number;
  cum_beta_qual: number;
  se_qual: number;
  cum_beta_compound: number;
  se_compound: number;
  n_obs: number;
}

export interface JointReturnPeriodRow {
  basin_id: string;
  region_iso: string;
  treatment_tier: TreatmentTier;
  riparian_forest_share: number;
  scarcity_amp_ratio: number;
  cum_beta_comp_raw: number;
  se_comp_raw: number;
  theta_comp_mean: number;
  theta_comp_q05: number;
  theta_comp_q95: number;
  rp_marginal_yr: number;
  rp_joint_and_yr: number;
  upper_tail_dep: number;
  compound_burden_mean: number;
  compound_burden_q05: number;
  compound_burden_q95: number;
}

export interface SobolIndexResult {
  id: string;
  label: string;
  firstOrderSi: number;
  totalOrderSTi: number;
  interactionIndex: number;
}

export interface EventStudyPoint {
  lag: number;
  beta: number;
  se: number;
  ciLow: number;
  ciHigh: number;
  isPreTrend: boolean;
}

export interface CopulaGofRow {
  family: CopulaFamily | 'rvine4d';
  label: string;
  logLik: number;
  aic: number;
  bic: number;
  cvmStat: number;
  cvmPValue: number;
  lambdaU: number;
  bestFit: boolean;
}

export interface FourDVineMetrics {
  uTemp: number;
  uDoc: number;
  tauFlowQual: number;
  tauFlowTemp: number;
  tauQualDoc: number;
  tauDocTemp: number;
  lambdaU4D: number;
  rpAnd4DYr: number;
  theta4D: number;
}

export interface BatchScenarioRow {
  basinId: string;
  basinName: string;
  regionIso: string;
  warmingScenario: WarmingScenario;
  treatmentTier: TreatmentTier;
  peakUwsi: number;
  h1GapPct: number;
  minEta: number;
  peakThmUgL: number;
  opexSurgePct: number;
  rpJointAndYr: number;
  dalysPerYear: number;
}

export interface ValidationMetrics {
  nse: number;
  kge: number;
  pbiasPct: number;
  rmse: number;
  nObs: number;
}
