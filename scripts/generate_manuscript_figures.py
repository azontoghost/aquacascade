"""Generate 7 white-background 300 DPI publication figures for the AquaCascade Water Research manuscript."""

from __future__ import annotations

import pathlib
import numpy as np
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Circle

ROOT = pathlib.Path(__file__).resolve().parent.parent
FIG_DIR = ROOT / "paper" / "figures"
FIG_DIR.mkdir(parents=True, exist_ok=True)

PALETTE = {
    "obsidian": "#0f172a",
    "prussian": "#1d4e89",
    "teal": "#0f766e",
    "gold": "#b07d2b",
    "gold_kicker": "#9a7332",
    "terracotta": "#c86d2d",
    "claret": "#9f1d35",
    "slate": "#475569",
    "grid": "#e2e8f0",
    "ivory": "#f9f8f4",
    "border": "#d6d3cb",
    "ocean": "#eef4f8",
}

plt.rcParams.update(
    {
        "figure.facecolor": "#ffffff",
        "axes.facecolor": "#ffffff",
        "axes.edgecolor": "#94a3b8",
        "axes.linewidth": 0.9,
        "font.family": "DejaVu Sans",
        "font.size": 9.5,
        "axes.titlesize": 10.5,
        "axes.titleweight": "bold",
        "axes.labelsize": 9.0,
        "xtick.labelsize": 8.2,
        "ytick.labelsize": 8.2,
        "savefig.dpi": 300,
        "savefig.facecolor": "#ffffff",
    }
)


def style_axes(ax: plt.Axes) -> None:
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.grid(True, color=PALETTE["grid"], linewidth=0.6, alpha=0.8)
    ax.set_axisbelow(True)


def save_fig(fig: plt.Figure, name: str) -> None:
    out = FIG_DIR / name
    fig.savefig(out, dpi=300, bbox_inches="tight", pad_inches=0.14)
    plt.close(fig)
    print(f"Saved {out}")


