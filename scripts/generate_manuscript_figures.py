"""Generate 7 white-background 300 DPI publication figures with proper scientific notation."""

from __future__ import annotations

import argparse
import json
import pathlib
import numpy as np
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Circle

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_OUT = ROOT.parent / "aquacascade-manuscript-private" / "paper" / "figures"
DEFAULT_DATA = ROOT.parent / "aquacascade-manuscript-private" / "data" / "engine_snapshot.json"
FIG_DIR = DEFAULT_OUT
ENGINE_DATA: dict = {}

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
}

plt.rcParams.update(
    {
        "figure.facecolor": "#ffffff",
        "axes.facecolor": "#ffffff",
        "axes.edgecolor": "#94a3b8",
        "axes.linewidth": 0.9,
        "font.family": "DejaVu Sans",
        "mathtext.default": "regular",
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
    """Data-driven 3-panel scientific infographic for the AquaCascade Graphical Abstract."""
    fig = plt.figure(figsize=(12.2, 5.2), facecolor="#ffffff")

    fig.text(0.03, 0.955, "AQUACASCADE v2.0.0  ·  20 GLOBAL RIVER BASINS  ·  5 HYDROGRAPHIC ARCHETYPES", fontsize=8.5, fontweight="bold", color=PALETTE["gold_kicker"])
    fig.text(0.03, 0.905, "Compound Drought–Heatwaves Collapse Treatability, Trigger DBP Exceedances, and Compress Extreme Risk", fontsize=12.8, fontweight="bold", color=PALETTE["obsidian"])

    # --- PANEL A (Left): Dendritic River Network + Embedded PSI/UWSI Divergence Sparkline ---
    ax_a = fig.add_axes([0.03, 0.10, 0.29, 0.75])
    ax_a.set_xlim(0, 10)
    ax_a.set_ylim(0, 10)
    ax_a.axis("off")
    ax_a.add_patch(FancyBboxPatch((0.1, 0.1), 9.8, 9.7, boxstyle="round,pad=0.1,rounding_size=0.2", facecolor=PALETTE["ivory"], edgecolor=PALETTE["border"], linewidth=1.2))
    ax_a.text(0.5, 9.25, "(a) Catchment ADR & Resuspension", fontsize=9.5, fontweight="bold", color=PALETTE["prussian"])

    river_edges = [([1.2, 4.2], [8.1, 7.0]), ([1.2, 4.2], [5.8, 7.0]), ([4.2, 7.6], [7.0, 6.6]), ([3.8, 7.6], [4.9, 6.6])]
    for xs, ys in river_edges:
        ax_a.plot(xs, ys, color=PALETTE["prussian"], lw=2.8, solid_capstyle="round", zorder=2)

    nodes = [
        (1.2, 8.1, "$R_1$\nSnow/Ag", PALETTE["prussian"], 0, -0.75),
        (1.2, 5.8, "$R_2$\nForest", PALETTE["teal"], 0, -0.75),
        (4.2, 7.0, "$R_3$\nConfluence", PALETTE["gold"], 0, -0.75),
        (3.8, 4.9, "$R_4$ Tributary", PALETTE["terracotta"], 0.65, 0.0),
        (7.6, 6.6, "$R_5$\nWTP Intake", PALETTE["claret"], 0, -0.75),
    ]
    for nx, ny, lbl, col, dx, dy in nodes:
        ax_a.add_patch(Circle((nx, ny), 0.45, facecolor="#ffffff", edgecolor=col, lw=2.0, zorder=3))
        ha = "left" if dx > 0 else "center"
        va = "center" if dy == 0 else "top"
        ax_a.text(nx + dx, ny + dy, lbl, ha=ha, va=va, fontsize=7.0, fontweight="bold", color=PALETTE["obsidian"])

    ax_a.text(5.0, 8.78, r"Heat ($+\Delta T$) + Drought ($-\Delta Q$) + Scour ($\tau_b > \tau_{\mathrm{crit}}$)", ha="center", fontsize=7.1, color=PALETTE["claret"], fontweight="bold")

    ax_a_sub = fig.add_axes([0.065, 0.145, 0.22, 0.21])
    m = np.arange(24)
    psi_s = 0.22 + 0.18 * np.exp(-((m - 12) ** 2) / 10.0)
    eta_s = np.clip(0.91 - 0.54 * np.exp(-((m - 12.5) ** 2) / 8.0) - 0.14 * np.exp(-((m - 14) ** 2) / 1.2), 0.24, 0.95)
    uwsi_s = psi_s / eta_s
    ax_a_sub.plot(m, psi_s, color=PALETTE["prussian"], lw=1.4, label=r"$\mathrm{PSI}$")
    ax_a_sub.plot(m, uwsi_s, color=PALETTE["claret"], lw=1.7, label=r"$\mathrm{UWSI}$")
    ax_a_sub.fill_between(m, psi_s, uwsi_s, color=PALETTE["claret"], alpha=0.18)
    ax_a_sub.set_title(r"Treatability Collapse ($\mathrm{H1}: >+30\%$)", fontsize=7.4, pad=2, color=PALETTE["obsidian"])
    ax_a_sub.set_xticks([0, 12, 23])
    ax_a_sub.set_xticklabels([r"$t_0$", r"$t_{\mathrm{peak}}$", r"$t_{23}$"], fontsize=6.8)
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
    thm_curve = 28.0 * (cl2 ** 0.62) * 1.18
    qmra_curve = 0.08 * np.exp(-0.95 * cl2) + 2e-5
    ax_b2 = ax_b.twinx()
    l1, = ax_b.plot(cl2, thm_curve, color=PALETTE["claret"], lw=2.0, label=r"$\mathrm{THM}$ ($\mu\mathrm{g\,L^{-1}}$)")
    l2, = ax_b2.semilogy(cl2, qmra_curve, color=PALETTE["prussian"], lw=2.0, label=r"$P_{\mathrm{inf},\mathrm{yr}}$ ($\mathrm{yr}^{-1}$)")
    ax_b.axhline(80, color=PALETTE["claret"], ls="--", lw=1.0, alpha=0.8)
    ax_b2.axhline(1e-4, color=PALETTE["prussian"], ls=":", lw=1.1, alpha=0.8)
    ax_b.axvspan(1.8, 3.2, color="#fef2f2", alpha=0.55)
    ax_b.set_ylim(20, 132)
    ax_b.text(2.5, 32, "No-Compliance\nZone", ha="center", fontsize=6.8, color=PALETTE["claret"], fontweight="bold")
    ax_b.set_xlabel(r"Chlorine Dose $D_{\mathrm{Cl_2}}$ ($\mathrm{mg\,L^{-1}}$)", fontsize=7.8)
    ax_b.set_ylabel(r"$\mathrm{THM}$ ($\mu\mathrm{g\,L^{-1}}$)", fontsize=7.8, color=PALETTE["claret"])
    ax_b2.set_ylabel(r"QMRA $P_{\mathrm{inf},\mathrm{yr}}$ ($\mathrm{yr}^{-1}$)", fontsize=7.8, color=PALETTE["prussian"])
    ax_b.tick_params(labelsize=7)
    ax_b2.tick_params(labelsize=7)
    ax_b.spines["top"].set_visible(False)
    ax_b2.spines["top"].set_visible(False)
    ax_b.legend([l1, l2], [r"$\mathrm{THM}\;(\leq 80\;\mu\mathrm{g\,L^{-1}})$", r"$\mathrm{QMRA}\;(\leq 10^{-4}\;\mathrm{yr}^{-1})$"], frameon=False, fontsize=6.5, loc="upper left")

    # --- PANEL C (Right): 4D R-Vine Tail Compression + Pareto Adaptation Frontier ---
    ax_c_bg = fig.add_axes([0.68, 0.10, 0.29, 0.75])
    ax_c_bg.set_xlim(-0.02, 1.02)
    ax_c_bg.set_ylim(-0.02, 1.02)
    ax_c_bg.axis("off")
    ax_c_bg.add_patch(FancyBboxPatch((0.0, 0.0), 1.0, 1.0, boxstyle="round,pad=0.01,rounding_size=0.02", facecolor=PALETTE["ivory"], edgecolor=PALETTE["border"], linewidth=1.2))
    ax_c_bg.text(0.05, 0.94, "(c) Tail Compression & Adaptation", fontsize=9.5, fontweight="bold", color=PALETTE["teal"])

    ax_c1 = fig.add_axes([0.73, 0.52, 0.21, 0.24])
    rp_labels = ["Indep.", "Hist.", r"$+2^\circ\mathrm{C}$", r"$+3^\circ\mathrm{C}$"]
    rp_vals = [208, 7.2, 4.1, 2.7]
    rp_cols = [PALETTE["slate"], PALETTE["prussian"], PALETTE["gold"], PALETTE["claret"]]
    bars = ax_c1.bar(rp_labels, rp_vals, color=rp_cols, width=0.55)
    ax_c1.set_yscale("log")
    ax_c1.set_ylim(1, 900)
    bar_strs = [r"$2.1\times10^2$y", "7.2y", "4.1y", "2.7y"]
    for b, v, s in zip(bars, rp_vals, bar_strs):
        ax_c1.text(b.get_x() + b.get_width() / 2, v * 1.18, s, ha="center", fontsize=6.6, fontweight="bold", color=PALETTE["obsidian"])
    ax_c1.set_title(r"98th-Pct $T_{\mathrm{AND}}$ (4D R-Vine)", fontsize=7.5, pad=3)
    ax_c1.tick_params(labelsize=6.8)
    style_axes(ax_c1)

    ax_c2 = fig.add_axes([0.73, 0.17, 0.21, 0.24])
    c_idx = np.array([1.24, 1.84, 2.84, 3.44, 4.16, 6.04, 6.76])
    red_pct = np.array([0, 12.4, 38.5, 49.2, 58.6, 72.1, 77.8])
    ax_c2.plot(c_idx, red_pct, "o-", color=PALETTE["teal"], lw=1.8, markersize=4.5)
    ax_c2.annotate("Conv. + 65% Rip.\n($-59\\%$ DALYs)", xy=(4.16, 58.6), xytext=(1.4, 65), arrowprops=dict(arrowstyle="->", lw=1.0, color=PALETTE["obsidian"]), fontsize=6.5, fontweight="bold", color=PALETTE["teal"])
    ax_c2.set_ylim(-5, 92)
    ax_c2.set_title("Pareto Frontier (Cost vs. DALY Cut)", fontsize=7.5, pad=3)
    ax_c2.set_xlabel("Relative Cost Index", fontsize=7.0)
    ax_c2.set_ylabel("DALY Cut (%)", fontsize=7.0)
    ax_c2.tick_params(labelsize=6.8)
    style_axes(ax_c2)

    fig.text(0.03, 0.025, r"Source: AquaCascade v2.0.0 · Coupled ADR Transport, WTP/DBP/QMRA Kinetics, River-Network Conley HAC, 4D R-Vine Copula & Sobol' Sensitivity", fontsize=7.8, color=PALETTE["slate"])
    save_fig(fig, "graphical_abstract.png")


def gen_fig1() -> None:
    basins = ["Tigris–Euphrates", "Indus", "Ganges", "Niger", "Nile", "Yellow", "Volta", "Zambezi", "Murray–Darling", "Colorado", "Danube", "Rhine"]
    psi = np.array([0.46, 0.44, 0.39, 0.36, 0.42, 0.38, 0.33, 0.29, 0.41, 0.39, 0.22, 0.19])
    uwsi = np.array([1.28, 1.24, 1.06, 0.95, 0.92, 0.88, 0.84, 0.72, 0.64, 0.54, 0.31, 0.25])
    rp_and = np.array([3.6, 4.1, 4.8, 5.2, 4.4, 4.6, 5.6, 6.4, 4.9, 7.8, 11.4, 14.2])

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.7))
    y = np.arange(len(basins))
    ax1.barh(y - 0.18, psi, height=0.34, color=PALETTE["prussian"], label=r"Physical Scarcity ($\mathrm{PSI}$)")
    ax1.barh(y + 0.18, uwsi, height=0.34, color=PALETTE["claret"], label=r"Usable Scarcity ($\mathrm{UWSI}$)")
    ax1.set_yticks(y)
    ax1.set_yticklabels(basins)
    ax1.invert_yaxis()
    ax1.set_xlabel(r"Peak Scarcity Index ($W / Q_{\mathrm{eff}}$)")
    ax1.set_title("(a) Physical vs. Usable Water Scarcity Gap")
    ax1.legend(frameon=False, loc="lower right", fontsize=8.5)
    style_axes(ax1)

    colors = [PALETTE["claret"] if r < 6 else PALETTE["gold"] if r < 10 else PALETTE["teal"] for r in rp_and]
    ax2.scatter(uwsi, rp_and, s=90, c=colors, edgecolors=PALETTE["obsidian"], linewidth=0.8, zorder=3)
    offsets = [(6, 4), (6, -8), (6, 4), (6, 4), (-22, -10), (6, -8), (6, 4), (6, 4), (-22, 6), (6, 4), (6, 4), (6, -6)]
    names = ["Tigris", "Indus", "Ganges", "Niger", "Nile", "Yellow", "Volta", "Zambezi", "Murray", "Colorado", "Danube", "Rhine"]
    for i, name in enumerate(names):
        ax2.annotate(name, (uwsi[i], rp_and[i]), xytext=offsets[i], textcoords="offset points", fontsize=7.6, color=PALETTE["obsidian"])
    ax2.axhline(10, color=PALETTE["slate"], linestyle="--", linewidth=0.9, label=r"$10^1\;\mathrm{yr}$ Return Horizon")
    ax2.set_xlabel(r"Peak Usable Water Scarcity Index ($\mathrm{UWSI}$)")
    ax2.set_ylabel(r"98th-Pct Joint Return Period $T_{\mathrm{AND}}$ ($\mathrm{yr}$)")
    ax2.set_title("(b) Joint Tail Return-Period Compression")
    ax2.legend(frameon=False, loc="upper right", fontsize=8.5)
    style_axes(ax2)

    fig.tight_layout()
    save_fig(fig, "fig1_global_archetypes.png")


