import { BasinArchetype, BasinProfile, Hemisphere, ReachNode, TreatmentTier } from './types';

interface ReachTemplate {
  suffix: string;
  name: string;
  role: ReachNode['role'];
  upstreamSuffixes: string[];
  x: number;
  y: number;
  runoffWeight: number;
  lengthKm: number;
  velocityMs: number;
  pointMult: number;
  nonpointMult: number;
}

const ARCHETYPE_TEMPLATES: Record<BasinArchetype, ReachTemplate[]> = {
  snowmelt_cascade: [
    { suffix: 'R1', name: 'Glacial–Snowmelt Headwater', role: 'headwater', upstreamSuffixes: [], x: 96, y: 120, runoffWeight: 0.30, lengthKm: 62.0, velocityMs: 1.15, pointMult: 0.18, nonpointMult: 0.72 },
    { suffix: 'R2', name: 'Foothill Reservoir Reach', role: 'reservoir', upstreamSuffixes: ['R1'], x: 245, y: 120, runoffWeight: 0.14, lengthKm: 44.0, velocityMs: 0.72, pointMult: 0.35, nonpointMult: 0.90 },
    { suffix: 'R3', name: 'Irrigated Alluvial Plain', role: 'agricultural', upstreamSuffixes: ['R2'], x: 405, y: 196, runoffWeight: 0.22, lengthKm: 78.0, velocityMs: 0.92, pointMult: 0.85, nonpointMult: 1.48 },
    { suffix: 'R4', name: 'Arid Return-Flow Tributary', role: 'agricultural', upstreamSuffixes: [], x: 245, y: 294, runoffWeight: 0.16, lengthKm: 56.0, velocityMs: 0.78, pointMult: 0.65, nonpointMult: 1.42 },
    { suffix: 'R5', name: 'Lower Municipal Mainstem Outlet', role: 'intake', upstreamSuffixes: ['R3', 'R4'], x: 635, y: 214, runoffWeight: 0.18, lengthKm: 84.0, velocityMs: 1.05, pointMult: 1.92, nonpointMult: 1.05 },
  ],
  monsoon_delta: [
    { suffix: 'R1', name: 'Upper Monsoon Catchment', role: 'headwater', upstreamSuffixes: [], x: 102, y: 82, runoffWeight: 0.24, lengthKm: 52.0, velocityMs: 0.95, pointMult: 0.32, nonpointMult: 1.28 },
    { suffix: 'R2', name: 'Eastern Floodplain Tributary', role: 'agricultural', upstreamSuffixes: [], x: 102, y: 268, runoffWeight: 0.23, lengthKm: 48.0, velocityMs: 0.88, pointMult: 0.48, nonpointMult: 1.38 },
    { suffix: 'R3', name: 'Megacity–Agri Confluence', role: 'confluence', upstreamSuffixes: ['R1'], x: 295, y: 112, runoffWeight: 0.22, lengthKm: 60.0, velocityMs: 1.08, pointMult: 1.55, nonpointMult: 1.22 },
    { suffix: 'R4', name: 'Peri-Urban Effluent Channel', role: 'urban', upstreamSuffixes: ['R3'], x: 475, y: 142, runoffWeight: 0.15, lengthKm: 38.0, velocityMs: 1.12, pointMult: 1.88, nonpointMult: 0.98 },
    { suffix: 'R5', name: 'Deltaic Municipal Intake', role: 'intake', upstreamSuffixes: ['R2', 'R4'], x: 650, y: 218, runoffWeight: 0.16, lengthKm: 70.0, velocityMs: 1.18, pointMult: 1.95, nonpointMult: 1.02 },
  ],
  temperate_multitrib: [
    { suffix: 'R1', name: 'Forested Upland Headwater', role: 'headwater', upstreamSuffixes: [], x: 106, y: 84, runoffWeight: 0.22, lengthKm: 42.0, velocityMs: 0.92, pointMult: 0.22, nonpointMult: 0.88 },
    { suffix: 'R2', name: 'Pastoral Valley Tributary', role: 'agricultural', upstreamSuffixes: [], x: 106, y: 204, runoffWeight: 0.20, lengthKm: 46.0, velocityMs: 0.84, pointMult: 0.40, nonpointMult: 1.18 },
    { suffix: 'R3', name: 'Industrial–Urban Confluence', role: 'confluence', upstreamSuffixes: ['R1', 'R2'], x: 368, y: 144, runoffWeight: 0.24, lengthKm: 64.0, velocityMs: 1.08, pointMult: 1.32, nonpointMult: 1.04 },
    { suffix: 'R4', name: 'Intensive Cropland Branch', role: 'agricultural', upstreamSuffixes: [], x: 368, y: 302, runoffWeight: 0.18, lengthKm: 50.0, velocityMs: 0.90, pointMult: 0.55, nonpointMult: 1.28 },
    { suffix: 'R5', name: 'Lower Municipal Intake', role: 'intake', upstreamSuffixes: ['R3', 'R4'], x: 642, y: 214, runoffWeight: 0.16, lengthKm: 74.0, velocityMs: 1.22, pointMult: 1.72, nonpointMult: 0.92 },
  ],
  arid_endorheic: [
    { suffix: 'R1', name: 'Highland Oasis Headwater', role: 'headwater', upstreamSuffixes: [], x: 96, y: 155, runoffWeight: 0.28, lengthKm: 58.0, velocityMs: 0.82, pointMult: 0.28, nonpointMult: 0.96 },
    { suffix: 'R2', name: 'Impounded Storage Reservoir', role: 'reservoir', upstreamSuffixes: ['R1'], x: 256, y: 112, runoffWeight: 0.14, lengthKm: 48.0, velocityMs: 0.58, pointMult: 0.45, nonpointMult: 0.85 },
    { suffix: 'R3', name: 'Saline Irrigation Corridor', role: 'agricultural', upstreamSuffixes: ['R2'], x: 422, y: 158, runoffWeight: 0.22, lengthKm: 72.0, velocityMs: 0.78, pointMult: 1.15, nonpointMult: 1.46 },
    { suffix: 'R4', name: 'Dryland Ephemeral Wadi', role: 'agricultural', upstreamSuffixes: [], x: 256, y: 298, runoffWeight: 0.18, lengthKm: 54.0, velocityMs: 0.68, pointMult: 0.72, nonpointMult: 1.32 },
    { suffix: 'R5', name: 'Terminal Metro Abstraction', role: 'intake', upstreamSuffixes: ['R3', 'R4'], x: 642, y: 220, runoffWeight: 0.18, lengthKm: 80.0, velocityMs: 0.96, pointMult: 1.98, nonpointMult: 1.08 },
  ],
  tropical_savanna: [
    { suffix: 'R1', name: 'Savanna Plateau Headwater', role: 'headwater', upstreamSuffixes: [], x: 108, y: 92, runoffWeight: 0.25, lengthKm: 54.0, velocityMs: 0.86, pointMult: 0.28, nonpointMult: 1.18 },
    { suffix: 'R2', name: 'Riparian Wetland Tributary', role: 'headwater', upstreamSuffixes: [], x: 108, y: 238, runoffWeight: 0.22, lengthKm: 46.0, velocityMs: 0.76, pointMult: 0.34, nonpointMult: 1.08 },
    { suffix: 'R3', name: 'Hydropower Impoundment', role: 'reservoir', upstreamSuffixes: ['R1', 'R2'], x: 344, y: 164, runoffWeight: 0.20, lengthKm: 68.0, velocityMs: 0.68, pointMult: 0.98, nonpointMult: 1.12 },
    { suffix: 'R4', name: 'Peri-Urban Market Tributary', role: 'urban', upstreamSuffixes: [], x: 382, y: 304, runoffWeight: 0.17, lengthKm: 48.0, velocityMs: 0.90, pointMult: 1.42, nonpointMult: 1.34 },
    { suffix: 'R5', name: 'Coastal / Estuary Intake', role: 'intake', upstreamSuffixes: ['R3', 'R4'], x: 642, y: 214, runoffWeight: 0.16, lengthKm: 74.0, velocityMs: 1.10, pointMult: 1.84, nonpointMult: 0.98 },
  ],
};