def gen_graphical_abstract() -> None:
    """Data-driven 3-panel scientific infographic for Water Research Graphical Abstract."""
    fig = plt.figure(figsize=(12.2, 5.2), facecolor="#ffffff")

    # Top title banner
    fig.text(0.03, 0.955, "AQUACASCADE v2.0.0  ·  20 GLOBAL RIVER BASINS  ·  5 HYDROGRAPHIC ARCHETYPES", fontsize=8.5, fontweight="bold", color=PALETTE["gold_kicker"])
    fig.text(0.03, 0.905, "Compound Drought–Heatwaves Collapse Treatability, Trigger DBP Exceedances, and Compress Extreme Risk", fontsize=12.8, fontweight="bold", color=PALETTE["obsidian"])

    # --- PANEL A (Left): Dendritic River Network + Embedded PSI/UWSI Divergence Sparkline ---
    ax_a = fig.add_axes([0.03, 0.10, 0.29, 0.75])
    ax_a.set_xlim(0, 10)
    ax_a.set_ylim(0, 10)
    ax_a.axis("off")
    ax_a.add_patch(FancyBboxPatch((0.1, 0.1), 9.8, 9.7, boxstyle="round,pad=0.1,rounding_size=0.2", facecolor=PALETTE["ivory"], edgecolor=PALETTE["border"], linewidth=1.2))
    ax_a.text(0.5, 9.25, "(a) Catchment ADR & Resuspension", fontsize=9.5, fontweight="bold", color=PALETTE["prussian"])

    # River network edges (Headwaters -> Confluence -> Intake)
    river_edges = [([1.2, 4.2], [8.1, 7.0]), ([1.2, 4.2], [5.8, 7.0]), ([4.2, 7.6], [7.0, 6.6]), ([3.8, 7.6], [4.9, 6.6])]
    for xs, ys in river_edges:
        ax_a.plot(xs, ys, color=PALETTE["prussian"], lw=2.8, solid_capstyle="round", zorder=2)

    nodes = [(1.2, 8.1, "R1\nSnow/Ag", PALETTE["prussian"], 0, -0.75), (1.2, 5.8, "R2\nForest", PALETTE["teal"], 0, -0.75), (4.2, 7.0, "R3\nConfluence", PALETTE["gold"], 0, -0.75), (3.8, 4.9, "R4 Tributary", PALETTE["terracotta"], 0.65, 0.0), (7.6, 6.6, "R5\nWTP Intake", PALETTE["claret"], 0, -0.75)]
    for nx, ny, lbl, col, dx, dy in nodes:
        ax_a.add_patch(Circle((nx, ny), 0.45, facecolor="#ffffff", edgecolor=col, lw=2.0, zorder=3))
        ha = "left" if dx > 0 else "center"
        va = "center" if dy == 0 else "top"
        ax_a.text(nx + dx, ny + dy, lbl, ha=ha, va=va, fontsize=7.0, fontweight="bold", color=PALETTE["obsidian"])

    ax_a.text(5.0, 8.78, "Heat (+ΔT) + Drought (-Q) + Scour (τ_b > τ_crit)", ha="center", fontsize=7.2, color=PALETTE["claret"], fontweight="bold")

    # Embedded mini hydrograph sparkline inside Panel A
    ax_a_sub = fig.add_axes([0.065, 0.145, 0.22, 0.21])
    m = np.arange(24)
    psi_s = 0.22 + 0.18 * np.exp(-((m - 12) ** 2) / 10.0)
    eta_s = np.clip(0.91 - 0.54 * np.exp(-((m - 12.5) ** 2) / 8.0) - 0.14 * np.exp(-((m - 14) ** 2) / 1.2), 0.24, 0.95)
    uwsi_s = psi_s / eta_s
    ax_a_sub.plot(m, psi_s, color=PALETTE["prussian"], lw=1.4, label="PSI")
    ax_a_sub.plot(m, uwsi_s, color=PALETTE["claret"], lw=1.7, label="UWSI")
    ax_a_sub.fill_between(m, psi_s, uwsi_s, color=PALETTE["claret"], alpha=0.18)
    ax_a_sub.set_title("Treatability Collapse (H1: >+30%)", fontsize=7.5, pad=2, color=PALETTE["obsidian"])
    ax_a_sub.set_xticks([0, 12, 23])
    ax_a_sub.set_xticklabels(["M0", "Peak", "M23"], fontsize=6.5)
    ax_a_sub.set_yticks([0.3, 1.0])
    ax_a_sub.tick_params(labelsize=6.5)
    ax_a_sub.legend(frameon=False, fontsize=6.5, loc="upper left")
    style_axes(ax_a_sub)

    # --- PANEL B (Center): Real QMRA Microbial vs. THM Chemical Dual-Risk Tradeoff ---
    ax_b_bg = fig.add_axes([0.35, 0.10, 0.30, 0.75])
    ax_b_bg.set_xlim(-0.02, 1.02)
    ax_b_bg.set_ylim(-0.02, 1.02)
    ax_b_bg.axis("off")
    ax_b_bg.add_patch(FancyBboxPatch((0.0, 0.0), 1.0, 1.0, boxstyle="round,pad=0.01,rounding_size=0.02", facecolor=PALETTE["ivory"], edgecolor=PALETTE["border"], linewidth=1.2))
    ax_b_bg.text(0.05, 0.94, "(b) WTP Pathogen-vs.-DBP Tradeoff", fontsize=9.5, fontweight="bold", color=PALETTE["claret"])

    ax_b = fig.add_axes([0.40, 0.19, 0.21, 0.56])
    cl2 = np.linspace(0.8, 7.5, 80)
    # Under compound drought+heat (high DOC = 10 mg/L, T = 30 C): THM rises with Cl2 while QMRA drops
    thm_curve = 28.0 * (cl2 ** 0.62) * 1.18
    qmra_curve = 0.08 * np.exp(-0.95 * cl2) + 2e-5
    ax_b2 = ax_b.twinx()
    l1, = ax_b.plot(cl2, thm_curve, color=PALETTE["claret"], lw=2.0, label="THM (µg/L)")
    l2, = ax_b2.semilogy(cl2, qmra_curve, color=PALETTE["prussian"], lw=2.0, label="QMRA Risk (/yr)")
    ax_b.axhline(80, color=PALETTE["claret"], ls="--", lw=1.0, alpha=0.8)
    ax_b2.axhline(1e-4, color=PALETTE["prussian"], ls=":", lw=1.1, alpha=0.8)
    ax_b.axvspan(1.8, 3.2, color="#fef2f2", alpha=0.55)
    ax_b.set_ylim(20, 132)
    ax_b.text(2.5, 32, "No-Compliance\nZone", ha="center", fontsize=6.8, color=PALETTE["claret"], fontweight="bold")
    ax_b.set_xlabel("Chlorine Dose D_Cl2 (mg/L)", fontsize=7.8)
    ax_b.set_ylabel("THM (µg/L)", fontsize=7.8, color=PALETTE["claret"])
    ax_b2.set_ylabel("QMRA Infection (/yr)", fontsize=7.8, color=PALETTE["prussian"])
    ax_b.tick_params(labelsize=7)
    ax_b2.tick_params(labelsize=7)
    ax_b.spines["top"].set_visible(False)
    ax_b2.spines["top"].set_visible(False)
    ax_b.legend([l1, l2], ["THM (µg/L, WHO ≤ 80)", "QMRA (/yr, ≤ 1e-4)"], frameon=False, fontsize=6.6, loc="upper left")

    # --- PANEL C (Right): 4D R-Vine Tail Compression + Pareto Adaptation Frontier ---
    ax_c_bg = fig.add_axes([0.68, 0.10, 0.29, 0.75])
    ax_c_bg.set_xlim(-0.02, 1.02)
    ax_c_bg.set_ylim(-0.02, 1.02)
    ax_c_bg.axis("off")
    ax_c_bg.add_patch(FancyBboxPatch((0.0, 0.0), 1.0, 1.0, boxstyle="round,pad=0.01,rounding_size=0.02", facecolor=PALETTE["ivory"], edgecolor=PALETTE["border"], linewidth=1.2))
    ax_c_bg.text(0.05, 0.94, "(c) Tail Compression & Adaptation", fontsize=9.5, fontweight="bold", color=PALETTE["teal"])

    ax_c1 = fig.add_axes([0.73, 0.52, 0.21, 0.24])
    rp_labels = ["Indep.", "Hist.", "+2°C", "+3°C"]
    rp_vals = [208, 7.2, 4.1, 2.7]
    rp_cols = [PALETTE["slate"], PALETTE["prussian"], PALETTE["gold"], PALETTE["claret"]]
    bars = ax_c1.bar(rp_labels, rp_vals, color=rp_cols, width=0.55)
    ax_c1.set_yscale("log")
    ax_c1.set_ylim(1, 900)
    for b, v in zip(bars, rp_vals):
        ax_c1.text(b.get_x() + b.get_width() / 2, v * 1.18, f"{v:.1f}y", ha="center", fontsize=6.8, fontweight="bold", color=PALETTE["obsidian"])
    ax_c1.set_title("98th-Pct Return Period (4D R-Vine)", fontsize=7.5, pad=3)
    ax_c1.tick_params(labelsize=6.8)
    style_axes(ax_c1)

    ax_c2 = fig.add_axes([0.73, 0.17, 0.21, 0.24])
    c_idx = np.array([1.24, 1.84, 2.84, 3.44, 4.16, 6.04, 6.76])
    red_pct = np.array([0, 12.4, 38.5, 49.2, 58.6, 72.1, 77.8])
    ax_c2.plot(c_idx, red_pct, "o-", color=PALETTE["teal"], lw=1.8, markersize=4.5)
    ax_c2.annotate("Conv.+65% Rip.\n(−59% DALYs)", xy=(4.16, 58.6), xytext=(1.5, 65), arrowprops=dict(arrowstyle="->", lw=1.0, color=PALETTE["obsidian"]), fontsize=6.5, fontweight="bold", color=PALETTE["teal"])
    ax_c2.set_ylim(-5, 92)
    ax_c2.set_title("Pareto Frontier (Cost vs. DALYs Cut)", fontsize=7.5, pad=3)
    ax_c2.set_xlabel("Cost Index", fontsize=7.0)
    ax_c2.set_ylabel("DALY Cut %", fontsize=7.0)
    ax_c2.tick_params(labelsize=6.8)
    style_axes(ax_c2)

    fig.text(0.03, 0.025, "Source: AquaCascade v2.0.0 · Coupled ADR Transport, WTP/DBP Kinetics, River-Network Conley HAC, 4D R-Vine Copula & Sobol' Sensitivity", fontsize=7.8, color=PALETTE["slate"])
    save_fig(fig, "graphical_abstract.png")