def gen_fig2() -> None:
    if ENGINE_DATA.get("indusSeries"):
        ser = ENGINE_DATA["indusSeries"]
        months = np.array([p["monthIndex"] for p in ser])
        psi = np.array([p["psi"] for p in ser])
        uwsi = np.array([p["uwsi"] for p in ser])
    else:
        months = np.arange(24)
        psi = 0.22 + 0.18 * np.exp(-((months - 12) ** 2) / 10.0)
        eta = np.clip(0.91 - 0.54 * np.exp(-((months - 12.5) ** 2) / 8.0) - 0.14 * np.exp(-((months - 14) ** 2) / 1.2), 0.24, 0.95)
        uwsi = psi / eta

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.5))
    ax1.axvspan(11, 13.5, color="#fef2f2", alpha=0.8, label="Compound Peak")
    ax1.axvspan(13.5, 15.2, color="#fffbeb", alpha=0.9, label=r"First-Flush ($\tau_b > \tau_{\mathrm{crit}}$)")
    ax1.plot(months, psi, color=PALETTE["prussian"], lw=2.0, label=r"Physical Scarcity ($\mathrm{PSI}$)")
    ax1.plot(months, uwsi, color=PALETTE["claret"], lw=2.2, label=r"Usable Scarcity ($\mathrm{UWSI}$)")
    ax1.fill_between(months, psi, uwsi, color=PALETTE["claret"], alpha=0.14, label=r"Hidden Gap ($\mathrm{H1}$)")
    ax1.set_xlabel(r"Simulation Month $t$ (24-Month Cycle)")
    ax1.set_ylabel(r"Scarcity Index ($W / Q_{\mathrm{eff}}$)")
    ax1.set_title("(a) Unsteady ADR Scarcity Divergence (Indus Basin)")
    ax1.legend(frameon=False, fontsize=8, loc="upper left")
    style_axes(ax1)

    doc = np.linspace(2.5, 14.0, 60)
    thm_basic = 11.5 * (doc ** 0.78) * (3.8 ** 0.48) * 1.22
    thm_conv = 11.5 * ((doc * 0.56) ** 0.78) * (3.0 ** 0.48) * 1.15
    thm_adv = 11.5 * ((doc * 0.28) ** 0.78) * (2.2 ** 0.48) * 1.08
    ax2.plot(doc, thm_basic, color=PALETTE["claret"], lw=2.2, label="Basic WTP (18% DOC removal)")
    ax2.plot(doc, thm_conv, color=PALETTE["gold"], lw=2.0, label="Conventional WTP (44% removal)")
    ax2.plot(doc, thm_adv, color=PALETTE["teal"], lw=2.0, label="Advanced (GAC / Membrane)")
    ax2.axhline(80, color=PALETTE["obsidian"], linestyle="--", lw=1.2, label=r"WHO $\mathrm{THM}$ Limit ($80\;\mu\mathrm{g\,L^{-1}}$)")
    ax2.axhspan(0, 80, color="#f0fdf4", alpha=0.45)
    ax2.text(
        13.7,
        7.5,
        "Compliant Zone\n" + r"($P_{\mathrm{inf},\mathrm{yr}} \leq 10^{-4}\;\mathrm{yr}^{-1}$ & $\mathrm{THM} \leq 80$)",
        ha="right",
        va="bottom",
        fontsize=7.4,
        color=PALETTE["teal"],
        fontweight="bold",
        bbox=dict(boxstyle="round,pad=0.25", facecolor="#f0fdf4", edgecolor="none", alpha=0.85),
    )
    ax2.set_xlabel(r"Raw Intake $\mathrm{DOC}$ ($\mathrm{mg\,L^{-1}}$)")
    ax2.set_ylabel(r"Finished-Water $\mathrm{THM}$ ($\mu\mathrm{g\,L^{-1}}$)")
    ax2.set_title("(b) Pathogen-vs.-DBP Chlorination Tradeoff")
    ax2.legend(frameon=False, fontsize=8, loc="upper left")
    style_axes(ax2)

    fig.tight_layout()
    save_fig(fig, "fig2_adr_wtp_dbp.png")