function buildReaches(
  basinId: string,
  baseRunoffM3s: number,
  meanTempC: number,
  archetype: BasinArchetype
): ReachNode[] {
  const templates = ARCHETYPE_TEMPLATES[archetype];
  return templates.map((tpl) => {
    const reachId = `${basinId}_${tpl.suffix}`;
    const localQ = baseRunoffM3s * tpl.runoffWeight;
    return {
      reachId,
      name: tpl.name,
      role: tpl.role,
      upstreamIds: tpl.upstreamSuffixes.map((s) => `${basinId}_${s}`),
      x: tpl.x,
      y: tpl.y,
      lengthKm: tpl.lengthKm,
      velocityMs: tpl.velocityMs,
      baseLocalRunoffM3s: localQ,
      baseWithdrawalM3s: localQ * 0.24,
      baseTempC: meanTempC,
      baseLoadTds: tpl.pointMult,
      baseLoadNitrate: tpl.nonpointMult,
      baseLoadPathogen: tpl.runoffWeight,
      wastewaterShare: tpl.pointMult / (tpl.pointMult + tpl.nonpointMult),
    };
  });
}

interface BasinSeed {
  basinId: string;
  name: string;
  metroCity: string;
  regionIso: string;
  climateZone: string;
  archetype: BasinArchetype;
  hemisphere: Hemisphere;
  monsoonPeakMonth: number;
  reservoirDefault: number;
  lat: number;
  lon: number;
  areaKm2: number;
  popM: number;
  baseQ: number;
  meanT: number;
  tier: TreatmentTier;
  riparian: number;
  tailDep: number;
  theta: number;
  bLow: number;
  bQual: number;
  bComp: number;
  nObs: number;
}