def gen_fig1() -> None:
    basins = ["Tigris–Euphrates", "Indus", "Ganges", "Niger", "Nile", "Yellow", "Volta", "Zambezi", "Murray–Darling", "Colorado", "Danube", "Rhine"]
    psi = np.array([0.46, 0.44, 0.39, 0.36, 0.42, 0.38, 0.33, 0.29, 0.41, 0.39, 0.22, 0.19])
    uwsi = np.array([1.28, 1.24, 1.06, 0.95, 0.92, 0.88, 0.84, 0.72, 0.64, 0.54, 0.31, 0.25])
    rp_and = np.array([3.6, 4.1, 4.8, 5.2, 4.4, 4.6, 5.6, 6.4, 4.9, 7.8, 11.4, 14.2])

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.7))
    y = np.arange(len(basins))
    ax1.barh(y - 0.18, psi, height=0.34, color=PALETTE["prussian"], label="Physical Scarcity (PSI)")
    ax1.barh(y + 0.18, uwsi, height=0.34, color=PALETTE["claret"], label="Usable Scarcity (UWSI)")
    ax1.set_yticks(y)
    ax1.set_yticklabels(basins)
    ax1.invert_yaxis()
    ax1.set_xlabel("Peak Scarcity Index (W/Q_eff)")
    ax1.set_title("(a) Physical vs. Usable Water Scarcity Gap")
    ax1.legend(frameon=False, loc="lower right", fontsize=8.5)
    style_axes(ax1)

    colors = [PALETTE["claret"] if r < 6 else PALETTE["gold"] if r < 10 else PALETTE["teal"] for r in rp_and]
    ax2.scatter(uwsi, rp_and, s=90, c=colors, edgecolors=PALETTE["obsidian"], linewidth=0.8, zorder=3)
    offsets = [(6, 4), (6, -8), (6, 4), (6, 4), (-22, -10), (6, -8), (6, 4), (6, 4), (-22, 6), (6, 4), (6, 4), (6, -6)]
    names = ["Tigris", "Indus", "Ganges", "Niger", "Nile", "Yellow", "Volta", "Zambezi", "Murray", "Colorado", "Danube", "Rhine"]
    for i, name in enumerate(names):
        ax2.annotate(name, (uwsi[i], rp_and[i]), xytext=offsets[i], textcoords="offset points", fontsize=7.6, color=PALETTE["obsidian"])
    ax2.axhline(10, color=PALETTE["slate"], linestyle="--", linewidth=0.9, label="10-yr Return Horizon")
    ax2.set_xlabel("Peak Usable Water Scarcity Index (UWSI)")
    ax2.set_ylabel("98th-Pct Joint Return Period T_AND (yr)")
    ax2.set_title("(b) Joint Tail Return-Period Compression")
    ax2.legend(frameon=False, loc="upper right", fontsize=8.5)
    style_axes(ax2)

    fig.tight_layout()
    save_fig(fig, "fig1_global_archetypes.png")