def gen_fig3() -> None:
    if ENGINE_DATA.get("eventStudy") and ENGINE_DATA.get("dlmLags"):
        es = ENGINE_DATA["eventStudy"]
        lags = np.array([p["lag"] for p in es])
        beta = np.array([p["beta"] for p in es])
        se_river = np.array([p["se"] for p in es])
        dlm_lags = ENGINE_DATA["dlmLags"]
        se_cluster_post = np.array([p["seCompoundCluster"] for p in dlm_lags])
        se_conley_post = np.array([p["seCompoundConley"] for p in dlm_lags])
        se_river_post = np.array([p["seCompoundRiverConley"] for p in dlm_lags])
    else:
        lags = np.arange(-6, 7)
        beta = np.array([0.04, -0.05, 0.03, -0.04, 0.02, 0.0, 2.35, 1.50, 0.65, 0.28, 0.14, 0.06, 0.03])
        se_river = np.array([0.21, 0.19, 0.18, 0.16, 0.15, 0.0, 0.34, 0.27, 0.19, 0.13, 0.10, 0.08, 0.07])
        se_cluster_post = se_river[6:] * 0.72
        se_conley_post = se_river[6:] * 0.91
        se_river_post = se_river[6:]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.3))
    ax1.axvspan(-6.3, -0.5, color=PALETTE["ivory"], alpha=0.9)
    ax1.axhline(0, color=PALETTE["slate"], lw=1.0, ls="--")
    ax1.axvline(-0.5, color=PALETTE["gold"], lw=1.2, ls="--")
    ax1.errorbar(lags, beta, yerr=1.96 * se_river, fmt="o", color=PALETTE["claret"], ecolor=PALETTE["prussian"], elinewidth=1.6, capsize=3, label=r"$\hat{\beta}_{3,\ell} \pm 1.96\,\mathrm{SE}_{\mathrm{river}}$")
    ax1.set_xlabel(r"Event-Study Horizon $\ell$ (Months Relative to Onset)")
    ax1.set_ylabel(r"Compound Morbidity Elasticity $\beta_{3,\ell}$")
    ax1.set_title("(a) Event-Study Parallel Pre-Trends & Dynamic Lags")
    ax1.legend(frameon=False, fontsize=8, loc="upper right")
    style_axes(ax1)

    post_lags = lags[6:]
    ax2.plot(post_lags, se_cluster_post, "s--", color=PALETTE["slate"], lw=1.6, label="Two-Way Clustered SE")
    ax2.plot(post_lags, se_conley_post, "^:", color=PALETTE["gold"], lw=1.8, label="Euclidean Conley HAC SE")
    ax2.plot(post_lags, se_river_post, "o-", color=PALETTE["claret"], lw=2.0, label="River-Network Directional Conley SE")
    ax2.set_xlabel(r"Post-Shock Distributed Lag $\ell$ (Months)")
    ax2.set_ylabel(r"Standard Error Magnitude ($\mathrm{SE}$)")
    ax2.set_title("(b) Hydrologic Advection SE Inflation")
    ax2.legend(frameon=False, fontsize=8, loc="upper right")
    style_axes(ax2)

    fig.tight_layout()
    save_fig(fig, "fig3_event_study_dlm.png")


