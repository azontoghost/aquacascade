import React from 'react';
import { Download, ImageDown } from 'lucide-react';

interface EditorialFigureProps {
  kicker: string;
  title: string;
  subtitle: string;
  panelTitle?: string;
  sourceNote: string;
  methodNote: string;
  headerRight?: React.ReactNode;
  onExportSvg?: () => void;
  onExportPng300?: () => void;
  children: React.ReactNode;
}

/**
 * White-Background Publication Monograph Plate Container
 * Enforces pure #ffffff canvas, antique-gold kicker (#9a7332) + hairline (#b08d57),
 * Georgia/Source Serif 4 obsidian title (#0f172a), generous header separation,
 * and dual left/right micro-footer regardless of outer Dark/Cream workspace shell.
 */
export const EditorialFigure: React.FC<EditorialFigureProps> = ({
  kicker,
  title,
  subtitle,
  panelTitle,
  sourceNote,
  methodNote,
  headerRight,
  onExportSvg,
  onExportPng300,
  children,
}) => {
  return (
    <figure className="bg-[#ffffff] text-[#0f172a] border border-[#d6d3cb] dark:ring-1 dark:ring-[#e8e3dc]/15 dark:shadow-[0_4px_24px_rgba(0,0,0,0.45)] rounded-sm overflow-hidden">
      {/* Top Editorial Header Band — explicit spacing, zero crowding */}
      <div className="px-6 pt-5 pb-4 bg-[#ffffff]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] font-sans font-bold uppercase tracking-[0.14em] text-[#9a7332]">
            {kicker}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {headerRight}
            {onExportSvg && (
              <button
                type="button"
                onClick={onExportSvg}
                title="Download publication vector SVG"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono font-medium text-[#475569] bg-[#f9f8f4] hover:bg-[#efeae0] hover:text-[#0f172a] border border-[#d6d3cb] rounded-xs transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3 h-3" />
                SVG
              </button>
            )}
            {onExportPng300 && (
              <button
                type="button"
                onClick={onExportPng300}
                title="Render and download full editorial figure at 300 DPI PNG"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono font-medium text-[#0f172a] bg-[#f9f8f4] hover:bg-[#efeae0] border border-[#b08d57] rounded-xs transition-colors whitespace-nowrap shrink-0"
              >
                <ImageDown className="w-3 h-3 text-[#9a7332]" />
                300 DPI PNG
              </button>
            )}
          </div>
        </div>

        <h2 className="mt-1.5 font-serif text-lg sm:text-[21px] font-bold leading-snug text-[#0f172a] [text-wrap:balance]">
          {title}
        </h2>

        {/* Crisp full-width antique-gold horizontal hairline divider */}
        <div className="mt-2.5 mb-2.5 h-px w-full bg-[#b08d57]/65" />

        <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed">
          {subtitle}
        </p>

        {panelTitle && (
          <div className="mt-3.5 font-serif text-sm font-bold text-[#0f172a]">
            {panelTitle}
          </div>
        )}
      </div>

      {/* Main White-Background Figure Stage */}
      <div className="px-6 pb-4 bg-[#ffffff]">
        {children}
      </div>

      {/* Bottom Micro-Footer: Left source attribution, right methodology note */}
      <figcaption className="px-6 py-2.5 bg-[#ffffff] border-t border-[#e2e8f0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748b]">
        <span>{sourceNote}</span>
        <span className="font-mono text-[10.5px]">{methodNote}</span>
      </figcaption>
    </figure>
  );
};