const BASIN_SEEDS: BasinSeed[] = [
  // Original 8 Python Layer 1 Benchmark Basins
  {
    basinId: 'BAS_INDUS',
    name: 'Indus Basin',
    metroCity: 'Karachi · Lahore',
    regionIso: 'IND',
    climateZone: 'Arid Snowmelt-Fed',
    archetype: 'snowmelt_cascade',
    hemisphere: 'north',
    monsoonPeakMonth: 7,
    reservoirDefault: 0.35,
    lat: 30.2,
    lon: 71.5,
    areaKm2: 1120000,
    popM: 238.5,
    baseQ: 180,
    meanT: 26.5,
    tier: 'basic',
    riparian: 0.18,
    tailDep: 0.68,
    theta: 2.58,
    bLow: 0.162,
    bQual: 0.206,
    bComp: 0.308,
    nObs: 14680,
  },
  {
    basinId: 'BAS_GANGES',
    name: 'Ganges Basin',
    metroCity: 'Delhi · Kolkata',
    regionIso: 'IND',
    climateZone: 'Monsoon Subtropical',
    archetype: 'monsoon_delta',
    hemisphere: 'north',
    monsoonPeakMonth: 8,
    reservoirDefault: 0.22,
    lat: 25.6,
    lon: 84.1,
    areaKm2: 1086000,
    popM: 448.2,
    baseQ: 420,
    meanT: 27.0,
    tier: 'basic',
    riparian: 0.24,
    tailDep: 0.63,
    theta: 2.34,
    bLow: 0.148,
    bQual: 0.194,
    bComp: 0.286,
    nObs: 18420,
  },
  {
    basinId: 'BAS_VOLTA',
    name: 'Volta Basin',
    metroCity: 'Accra · Tamale',
    regionIso: 'GHA',
    climateZone: 'Tropical Savanna',
    archetype: 'tropical_savanna',
    hemisphere: 'equatorial',
    monsoonPeakMonth: 9,
    reservoirDefault: 0.42,
    lat: 8.5,
    lon: -1.2,
    areaKm2: 407093,
    popM: 31.4,
    baseQ: 145,
    meanT: 28.2,
    tier: 'basic',
    riparian: 0.38,
    tailDep: 0.59,
    theta: 2.18,
    bLow: 0.154,
    bQual: 0.188,
    bComp: 0.274,
    nObs: 12360,
  },
  {
    basinId: 'BAS_NILE',
    name: 'Nile Basin',
    metroCity: 'Cairo · Khartoum',
    regionIso: 'EGY',
    climateZone: 'Hyper-Arid Transboundary',
    archetype: 'arid_endorheic',
    hemisphere: 'north',
    monsoonPeakMonth: 8,
    reservoirDefault: 0.55,
    lat: 26.8,
    lon: 31.2,
    areaKm2: 3254555,
    popM: 284.0,
    baseQ: 210,
    meanT: 27.8,
    tier: 'conventional',
    riparian: 0.14,
    tailDep: 0.65,
    theta: 2.44,
    bLow: 0.134,
    bQual: 0.178,
    bComp: 0.256,
    nObs: 16190,
  },
  {
    basinId: 'BAS_COLORAD',
    name: 'Colorado Basin',
    metroCity: 'Phoenix · Las Vegas',
    regionIso: 'USA',
    climateZone: 'Semi-Arid Western',
    archetype: 'snowmelt_cascade',
    hemisphere: 'north',
    monsoonPeakMonth: 5,
    reservoirDefault: 0.62,
    lat: 36.5,
    lon: -111.5,
    areaKm2: 637137,
    popM: 40.4,
    baseQ: 115,
    meanT: 19.5,
    tier: 'advanced',
    riparian: 0.32,
    tailDep: 0.54,
    theta: 1.98,
    bLow: 0.082,
    bQual: 0.104,
    bComp: 0.156,
    nObs: 11940,
  },
  {
    basinId: 'BAS_MISSISS',
    name: 'Mississippi Basin',
    metroCity: 'St. Louis · New Orleans',
    regionIso: 'USA',
    climateZone: 'Humid Continental',
    archetype: 'temperate_multitrib',
    hemisphere: 'north',
    monsoonPeakMonth: 5,
    reservoirDefault: 0.25,
    lat: 38.5,
    lon: -90.2,
    areaKm2: 3220000,
    popM: 91.5,
    baseQ: 580,
    meanT: 16.0,
    tier: 'advanced',
    riparian: 0.48,
    tailDep: 0.44,
    theta: 1.68,
    bLow: 0.064,
    bQual: 0.086,
    bComp: 0.124,
    nObs: 17120,
  },
  {
    basinId: 'BAS_MURRAY',
    name: 'Murray–Darling',
    metroCity: 'Adelaide · Mildura',
    regionIso: 'AUS',
    climateZone: 'Semi-Arid Drought-Prone',
    archetype: 'arid_endorheic',
    hemisphere: 'south',
    monsoonPeakMonth: 9,
    reservoirDefault: 0.48,
    lat: -34.2,
    lon: 142.1,
    areaKm2: 1061469,
    popM: 2.3,
    baseQ: 95,
    meanT: 21.0,
    tier: 'advanced',
    riparian: 0.35,
    tailDep: 0.66,
    theta: 2.51,
    bLow: 0.095,
    bQual: 0.128,
    bComp: 0.194,
    nObs: 9840,
  },
  {
    basinId: 'BAS_RHINE',
    name: 'Rhine Basin',
    metroCity: 'Rotterdam · Cologne',
    regionIso: 'DEU',
    climateZone: 'Temperate Maritime',
    archetype: 'temperate_multitrib',
    hemisphere: 'north',
    monsoonPeakMonth: 3,
    reservoirDefault: 0.18,
    lat: 50.1,
    lon: 7.8,
    areaKm2: 185000,
    popM: 58.2,
    baseQ: 340,
    meanT: 12.5,
    tier: 'advanced',
    riparian: 0.56,
    tailDep: 0.39,
    theta: 1.54,
    bLow: 0.056,
    bQual: 0.072,
    bComp: 0.104,
    nObs: 15240,
  },
  // Extended 12 Global Metro-Linked River Basins
  {
    basinId: 'BAS_TIGRIS',
    name: 'Tigris–Euphrates',
    metroCity: 'Baghdad · Basra',
    regionIso: 'IRQ',
    climateZone: 'Arid Subtropical',
    archetype: 'arid_endorheic',
    hemisphere: 'north',
    monsoonPeakMonth: 4,
    reservoirDefault: 0.44,
    lat: 33.3,
    lon: 44.4,
    areaKm2: 879790,
    popM: 54.6,
    baseQ: 135,
    meanT: 25.8,
    tier: 'basic',
    riparian: 0.12,
    tailDep: 0.71,
    theta: 2.74,
    bLow: 0.168,
    bQual: 0.214,
    bComp: 0.318,
    nObs: 11200,
  },
  {
    basinId: 'BAS_NIGER',
    name: 'Niger Basin',
    metroCity: 'Niamey · Lokoja',
    regionIso: 'NGA',
    climateZone: 'Sahelian Tropical',
    archetype: 'tropical_savanna',
    hemisphere: 'equatorial',
    monsoonPeakMonth: 9,
    reservoirDefault: 0.28,
    lat: 12.6,
    lon: 3.1,
    areaKm2: 2117700,
    popM: 142.0,
    baseQ: 240,
    meanT: 28.6,
    tier: 'basic',
    riparian: 0.26,
    tailDep: 0.62,
    theta: 2.30,
    bLow: 0.156,
    bQual: 0.196,
    bComp: 0.288,
    nObs: 13900,
  },
  {
    basinId: 'BAS_MEKONG',
    name: 'Mekong Basin',
    metroCity: 'Phnom Penh · Ho Chi Minh',
    regionIso: 'VNM',
    climateZone: 'Tropical Monsoon',
    archetype: 'monsoon_delta',
    hemisphere: 'equatorial',
    monsoonPeakMonth: 9,
    reservoirDefault: 0.34,
    lat: 12.2,
    lon: 105.4,
    areaKm2: 795000,
    popM: 70.2,
    baseQ: 470,
    meanT: 27.4,
    tier: 'conventional',
    riparian: 0.44,
    tailDep: 0.55,
    theta: 2.02,
    bLow: 0.118,
    bQual: 0.152,
    bComp: 0.218,
    nObs: 14100,
  },
  {
    basinId: 'BAS_YANGTZE',
    name: 'Yangtze Basin',
    metroCity: 'Wuhan · Shanghai',
    regionIso: 'CHN',
    climateZone: 'Humid Subtropical',
    archetype: 'monsoon_delta',
    hemisphere: 'north',
    monsoonPeakMonth: 7,
    reservoirDefault: 0.45,
    lat: 30.6,
    lon: 114.3,
    areaKm2: 1808500,
    popM: 452.0,
    baseQ: 640,
    meanT: 18.8,
    tier: 'conventional',
    riparian: 0.36,
    tailDep: 0.52,
    theta: 1.92,
    bLow: 0.104,
    bQual: 0.146,
    bComp: 0.204,
    nObs: 19200,
  },
  {
    basinId: 'BAS_YELLOW',
    name: 'Yellow River (Huang He)',
    metroCity: 'Zhengzhou · Jinan',
    regionIso: 'CHN',
    climateZone: 'Semi-Arid Loess',
    archetype: 'snowmelt_cascade',
    hemisphere: 'north',
    monsoonPeakMonth: 7,
    reservoirDefault: 0.46,
    lat: 35.8,
    lon: 114.2,
    areaKm2: 752443,
    popM: 126.4,
    baseQ: 125,
    meanT: 15.2,
    tier: 'conventional',
    riparian: 0.19,
    tailDep: 0.67,
    theta: 2.54,
    bLow: 0.142,
    bQual: 0.184,
    bComp: 0.264,
    nObs: 15400,
  },
  {
    basinId: 'BAS_DANUBE',
    name: 'Danube Basin',
    metroCity: 'Vienna · Belgrade · Bucharest',
    regionIso: 'ROU',
    climateZone: 'Temperate Continental',
    archetype: 'temperate_multitrib',
    hemisphere: 'north',
    monsoonPeakMonth: 5,
    reservoirDefault: 0.24,
    lat: 45.2,
    lon: 20.5,
    areaKm2: 801463,
    popM: 83.0,
    baseQ: 390,
    meanT: 13.8,
    tier: 'advanced',
    riparian: 0.49,
    tailDep: 0.43,
    theta: 1.64,
    bLow: 0.062,
    bQual: 0.080,
    bComp: 0.114,
    nObs: 15800,
  },
  {
    basinId: 'BAS_RIOGRANDE',
    name: 'Rio Grande / Bravo',
    metroCity: 'El Paso · Monterrey',
    regionIso: 'MEX',
    climateZone: 'Arid Desert',
    archetype: 'arid_endorheic',
    hemisphere: 'north',
    monsoonPeakMonth: 8,
    reservoirDefault: 0.50,
    lat: 27.5,
    lon: -101.2,
    areaKm2: 472000,
    popM: 16.8,
    baseQ: 82,
    meanT: 22.8,
    tier: 'conventional',
    riparian: 0.21,
    tailDep: 0.66,
    theta: 2.49,
    bLow: 0.128,
    bQual: 0.166,
    bComp: 0.242,
    nObs: 10600,
  },
  {
    basinId: 'BAS_PARANA',
    name: 'Paraná–La Plata',
    metroCity: 'Rosario · Buenos Aires',
    regionIso: 'ARG',
    climateZone: 'Subtropical Pampas',
    archetype: 'temperate_multitrib',
    hemisphere: 'south',
    monsoonPeakMonth: 2,
    reservoirDefault: 0.36,
    lat: -29.8,
    lon: -59.5,
    areaKm2: 2582672,
    popM: 102.0,
    baseQ: 520,
    meanT: 21.4,
    tier: 'conventional',
    riparian: 0.42,
    tailDep: 0.51,
    theta: 1.88,
    bLow: 0.106,
    bQual: 0.138,
    bComp: 0.198,
    nObs: 14900,
  },
  {
    basinId: 'BAS_SAOFRANC',
    name: 'São Francisco Basin',
    metroCity: 'Petrolina · Juazeiro',
    regionIso: 'BRA',
    climateZone: 'Semi-Arid Caatinga',
    archetype: 'tropical_savanna',
    hemisphere: 'south',
    monsoonPeakMonth: 1,
    reservoirDefault: 0.44,
    lat: -10.8,
    lon: -42.5,
    areaKm2: 639219,
    popM: 15.6,
    baseQ: 165,
    meanT: 26.2,
    tier: 'conventional',
    riparian: 0.28,
    tailDep: 0.60,
    theta: 2.22,
    bLow: 0.124,
    bQual: 0.160,
    bComp: 0.232,
    nObs: 11400,
  },
  {
    basinId: 'BAS_ZAMBEZI',
    name: 'Zambezi Basin',
    metroCity: 'Lusaka · Tete · Beira',
    regionIso: 'MOZ',
    climateZone: 'Tropical Wet-Dry',
    archetype: 'tropical_savanna',
    hemisphere: 'south',
    monsoonPeakMonth: 2,
    reservoirDefault: 0.40,
    lat: -16.2,
    lon: 29.8,
    areaKm2: 1390000,
    popM: 42.5,
    baseQ: 265,
    meanT: 24.8,
    tier: 'basic',
    riparian: 0.46,
    tailDep: 0.56,
    theta: 2.06,
    bLow: 0.144,
    bQual: 0.174,
    bComp: 0.258,
    nObs: 10800,
  },
  {
    basinId: 'BAS_ORANGE',
    name: 'Orange–Vaal Basin',
    metroCity: 'Johannesburg · Kimberley',
    regionIso: 'ZAF',
    climateZone: 'Semi-Arid Highland',
    archetype: 'arid_endorheic',
    hemisphere: 'south',
    monsoonPeakMonth: 2,
    reservoirDefault: 0.52,
    lat: -28.8,
    lon: 23.4,
    areaKm2: 973000,
    popM: 19.4,
    baseQ: 110,
    meanT: 19.8,
    tier: 'conventional',
    riparian: 0.22,
    tailDep: 0.63,
    theta: 2.36,
    bLow: 0.126,
    bQual: 0.168,
    bComp: 0.244,
    nObs: 11100,
  },
  {
    basinId: 'BAS_AMAZON',
    name: 'Amazon–Tapajós',
    metroCity: 'Manaus · Santarém',
    regionIso: 'BRA',
    climateZone: 'Equatorial Rainforest',
    archetype: 'monsoon_delta',
    hemisphere: 'equatorial',
    monsoonPeakMonth: 5,
    reservoirDefault: 0.10,
    lat: -3.4,
    lon: -60.2,
    areaKm2: 6112000,
    popM: 34.0,
    baseQ: 760,
    meanT: 27.6,
    tier: 'basic',
    riparian: 0.72,
    tailDep: 0.41,
    theta: 1.58,
    bLow: 0.112,
    bQual: 0.136,
    bComp: 0.188,
    nObs: 12600,
  },
];

