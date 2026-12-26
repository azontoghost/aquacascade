import React, { useMemo, useState } from 'react';
import { BookmarkPlus, Check, ImageDown, Link2, RotateCcw, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { findMatchingBasins, GLOBAL_BASINS } from '../model/basins';
import { WARMING_PROFILES } from '../model/cascadeEngine';
import {
  BasinProfile,
  HypothesisStatus,
  RiskCardAspect,
  ScenarioBookmark,
  ScenarioParams,
  TreatmentTier,
  VelocityMode,
  WarmingScenario,
} from '../model/types';
import { GlossaryTerm } from './GlossaryTerm';

interface ControlSidebarProps {
  params: ScenarioParams;
  customBasins: BasinProfile[];
  bookmarks: ScenarioBookmark[];
  hypotheses: HypothesisStatus;
  massBalanceErrorPct: number;
  linkCopied: boolean;
  riskCardAspect: RiskCardAspect;
  onChangeRiskCardAspect: (aspect: RiskCardAspect) => void;
  onChange: (next: ScenarioParams) => void;
  onBasinChange: (basinId: string) => void;
  onApplyPreset: (preset: 'baseline' | 'compound' | 'firstflush' | 'restored') => void;
  onSaveBookmark: () => void;
  onLoadBookmark: (b: ScenarioBookmark) => void;
  onDeleteBookmark: (id: string) => void;
  onDownloadRiskCard: () => void;
  onCopyShareLink: () => void;
  onReset: () => void;
}

const TREATMENT_TIERS: Array<{ id: TreatmentTier; label: string }> = [
  { id: 'basic', label: 'Basic' },
  { id: 'conventional', label: 'Conventional' },
  { id: 'advanced', label: 'Advanced' },
];

const WARMING_OPTIONS: WarmingScenario[] = ['historical', 'ssp15', 'ssp20', 'ssp30'];

const VELOCITY_OPTIONS: Array<{ id: VelocityMode; label: string }> = [
  { id: 'leopold', label: 'Leopold–Maddock' },
  { id: 'constant', label: 'Constant v₀' },
];

export const ControlSidebar: React.FC<ControlSidebarProps> = ({
  params,
  customBasins,
  bookmarks,
  hypotheses,
  massBalanceErrorPct,
  linkCopied,
  riskCardAspect,
  onChangeRiskCardAspect,
  onChange,
  onBasinChange,
  onApplyPreset,
  onSaveBookmark,
  onLoadBookmark,
  onDeleteBookmark,
  onDownloadRiskCard,
  onCopyShareLink,
  onReset,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const allBasins = useMemo(() => [...customBasins, ...GLOBAL_BASINS], [customBasins]);

  const { matches: filteredBasins, matchedCityHint } = useMemo(
    () => findMatchingBasins(searchQuery, allBasins),
    [allBasins, searchQuery]
  );

  const activeBasin = allBasins.find((b) => b.basinId === params.basinId) ?? allBasins[0];

  const update = <K extends keyof ScenarioParams>(key: K, value: ScenarioParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  return (
    <>
      {/* Mobile / Tablet Compact Sticky Bar */}
      <div className="lg:hidden sticky top-14 z-20 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
            {activeBasin.name}
          </div>
          <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
            H1: +{hypotheses.h1UnderestimationPct.toFixed(0)}% · H2: {hypotheses.h2FirstFlushRatio.toFixed(2)}×
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[var(--accent-red)] rounded-xs shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Scenario Controls
        </button>
      </div>

      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/55"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`${
          mobileOpen ? 'fixed inset-y-0 left-0 z-50 w-[330px] max-w-[90vw] overflow-y-auto shadow-2xl' : 'hidden'
        } lg:flex lg:static lg:w-[348px] shrink-0 bg-[var(--bg-surface)] border-b lg:border-b-0 lg:border-r border-[var(--border-hairline)] flex-col`}
      >
        <div className="lg:hidden flex items-center justify-between px-5 py-3 border-b border-[var(--border-hairline)]">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Scenario Controls
          </span>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close scenario controls"
            className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

      {/* Basin Selection with Metro/City Search */}
      <div className="p-5 border-b border-[var(--border-hairline)]">
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="basin-select" className="text-xs font-semibold text-[var(--text-secondary)]">
            River Basin ({allBasins.length} Global Networks)
          </label>
          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
            {activeBasin.regionIso}
            {activeBasin.isCustom ? ' · Custom' : ''}
          </span>
        </div>

        {/* Search input for rapid basin/metro lookup */}
        <div className="relative mb-2">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search basin, city, or country (e.g. Kumasi, Delhi)…"
            aria-label="Filter river basins"
            className="w-full h-8 pl-8 pr-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs focus:outline-none focus:border-[var(--accent-red)]"
          />
        </div>
        {matchedCityHint && (
          <div className="mb-2 text-[11px] text-[var(--accent-red)] font-medium">
            Matched city/country lookup: <span className="capitalize">{matchedCityHint}</span>
          </div>
        )}

        <select
          id="basin-select"
          value={params.basinId}
          onChange={(e) => onBasinChange(e.target.value)}
          className="w-full h-9 px-2.5 text-sm font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs focus:outline-none focus:border-[var(--accent-red)]"
        >
          {filteredBasins.length === 0 ? (
            <option value={activeBasin.basinId}>{activeBasin.name} (No match)</option>
          ) : (
            filteredBasins.map((b) => (
              <option key={b.basinId} value={b.basinId}>
                {b.name} — {b.metroCity.split('·')[0].trim()} ({b.regionIso})
              </option>
            ))
          )}
        </select>

        <div className="mt-2.5 text-xs text-[var(--text-secondary)] truncate">
          {activeBasin.metroCity}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>{activeBasin.climateZone}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{activeBasin.populationMillions.toFixed(1)}M pop</span>
        </div>

        {/* Scenario Presets */}
        <div className="mt-4">
          <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2">Scenario Presets</div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onApplyPreset('baseline')}
              className="px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors text-left whitespace-nowrap truncate"
            >
              Seasonal Baseline
            </button>
            <button
              type="button"
              onClick={() => onApplyPreset('compound')}
              className="px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors text-left whitespace-nowrap truncate"
            >
              Compound Drought
            </button>
            <button
              type="button"
              onClick={() => onApplyPreset('firstflush')}
              className="px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors text-left whitespace-nowrap truncate"
            >
              Post-Drought Flush
            </button>
            <button
              type="button"
              onClick={() => onApplyPreset('restored')}
              className="px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors text-left whitespace-nowrap truncate"
            >
              Restored Buffer
            </button>
          </div>
        </div>
      </div>

      {/* Climate Warming Projection & Velocity Physics */}
      <div className="p-5 border-b border-[var(--border-hairline)] space-y-4">
        <div>
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Climate Warming Regime
            </span>
            <span className="text-[11px] font-mono text-[var(--accent-red)]">
              {WARMING_PROFILES[params.warmingScenario].shortLabel}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1 p-1 bg-[var(--bg-inset)] rounded-xs">
            {WARMING_OPTIONS.map((w) => {
              const active = params.warmingScenario === w;
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => update('warmingScenario', w)}
                  className={`py-1.5 px-1.5 text-[11px] font-mono font-medium rounded-xs transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--accent-red)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {WARMING_PROFILES[w].shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Advection Velocity (<GlossaryTerm term="leopold">v_eff</GlossaryTerm>)
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--bg-inset)] rounded-xs">
            {VELOCITY_OPTIONS.map((v) => {
              const active = params.velocityMode === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => update('velocityMode', v.id)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Hydro-Climatic Forcing Parameters */}
      <div className="p-5 border-b border-[var(--border-hairline)] space-y-4">
        <div className="text-xs font-semibold text-[var(--text-secondary)]">Hydro-Climatic Forcing</div>

        <div>
          <div className="flex items-baseline justify-between mb-1.5">
            <label htmlFor="slider-lowflow" className="text-xs font-medium text-[var(--text-primary)]">
              Low-Flow Deficit (ΔQ)
            </label>
            <span className="text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              −{params.lowFlowDeficitPct}%
            </span>
          </div>
          <input
            id="slider-lowflow"
            type="range"
            min={0}
            max={75}
            step={1}
            value={params.lowFlowDeficitPct}
            onChange={(e) => update('lowFlowDeficitPct', Number(e.target.value))}
            className="sci-slider"
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between mb-1.5">
            <label htmlFor="slider-heatwave" className="text-xs font-medium text-[var(--text-primary)]">
              Heatwave Thermal Anomaly (ΔT)
            </label>
            <span className="text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              +{params.heatwaveDeltaC.toFixed(1)} °C
            </span>
          </div>
          <input
            id="slider-heatwave"
            type="range"
            min={0}
            max={6}
            step={0.2}
            value={params.heatwaveDeltaC}
            onChange={(e) => update('heatwaveDeltaC', Number(e.target.value))}
            className="sci-slider"
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between mb-1.5">
            <label htmlFor="slider-dryspell" className="text-xs font-medium text-[var(--text-primary)]">
              Antecedent Dry Spell (D_dry)
            </label>
            <span className="text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {params.drySpellDays} days
            </span>
          </div>
          <input
            id="slider-dryspell"
            type="range"
            min={10}
            max={120}
            step={2}
            value={params.drySpellDays}
            onChange={(e) => update('drySpellDays', Number(e.target.value))}
            className="sci-slider"
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between mb-1.5">
            <label htmlFor="slider-runoff" className="text-xs font-medium text-[var(--text-primary)]">
              Re-Wetting First-Flush Pulse (R)
            </label>
            <span className="text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {params.firstFlushRunoffMm} mm/d
            </span>
          </div>
          <input
            id="slider-runoff"
            type="range"
            min={10}
            max={85}
            step={1}
            value={params.firstFlushRunoffMm}
            onChange={(e) => update('firstFlushRunoffMm', Number(e.target.value))}
            className="sci-slider"
          />
        </div>
      </div>

      {/* Infrastructure & Riparian Buffering (H3) */}
      <div className="p-5 border-b border-[var(--border-hairline)] space-y-4">
        <div className="text-xs font-semibold text-[var(--text-secondary)]">Treatment &amp; Riparian Buffering</div>

        <div>
          <div className="text-xs font-medium text-[var(--text-primary)] mb-2">Municipal Treatment Tier</div>
          <div className="grid grid-cols-3 gap-1 p-1 bg-[var(--bg-inset)] rounded-xs">
            {TREATMENT_TIERS.map((tier) => {
              const active = params.treatmentTier === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => update('treatmentTier', tier.id)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tier.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between mb-1.5">
            <label htmlFor="slider-riparian" className="text-xs font-medium text-[var(--text-primary)]">
              Riparian Forest / Wetland Share
            </label>
            <span className="text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {Math.round(params.riparianShare * 100)}%
            </span>
          </div>
          <input
            id="slider-riparian"
            type="range"
            min={5}
            max={80}
            step={1}
            value={Math.round(params.riparianShare * 100)}
            onChange={(e) => update('riparianShare', Number(e.target.value) / 100)}
            className="sci-slider"
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between mb-1.5">
            <label htmlFor="slider-reservoir" className="text-xs font-medium text-[var(--text-primary)]">
              Reservoir Residence Buffering
            </label>
            <span className="text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {Math.round(params.reservoirBuffering * 100)}%
            </span>
          </div>
          <input
            id="slider-reservoir"
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(params.reservoirBuffering * 100)}
            onChange={(e) => update('reservoirBuffering', Number(e.target.value) / 100)}
            className="sci-slider"
          />
        </div>

        <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
          <span className="text-xs font-medium text-[var(--text-primary)]">
            Show 90% Uncertainty Ribbon
          </span>
          <input
            type="checkbox"
            checked={params.uncertaintyBand}
            onChange={(e) => update('uncertaintyBand', e.target.checked)}
            className="accent-[var(--accent-red)] w-3.5 h-3.5"
          />
        </label>
      </div>

      {/* Live Hypotheses Telemetry (H1, H2, H3) + Share / Reset Footer */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div>
          <div className="text-xs font-semibold text-[var(--text-secondary)] mb-3">
            Live Hypothesis Evaluation
          </div>

          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">H1. Scarcity Underestimation</div>
                <div className="text-xs text-[var(--text-muted)]">Target ≥ 30% during compound peak</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                  +{hypotheses.h1UnderestimationPct.toFixed(1)}%
                </div>
                <div
                  className={`text-xs font-medium ${
                    hypotheses.h1Confirmed ? 'text-[var(--accent-red)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {hypotheses.h1Confirmed ? '✓ Supported' : '— Below 30%'}
                </div>
              </div>
            </div>

            <div className="h-px bg-[var(--border-subtle)]" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">H2. First-Flush Amplification</div>
                <div className="text-xs text-[var(--text-muted)]">Actual vs. additive drought+flood</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                  {hypotheses.h2FirstFlushRatio.toFixed(2)}×
                </div>
                <div
                  className={`text-xs font-medium ${
                    hypotheses.h2Confirmed ? 'text-[var(--accent-red)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {hypotheses.h2Confirmed ? '✓ Nonlinear' : '— Near-linear'}
                </div>
              </div>
            </div>

            <div className="h-px bg-[var(--border-subtle)]" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">H3. Buffering Asymmetry</div>
                <div className="text-xs text-[var(--text-muted)]">Unbuffered vs. restored (≥ 2.0×)</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                  {hypotheses.h3AsymmetryRatio.toFixed(2)}×
                </div>
                <div
                  className={`text-xs font-medium ${
                    hypotheses.h3Confirmed ? 'text-[var(--accent-red)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {hypotheses.h3Confirmed ? '✓ Confirmed' : '— Below 2×'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Saved Scenario Bookmarks */}
        <div className="pt-3 border-t border-[var(--border-hairline)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Saved Scenarios ({bookmarks.length})
            </span>
            <button
              type="button"
              onClick={onSaveBookmark}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs"
            >
              <BookmarkPlus className="w-3 h-3 text-[var(--accent-red)]" />
              Save Current
            </button>
          </div>
          {bookmarks.length > 0 && (
            <div className="space-y-1 max-h-28 overflow-y-auto">
              {bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="flex items-center justify-between gap-1.5 px-2 py-1 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => onLoadBookmark(bm)}
                    className="text-left truncate flex-1 hover:text-[var(--accent-red)] font-medium"
                  >
                    {bm.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBookmark(bm.id)}
                    aria-label={`Delete bookmark ${bm.label}`}
                    className="text-[var(--text-muted)] hover:text-[var(--accent-red)] p-0.5"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Shareable Risk Card, Copy Permalink, Mass Balance & Reset */}
        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--text-muted)]">Brief format:</span>
            <div className="inline-flex items-center p-0.5 bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs">
              {(['16:9', '1:1', 'a4'] as RiskCardAspect[]).map((asp) => (
                <button
                  key={asp}
                  type="button"
                  onClick={() => onChangeRiskCardAspect(asp)}
                  className={`px-2 py-0.5 text-[10.5px] font-mono rounded-xs ${
                    riskCardAspect === asp
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {asp.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onDownloadRiskCard}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-white bg-[var(--accent-red)] hover:bg-[var(--accent-red-hover)] rounded-xs transition-colors whitespace-nowrap"
            >
              <ImageDown className="w-3.5 h-3.5" />
              Risk Brief PNG
            </button>
            <button
              type="button"
              onClick={onCopyShareLink}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap"
            >
              {linkCopied ? <Check className="w-3.5 h-3.5 text-[var(--accent-red)]" /> : <Link2 className="w-3.5 h-3.5" />}
              {linkCopied ? 'Link Copied' : 'Copy Link'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              Mass err: {massBalanceErrorPct.toExponential(1)}%
            </div>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>
      </div>
    </aside>
    </>
  );
};