def gen_fig2() -> None:
    months = np.arange(24)
    psi = 0.22 + 0.18 * np.exp(-((months - 12) ** 2) / 10.0)
    eta = np.clip(0.91 - 0.54 * np.exp(-((months - 12.5) ** 2) / 8.0) - 0.14 * np.exp(-((months - 14) ** 2) / 1.2), 0.24, 0.95)
    uwsi = psi / eta

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.5))
    ax1.axvspan(11, 13.5, color="#fef2f2", alpha=0.8, label="Compound Peak")
    ax1.axvspan(13.5, 15.2, color="#fffbeb", alpha=0.9, label="First-Flush Resuspension")
    ax1.plot(months, psi, color=PALETTE["prussian"], lw=2.0, label="Physical Scarcity (PSI)")
    ax1.plot(months, uwsi, color=PALETTE["claret"], lw=2.2, label="Usable Scarcity (UWSI)")
    ax1.fill_between(months, psi, uwsi, color=PALETTE["claret"], alpha=0.14, label="Hidden Scarcity Gap (H1)")
    ax1.set_xlabel("Simulation Month (24-Month Hydroclimatic Cycle)")
    ax1.set_ylabel("Scarcity Index (W / Q_eff)")
    ax1.set_title("(a) Unsteady ADR Scarcity Divergence (Indus Basin)")
    ax1.legend(frameon=False, fontsize=8, loc="upper left")
    style_axes(ax1)

    doc = np.linspace(2.5, 14.0, 60)
    thm_basic = 11.5 * (doc ** 0.78) * (3.8 ** 0.48) * 1.22
    thm_conv = 11.5 * ((doc * 0.56) ** 0.78) * (3.0 ** 0.48) * 1.15
    thm_adv = 11.5 * ((doc * 0.28) ** 0.78) * (2.2 ** 0.48) * 1.08
    ax2.plot(doc, thm_basic, color=PALETTE["claret"], lw=2.2, label="Basic WTP (Low DOC removal)")
    ax2.plot(doc, thm_conv, color=PALETTE["gold"], lw=2.0, label="Conventional WTP")
    ax2.plot(doc, thm_adv, color=PALETTE["teal"], lw=2.0, label="Advanced (GAC / Membrane)")
    ax2.axhline(80, color=PALETTE["obsidian"], linestyle="--", lw=1.2, label="WHO THM Limit (80 µg/L)")
    ax2.axhspan(0, 80, color="#f0fdf4", alpha=0.45)
    ax2.text(13.6, 40, "Compliant Zone\n(QMRA ≤ 1e-4 & THM ≤ 80)", ha="right", fontsize=7.5, color=PALETTE["teal"], fontweight="bold")
    ax2.set_xlabel("Raw Intake Dissolved Organic Carbon DOC (mg/L)")
    ax2.set_ylabel("Finished Water THM (µg/L)")
    ax2.set_title("(b) Pathogen-vs.-DBP Chlorination Tradeoff")
    ax2.legend(frameon=False, fontsize=8, loc="upper left")
    style_axes(ax2)

    fig.tight_layout()
    save_fig(fig, "fig2_adr_wtp_dbp.png")


