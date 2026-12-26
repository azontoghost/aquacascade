import React from 'react';
import { AlertTriangle, CheckCircle2, Droplets, Zap } from 'lucide-react';
import { CascadeSimulationResult } from '../model/types';
import { EDITORIAL_PALETTE } from '../utils/editorialPalette';
import { EditorialFigure } from './EditorialFigure';

interface WtpDbpPanelProps {
  sim: CascadeSimulationResult;
  activeMonth: number;
}

export const WtpDbpPanel: React.FC<WtpDbpPanelProps> = ({ sim, activeMonth }) => {
  const pt = sim.outletSeries[activeMonth] ?? sim.outletSeries[14];
  const wtp = pt.wtp;

  const thmPct = Math.min(100, (wtp.thmUgL / 140) * 100);
  const haaPct = Math.min(100, (wtp.haaUgL / 110) * 100);

  return (
    <EditorialFigure
      kicker={`AQUACASCADE · LAYER 1B MECHANISTIC WTP & DBP DIGITAL TWIN (${pt.label.toUpperCase()})`}
      title={`Drinking-Water Treatment Energy Surge & Pathogen-vs.-DBP Tradeoff — ${sim.basin.name}`}
      subtitle={`Process-level unit kinetics coupling raw DOC (${pt.docMgL.toFixed(1)} mg/L), first-flush resuspension (${pt.resuspensionFactor.toFixed(2)}×), and thermal pathogen chlorination into Trihalomethanes (THMs), Haloacetic Acids (HAAs), and municipal OPEX.`}
      sourceNote={`Source: AquaCascade WTP Unit-Process Module · ${sim.params.treatmentTier} treatment tier`}
      methodNote={`WHO THM limit: 80 µg/L · US EPA HAA limit: 60 µg/L`}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <div className="p-3 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs">
          <div className="text-[10.5px] font-mono uppercase text-[#64748b] flex items-center gap-1">
            <Droplets className="w-3 h-3 text-[#1d4e89]" /> Coagulant Dose
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0f172a]">
            {wtp.coagulantDoseMgL.toFixed(1)} <span className="text-xs font-normal text-[#475569]">mg/L</span>
          </div>
          <div className="text-[11px] text-[#475569] mt-0.5">DOC {pt.docMgL.toFixed(1)} mg/L · Cl₂ {wtp.chlorineDoseMgL.toFixed(1)} mg/L</div>
        </div>

        <div className="p-3 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs">
          <div className="text-[10.5px] font-mono uppercase text-[#64748b] flex items-center gap-1">
            <Zap className="w-3 h-3 text-[#b07d2b]" /> Membrane Energy
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0f172a]">
            {wtp.membraneEnergyKwhM3.toFixed(2)} <span className="text-xs font-normal text-[#475569]">kWh/m³</span>
          </div>
          <div className="text-[11px] text-[#475569] mt-0.5">Osmotic + fouling penalty</div>
        </div>

        <div className="p-3 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs">
          <div className="text-[10.5px] font-mono uppercase text-[#64748b]">Treatment OPEX Surge</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums" style={{ color: EDITORIAL_PALETTE.imperialClaret }}>
            ${wtp.opexUsdM3.toFixed(2)} <span className="text-xs font-normal text-[#475569]">/m³ (+{wtp.opexSurgePct.toFixed(0)}%)</span>
          </div>
          <div className="text-[11px] text-[#475569] mt-0.5">Excess cost: ${wtp.annualUtilityCostUsdM.toFixed(1)}M/yr</div>
        </div>

        <div className="p-3 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs">
          <div className="text-[10.5px] font-mono uppercase text-[#64748b]">QMRA &amp; DBP Dual Risk</div>
          <div className="mt-1 text-base font-bold font-mono tabular-nums text-[#0f172a]">
            {wtp.qmraAnnualRisk.toExponential(1)} <span className="text-[10.5px] font-normal text-[#475569]">QMRA/yr</span>
          </div>
          <div className="text-[11px] text-[#475569] mt-0.5">
            DBP ECR: {wtp.dbpExcessCancerRisk.toExponential(1)} · {wtp.dalysPerYear.toLocaleString()} DALYs/yr
          </div>
        </div>
      </div>

      {/* Pathogen-vs-DBP Tradeoff Gauges */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-[#f9f8f4] border border-[#d6d3cb] rounded-xs">
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-[#0f172a]">Trihalomethanes (THMs)</span>
            <span className="font-mono font-semibold flex items-center gap-1" style={{ color: wtp.whoThmExceedance ? EDITORIAL_PALETTE.imperialClaret : EDITORIAL_PALETTE.emeraldTeal }}>
              {wtp.whoThmExceedance ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              {wtp.thmUgL.toFixed(1)} µg/L (WHO ≤ 80)
            </span>
          </div>
          <div className="relative h-3 bg-[#e2e8f0] rounded-xs overflow-hidden">
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${thmPct}%`,
                backgroundColor: wtp.whoThmExceedance ? EDITORIAL_PALETTE.imperialClaret : EDITORIAL_PALETTE.prussianBlue,
              }}
            />
            <div className="absolute top-0 bottom-0 w-0.5 bg-[#0f172a]" style={{ left: `${(80 / 140) * 100}%` }} title="WHO 80 ug/L limit" />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-[#0f172a]">Haloacetic Acids (HAAs)</span>
            <span className="font-mono font-semibold flex items-center gap-1" style={{ color: wtp.epaHaaExceedance ? EDITORIAL_PALETTE.imperialClaret : EDITORIAL_PALETTE.emeraldTeal }}>
              {wtp.epaHaaExceedance ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              {wtp.haaUgL.toFixed(1)} µg/L (EPA ≤ 60)
            </span>
          </div>
          <div className="relative h-3 bg-[#e2e8f0] rounded-xs overflow-hidden">
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${haaPct}%`,
                backgroundColor: wtp.epaHaaExceedance ? EDITORIAL_PALETTE.imperialClaret : EDITORIAL_PALETTE.emeraldTeal,
              }}
            />
            <div className="absolute top-0 bottom-0 w-0.5 bg-[#0f172a]" style={{ left: `${(60 / 110) * 100}%` }} title="EPA 60 ug/L limit" />
          </div>
        </div>
      </div>
    </EditorialFigure>
  );
};
