import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, BookOpen, Compass, Download, FileArchive, FlaskConical, Moon, Search, Sun } from 'lucide-react';
import { BasinCompareModal } from './components/BasinCompareModal';
import { CascadeEngineView } from './components/CascadeEngineView';
import { CiteModal } from './components/CiteModal';
import { CommandPalette } from './components/CommandPalette';
import { ControlSidebar } from './components/ControlSidebar';
import { CopulaView } from './components/CopulaView';
import { EconometricsView } from './components/EconometricsView';
import { GUIDED_TOUR_STEPS, GuidedTourBar } from './components/GuidedTourBar';
import { PipelineDataView } from './components/PipelineDataView';
import { ReplicationPreset, ReviewerReplicationModal } from './components/ReviewerReplicationModal';
import { getBasinById } from './model/basins';
import {
  buildParquetContractTables,
  exportRowsToCsv,
  runCascadeSimulation,
} from './model/cascadeEngine';
import {
  AudienceMode,
  BasinProfile,
  CascadeSimulationResult,
  CopulaFamily,
  EconometricsMode,
  RiskCardAspect,
  ScenarioBookmark,
  ScenarioParams,
  TreatmentTier,
  VelocityMode,
  WarmingScenario,
  WorkspaceTab,
} from './model/types';
import { downloadManuscriptPackZip, downloadRiskCardPng } from './utils/exporters';

const DEFAULT_PARAMS: ScenarioParams = {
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

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'cascade', label: 'Cascade Engine' },
  { id: 'econometrics', label: 'Econometrics' },
  { id: 'copulas', label: 'Vine Copulas' },
  { id: 'pipeline', label: 'Pipeline & Data' },
];

type ThemeMode = 'dark' | 'cream';

function readInitialStateFromUrl(): { params: ScenarioParams; tab: WorkspaceTab } {
  if (typeof window === 'undefined') {
    return { params: DEFAULT_PARAMS, tab: 'cascade' };
  }
  const sp = new URLSearchParams(window.location.search);
  const clamp = (v: number, min: number, max: number, fb: number) =>
    Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fb;

  const rawBasin = sp.get('basin');
  const basin = rawBasin ? getBasinById(rawBasin) : getBasinById(DEFAULT_PARAMS.basinId);

  const tierRaw = sp.get('tier');
  const treatmentTier: TreatmentTier =
    tierRaw === 'basic' || tierRaw === 'conventional' || tierRaw === 'advanced'
      ? tierRaw
      : rawBasin
        ? basin.defaultTreatmentTier
        : DEFAULT_PARAMS.treatmentTier;

  const warmRaw = sp.get('warm');
  const warmingScenario: WarmingScenario =
    warmRaw === 'historical' || warmRaw === 'ssp15' || warmRaw === 'ssp20' || warmRaw === 'ssp30'
      ? warmRaw
      : DEFAULT_PARAMS.warmingScenario;

  const velRaw = sp.get('vel');
  const velocityMode: VelocityMode =
    velRaw === 'leopold' || velRaw === 'constant' ? velRaw : DEFAULT_PARAMS.velocityMode;

  const tabRaw = sp.get('tab');
  const tab: WorkspaceTab =
    tabRaw === 'cascade' || tabRaw === 'econometrics' || tabRaw === 'copulas' || tabRaw === 'pipeline'
      ? tabRaw
      : 'cascade';

  return {
    tab,
    params: {
      basinId: basin.basinId,
      lowFlowDeficitPct: sp.has('drought')
        ? Math.round(clamp(Number(sp.get('drought')), 0, 75, DEFAULT_PARAMS.lowFlowDeficitPct))
        : DEFAULT_PARAMS.lowFlowDeficitPct,
      heatwaveDeltaC: sp.has('heat')
        ? Number(clamp(Number(sp.get('heat')), 0, 6, DEFAULT_PARAMS.heatwaveDeltaC).toFixed(1))
        : DEFAULT_PARAMS.heatwaveDeltaC,
      drySpellDays: sp.has('dry')
        ? Math.round(clamp(Number(sp.get('dry')), 10, 120, DEFAULT_PARAMS.drySpellDays))
        : DEFAULT_PARAMS.drySpellDays,
      firstFlushRunoffMm: sp.has('flush')
        ? Math.round(clamp(Number(sp.get('flush')), 10, 85, DEFAULT_PARAMS.firstFlushRunoffMm))
        : DEFAULT_PARAMS.firstFlushRunoffMm,
      treatmentTier,
      riparianShare: sp.has('riparian')
        ? Number(clamp(Number(sp.get('riparian')), 0.05, 0.8, DEFAULT_PARAMS.riparianShare).toFixed(2))
        : rawBasin
          ? basin.defaultRiparianShare
          : DEFAULT_PARAMS.riparianShare,
      warmingScenario,
      velocityMode,
      reservoirBuffering: sp.has('res')
        ? Number(clamp(Number(sp.get('res')), 0, 1, basin.reservoirBufferingDefault).toFixed(2))
        : rawBasin
          ? basin.reservoirBufferingDefault
          : DEFAULT_PARAMS.reservoirBuffering,
      uncertaintyBand: sp.get('ci') !== '0',
    },
  };
}

function readStoredJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem('aquacascade_theme');
    if (saved === 'cream' || saved === 'dark') return saved;
  } catch {
    // Ignore storage restriction
  }
  return 'dark'; // Default: Dark Charcoal Slate (#0f0f0f)
}

export default function App() {
  const initial = useMemo(() => readInitialStateFromUrl(), []);
  const [theme, setTheme] = useState<ThemeMode>(() => readInitialTheme());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initial.tab);
  const [params, setParams] = useState<ScenarioParams>(initial.params);
  const [customBasins, setCustomBasins] = useState<BasinProfile[]>(() =>
    readStoredJson<BasinProfile[]>('aquacascade_custom_basins', [])
  );
  const [bookmarks, setBookmarks] = useState<ScenarioBookmark[]>(() =>
    readStoredJson<ScenarioBookmark[]>('aquacascade_bookmarks', [])
  );
  const [activeMonth, setActiveMonth] = useState<number>(14);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [copulaFamily, setCopulaFamily] = useState<CopulaFamily>('gumbel');
  const [audienceMode, setAudienceMode] = useState<AudienceMode>('technical');
  const [econometricsMode, setEconometricsMode] = useState<EconometricsMode>('empirical');
  const [riskCardAspect, setRiskCardAspect] = useState<RiskCardAspect>('16:9');
  const [compareOpen, setCompareOpen] = useState<boolean>(false);
  const [citeOpen, setCiteOpen] = useState<boolean>(false);
  const [replicateOpen, setReplicateOpen] = useState<boolean>(false);
  const [cmdOpen, setCmdOpen] = useState<boolean>(false);
  const [pinnedBaseline, setPinnedBaseline] = useState<CascadeSimulationResult | null>(null);
  const [tourStep, setTourStep] = useState<number | null>(null); // Closed by default (zero arrival popups)
  const [linkCopied, setLinkCopied] = useState<boolean>(false);

  // Persist custom basins and bookmarks in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem('aquacascade_custom_basins', JSON.stringify(customBasins));
    } catch {
      // Ignore storage restriction
    }
  }, [customBasins]);

  useEffect(() => {
    try {
      window.localStorage.setItem('aquacascade_bookmarks', JSON.stringify(bookmarks));
    } catch {
      // Ignore storage restriction
    }
  }, [bookmarks]);

  // Sync Tailwind v4 .dark class on <html> and persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('aquacascade_theme', theme);
    } catch {
      // Ignore storage restriction
    }
  }, [theme]);

  // Sync URL query parameters for shareable permalinks
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams();
    sp.set('basin', params.basinId);
    sp.set('drought', String(params.lowFlowDeficitPct));
    sp.set('heat', params.heatwaveDeltaC.toFixed(1));
    sp.set('dry', String(params.drySpellDays));
    sp.set('flush', String(params.firstFlushRunoffMm));
    sp.set('tier', params.treatmentTier);
    sp.set('riparian', params.riparianShare.toFixed(2));
    sp.set('warm', params.warmingScenario);
    sp.set('vel', params.velocityMode);
    sp.set('res', params.reservoirBuffering.toFixed(2));
    sp.set('ci', params.uncertaintyBand ? '1' : '0');
    sp.set('tab', activeTab);
    const nextUrl = `${window.location.pathname}?${sp.toString()}`;
    window.history.replaceState(null, '', nextUrl);
  }, [params, activeTab]);

  const sim = useMemo(() => runCascadeSimulation(params, customBasins), [params, customBasins]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveMonth((prev) => (prev + 1) % 24);
    }, 650);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  // Global keyboard shortcuts: Ctrl+K Command Palette, Space Play/Pause, Arrows scrub, R reset
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
        return;
      }
      if (e.key === 'Escape') {
        setCmdOpen(false);
        setReplicateOpen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea' || target?.isContentEditable) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setActiveMonth((m) => (m + 1) % 24);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setActiveMonth((m) => (m + 23) % 24);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setIsPlaying(false);
        setParams(DEFAULT_PARAMS);
        setActiveMonth(14);
        setPinnedBaseline(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleBasinChange = (basinId: string) => {
    const b = getBasinById(basinId, customBasins);
    setParams((prev) => ({
      ...prev,
      basinId: b.basinId,
      treatmentTier: b.defaultTreatmentTier,
      riparianShare: b.defaultRiparianShare,
      reservoirBuffering: b.reservoirBufferingDefault,
    }));
  };

  const handleSaveBookmark = () => {
    const b = getBasinById(params.basinId, customBasins);
    const label = `${b.name} (${params.warmingScenario.toUpperCase()} · −${params.lowFlowDeficitPct}%)`;
    const bm: ScenarioBookmark = {
      id: `${Date.now()}`,
      label,
      savedAt: new Date().toISOString(),
      params: { ...params },
    };
    setBookmarks((prev) => [bm, ...prev].slice(0, 12));
  };

  const handleLoadBookmark = (bm: ScenarioBookmark) => {
    setIsPlaying(false);
    setParams(bm.params);
  };

  const handleDeleteBookmark = (id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  };

  const handleAddCustomBasin = (basin: BasinProfile) => {
    setCustomBasins((prev) => [basin, ...prev.filter((b) => b.basinId !== basin.basinId)]);
    setParams((prev) => ({
      ...prev,
      basinId: basin.basinId,
      treatmentTier: basin.defaultTreatmentTier,
      riparianShare: basin.defaultRiparianShare,
    }));
  };

  const handleApplyPreset = (preset: 'baseline' | 'compound' | 'firstflush' | 'restored') => {
    setIsPlaying(false);
    if (preset === 'baseline') {
      setParams((prev) => ({
        ...prev,
        lowFlowDeficitPct: 8,
        heatwaveDeltaC: 0.4,
        drySpellDays: 18,
        firstFlushRunoffMm: 22,
        warmingScenario: 'historical',
      }));
      setActiveMonth(3);
    } else if (preset === 'compound') {
      setParams((prev) => ({
        ...prev,
        lowFlowDeficitPct: 58,
        heatwaveDeltaC: 4.2,
        drySpellDays: 88,
        firstFlushRunoffMm: 46,
        warmingScenario: 'ssp20',
      }));
      setActiveMonth(12);
    } else if (preset === 'firstflush') {
      setParams((prev) => ({
        ...prev,
        lowFlowDeficitPct: 48,
        heatwaveDeltaC: 3.0,
        drySpellDays: 102,
        firstFlushRunoffMm: 74,
      }));
      setActiveMonth(14);
    } else {
      setParams((prev) => ({
        ...prev,
        treatmentTier: 'advanced',
        riparianShare: 0.68,
      }));
      setActiveMonth(14);
    }
  };

  const handleSelectTourStep = (idx: number) => {
    const step = GUIDED_TOUR_STEPS[idx];
    if (!step) return;
    setIsPlaying(false);
    setTourStep(idx);
    setActiveTab(step.targetTab);
    if (step.targetMonth !== undefined) setActiveMonth(step.targetMonth);
    setParams((prev) => ({ ...prev, ...step.patchParams }));
  };

  const handleApplyReplication = (preset: ReplicationPreset) => {
    setIsPlaying(false);
    setActiveTab(preset.tab);
    if (preset.month !== undefined) setActiveMonth(preset.month);
    if (preset.copulaFamily) setCopulaFamily(preset.copulaFamily);
    setParams((prev) => ({ ...prev, ...preset.patchParams }));
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      // Ignore clipboard rejection
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setParams(DEFAULT_PARAMS);
    setActiveMonth(14);
    setPinnedBaseline(null);
  };

  const handleExportActivePanel = () => {
    const { panel01 } = buildParquetContractTables(sim, copulaFamily, customBasins);
    exportRowsToCsv(panel01, `${sim.basin.basinId.toLowerCase()}_01_river_wq_panel.csv`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Strict 3-Zone Top Bar Contract (responsive wrap on < md) */}
      <header className="sticky top-0 z-30 min-h-14 py-2 md:py-0 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] px-4 sm:px-6 flex flex-wrap md:flex-nowrap items-center justify-between gap-2 md:gap-4">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('cascade');
          }}
          className="text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0"
        >
          AquaCascade
        </a>

        <nav className="order-3 w-full md:order-none md:w-auto flex items-center gap-3 xl:gap-5 overflow-x-auto pt-1 md:pt-0 border-t md:border-t-0 border-[var(--border-subtle)]" aria-label="Analytical modules">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'text-[var(--text-primary)] border-[var(--accent-red)]'
                    : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            title="Quick Search (Ctrl+K)"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5 text-[var(--accent-red)]" />
            <span className="hidden lg:inline font-mono text-[10.5px]">Ctrl+K</span>
          </button>
          <button
            type="button"
            onClick={() => setReplicateOpen(true)}
            title="Replicate Manuscript Figures"
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap"
          >
            <FlaskConical className="w-3.5 h-3.5 text-[var(--accent-red)]" />
            <span className="hidden sm:inline">Replicate</span>
          </button>
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--accent-red)]" />
            <span className="hidden sm:inline">Compare</span>
          </button>
          <button
            type="button"
            onClick={() => setCiteOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-[var(--accent-red)]" />
            <span className="hidden sm:inline">Cite</span>
          </button>
          <button
            type="button"
            onClick={() => downloadManuscriptPackZip(sim, copulaFamily, customBasins, econometricsMode)}
            title="Export LaTeX tables, disclosures, audit JSON, and CSV contracts (.zip)"
            className="hidden lg:inline-flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap"
          >
            <FileArchive className="w-3.5 h-3.5 text-[var(--accent-red)]" />
            <span className="hidden xl:inline">Manuscript Pack</span>
            <span className="xl:hidden">Pack</span>
          </button>
          <button
            type="button"
            onClick={handleExportActivePanel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[var(--accent-red)] hover:bg-[var(--accent-red-hover)] rounded-xs transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export Panel</span>
          </button>
        </div>
      </header>

      {/* Compact Research Context Strip with Theme Switcher & Opt-In Guided Tour */}
      <div className="bg-[var(--bg-canvas)] border-b border-[var(--border-hairline)] px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-serif text-base sm:text-lg font-semibold text-[var(--text-primary)] [text-wrap:balance]">
            Compound Quantity–Quality Cascades Multiply Usable Water Scarcity and Health Burdens Across Global River Networks
          </h1>
          <div className="mt-0.5 text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-2">
            <span>Python Advection-Reaction</span>
            <span aria-hidden="true">·</span>
            <span>Stata DLM + Conley HAC</span>
            <span aria-hidden="true">·</span>
            <span>R EVT Vine Copulas</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Audience Mode Toggle: Technical vs Policy Brief */}
          <div
            className="inline-flex items-center p-0.5 bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs"
            role="group"
            aria-label="Audience mode"
          >
            <button
              type="button"
              onClick={() => setAudienceMode('technical')}
              className={`px-2.5 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                audienceMode === 'technical'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Technical
            </button>
            <button
              type="button"
              onClick={() => setAudienceMode('policy')}
              className={`px-2.5 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                audienceMode === 'policy'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Policy Brief
            </button>
          </div>

          {/* Opt-in 3-Step Guided Story Mode Trigger */}
          <button
            type="button"
            onClick={() => (tourStep === null ? handleSelectTourStep(0) : setTourStep(null))}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xs border transition-colors whitespace-nowrap shrink-0 ${
              tourStep !== null
                ? 'bg-[var(--accent-red)] text-white border-[var(--accent-red)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:bg-[var(--bg-inset)]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            {tourStep !== null ? 'Close Tour' : 'Guided Tour'}
          </button>

          {/* Dual Theme Toggle: Dark Slate (Default) vs Editorial Cream */}
          <div
            className="inline-flex items-center p-0.5 bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs"
            role="group"
            aria-label="Workspace theme"
          >
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                theme === 'dark'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Moon className="w-3 h-3 text-[var(--accent-red)]" />
              Dark Slate
            </button>
            <button
              type="button"
              onClick={() => setTheme('cream')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                theme === 'cream'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Sun className="w-3 h-3 text-[var(--accent-red)]" />
              Editorial Cream
            </button>
          </div>
        </div>
      </div>

      {/* Opt-In Guided Story Walkthrough Strip */}
      {tourStep !== null && (
        <GuidedTourBar
          stepIndex={tourStep}
          onSelectStep={handleSelectTourStep}
          onClose={() => setTourStep(null)}
        />
      )}

      {/* Asymmetric Split Console */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <ControlSidebar
          params={params}
          customBasins={customBasins}
          bookmarks={bookmarks}
          hypotheses={sim.hypotheses}
          massBalanceErrorPct={sim.massBalanceErrorPct}
          linkCopied={linkCopied}
          riskCardAspect={riskCardAspect}
          onChangeRiskCardAspect={setRiskCardAspect}
          onChange={setParams}
          onBasinChange={handleBasinChange}
          onApplyPreset={handleApplyPreset}
          onSaveBookmark={handleSaveBookmark}
          onLoadBookmark={handleLoadBookmark}
          onDeleteBookmark={handleDeleteBookmark}
          onDownloadRiskCard={() =>
            downloadRiskCardPng(
              sim,
              activeMonth,
              copulaFamily,
              riskCardAspect,
              typeof window !== 'undefined' ? window.location.href : undefined
            )
          }
          onCopyShareLink={handleCopyShareLink}
          onReset={handleReset}
        />

        <main className="flex-1 min-w-0 flex flex-col">
          {activeTab === 'cascade' && (
            <CascadeEngineView
              sim={sim}
              customBasins={customBasins}
              audienceMode={audienceMode}
              pinnedBaseline={pinnedBaseline}
              copulaFamily={copulaFamily}
              activeMonth={activeMonth}
              isPlaying={isPlaying}
              onPinBaseline={() => setPinnedBaseline(sim)}
              onClearBaseline={() => setPinnedBaseline(null)}
              onSelectMonth={(m) => {
                setIsPlaying(false);
                setActiveMonth(m);
              }}
              onTogglePlay={() => setIsPlaying((p) => !p)}
            />
          )}
          {activeTab === 'econometrics' && (
            <EconometricsView
              sim={sim}
              econometricsMode={econometricsMode}
              onChangeEconometricsMode={setEconometricsMode}
            />
          )}
          {activeTab === 'copulas' && (
            <CopulaView
              sim={sim}
              customBasins={customBasins}
              copulaFamily={copulaFamily}
              onChangeCopulaFamily={setCopulaFamily}
              onSelectBasin={handleBasinChange}
            />
          )}
          {activeTab === 'pipeline' && (
            <PipelineDataView
              sim={sim}
              copulaFamily={copulaFamily}
              customBasins={customBasins}
              onAddCustomBasin={handleAddCustomBasin}
            />
          )}
        </main>
      </div>

      <BasinCompareModal
        isOpen={compareOpen}
        onClose={() => setCompareOpen(false)}
        params={params}
        customBasins={customBasins}
        copulaFamily={copulaFamily}
      />

      <CiteModal
        isOpen={citeOpen}
        onClose={() => setCiteOpen(false)}
        basinName={sim.basin.name}
      />

      <ReviewerReplicationModal
        isOpen={replicateOpen}
        onClose={() => setReplicateOpen(false)}
        onApplyReplication={handleApplyReplication}
      />

      <CommandPalette
        isOpen={cmdOpen}
        onClose={() => setCmdOpen(false)}
        customBasins={customBasins}
        onSelectBasin={handleBasinChange}
        onSelectTab={setActiveTab}
        onApplyReplication={handleApplyReplication}
      />
    </div>
  );
}