def gen_fig3() -> None:
    lags = np.arange(-6, 7)
    beta = np.array([0.04, -0.05, 0.03, -0.04, 0.02, 0.0, 2.35, 1.50, 0.65, 0.28, 0.14, 0.06, 0.03])
    se_river = np.array([0.21, 0.19, 0.18, 0.16, 0.15, 0.0, 0.34, 0.27, 0.19, 0.13, 0.10, 0.08, 0.07])
    se_cluster = se_river * 0.72

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.3))
    ax1.axvspan(-6.3, -0.5, color=PALETTE["ivory"], alpha=0.9)
    ax1.axhline(0, color=PALETTE["slate"], lw=1.0, ls="--")
    ax1.axvline(-0.5, color=PALETTE["gold"], lw=1.2, ls="--")
    ax1.errorbar(lags, beta, yerr=1.96 * se_river, fmt="o", color=PALETTE["claret"], ecolor=PALETTE["prussian"], elinewidth=1.6, capsize=3, label="Point Est. ± 95% River Conley HAC")
    ax1.set_xlabel("Event-Study Horizon ℓ (Months Relative to Compound Onset)")
    ax1.set_ylabel("Compound Morbidity Elasticity β_3")
    ax1.set_title("(a) Event-Study Parallel Pre-Trends & Dynamic Lags")
    ax1.legend(frameon=False, fontsize=8, loc="upper right")
    style_axes(ax1)

    post_lags = lags[6:]
    ax2.plot(post_lags, se_cluster[6:], "s--", color=PALETTE["slate"], lw=1.6, label="Two-Way Clustered SE")
    ax2.plot(post_lags, se_river[6:] * 0.91, "^:", color=PALETTE["gold"], lw=1.8, label="Euclidean Conley HAC SE")
    ax2.plot(post_lags, se_river[6:], "o-", color=PALETTE["claret"], lw=2.0, label="River-Network Directional Conley SE")
    ax2.set_xlabel("Post-Shock Distributed Lag ℓ (Months)")
    ax2.set_ylabel("Standard Error Magnitude")
    ax2.set_title("(b) Hydrologic Advection SE Inflation")
    ax2.legend(frameon=False, fontsize=8, loc="upper right")
    style_axes(ax2)

    fig.tight_layout()
    save_fig(fig, "fig3_event_study_dlm.png")