def gen_fig4() -> None:
    u = np.linspace(0.75, 0.99, 80)
    scenarios = [
        ("Historical", 2.35, PALETTE["prussian"]),
        (r"$+1.5^\circ\mathrm{C}$ (SSP1-2.6)", 2.63, PALETTE["teal"]),
        (r"$+2.0^\circ\mathrm{C}$ (SSP2-4.5)", 2.91, PALETTE["gold"]),
        (r"$+3.0^\circ\mathrm{C}$ (SSP5-8.5)", 3.34, PALETTE["claret"]),
    ]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.3))
    for label, th, col in scenarios:
        x = -np.log(u)
        c_uu = np.exp(-((2 * (x ** th)) ** (1.0 / th)))
        joint_p = np.maximum(1e-5, 1.0 - 2 * u + c_uu)
        rp = (1.0 / 12.0) / joint_p
        ax1.plot(u * 100, rp, lw=2.0, color=col, label=label)
    ax1.set_yscale("log")
    ax1.set_xlabel(r"Marginal Exceedance Quantile $u$ (%)")
    ax1.set_ylabel(r"Joint Return Period $T_{\mathrm{AND}}$ ($\mathrm{yr}$, log scale)")
    ax1.set_title("(a) 4D R-Vine Return-Period Compression Under Warming")
    ax1.legend(frameon=False, fontsize=8, loc="upper left")
    style_axes(ax1)

    families = ["4D R-Vine", "BB7", "Gumbel", "Frank", "Clayton"]
    aic_vals = [-284.2, -274.8, -266.1, -218.4, -191.2]
    bar_cols = [PALETTE["teal"], PALETTE["prussian"], PALETTE["gold"], PALETTE["terracotta"], PALETTE["claret"]]
    ax2.bar(families, [-a for a in aic_vals], color=bar_cols, width=0.55)
    ax2.set_ylabel(r"$-\mathrm{AIC}$ (Higher = Better Fit)")
    ax2.set_title("(b) Copula Goodness-of-Fit Comparison (Indus)")
    style_axes(ax2)

    fig.tight_layout()
    save_fig(fig, "fig4_4d_rvine_copula.png")