export const GLOBAL_BASINS: BasinProfile[] = BASIN_SEEDS.map((s) => ({
  basinId: s.basinId,
  name: s.name,
  metroCity: s.metroCity,
  regionIso: s.regionIso,
  climateZone: s.climateZone,
  archetype: s.archetype,
  hemisphere: s.hemisphere,
  monsoonPeakMonth: s.monsoonPeakMonth,
  reservoirBufferingDefault: s.reservoirDefault,
  lat: s.lat,
  lon: s.lon,
  hydroAtlasAreaKm2: s.areaKm2,
  populationMillions: s.popM,
  defaultTreatmentTier: s.tier,
  defaultRiparianShare: s.riparian,
  baseUpperTailDep: s.tailDep,
  copulaThetaBase: s.theta,
  reaches: buildReaches(s.basinId, s.baseQ, s.meanT, s.archetype),
  baseBetaLowFlow: s.bLow,
  baseBetaQual: s.bQual,
  baseBetaCompound: s.bComp,
  nObsPanel: s.nObs,
}));

export const CITY_TO_BASIN_INDEX: Record<string, string> = {
  karachi: 'BAS_INDUS',
  lahore: 'BAS_INDUS',
  islamabad: 'BAS_INDUS',
  pakistan: 'BAS_INDUS',
  delhi: 'BAS_GANGES',
  kolkata: 'BAS_GANGES',
  varanasi: 'BAS_GANGES',
  dhaka: 'BAS_GANGES',
  india: 'BAS_GANGES',
  bangladesh: 'BAS_GANGES',
  accra: 'BAS_VOLTA',
  kumasi: 'BAS_VOLTA',
  tamale: 'BAS_VOLTA',
  ghana: 'BAS_VOLTA',
  ouagadougou: 'BAS_VOLTA',
  cairo: 'BAS_NILE',
  khartoum: 'BAS_NILE',
  alexandria: 'BAS_NILE',
  egypt: 'BAS_NILE',
  sudan: 'BAS_NILE',
  phoenix: 'BAS_COLORAD',
  'las vegas': 'BAS_COLORAD',
  'los angeles': 'BAS_COLORAD',
  denver: 'BAS_COLORAD',
  'st. louis': 'BAS_MISSISS',
  'new orleans': 'BAS_MISSISS',
  chicago: 'BAS_MISSISS',
  memphis: 'BAS_MISSISS',
  adelaide: 'BAS_MURRAY',
  melbourne: 'BAS_MURRAY',
  mildura: 'BAS_MURRAY',
  australia: 'BAS_MURRAY',
  rotterdam: 'BAS_RHINE',
  cologne: 'BAS_RHINE',
  frankfurt: 'BAS_RHINE',
  basel: 'BAS_RHINE',
  germany: 'BAS_RHINE',
  netherlands: 'BAS_RHINE',
  baghdad: 'BAS_TIGRIS',
  basra: 'BAS_TIGRIS',
  iraq: 'BAS_TIGRIS',
  niamey: 'BAS_NIGER',
  lokoja: 'BAS_NIGER',
  lagos: 'BAS_NIGER',
  nigeria: 'BAS_NIGER',
  bamako: 'BAS_NIGER',
  'phnom penh': 'BAS_MEKONG',
  'ho chi minh': 'BAS_MEKONG',
  bangkok: 'BAS_MEKONG',
  vietnam: 'BAS_MEKONG',
  wuhan: 'BAS_YANGTZE',
  shanghai: 'BAS_YANGTZE',
  chongqing: 'BAS_YANGTZE',
  zhengzhou: 'BAS_YELLOW',
  jinan: 'BAS_YELLOW',
  beijing: 'BAS_YELLOW',
  vienna: 'BAS_DANUBE',
  belgrade: 'BAS_DANUBE',
  bucharest: 'BAS_DANUBE',
  budapest: 'BAS_DANUBE',
  'el paso': 'BAS_RIOGRANDE',
  monterrey: 'BAS_RIOGRANDE',
  mexico: 'BAS_RIOGRANDE',
  rosario: 'BAS_PARANA',
  'buenos aires': 'BAS_PARANA',
  'sao paulo': 'BAS_PARANA',
  argentina: 'BAS_PARANA',
  petrolina: 'BAS_SAOFRANC',
  juazeiro: 'BAS_SAOFRANC',
  lusaka: 'BAS_ZAMBEZI',
  tete: 'BAS_ZAMBEZI',
  beira: 'BAS_ZAMBEZI',
  zambia: 'BAS_ZAMBEZI',
  mozambique: 'BAS_ZAMBEZI',
  johannesburg: 'BAS_ORANGE',
  kimberley: 'BAS_ORANGE',
  'south africa': 'BAS_ORANGE',
  manaus: 'BAS_AMAZON',
  santarem: 'BAS_AMAZON',
  brazil: 'BAS_AMAZON',
};