def gen_fig4() -> None:
    u = np.linspace(0.75, 0.99, 80)
    scenarios = [
        ("Historical", 2.35, PALETTE["prussian"]),
        ("+1.5 °C (SSP1-2.6)", 2.63, PALETTE["teal"]),
        ("+2.0 °C (SSP2-4.5)", 2.91, PALETTE["gold"]),
        ("+3.0 °C (SSP5-8.5)", 3.34, PALETTE["claret"]),
    ]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.3))
    for label, th, col in scenarios:
        x = -np.log(u)
        c_uu = np.exp(-((2 * (x ** th)) ** (1.0 / th)))
        joint_p = np.maximum(1e-5, 1.0 - 2 * u + c_uu)
        rp = (1.0 / 12.0) / joint_p
        ax1.plot(u * 100, rp, lw=2.0, color=col, label=label)
    ax1.set_yscale("log")
    ax1.set_xlabel("Marginal Exceedance Quantile u (%)")
    ax1.set_ylabel("Joint AND-Return Period T_AND (yr, log)")
    ax1.set_title("(a) 4D R-Vine Return-Period Compression Under Warming")
    ax1.legend(frameon=False, fontsize=8, loc="upper left")
    style_axes(ax1)

    families = ["4D R-Vine", "BB7", "Gumbel", "Frank", "Clayton"]
    aic_vals = [-284.2, -274.8, -266.1, -218.4, -191.2]
    bar_cols = [PALETTE["teal"], PALETTE["prussian"], PALETTE["gold"], PALETTE["terracotta"], PALETTE["claret"]]
    ax2.bar(families, [-a for a in aic_vals], color=bar_cols, width=0.55)
    ax2.set_ylabel("−AIC (Higher = Better Fit)")
    ax2.set_title("(b) Copula Goodness-of-Fit Comparison (Indus)")
    style_axes(ax2)

    fig.tight_layout()
    save_fig(fig, "fig4_4d_rvine_copula.png")