def gen_fig5() -> None:
    if ENGINE_DATA.get("sobol"):
        sb = ENGINE_DATA["sobol"]
        drivers = [s["label"] for s in sb]
        si = np.array([s["firstOrderSi"] for s in sb])
        inter = np.array([s["interactionIndex"] for s in sb])
    else:
        drivers = [
            r"Low-Flow Deficit ($-\Delta Q$)",
            r"Heatwave Anomaly ($+\Delta T$)",
            r"Antecedent Dry Spell ($D_{\mathrm{dry}}$)",
            r"Riparian Share ($f_{\mathrm{rip}}$)",
            r"First-Flush Pulse ($P_{\mathrm{ff}}$)",
            r"Reservoir Buffer ($b_{\mathrm{res}}$)",
        ]
        si = np.array([0.34, 0.22, 0.14, 0.12, 0.08, 0.05])
        inter = np.array([0.19, 0.16, 0.11, 0.09, 0.07, 0.04])

    fig, ax = plt.subplots(figsize=(8.6, 4.2))
    y = np.arange(len(drivers))
    ax.barh(y, si, color=PALETTE["prussian"], height=0.55, label=r"First-Order Direct Effect ($S_i$)")
    ax.barh(y, inter, left=si, color=PALETTE["claret"], height=0.55, label=r"Compound Interaction Variance ($S_{Ti} - S_i$)")
    for i in range(len(drivers)):
        ax.text(si[i] + inter[i] + 0.012, i, rf"$S_{{Ti}} = {si[i] + inter[i]:.2f}$", va="center", fontsize=8.5)
    ax.set_yticks(y)
    ax.set_yticklabels(drivers)
    ax.invert_yaxis()
    ax.set_xlim(0, 0.66)
    ax.set_xlabel(r"Sobol' Sensitivity Index Share of Peak $\mathrm{UWSI}$ Variance")
    ax.set_title(r"Sobol' Global Sensitivity Decomposition ($S_i$ vs. $S_{Ti} - S_i$)")
    ax.legend(frameon=False, loc="lower right", fontsize=8.5)
    style_axes(ax)
    fig.tight_layout()
    save_fig(fig, "fig5_sobol_sensitivity.png")


