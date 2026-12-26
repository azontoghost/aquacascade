import React, { useMemo, useRef, useState } from 'react';
import { geoEqualEarth, geoGraticule10, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import countriesAtlas from 'world-atlas/countries-110m.json';
import { WARMING_PROFILES } from '../model/cascadeEngine';
import { BasinCopulaSummary, WarmingScenario } from '../model/types';
import { EDITORIAL_PALETTE, sampleEditorialHeatRampHex } from '../utils/editorialPalette';
import { downloadEditorialFigure300DpiPng, downloadSvgElement } from '../utils/exporters';
import { EditorialFigure } from './EditorialFigure';

interface GlobalRiskMapProps {
  summaries: BasinCopulaSummary[];
  activeBasinId: string;
  warmingScenario: WarmingScenario;
  uCrit: number;
  onSelectBasin: (basinId: string) => void;
}

const MAP_W = 1040;
const MAP_H = 510;

type MapRegion = 'global' | 'south_asia' | 'africa_mena' | 'americas' | 'eurasia';

const REGION_VIEWBOXES: Record<MapRegion, { label: string; viewBox: string }> = {
  global: { label: 'Global', viewBox: `0 0 ${MAP_W} ${MAP_H}` },
  south_asia: { label: 'South & East Asia', viewBox: '540 110 420 220' },
  africa_mena: { label: 'Africa & MENA', viewBox: '410 135 330 260' },
  americas: { label: 'Americas', viewBox: '100 90 380 320' },
  eurasia: { label: 'Europe', viewBox: '440 60 260 175' },
};

export const GlobalRiskMap: React.FC<GlobalRiskMapProps> = ({
  summaries,
  activeBasinId,
  warmingScenario,
  uCrit,
  onSelectBasin,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [region, setRegion] = useState<MapRegion>('global');

  // Build real Natural Earth 110m vector paths projected in Equal Earth (EPSG:8857), excluding Antarctica (id 010)
  const geoLayers = useMemo(() => {
    const topology = countriesAtlas as unknown as Topology<{
      countries: GeometryCollection<{ name?: string }>;
    }>;
    const fc = feature(topology, topology.objects.countries);
    const nonAntarctica = {
      type: 'FeatureCollection' as const,
      features: fc.features.filter((f) => String(f.id) !== '010'),
    };

    const projection = geoEqualEarth().fitExtent(
      [
        [18, 12],
        [MAP_W - 18, MAP_H - 12],
      ],
      { type: 'Sphere' }
    );
    const pathGen = geoPath(projection);

    const spherePath = pathGen({ type: 'Sphere' }) ?? '';
    const graticulePath = pathGen(geoGraticule10()) ?? '';

    // Equator (0°) and Tropics of Cancer (+23.436°) & Capricorn (-23.436°)
    const buildParallel = (lat: number) => {
      const coords: Array<[number, number]> = [];
      for (let lon = -180; lon <= 180; lon += 4) {
        coords.push([lon, lat]);
      }
      return (
        pathGen({
          type: 'LineString',
          coordinates: coords,
        }) ?? ''
      );
    };

    const countryPaths = nonAntarctica.features.map((f, idx) => ({
      key: String(f.id ?? idx),
      d: pathGen(f) ?? '',
    }));

    return {
      projection,
      spherePath,
      graticulePath,
      equatorPath: buildParallel(0),
      tropicNorthPath: buildParallel(23.436),
      tropicSouthPath: buildParallel(-23.436),
      countryPaths,
    };
  }, []);

  const maxBurden = useMemo(
    () => Math.max(...summaries.map((s) => s.compoundBurdenMean), 2.5),
    [summaries]
  );

  const projectedBasins = useMemo(() => {
    return summaries
      .map((b) => {
        const pt = geoLayers.projection([b.lon, b.lat]);
        if (!pt) return null;
        const normBurden = Math.min(1, Math.max(0.08, b.compoundBurdenMean / maxBurden));
        const radius = Math.max(6.2, Math.min(16.5, 4.5 + (b.scarcityAmpRatio - 1.0) * 18.5));
        return {
          ...b,
          px: pt[0],
          py: pt[1],
          color: sampleEditorialHeatRampHex(normBurden),
          radius,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [summaries, geoLayers, maxBurden]);

  // Global summary KPIs for the 3-module bottom dock
  const dockMetrics = useMemo(() => {
    const meanLambda =
      summaries.reduce((acc, s) => acc + s.upperTailDep, 0) / Math.max(1, summaries.length);
    const sortedRp = [...summaries].map((s) => s.rpJointAndYr).sort((a, b) => a - b);
    const medianRp = sortedRp[Math.floor(sortedRp.length / 2)] ?? 0;
    const highRiskCount = summaries.filter((s) => s.rpJointAndYr <= 18).length;
    return { meanLambda, medianRp, highRiskCount };
  }, [summaries]);

  // Top hotspot & active basin callout labels placed cleanly in ocean whitespace
  const activeNode = projectedBasins.find((b) => b.basinId === activeBasinId) ?? projectedBasins[0];
  const hoveredNode = projectedBasins.find((b) => b.basinId === hoveredId) ?? activeNode;

  const warmLabel = WARMING_PROFILES[warmingScenario].label;
  const kicker = `AQUACASCADE  ·  GLOBAL RIVER NETWORK COMPOUND RISK (${warmLabel.toUpperCase()})`;
  const title = 'Compound Quantity–Quality Cascade Burden Across Major Global River Basins';
  const subtitle = `Expected annual compound burden (color) and UWSI/PSI scarcity amplification (bubble area) at the ${Math.round(
    uCrit * 100
  )}th-percentile joint threshold (n = ${summaries.length} basins; click any basin to inspect).`;

  const handleExportSvg = () => {
    downloadSvgElement(
      svgRef.current,
      `aquacascade_equal_earth_risk_map_${warmingScenario}.svg`
    );
  };

  const handleExportPng = () => {
    downloadEditorialFigure300DpiPng({
      svgEl: svgRef.current,
      filename: `aquacascade_equal_earth_risk_map_${warmingScenario}_300dpi.png`,
      kicker,
      title,
      subtitle,
      panelTitle: 'A. Global Basin Compound Burden & Joint Tail Exposure (Equal Earth EPSG:8857)',
      sourceNote: 'Source: AquaCascade Coupled Transport–Econometrics–EVT Copula Pipeline; Natural Earth 110m.',
      methodNote: `Equal Earth (EPSG:8857) · u = ${uCrit.toFixed(2)} · 300 DPI`,
    });
  };

  return (
    <EditorialFigure
      kicker={kicker}
      title={title}
      subtitle={subtitle}
      panelTitle="A. Global Basin Compound Burden & Joint Tail Exposure (Equal Earth EPSG:8857)"
      sourceNote="Source: AquaCascade Coupled Transport–Econometrics–EVT Copula Pipeline; Natural Earth 110m boundaries."
      methodNote={`Equal Earth (EPSG:8857) · Antarctica excluded · u = ${uCrit.toFixed(2)}`}
      headerRight={
        <div className="inline-flex flex-wrap items-center gap-1 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs p-0.5 max-w-full">
          {(Object.keys(REGION_VIEWBOXES) as MapRegion[]).map((reg) => (
            <button
              key={reg}
              type="button"
              onClick={() => setRegion(reg)}
              className={`px-2 py-0.5 text-[10.5px] font-medium rounded-xs transition-colors whitespace-nowrap ${
                region === reg
                  ? 'bg-[#0f172a] text-[#ffffff]'
                  : 'text-[#475569] hover:text-[#0f172a]'
              }`}
            >
              {REGION_VIEWBOXES[reg].label}
            </button>
          ))}
        </div>
      }
      onExportSvg={handleExportSvg}
      onExportPng300={handleExportPng}
    >
      {/* Interactive Equal Earth Map SVG */}
      <div className="w-full overflow-x-auto bg-[#ffffff]">
        <svg
          ref={svgRef}
          viewBox={REGION_VIEWBOXES[region].viewBox}
          className="w-full h-auto min-w-[680px] select-none block"
          role="img"
          aria-label="Global Equal Earth river basin compound water scarcity risk map"
        >
          <defs>
            <clipPath id="equal-earth-sphere-clip">
              <path d={geoLayers.spherePath} />
            </clipPath>
          </defs>

          {/* Pure white figure canvas */}
          <rect width={MAP_W} height={MAP_H} fill={EDITORIAL_PALETTE.canvasWhite} />

          {/* Curved Equal Earth Globe Outline filled with soft glacial pearl-blue ocean (#eef4f8) */}
          <path
            d={geoLayers.spherePath}
            fill={EDITORIAL_PALETTE.oceanPearl}
            stroke={EDITORIAL_PALETTE.axisSpine}
            strokeWidth={0.95}
          />

          <g clipPath="url(#equal-earth-sphere-clip)">
            {/* Subtle Graticules (#cbd5e1) */}
            <path
              d={geoLayers.graticulePath}
              fill="none"
              stroke={EDITORIAL_PALETTE.graticule}
              strokeWidth={0.55}
              strokeOpacity={0.75}
            />

            {/* Dotted Antique-Gold Equator & Tropics (#b08d57) */}
            <path
              d={geoLayers.equatorPath}
              fill="none"
              stroke={EDITORIAL_PALETTE.goldHairline}
              strokeWidth={0.85}
              strokeDasharray="3 3"
              strokeOpacity={0.85}
            />
            <path
              d={geoLayers.tropicNorthPath}
              fill="none"
              stroke={EDITORIAL_PALETTE.goldHairline}
              strokeWidth={0.65}
              strokeDasharray="2 4"
              strokeOpacity={0.65}
            />
            <path
              d={geoLayers.tropicSouthPath}
              fill="none"
              stroke={EDITORIAL_PALETTE.goldHairline}
              strokeWidth={0.65}
              strokeDasharray="2 4"
              strokeOpacity={0.65}
            />

            {/* Real Natural Earth 110m Vector Country Polygons (White Borders, Neutral Alabaster Fill) */}
            <g>
              {geoLayers.countryPaths.map((c) => (
                <path
                  key={c.key}
                  d={c.d}
                  fill={EDITORIAL_PALETTE.landNeutral}
                  stroke="#ffffff"
                  strokeWidth={0.65}
                  strokeLinejoin="round"
                />
              ))}
            </g>

            {/* Equator / Tropic Micro-Labels in Pacific Ocean Whitespace */}
            <text
              x={84}
              y={254}
              fill={EDITORIAL_PALETTE.goldKicker}
              fontSize={9}
              fontFamily="IBM Plex Mono, monospace"
              opacity={0.85}
            >
              0° EQUATOR
            </text>
            <text
              x={112}
              y={173}
              fill={EDITORIAL_PALETTE.goldKicker}
              fontSize={8.5}
              fontFamily="IBM Plex Mono, monospace"
              opacity={0.75}
            >
              23.4°N
            </text>
            <text
              x={112}
              y={346}
              fill={EDITORIAL_PALETTE.goldKicker}
              fontSize={8.5}
              fontFamily="IBM Plex Mono, monospace"
              opacity={0.75}
            >
              23.4°S
            </text>

            {/* Basin Risk Bubbles */}
            {projectedBasins.map((b) => {
              const isSelected = b.basinId === activeBasinId;
              const isHovered = b.basinId === hoveredId;
              return (
                <g
                  key={b.basinId}
                  transform={`translate(${b.px.toFixed(1)}, ${b.py.toFixed(1)})`}
                  onClick={() => onSelectBasin(b.basinId)}
                  onMouseEnter={() => setHoveredId(b.basinId)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`Select ${b.name} basin`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectBasin(b.basinId);
                    }
                  }}
                >
                  {isSelected && (
                    <circle
                      r={b.radius + 5.5}
                      fill="none"
                      stroke={EDITORIAL_PALETTE.obsidian}
                      strokeWidth={1.6}
                      strokeDasharray="3 2"
                    />
                  )}
                  <circle
                    r={isHovered || isSelected ? b.radius + 1.5 : b.radius}
                    fill={b.color}
                    fillOpacity={0.92}
                    stroke={isSelected ? EDITORIAL_PALETTE.obsidian : '#ffffff'}
                    strokeWidth={isSelected ? 2 : 1.4}
                  />
                  {/* White-centered inner pin for active basin */}
                  {isSelected && (
                    <circle r={2.6} fill="#ffffff" stroke={EDITORIAL_PALETTE.obsidian} strokeWidth={1.2} />
                  )}
                </g>
              );
            })}

            {/* Clean White-Bordered Antique-Gold Callout Label for Active Basin with Leader Line */}
            {activeNode && (() => {
              const placeLeft = activeNode.px > MAP_W * 0.56;
              const boxW = 204;
              const boxH = 44;
              const bx = placeLeft
                ? Math.max(36, activeNode.px - boxW - 34)
                : Math.min(MAP_W - boxW - 36, activeNode.px + 34);
              const by = activeNode.py > MAP_H * 0.62
                ? Math.max(24, activeNode.py - boxH - 22)
                : Math.min(MAP_H - boxH - 24, activeNode.py + 18);
              const anchorX = placeLeft ? bx + boxW : bx;
              const anchorY = by + boxH / 2;

              return (
                <g pointerEvents="none">
                  <line
                    x1={activeNode.px}
                    y1={activeNode.py}
                    x2={anchorX}
                    y2={anchorY}
                    stroke={EDITORIAL_PALETTE.goldHairline}
                    strokeWidth={1.2}
                  />
                  <rect
                    x={bx}
                    y={by}
                    width={boxW}
                    height={boxH}
                    rx={3}
                    fill="#ffffff"
                    stroke={EDITORIAL_PALETTE.goldHairline}
                    strokeWidth={1.1}
                  />
                  <text
                    x={bx + 10}
                    y={by + 17}
                    fill={EDITORIAL_PALETTE.obsidian}
                    fontSize={11}
                    fontWeight={700}
                    fontFamily="Source Serif 4, Georgia, serif"
                  >
                    {activeNode.name} ({activeNode.regionIso})
                  </text>
                  <text
                    x={bx + 10}
                    y={by + 33}
                    fill={EDITORIAL_PALETTE.subtitleSlate}
                    fontSize={9.8}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    Burden {activeNode.compoundBurdenMean.toFixed(2)} · T_AND {activeNode.rpJointAndYr.toFixed(1)}y · λ_U {activeNode.upperTailDep.toFixed(2)}
                  </text>
                </g>
              );
            })()}
          </g>

          {/* Crisp Outer Globe Rim */}
          <path
            d={geoLayers.spherePath}
            fill="none"
            stroke={EDITORIAL_PALETTE.axisSpine}
            strokeWidth={0.95}
          />
        </svg>
      </div>

      {/* 3-Module Editorial Bottom Dock */}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Module 1: Slim Horizontal 6-Stop Sequential Colorbar */}
        <div className="lg:col-span-4 px-3.5 py-2.5 bg-[#ffffff] border border-[#d6d3cb] rounded-xs flex flex-col justify-between">
          <div className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[#0f172a]">Compound Risk Burden</span>
            <span className="font-mono text-[10px] text-[#64748b]">E[Burden] / yr</span>
          </div>
          <div className="mt-2">
            <div
              className="h-2.5 w-full rounded-[1px] border border-[#d6d3cb]"
              style={{
                background: `linear-gradient(90deg, ${EDITORIAL_PALETTE.heatRamp.join(', ')})`,
              }}
            />
            <div className="mt-1 flex justify-between text-[10px] font-mono tabular-nums text-[#475569]">
              <span>0.0</span>
              <span>{(maxBurden * 0.33).toFixed(1)}</span>
              <span>{(maxBurden * 0.67).toFixed(1)}</span>
              <span>{maxBurden.toFixed(1)}+</span>
            </div>
          </div>
        </div>

        {/* Module 2: Proportional Bubble Size Legend + Active Hover Readout */}
        <div className="lg:col-span-4 px-3.5 py-2.5 bg-[#ffffff] border border-[#d6d3cb] rounded-xs flex flex-col justify-between">
          <div className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[#0f172a]">Scarcity Amplification</span>
            <span className="font-mono text-[10px] text-[#64748b]">UWSI / PSI ratio</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[10.5px] font-mono tabular-nums text-[#475569]">
              <span className="inline-flex items-center gap-1">
                <svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="4.5" fill="#e5cca3" stroke="#94a3b8" strokeWidth="1" /></svg>
                1.1×
              </span>
              <span className="inline-flex items-center gap-1">
                <svg width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" fill="#d99252" stroke="#94a3b8" strokeWidth="1" /></svg>
                1.3×
              </span>
              <span className="inline-flex items-center gap-1">
                <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#b5383c" stroke="#94a3b8" strokeWidth="1" /></svg>
                1.5×
              </span>
            </div>
            {hoveredNode && (
              <div className="text-right text-[10.5px] truncate">
                <div className="font-semibold text-[#0f172a] truncate">{hoveredNode.name}</div>
                <div className="font-mono tabular-nums text-[#9f1d35]">
                  {hoveredNode.scarcityAmpRatio.toFixed(2)}× · {hoveredNode.metroCity.split('·')[0].trim()}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Module 3: Warm Alabaster Ivory (#f9f8f4) 3-Metric KPI Telemetry Card */}
        <div className="lg:col-span-4 px-3.5 py-2.5 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs grid grid-cols-3 gap-2 items-center">
          <div>
            <div className="text-[10px] font-medium text-[#64748b]">Mean λ_U</div>
            <div className="font-mono tabular-nums text-sm font-bold text-[#1d4e89] mt-0.5">
              {dockMetrics.meanLambda.toFixed(3)}
            </div>
          </div>
          <div className="border-x border-[#d6d3cb] px-2">
            <div className="text-[10px] font-medium text-[#64748b]">Median T_AND</div>
            <div className="font-mono tabular-nums text-sm font-bold text-[#9f1d35] mt-0.5">
              {dockMetrics.medianRp.toFixed(1)} yr
            </div>
          </div>
          <div className="pl-1">
            <div className="text-[10px] font-medium text-[#64748b]">High-Risk</div>
            <div className="font-mono tabular-nums text-sm font-bold text-[#0f172a] mt-0.5">
              {dockMetrics.highRiskCount}/{summaries.length}
            </div>
          </div>
        </div>
      </div>
    </EditorialFigure>
  );
};