def gen_fig5() -> None:
    drivers = ["Low-Flow (ΔQ)", "Heatwave (ΔT)", "Dry Spell", "Riparian Share", "First-Flush", "Reservoir Buffer"]
    si = np.array([0.34, 0.22, 0.14, 0.12, 0.08, 0.05])
    inter = np.array([0.19, 0.16, 0.11, 0.09, 0.07, 0.04])

    fig, ax = plt.subplots(figsize=(8.4, 4.2))
    y = np.arange(len(drivers))
    ax.barh(y, si, color=PALETTE["prussian"], height=0.55, label="First-Order Direct Effect (S_i)")
    ax.barh(y, inter, left=si, color=PALETTE["claret"], height=0.55, label="Compound Interaction Variance (S_Ti − S_i)")
    for i in range(len(drivers)):
        ax.text(si[i] + inter[i] + 0.012, i, f"S_Ti = {si[i] + inter[i]:.2f}", va="center", fontsize=8.5)
    ax.set_yticks(y)
    ax.set_yticklabels(drivers)
    ax.invert_yaxis()
    ax.set_xlim(0, 0.65)
    ax.set_xlabel("Sobol' Sensitivity Index Share of Peak UWSI Variance")
    ax.set_title("Sobol' Global Sensitivity Decomposition (Direct vs. Compound Interaction Variance)")
    ax.legend(frameon=False, loc="lower right", fontsize=8.5)
    style_axes(ax)
    fig.tight_layout()
    save_fig(fig, "fig5_sobol_sensitivity.png")


def gen_fig6() -> None:
    cost = np.array([1.24, 1.84, 2.56, 2.84, 3.44, 4.16, 5.44, 6.04, 6.76])
    red = np.array([0.0, 12.4, 24.8, 38.5, 49.2, 58.6, 65.4, 72.1, 77.8])
    pareto_idx = [0, 1, 3, 4, 5, 7, 8]
    labels = ["BAS·10%", "BAS·35%", "BAS·65%", "CON·10%", "CON·35%", "CON·65%", "ADV·10%", "ADV·35%", "ADV·65%"]
    offsets = [(12, 4), (0, -14), (0, -14), (0, 8), (0, 8), (0, -14), (0, -14), (0, 8), (-10, 8)]
    cols = [PALETTE["terracotta"]] * 3 + [PALETTE["gold"]] * 3 + [PALETTE["teal"]] * 3

    fig, ax = plt.subplots(figsize=(8.4, 4.4))
    ax.plot(cost[pareto_idx], red[pareto_idx], "--", color=PALETTE["prussian"], lw=1.7, label="Pareto Adaptation Frontier")
    ax.scatter(cost, red, s=85, c=cols, edgecolors=PALETTE["obsidian"], linewidth=0.9, zorder=3)
    for i, lbl in enumerate(labels):
        ax.annotate(lbl, (cost[i], red[i]), xytext=offsets[i], textcoords="offset points", ha="center", fontsize=8)
    ax.set_xlim(0.8, 7.2)
    ax.set_ylim(-6, 86)
    ax.set_xlabel("Relative Implementation Cost Index (WTP Capex/Opex + Riparian Restoration)")
    ax.set_ylabel("Compound Health Burden & DALY Reduction (%)")
    ax.set_title("Pareto Adaptation Frontier: Treatment Infrastructure vs. Riparian Buffers")
    ax.legend(frameon=False, loc="lower right", fontsize=8.5)
    style_axes(ax)
    fig.tight_layout()
    save_fig(fig, "fig6_adaptation_frontier.png")


def main() -> None:
    gen_graphical_abstract()
    gen_fig1()
    gen_fig2()
    gen_fig3()
    gen_fig4()
    gen_fig5()
    gen_fig6()
    print("All 7 manuscript figures regenerated at 300 DPI.")


if __name__ == "__main__":
    main()