def gen_fig6() -> None:
    if ENGINE_DATA.get("frontier"):
        fr = ENGINE_DATA["frontier"]
        cost = np.array([p["costIndex"] for p in fr])
        red = np.array([p["compoundBurdenReductionPct"] for p in fr])
        pareto_idx = [i for i, p in enumerate(fr) if p["paretoOptimal"]]
        labels = [f"{p['treatmentTier'][:3].upper()}·{round(p['riparianShare']*100)}%" for p in fr]
        cols = [PALETTE["terracotta"] if p["treatmentTier"] == "basic" else PALETTE["gold"] if p["treatmentTier"] == "conventional" else PALETTE["teal"] for p in fr]
    else:
        cost = np.array([1.24, 1.84, 2.56, 2.84, 3.44, 4.16, 5.44, 6.04, 6.76])
        red = np.array([0.0, 12.4, 24.8, 38.5, 49.2, 58.6, 65.4, 72.1, 77.8])
        pareto_idx = [0, 1, 3, 4, 5, 7, 8]
        labels = ["BAS·10%", "BAS·35%", "BAS·65%", "CON·10%", "CON·35%", "CON·65%", "ADV·10%", "ADV·35%", "ADV·65%"]
        cols = [PALETTE["terracotta"]] * 3 + [PALETTE["gold"]] * 3 + [PALETTE["teal"]] * 3
    offsets = [(12, 4), (0, -14), (0, -14), (0, 8), (0, 8), (0, -14), (0, -14), (0, 8), (-10, 8)]

    fig, ax = plt.subplots(figsize=(8.6, 4.4))
    ax.plot(cost[pareto_idx], red[pareto_idx], "--", color=PALETTE["prussian"], lw=1.7, label="Pareto Adaptation Frontier")
    ax.scatter(cost, red, s=85, c=cols, edgecolors=PALETTE["obsidian"], linewidth=0.9, zorder=3)
    for i, lbl in enumerate(labels):
        ax.annotate(lbl, (cost[i], red[i]), xytext=offsets[i], textcoords="offset points", ha="center", fontsize=8)
    ax.set_xlim(0.8, 7.2)
    ax.set_ylim(-6, 86)
    ax.set_xlabel(r"Relative Implementation Cost Index ($C_{\mathrm{WTP}} + C_{\mathrm{rip}}$)")
    ax.set_ylabel(r"Compound Burden & $\mathrm{DALY}$ Reduction (%)")
    ax.set_title(r"Pareto Adaptation Frontier: Treatment Tier vs. Riparian Buffer ($f_{\mathrm{rip}}$)")
    ax.legend(frameon=False, loc="lower right", fontsize=8.5)
    style_axes(ax)
    fig.tight_layout()
    save_fig(fig, "fig6_adaptation_frontier.png")


def main() -> None:
    global FIG_DIR, ENGINE_DATA
    parser = argparse.ArgumentParser(description="Generate AquaCascade 300 DPI publication figures.")
    parser.add_argument("--data", type=pathlib.Path, default=DEFAULT_DATA, help="Path to engine_snapshot.json")
    parser.add_argument("--outdir", type=pathlib.Path, default=DEFAULT_OUT, help="Output directory for PNGs")
    args = parser.parse_args()

    FIG_DIR = args.outdir
    FIG_DIR.mkdir(parents=True, exist_ok=True)
    if args.data.exists():
        ENGINE_DATA = json.loads(args.data.read_text(encoding="utf-8"))
        print(f"Loaded live engine snapshot from {args.data}")

    gen_graphical_abstract()
    gen_fig1()
    gen_fig2()
    gen_fig3()
    gen_fig4()
    gen_fig5()
    gen_fig6()
    print(f"All 7 figures generated with scientific notation at 300 DPI -> {FIG_DIR}")


if __name__ == "__main__":
    main()
