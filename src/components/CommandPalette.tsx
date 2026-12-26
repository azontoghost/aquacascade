import React, { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { findMatchingBasins, GLOBAL_BASINS } from '../model/basins';
import { BasinProfile, WorkspaceTab } from '../model/types';
import { PAPER_REPLICATION_PRESETS, ReplicationPreset } from './ReviewerReplicationModal';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  customBasins: BasinProfile[];
  onSelectBasin: (basinId: string) => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onApplyReplication: (preset: ReplicationPreset) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  customBasins,
  onSelectBasin,
  onSelectTab,
  onApplyReplication,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) setQuery('');
  }, [isOpen]);

  const allBasins = useMemo(() => [...customBasins, ...GLOBAL_BASINS], [customBasins]);
  const { matches: basinMatches, matchedCityHint } = useMemo(
    () => findMatchingBasins(query, allBasins),
    [query, allBasins]
  );

  const tabs: Array<{ id: WorkspaceTab; label: string }> = [
    { id: 'cascade', label: 'Tab: Cascade Engine & WTP/DBP Twin' },
    { id: 'econometrics', label: 'Tab: Econometrics & Event-Study Pre-Trends' },
    { id: 'copulas', label: 'Tab: 4D R-Vine Copulas & Global Risk Map' },
    { id: 'pipeline', label: 'Tab: Pipeline, Batch Runner & Empirical Validation' },
  ];

  const qLower = query.trim().toLowerCase();
  const filteredTabs = tabs.filter((t) => !qLower || t.label.toLowerCase().includes(qLower));
  const filteredFigures = PAPER_REPLICATION_PRESETS.filter(
    (p) => !qLower || p.figureLabel.toLowerCase().includes(qLower) || p.title.toLowerCase().includes(qLower)
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-start justify-center pt-16 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] rounded-sm max-w-xl w-full shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--border-hairline)]">
          <Search className="w-4 h-4 text-[var(--accent-red)] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to basin, city (e.g. Kumasi, Delhi), figure, or module…"
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-[var(--border-subtle)] text-xs">
          {matchedCityHint && (
            <div className="px-4 py-1.5 bg-[var(--bg-elevated)] text-[var(--accent-red)] font-medium">
              City/country match: <span className="capitalize">{matchedCityHint}</span>
            </div>
          )}

          {basinMatches.slice(0, 8).map((b) => (
            <button
              key={b.basinId}
              type="button"
              onClick={() => {
                onSelectBasin(b.basinId);
                onClose();
              }}
              className="w-full px-4 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center justify-between gap-3"
            >
              <div>
                <div className="font-semibold text-[var(--text-primary)]">{b.name}</div>
                <div className="text-[11px] text-[var(--text-muted)]">{b.metroCity} · {b.climateZone}</div>
              </div>
              <span className="font-mono text-[10.5px] text-[var(--text-secondary)]">{b.regionIso}</span>
            </button>
          ))}

          {filteredFigures.map((fig) => (
            <button
              key={fig.id}
              type="button"
              onClick={() => {
                onApplyReplication(fig);
                onClose();
              }}
              className="w-full px-4 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center justify-between gap-3"
            >
              <div>
                <div className="font-semibold text-[var(--accent-red)]">{fig.figureLabel}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">{fig.title}</div>
              </div>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">Replicate</span>
            </button>
          ))}

          {filteredTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                onSelectTab(t.id);
                onClose();
              }}
              className="w-full px-4 py-2.5 text-left hover:bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]"
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