export function findMatchingBasins(query: string, allBasins: BasinProfile[]): {
  matches: BasinProfile[];
  matchedCityHint: string | null;
} {
  const q = query.trim().toLowerCase();
  if (!q) return { matches: allBasins, matchedCityHint: null };

  const cityHits = new Set<string>();
  let matchedCityHint: string | null = null;
  for (const [city, basinId] of Object.entries(CITY_TO_BASIN_INDEX)) {
    if (city.includes(q) || q.includes(city)) {
      cityHits.add(basinId);
      if (!matchedCityHint) matchedCityHint = city;
    }
  }

  const matches = allBasins.filter(
    (b) =>
      cityHits.has(b.basinId) ||
      b.name.toLowerCase().includes(q) ||
      b.metroCity.toLowerCase().includes(q) ||
      b.regionIso.toLowerCase().includes(q) ||
      b.climateZone.toLowerCase().includes(q)
  );
  return { matches, matchedCityHint };
}

export function getBasinById(basinId: string, customBasins: BasinProfile[] = []): BasinProfile {
  const all = [...customBasins, ...GLOBAL_BASINS];
  return all.find((b) => b.basinId === basinId) ?? GLOBAL_BASINS[0];
}

export const CUSTOM_BASIN_CSV_TEMPLATE = `basin_id,basin_name,metro_city,region_iso,lat,lon,reach_suffix,reach_name,upstream_suffixes,length_km,velocity_ms,base_runoff_m3s,mean_temp_c,point_mult,nonpoint_mult
BAS_CUSTOM,Custom Watershed,Metro Intake,USA,34.0,-118.2,R1,Upper Ag Headwater,,45,0.85,38,21.5,0.35,1.25
BAS_CUSTOM,Custom Watershed,Metro Intake,USA,34.0,-118.2,R2,Mountain Headwater,,40,0.92,34,19.0,0.25,1.05
BAS_CUSTOM,Custom Watershed,Metro Intake,USA,34.0,-118.2,R3,Midstream Confluence,R1|R2,62,1.05,42,23.0,1.40,1.15
BAS_CUSTOM,Custom Watershed,Metro Intake,USA,34.0,-118.2,R4,Dairy Creek Tributary,,50,0.82,28,22.5,0.70,1.35
BAS_CUSTOM,Custom Watershed,Metro Intake,USA,34.0,-118.2,R5,Municipal River Intake,R3|R4,70,1.15,24,24.2,1.90,0.95`;

