import React, { useState } from 'react';
import { BookOpen, Check, Copy, X } from 'lucide-react';

interface CiteModalProps {
  isOpen: boolean;
  onClose: () => void;
  basinName: string;
}

const BIBTEX = `@software{sarkodie2026aquacascade,
  author       = {Sarkodie, Samuel Asumadu},
  title        = {AquaCascade: Compound Quantity--Quality Water Scarcity Workbench},
  year         = {2026},
  version      = {2.0.1},
  doi          = {10.5281/zenodo.25672310},
  url          = {https://doi.org/10.5281/zenodo.25672310},
  organization = {El99Link Research and Technologies LTD},
  address      = {Kumasi, Ghana},
  orcid        = {0000-0001-5035-5983},
  license      = {AGPL-3.0-or-later}
}`;

const APA = `Sarkodie, S. A. (2026). AquaCascade: Compound Quantity–Quality Cascades Multiply Usable Water Scarcity and Health Burdens Across Global River Networks (Version 2.0.1) [Computer software]. El99Link Research and Technologies LTD, Kumasi, Ghana. https://doi.org/10.5281/zenodo.25672310`;

export const CiteModal: React.FC<CiteModalProps> = ({ isOpen, onClose, basinName }) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const shareHref = typeof window !== 'undefined' ? window.location.href : 'https://aquacascade.el99link.org';
  const embedSnippet = `<iframe src="${shareHref}" title="AquaCascade — ${basinName}" width="100%" height="720" style="border:1px solid #d6d3cb;border-radius:4px;" loading="lazy"></iframe>`;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Citation and licensing disclosures"
    >
      <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] rounded-sm max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[var(--accent-red)]" />
            <h2 className="font-serif text-lg font-bold">Cite AquaCascade & Licensing Disclosures</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close citation modal"
            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-xs"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">BibTeX</span>
            <button
              type="button"
              onClick={() => copyText('bib', BIBTEX)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs hover:bg-[var(--bg-inset)]"
            >
              {copiedKey === 'bib' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              {copiedKey === 'bib' ? 'Copied' : 'Copy BibTeX'}
            </button>
          </div>
          <pre className="p-3 text-[11px] font-mono bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs overflow-x-auto">
            {BIBTEX}
          </pre>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">APA / Monograph Reference</span>
            <button
              type="button"
              onClick={() => copyText('apa', APA)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs hover:bg-[var(--bg-inset)]"
            >
              {copiedKey === 'apa' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              {copiedKey === 'apa' ? 'Copied' : 'Copy Citation'}
            </button>
          </div>
          <p className="p-3 text-xs bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs leading-relaxed">
            {APA}
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">Interactive Embed Snippet</span>
            <button
              type="button"
              onClick={() => copyText('embed', embedSnippet)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs hover:bg-[var(--bg-inset)]"
            >
              {copiedKey === 'embed' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              {copiedKey === 'embed' ? 'Copied' : 'Copy HTML'}
            </button>
          </div>
          <pre className="p-3 text-[11px] font-mono bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xs overflow-x-auto">
            {embedSnippet}
          </pre>
        </div>

        <div className="p-4 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-xs space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed">
          <div className="font-semibold text-[var(--text-primary)]">
            Code & Data Availability · Competing Interests
          </div>
          <p>
            The open-source core of AquaCascade is licensed under <code>AGPL-3.0-or-later</code>, while harmonized datasets and exported contract tables are provided under <code>CC BY-NC 4.0</code>. Commercial, enterprise, or proprietary deployments are available under a separate commercial license from <strong>El99Link Research and Technologies LTD, Kumasi, Ghana</strong> (<code>asumadusarkodiesamuel@yahoo.com</code>).
          </p>
          <p>
            The author is the Principal Investigator and is affiliated with El99Link Research and Technologies LTD (Kumasi, Ghana), which holds commercial licensing rights for enterprise, proprietary, and custom deployments of the software and harmonized data products described in this study. The open-source core remains freely available under its stated open-source license for academic and non-commercial research, and no external sponsor influenced the study design, implementation, empirical analysis, or conclusions.
          </p>
        </div>
      </div>
    </div>
  );
};
