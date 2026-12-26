import React, { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, FileArchive, Play, Upload } from 'lucide-react';
import { CUSTOM_BASIN_CSV_TEMPLATE, parseCustomBasinCsv } from '../model/basins';
import {
  buildParquetContractTables,
  computeValidationMetrics,
  exportRowsToCsv,
  PytestCheckResult,
  runBatchMatrix,
  runConservationTestSuite,
} from '../model/cascadeEngine';
import { OPEN_GLOBAL_DATASETS, PIPELINE_SCRIPTS } from '../model/pipelineCode';
import { BasinProfile, BatchScenarioRow, CascadeSimulationResult, CopulaFamily } from '../model/types';
import { downloadReproBundleZip } from '../utils/exporters';

interface PipelineDataViewProps {
  sim: CascadeSimulationResult;
  copulaFamily: CopulaFamily;
  customBasins: BasinProfile[];
  onAddCustomBasin: (basin: BasinProfile) => void;
}

type ContractTab = 'panel01' | 'impacts02' | 'returnPeriods03';

export const PipelineDataView: React.FC<PipelineDataViewProps> = ({
  sim,
  copulaFamily,
  customBasins,
  onAddCustomBasin,
}) => {
  const [selectedScriptId, setSelectedScriptId] = useState<string>('py_02');
  const [contractTab, setContractTab] = useState<ContractTab>('panel01');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<PytestCheckResult[] | null>(null);
  const [zipBusy, setZipBusy] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [batchRows, setBatchRows] = useState<BatchScenarioRow[] | null>(null);
  const [obsInput, setObsInput] = useState('182, 175, 168, 152, 134, 118, 98, 86, 79, 74, 71, 68');
  const [simInput, setSimInput] = useState('180, 172, 164, 149, 136, 121, 96, 88, 81, 75, 70, 69');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const validationStats = useMemo(() => {
    const parseNums = (s: string) =>
      s
        .split(/[\s,;]+/)
        .map(Number)
        .filter((v) => Number.isFinite(v));
    return computeValidationMetrics(parseNums(obsInput), parseNums(simInput));
  }, [obsInput, simInput]);

  const handleRunBatch = () => {
    const rows = runBatchMatrix(sim.params, copulaFamily, customBasins);
    setBatchRows(rows);
  };

  const selectedScript =
    PIPELINE_SCRIPTS.find((s) => s.id === selectedScriptId) ?? PIPELINE_SCRIPTS[0];

  const contracts = useMemo(
    () => buildParquetContractTables(sim, copulaFamily, customBasins),
    [sim, copulaFamily, customBasins]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedScript.code);
      setCopiedId(selectedScript.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard rejection
    }
  };

  const handleDownloadScript = () => {
    const filename = selectedScript.path.split('/').pop() ?? 'script.txt';
    const blob = new Blob([selectedScript.code], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadZip = async () => {
    setZipBusy(true);
    try {
      await downloadReproBundleZip(sim, copulaFamily, customBasins);
    } finally {
      setZipBusy(false);
    }
  };

  const handleDownloadCsvTemplate = () => {
    const blob = new Blob([CUSTOM_BASIN_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'aquacascade_custom_basin_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseCustomBasinCsv(text);
      if (parsed.error || !parsed.basin) {
        setUploadStatus({ kind: 'err', msg: parsed.error ?? 'Failed to parse basin CSV.' });
      } else {
        onAddCustomBasin(parsed.basin);
        setUploadStatus({
          kind: 'ok',
          msg: `Loaded "${parsed.basin.name}" (${parsed.basin.reaches.length} reaches, DAG verified) and set as active basin.`,
        });
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const handleRunTests = () => {
    setTestResults(runConservationTestSuite(sim.params, customBasins));
  };

  const handleExportContract = () => {
    if (contractTab === 'panel01') {
      exportRowsToCsv(contracts.panel01, '01_river_wq_panel.csv');
    } else if (contractTab === 'impacts02') {
      exportRowsToCsv(contracts.impacts02, '02_compound_causal_impacts.csv');
    } else {
      exportRowsToCsv(contracts.returnPeriods03, '03_joint_return_periods.csv');
    }
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col divide-y divide-[var(--border-hairline)] bg-[var(--bg-surface)]">
      {/* Section 0: Reproducibility Bundle (.zip) & Bring-Your-Own-Basin CSV Uploader */}
      <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 p-4 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              One-Click Reproducibility Bundle (.zip)
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              Packages all 8 Python, Stata Mata, R EVT/brms, and Makefile pipeline modules alongside{' '}
              <span className="font-mono">CITATION.cff</span>, <span className="font-mono">README.md</span>, and all 3 live simulated CSV data contracts for {sim.basin.name}.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={zipBusy}
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[var(--accent-red)] hover:bg-[var(--accent-red-hover)] rounded-xs transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <FileArchive className="w-3.5 h-3.5" />
              {zipBusy ? 'Packaging Bundle…' : 'Download Repro Bundle (.zip)'}
            </button>
          </div>
        </div>

        <div className="xl:col-span-6 p-4 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Bring-Your-Own-Basin Topology (CSV Upload)
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              Upload any custom reach-network CSV to validate DAG acyclicity, compute topological coordinates, and run the live advection-reaction solver and pytest suite on your watershed.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              className="hidden"
              id="custom-basin-upload"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-[var(--accent-red)]" />
              Upload Basin CSV
            </button>
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download Template
            </button>
          </div>
          {uploadStatus && (
            <div
              className={`text-xs font-mono ${
                uploadStatus.kind === 'ok'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-[var(--accent-red)]'
              }`}
            >
              {uploadStatus.msg}
            </div>
          )}
        </div>
      </div>

      {/* Section 0B: 240-Scenario Batch Matrix Runner & Empirical Validation */}
      <div className="p-5 border-b border-[var(--border-hairline)] grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                240-Scenario Batch Matrix Runner
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Evaluate all 20 basins × 4 warming pathways × 3 treatment tiers in one sweep.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRunBatch}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[var(--accent-red)] hover:bg-[var(--accent-red-hover)] rounded-xs"
              >
                <Play className="w-3 h-3" />
                Run 240 Scenarios
              </button>
              {batchRows && (
                <button
                  type="button"
                  onClick={() => exportRowsToCsv(batchRows, 'aquacascade_240_batch_matrix.csv')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs"
                >
                  <Download className="w-3 h-3" />
                  CSV
                </button>
              )}
            </div>
          </div>
          {batchRows && (
            <div className="text-xs font-mono text-[var(--text-secondary)]">
              Computed {batchRows.length} scenarios · Mean H1 gap:{' '}
              {(batchRows.reduce((s, r) => s + r.h1GapPct, 0) / batchRows.length).toFixed(1)}% · Peak THM:{' '}
              {Math.max(...batchRows.map((r) => r.peakThmUgL)).toFixed(1)} µg/L
            </div>
          )}
        </div>

        <div className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xs space-y-2.5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Empirical Validation Calculator (NSE / KGE / PBIAS / RMSE)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={obsInput}
              onChange={(e) => setObsInput(e.target.value)}
              aria-label="Observed gauge series"
              placeholder="Observed values..."
              className="px-2.5 py-1.5 text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs"
            />
            <input
              type="text"
              value={simInput}
              onChange={(e) => setSimInput(e.target.value)}
              aria-label="Simulated model series"
              placeholder="Simulated values..."
              className="px-2.5 py-1.5 text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-[var(--text-primary)]">
            <span>NSE = <strong>{validationStats.nse.toFixed(3)}</strong></span>
            <span>KGE = <strong>{validationStats.kge.toFixed(3)}</strong></span>
            <span>PBIAS = <strong>{validationStats.pbiasPct.toFixed(2)}%</strong></span>
            <span>RMSE = <strong>{validationStats.rmse.toFixed(2)}</strong></span>
            <span className="text-[var(--text-muted)]">(N = {validationStats.nObs})</span>
          </div>
        </div>
      </div>

      {/* Section 1: In-Browser Pytest Verification Suite */}
      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Mass-Conservation &amp; Schema Verification (test_wq_conservation.py)
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Execute the exact 4 assertions from Layer 1 pytest directly against {sim.basin.name}.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunTests}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[var(--accent-red)] hover:bg-[var(--accent-red-hover)] rounded-xs transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            Run Verification Suite
          </button>
        </div>

        {testResults ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
            {testResults.map((res) => (
              <div
                key={res.id}
                className="p-3.5 border border-[var(--border-hairline)] rounded-xs bg-[var(--bg-elevated)] flex flex-col justify-between"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[var(--text-primary)] truncate">
                    {res.name}
                  </span>
                  <span
                    className={`font-mono text-xs font-semibold shrink-0 ${
                      res.passed
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-[var(--accent-red)]'
                    }`}
                  >
                    {res.passed ? '✓ PASSED' : '✖ FAILED'}
                  </span>
                </div>
                <div className="mt-1.5 text-xs text-[var(--text-secondary)]">{res.detail}</div>
                <div className="mt-2 font-mono text-[11px] tabular-nums text-[var(--accent-red)]">
                  {res.metric}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-[var(--text-muted)] py-2">
            Click &ldquo;Run Verification Suite&rdquo; to audit DAG acyclicity, discharge and zero-decay conservative solute mass balance (&lt; 10⁻¹²), H1/H2 counterfactual dry-spell monotonicity (+25 days), and 17-column PyArrow contract alignment.
          </div>
        )}
      </div>

      {/* Section 2: Polyglot Pipeline Source Repository Explorer */}
      <div className="p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Polyglot Repository Modules (Python · Stata · R · Make)
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Inspect, copy, or download the complete aquacascade/ reproducible pipeline source modules.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 border border-[var(--border-hairline)] rounded-xs overflow-hidden">
          <div className="xl:col-span-4 border-b xl:border-b-0 xl:border-r border-[var(--border-hairline)] bg-[var(--bg-elevated)] divide-y divide-[var(--border-subtle)]">
            {PIPELINE_SCRIPTS.map((script) => {
              const active = script.id === selectedScript.id;
              return (
                <button
                  key={script.id}
                  type="button"
                  onClick={() => setSelectedScriptId(script.id)}
                  className={`w-full text-left px-3.5 py-2.5 transition-colors block ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-red)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-inset)]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-xs font-semibold truncate">{script.path}</span>
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0">{script.language}</span>
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 truncate">{script.layer}</div>
                </button>
              );
            })}
          </div>

          <div className="xl:col-span-8 flex flex-col bg-[var(--bg-surface)] min-w-0">
            <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-elevated)]">
              <div className="min-w-0">
                <div className="font-mono text-xs font-semibold text-[var(--text-primary)] truncate">
                  {selectedScript.path}
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">{selectedScript.summary}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap"
                >
                  {copiedId === selectedScript.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedId === selectedScript.id ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadScript}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
              </div>
            </div>
            <pre className="p-4 text-[11px] leading-relaxed font-mono text-[var(--text-primary)] bg-[var(--bg-canvas)] overflow-x-auto max-h-[380px] overflow-y-auto">
              <code>{selectedScript.code}</code>
            </pre>
          </div>
        </div>
      </div>

      {/* Section 3: Strict Parquet Hand-Off Data Contracts */}
      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Strict Parquet Hand-Off Data Contracts (Live Simulation Output)
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Generated dynamically from the active basin and forcing scenario; exportable as CSV matching PyArrow column schemas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[var(--bg-inset)] rounded-xs">
              <button
                type="button"
                onClick={() => setContractTab('panel01')}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-xs transition-colors whitespace-nowrap ${
                  contractTab === 'panel01'
                    ? 'bg-[var(--accent-red)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                01_river_wq_panel
              </button>
              <button
                type="button"
                onClick={() => setContractTab('impacts02')}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-xs transition-colors whitespace-nowrap ${
                  contractTab === 'impacts02'
                    ? 'bg-[var(--accent-red)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                02_causal_impacts
              </button>
              <button
                type="button"
                onClick={() => setContractTab('returnPeriods03')}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-xs transition-colors whitespace-nowrap ${
                  contractTab === 'returnPeriods03'
                    ? 'bg-[var(--accent-red)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                03_joint_return_periods
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportContract}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-[var(--border-hairline)] rounded-xs">
          {contractTab === 'panel01' && (
            <table className="w-full text-left border-collapse text-[11px] font-mono tabular-nums">
              <thead>
                <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
                  <th className="py-2 px-3">reach_id</th>
                  <th className="py-2 px-3">yr-mo</th>
                  <th className="py-2 px-3 text-right">discharge_m3s</th>
                  <th className="py-2 px-3 text-right">water_temp_c</th>
                  <th className="py-2 px-3 text-right">tds_mg_l</th>
                  <th className="py-2 px-3 text-right">nitrate_mg_l</th>
                  <th className="py-2 px-3 text-right">pathogen_idx</th>
                  <th className="py-2 px-3 text-right">dry_spell_days</th>
                  <th className="py-2 px-3 text-right">phys_scarcity</th>
                  <th className="py-2 px-3 text-right">usable_scarcity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {contracts.panel01.slice(0, 12).map((row) => (
                  <tr key={`${row.reach_id}-${row.year}-${row.month}`} className="hover:bg-[var(--bg-elevated)]">
                    <td className="py-1.5 px-3 font-semibold text-[var(--text-primary)]">{row.reach_id}</td>
                    <td className="py-1.5 px-3 text-[var(--text-secondary)]">
                      {row.year}-{String(row.month).padStart(2, '0')}
                    </td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-primary)]">{row.discharge_m3s.toFixed(1)}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-secondary)]">{row.water_temp_c.toFixed(1)}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-secondary)]">{row.tds_mg_l.toFixed(1)}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-secondary)]">{row.nitrate_mg_l.toFixed(2)}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-secondary)]">{row.pathogen_idx.toFixed(1)}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-muted)]">{row.dry_spell_days}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-secondary)]">{row.phys_scarcity_idx.toFixed(3)}</td>
                    <td className="py-1.5 px-3 text-right font-semibold text-[var(--accent-red)]">
                      {row.usable_scarcity_idx.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {contractTab === 'impacts02' && (
            <table className="w-full text-left border-collapse text-[11px] font-mono tabular-nums">
              <thead>
                <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
                  <th className="py-2 px-3">basin_id</th>
                  <th className="py-2 px-3">treatment_tier</th>
                  <th className="py-2 px-3 text-right">cum_beta_lowflow</th>
                  <th className="py-2 px-3 text-right">se_lowflow</th>
                  <th className="py-2 px-3 text-right">cum_beta_qual</th>
                  <th className="py-2 px-3 text-right">se_qual</th>
                  <th className="py-2 px-3 text-right">cum_beta_compound</th>
                  <th className="py-2 px-3 text-right">se_compound</th>
                  <th className="py-2 px-3 text-right">n_obs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {contracts.impacts02.map((row) => (
                  <tr key={row.basin_id} className="hover:bg-[var(--bg-elevated)]">
                    <td className="py-1.5 px-3 font-semibold text-[var(--text-primary)]">{row.basin_id}</td>
                    <td className="py-1.5 px-3 capitalize text-[var(--text-secondary)]">{row.treatment_tier}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-primary)]">{row.cum_beta_lowflow.toFixed(3)}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-muted)]">{row.se_lowflow.toFixed(3)}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-primary)]">{row.cum_beta_qual.toFixed(3)}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-muted)]">{row.se_qual.toFixed(3)}</td>
                    <td className="py-1.5 px-3 text-right font-semibold text-[var(--accent-red)]">
                      {row.cum_beta_compound.toFixed(3)}
                    </td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-muted)]">{row.se_compound.toFixed(3)}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-secondary)]">{row.n_obs.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {contractTab === 'returnPeriods03' && (
            <table className="w-full text-left border-collapse text-[11px] font-mono tabular-nums">
              <thead>
                <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
                  <th className="py-2 px-3">basin_id</th>
                  <th className="py-2 px-3">tier</th>
                  <th className="py-2 px-3 text-right">riparian</th>
                  <th className="py-2 px-3 text-right">beta_raw</th>
                  <th className="py-2 px-3 text-right">theta_brms</th>
                  <th className="py-2 px-3 text-right">rp_marg_yr</th>
                  <th className="py-2 px-3 text-right">rp_and_yr</th>
                  <th className="py-2 px-3 text-right">lambda_u</th>
                  <th className="py-2 px-3 text-right">burden_mean</th>
                  <th className="py-2 px-3 text-right">[q05, q95]</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {contracts.returnPeriods03.map((row) => (
                  <tr key={row.basin_id} className="hover:bg-[var(--bg-elevated)]">
                    <td className="py-1.5 px-3 font-semibold text-[var(--text-primary)]">{row.basin_id}</td>
                    <td className="py-1.5 px-3 capitalize text-[var(--text-secondary)]">{row.treatment_tier}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-secondary)]">{row.riparian_forest_share.toFixed(2)}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-secondary)]">{row.cum_beta_comp_raw.toFixed(2)}</td>
                    <td className="py-1.5 px-3 text-right font-semibold text-[var(--text-primary)]">{row.theta_comp_mean.toFixed(2)}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-secondary)]">{row.rp_marginal_yr.toFixed(2)}</td>
                    <td className="py-1.5 px-3 text-right font-semibold text-[var(--accent-red)]">
                      {row.rp_joint_and_yr.toFixed(1)}
                    </td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-primary)]">{row.upper_tail_dep.toFixed(3)}</td>
                    <td className="py-1.5 px-3 text-right font-semibold text-[var(--text-primary)]">{row.compound_burden_mean.toFixed(2)}</td>
                    <td className="py-1.5 px-3 text-right text-[var(--text-muted)]">
                      [{row.compound_burden_q05.toFixed(2)}, {row.compound_burden_q95.toFixed(2)}]
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {contractTab === 'panel01' && (
          <div className="mt-2 text-xs text-[var(--text-muted)] font-mono tabular-nums">
            Showing 12 of {contracts.panel01.length} reach-month records for {sim.basin.basinId}. Use Download CSV for the full table.
          </div>
        )}
      </div>

      {/* Section 4: Open Global Datasets Reference Table */}
      <div className="p-5">
        <h2 className="text-base font-semibold text-[var(--text-primary)] mb-3">
          Open Global Datasets Architecture
        </h2>
        <div className="overflow-x-auto border border-[var(--border-hairline)] rounded-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
                <th className="py-2.5 px-4 font-semibold">Domain</th>
                <th className="py-2.5 px-4 font-semibold">Dataset</th>
                <th className="py-2.5 px-4 font-semibold">Resolution / Coverage</th>
                <th className="py-2.5 px-4 font-semibold">Role in AquaCascade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {OPEN_GLOBAL_DATASETS.map((ds) => (
                <tr key={ds.dataset} className="hover:bg-[var(--bg-elevated)]">
                  <td className="py-2.5 px-4 font-medium text-[var(--text-primary)] whitespace-nowrap">{ds.domain}</td>
                  <td className="py-2.5 px-4 font-mono text-[var(--accent-red)] whitespace-nowrap">{ds.dataset}</td>
                  <td className="py-2.5 px-4 text-[var(--text-secondary)] whitespace-nowrap">{ds.resolution}</td>
                  <td className="py-2.5 px-4 text-[var(--text-secondary)]">{ds.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