/**
 * Parses a user-uploaded reach topology CSV into a full BasinProfile
 * ready for Layer 1 mass-balance simulation and pytest verification.
 */
export function parseCustomBasinCsv(csvText: string): { basin?: BasinProfile; error?: string } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 3) {
    return { error: 'CSV must include a header row and at least 2 reach rows.' };
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idx = (name: string) => headers.indexOf(name);
  const reqCols = ['basin_id', 'reach_suffix', 'length_km', 'velocity_ms', 'base_runoff_m3s'];
  for (const col of reqCols) {
    if (idx(col) === -1) {
      return { error: `Missing required CSV column: ${col}` };
    }
  }

  const rows = lines.slice(1).map((line) => line.split(',').map((v) => v.trim()));
  const first = rows[0];
  const basinId = first[idx('basin_id')] || 'BAS_CUSTOM';
  const basinName = idx('basin_name') >= 0 && first[idx('basin_name')] ? first[idx('basin_name')] : basinId;
  const metroCity = idx('metro_city') >= 0 && first[idx('metro_city')] ? first[idx('metro_city')] : 'Custom Intake';
  const regionIso = idx('region_iso') >= 0 && first[idx('region_iso')] ? first[idx('region_iso')].toUpperCase() : 'USR';
  const lat = idx('lat') >= 0 ? Number(first[idx('lat')]) || 20 : 20;
  const lon = idx('lon') >= 0 ? Number(first[idx('lon')]) || 0 : 0;

  // Position up to 5-8 nodes nicely across the 780x375 DAG canvas by topological depth
  const rawReaches = rows.map((r, i) => {
    const suffix = r[idx('reach_suffix')] || `R${i + 1}`;
    const upRaw = idx('upstream_suffixes') >= 0 ? r[idx('upstream_suffixes')] : '';
    const upstreamSuffixes = upRaw
      ? upRaw
          .split(/[|;]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    return {
      suffix,
      reachId: `${basinId}_${suffix}`,
      name: idx('reach_name') >= 0 && r[idx('reach_name')] ? r[idx('reach_name')] : `Reach ${suffix}`,
      upstreamSuffixes,
      lengthKm: Math.max(5, Number(r[idx('length_km')]) || 50),
      velocityMs: Math.max(0.15, Number(r[idx('velocity_ms')]) || 0.9),
      localQ: Math.max(2, Number(r[idx('base_runoff_m3s')]) || 35),
      meanTempC: idx('mean_temp_c') >= 0 ? Number(r[idx('mean_temp_c')]) || 22 : 22,
      pointMult: idx('point_mult') >= 0 ? Number(r[idx('point_mult')]) || 0.8 : 0.8,
      nonpointMult: idx('nonpoint_mult') >= 0 ? Number(r[idx('nonpoint_mult')]) || 1.1 : 1.1,
    };
  });

  // Topological sort & depth calculation for clean left-to-right DAG coordinates
  const depthMap: Record<string, number> = {};
  const bySuffix = new Map(rawReaches.map((r) => [r.suffix, r]));
  const computeDepth = (suf: string, visiting = new Set<string>()): number => {
    if (depthMap[suf] !== undefined) return depthMap[suf];
    if (visiting.has(suf)) return -1; // cycle
    visiting.add(suf);
    const node = bySuffix.get(suf);
    if (!node || node.upstreamSuffixes.length === 0) {
      depthMap[suf] = 0;
      return 0;
    }
    let maxD = 0;
    for (const u of node.upstreamSuffixes) {
      const d = computeDepth(u, new Set(visiting));
      if (d < 0) return -1;
      maxD = Math.max(maxD, d + 1);
    }
    depthMap[suf] = maxD;
    return maxD;
  };

  for (const r of rawReaches) {
    if (computeDepth(r.suffix) < 0) {
      return { error: 'Uploaded river network contains a cycle; AquaCascade requires a valid DAG.' };
    }
  }

  const maxDepth = Math.max(1, ...Object.values(depthMap));
  const sorted = [...rawReaches].sort((a, b) => depthMap[a.suffix] - depthMap[b.suffix]);
  const perColCounts: Record<number, number> = {};
  const perColSeen: Record<number, number> = {};
  for (const r of sorted) {
    const d = depthMap[r.suffix];
    perColCounts[d] = (perColCounts[d] ?? 0) + 1;
  }

  const totalQ = sorted.reduce((s, r) => s + r.localQ, 0);
  const reaches: ReachNode[] = sorted.map((r, index) => {
    const d = depthMap[r.suffix];
    const seen = perColSeen[d] ?? 0;
    perColSeen[d] = seen + 1;
    const count = perColCounts[d];
    const x = 112 + (d / maxDepth) * 530;
    const y = count === 1 ? 188 : 88 + (seen / (count - 1)) * 214;
    const isLast = index === sorted.length - 1;
    return {
      reachId: r.reachId,
      name: r.name,
      role: isLast ? 'intake' : d === 0 ? 'headwater' : 'confluence',
      upstreamIds: r.upstreamSuffixes.map((u) => `${basinId}_${u}`),
      x,
      y,
      lengthKm: r.lengthKm,
      velocityMs: r.velocityMs,
      baseLocalRunoffM3s: r.localQ,
      baseWithdrawalM3s: r.localQ * 0.24,
      baseTempC: r.meanTempC,
      baseLoadTds: r.pointMult,
      baseLoadNitrate: r.nonpointMult,
      baseLoadPathogen: r.localQ / Math.max(1, totalQ),
      wastewaterShare: r.pointMult / (r.pointMult + r.nonpointMult),
    };
  });

  const basin: BasinProfile = {
    basinId,
    name: basinName,
    metroCity,
    regionIso,
    climateZone: 'User-Uploaded Watershed',
    archetype: 'temperate_multitrib',
    hemisphere: lat > 10 ? 'north' : lat < -10 ? 'south' : 'equatorial',
    monsoonPeakMonth: lat >= 0 ? 7 : 1,
    reservoirBufferingDefault: 0.25,
    lat,
    lon,
    hydroAtlasAreaKm2: Math.round(totalQ * 3200),
    populationMillions: 12.5,
    defaultTreatmentTier: 'conventional',
    defaultRiparianShare: 0.25,
    baseUpperTailDep: 0.61,
    copulaThetaBase: 2.28,
    reaches,
    baseBetaLowFlow: 0.135,
    baseBetaQual: 0.178,
    baseBetaCompound: 0.262,
    nObsPanel: reaches.length * 120,
    isCustom: true,
  };

  return { basin };
}
