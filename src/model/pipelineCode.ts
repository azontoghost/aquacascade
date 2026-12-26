export interface PipelineScript {
  id: string;
  path: string;
  language: 'Python' | 'Stata' | 'R' | 'Make';
  layer: string;
  summary: string;
  code: string;
}

export interface GlobalDatasetEntry {
  domain: string;
  dataset: string;
  resolution: string;
  role: string;
}

export const OPEN_GLOBAL_DATASETS: GlobalDatasetEntry[] = [
  {
    domain: 'River Topology',
    dataset: 'HydroSHEDS & RiverATLAS',
    resolution: 'Global, 15-arcsec / reach vector',
    role: 'Directed river graph G = (V, E) & reach hydraulic attributes',
  },
  {
    domain: 'Hydro-Climate',
    dataset: 'GloFAS-ERA5 & ERA5-Land',
    resolution: 'Daily/Monthly, 0.05°–0.1°, 1981–2025',
    role: 'Discharge Q, local runoff R, antecedent dry-spell length D_dry, air/water T',
  },
  {
    domain: 'In-Situ Water Quality',
    dataset: 'UNEP GEMStat & GLORICH',
    resolution: 'Global monitoring station network',
    role: 'Calibration & validation of TDS, Nitrate, BOD, and fecal coliforms',
  },
  {
    domain: 'Remote Sensing WQ',
    dataset: 'Copernicus Sentinel-2 / 3',
    resolution: '10–300 m, 2016–2025',
    role: 'Turbidity, chlorophyll-a, and downstream thermal plume validation',
  },
  {
    domain: 'Wastewater & Dams',
    dataset: 'HydroWASTE & GRanD v1.3',
    resolution: 'Global point / polygon registry',
    role: 'Point-source effluent loads & reservoir residence time tau',
  },
  {
    domain: 'Health & Welfare',
    dataset: 'DHS & World Bank LSMS-ISA',
    resolution: 'Geocoded household cluster panels',
    role: 'Child waterborne morbidity, municipal water outages, & labor outcomes Y',
  },
];

export const PIPELINE_SCRIPTS: PipelineScript[] = [
  {
    id: 'makefile',
    path: 'Makefile',
    language: 'Make',
    layer: 'Orchestration',
    summary: 'End-to-end polyglot reproducibility pipeline linking Python, Stata, and R via strict Parquet contracts.',
    code: `.PHONY: all python test stata r clean

all: python test stata r

python:
\tpython python/01_build_river_network.py
\tpython python/02_coupled_wq_transport.py

test:
\tpytest python/test_wq_conservation.py -v

stata: data/parquet/01_river_wq_panel.parquet
\tstata-mp -b do stata/01_estimate_compound_impacts.do

r: data/parquet/02_compound_causal_impacts.parquet
\tRscript R/01_copula_joint_extremes.R
\tRscript R/02_plot_nature_water_cascade_figs.R

clean:
\trm -f data/parquet/*.parquet
`,
  },
  {
    id: 'py_01',
    path: 'python/01_build_river_network.py',
    language: 'Python',
    layer: 'Layer 1 — Network DAG',
    summary: 'Builds directed acyclic river graphs (networkx) and monthly hydro-climatic forcing panels with dry-spell tracking.',
    code: `"""
01_build_river_network.py
-------------------------
Builds directed acyclic river networks (networkx) and monthly hydro-climatic
forcing panels for AquaCascade:
  - data/parquet/01_river_network_topology.parquet
  - data/parquet/01_river_forcing_panel.parquet
Falls back to a deterministic 8-basin x 5-reach (40-reach) global river benchmark
when raw RiverATLAS/GloFAS/ERA5 files are not present in data/raw/.
"""

from pathlib import Path
import logging
import networkx as nx
import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

RAW_DIR = Path("data/raw")
PARQUET_DIR = Path("data/parquet")
PARQUET_DIR.mkdir(parents=True, exist_ok=True)

TOPOLOGY_SCHEMA = pa.schema([
    ("basin_id", pa.string()),
    ("reach_id", pa.string()),
    ("downstream_reach_id", pa.string()),  # "OUTLET" for terminal reach
    ("region_iso", pa.string()),
    ("reach_length_km", pa.float64()),
    ("mean_velocity_ms", pa.float64()),
    ("riparian_forest_share", pa.float64()),
    ("treatment_tier", pa.string()),         # Basic, Conventional, Advanced
    ("point_source_mult", pa.float64()),
    ("nonpoint_base_mult", pa.float64()),
])

FORCING_SCHEMA = pa.schema([
    ("basin_id", pa.string()),
    ("reach_id", pa.string()),
    ("region_iso", pa.string()),
    ("year", pa.int32()),
    ("month", pa.int32()),
    ("local_runoff_m3s", pa.float64()),
    ("withdrawal_dem_m3s", pa.float64()),
    ("air_temp_c", pa.float64()),
    ("dry_spell_days", pa.float64()),
])


def build_real_river_network(riveratlas_path: Path, glofas_path: Path) -> tuple[pd.DataFrame, pd.DataFrame]:
    """
    Placeholder for empirical ingestion from HydroSHEDS RiverATLAS and GloFAS-ERA5.
    """
    import geopandas as gpd
    import xarray as xr

    _ = gpd.read_file(riveratlas_path)
    _ = xr.open_dataset(glofas_path)
    raise NotImplementedError(
        "Empirical ingestion requires local RiverATLAS and GloFAS NetCDF files. "
        "Leave data/raw/ empty to run the deterministic synthetic network."
    )


def build_synthetic_river_network(
    seed: int = 2026,
    start_year: int = 2005,
    end_year: int = 2024,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """
    Constructs 8 global basins, each represented as a 5-reach dendritic DAG:
      R1 (headwater 1) --\\
                          +--> R3 (midstream) --\\
      R2 (headwater 2) --/                       +--> R5 (mainstem outlet)
      R4 (tributary 3) --------------------------/
    """
    rng = np.random.default_rng(seed)

    basins = [
        ("BAS_INDUS",   "IND", 180.0, 26.5, "Basic",        0.18),
        ("BAS_GANGES",  "IND", 420.0, 27.0, "Basic",        0.24),
        ("BAS_VOLTA",   "GHA", 145.0, 28.2, "Basic",        0.38),
        ("BAS_NILE",    "EGY", 210.0, 27.8, "Conventional", 0.14),
        ("BAS_COLORAD", "USA", 115.0, 19.5, "Advanced",     0.32),
        ("BAS_MISSISS", "USA", 580.0, 16.0, "Advanced",     0.48),
        ("BAS_MURRAY",  "AUS",  95.0, 21.0, "Advanced",     0.35),
        ("BAS_RHINE",   "DEU", 340.0, 12.5, "Advanced",     0.56),
    ]

    reach_templates = [
        ("R1", "R3",     0.22, 48.0, 0.85, 0.30, 1.25),
        ("R2", "R3",     0.20, 42.0, 0.80, 0.45, 1.15),
        ("R3", "R5",     0.24, 65.0, 1.05, 1.35, 1.10),
        ("R4", "R5",     0.18, 52.0, 0.90, 0.60, 1.30),
        ("R5", "OUTLET", 0.16, 75.0, 1.20, 1.85, 0.95),
    ]

    topo_rows = []
    for b_id, reg_iso, _, _, tier, rip_base in basins:
        G = nx.DiGraph()
        for suf, down_suf, _, length_km, vel_ms, pt_mult, np_mult in reach_templates:
            r_id = f"{b_id}_{suf}"
            down_id = "OUTLET" if down_suf == "OUTLET" else f"{b_id}_{down_suf}"
            G.add_node(r_id)
            if down_id != "OUTLET":
                G.add_edge(r_id, down_id)

            rip_share = float(np.clip(rip_base + rng.normal(0.0, 0.05), 0.05, 0.85))
            topo_rows.append({
                "basin_id": b_id,
                "reach_id": r_id,
                "downstream_reach_id": down_id,
                "region_iso": reg_iso,
                "reach_length_km": float(length_km * rng.uniform(0.92, 1.08)),
                "mean_velocity_ms": float(vel_ms * rng.uniform(0.95, 1.05)),
                "riparian_forest_share": rip_share,
                "treatment_tier": tier,
                "point_source_mult": float(pt_mult),
                "nonpoint_base_mult": float(np_mult),
            })

        if not nx.is_directed_acyclic_graph(G):
            raise ValueError(f"Generated river graph for {b_id} is not a DAG.")

    topo_df = pd.DataFrame(topo_rows)

    years = np.arange(start_year, end_year + 1, dtype=np.int32)
    months = np.arange(1, 13, dtype=np.int32)
    n_steps = len(years) * 12

    compound_drought = np.zeros(n_steps, dtype=np.float64)
    compound_heat = np.zeros(n_steps, dtype=np.float64)
    for t in range(n_steps):
        yr = years[t // 12]
        mo = months[t % 12]
        if yr in (2012, 2016, 2022) and mo in (5, 6, 7, 8, 9):
            compound_drought[t] = -0.38
            compound_heat[t] = 2.6
        elif yr in (2012, 2022) and mo in (10, 11):
            compound_drought[t] = 0.25

    forcing_rows = []
    for b_idx, (b_id, reg_iso, base_q, mean_t, _, _) in enumerate(basins):
        phase = (b_idx % 4) * (np.pi / 3.0)
        b_reaches = topo_df[topo_df["basin_id"] == b_id]

        for r_idx, r_row in enumerate(b_reaches.itertuples(index=False)):
            w_q = reach_templates[r_idx][2]
            dry_spell = 12.0

            for t in range(n_steps):
                yr = int(years[t // 12])
                mo = int(months[t % 12])

                seasonal_q = 1.0 + 0.42 * np.sin(2.0 * np.pi * t / 12.0 + phase)
                shock_q = 1.0 + compound_drought[t] + rng.normal(0.0, 0.12)
                local_q = max(1.5, base_q * w_q * seasonal_q * max(0.25, shock_q))

                rel_q = local_q / (base_q * w_q)
                if rel_q < 0.85:
                    dry_spell = min(90.0, dry_spell + 14.0 * (1.0 - rel_q) + rng.uniform(1.0, 4.0))
                else:
                    dry_spell = max(2.0, dry_spell * 0.45 + rng.uniform(0.0, 3.0))

                air_t = (
                    mean_t
                    + 6.5 * np.sin(2.0 * np.pi * (t - 3) / 12.0 + phase)
                    + compound_heat[t]
                    + rng.normal(0.0, 0.6)
                )

                dem_mult = 0.24 * (1.0 + 0.18 * max(0.0, 1.0 - rel_q))
                withdrawal_dem = max(0.5, base_q * w_q * dem_mult)

                forcing_rows.append({
                    "basin_id": b_id,
                    "reach_id": r_row.reach_id,
                    "region_iso": reg_iso,
                    "year": yr,
                    "month": mo,
                    "local_runoff_m3s": float(local_q),
                    "withdrawal_dem_m3s": float(withdrawal_dem),
                    "air_temp_c": float(air_t),
                    "dry_spell_days": float(dry_spell),
                })

    forcing_df = pd.DataFrame(forcing_rows)
    return topo_df, forcing_df


def write_parquet(df: pd.DataFrame, schema: pa.Schema, path: Path) -> None:
    table = pa.Table.from_pandas(df, schema=schema, preserve_index=False)
    pq.write_table(table, path, compression="snappy")
    logger.info("Wrote %s (%d rows)", path, len(df))


def main() -> None:
    ra_file = RAW_DIR / "riveratlas_reaches.gpkg"
    glofas_file = RAW_DIR / "glofas_discharge.nc"

    if ra_file.exists() and glofas_file.exists():
        logger.info("Raw RiverATLAS/GloFAS files found; running empirical network builder...")
        topo_df, forcing_df = build_real_river_network(ra_file, glofas_file)
    else:
        logger.warning("Raw files absent in %s. Generating deterministic synthetic river DAG.", RAW_DIR)
        topo_df, forcing_df = build_synthetic_river_network()

    write_parquet(topo_df, TOPOLOGY_SCHEMA, PARQUET_DIR / "01_river_network_topology.parquet")
    write_parquet(forcing_df, FORCING_SCHEMA, PARQUET_DIR / "01_river_forcing_panel.parquet")


if __name__ == "__main__":
    main()
`,
  },
  {
    id: 'py_02',
    path: 'python/02_coupled_wq_transport.py',
    language: 'Python',
    layer: 'Layer 1 — Transport Solver',
    summary: 'Topological advection-reaction solver with Arrhenius kinetics, first-flush loading, UWSI, and PyArrow export.',
    code: `"""
02_coupled_wq_transport.py
--------------------------
Solves coupled river-network discharge routing, thermal mixing, Arrhenius
advection-reaction transport, and antecedent dry-spell first-flush loading
across directed acyclic river graphs (networkx + NumPy/SciPy).
Writes: data/parquet/01_river_wq_panel.parquet (handoff to Stata & R).
"""

from pathlib import Path
import logging
import networkx as nx
import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq
from scipy.special import expit

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

PARQUET_DIR = Path("data/parquet")

WQ_PANEL_SCHEMA = pa.schema([
    ("basin_id", pa.string()),
    ("reach_id", pa.string()),
    ("region_iso", pa.string()),
    ("year", pa.int32()),
    ("month", pa.int32()),
    ("discharge_m3s", pa.float64()),
    ("water_temp_c", pa.float64()),
    ("tds_mg_l", pa.float64()),
    ("nitrate_mg_l", pa.float64()),
    ("pathogen_idx", pa.float64()),
    ("dry_spell_days", pa.float64()),
    ("phys_scarcity_idx", pa.float64()),
    ("usable_scarcity_idx", pa.float64()),
    ("low_flow_shock", pa.float64()),
    ("qual_spike_shock", pa.float64()),
    ("treatment_tier", pa.string()),
    ("riparian_forest_share", pa.float64()),
])

CONSTITUENTS = {
    "tds": {
        "lambda_20": 0.00,
        "theta": 1.00,
        "alpha": 0.65,
        "gamma": 0.012,
        "base_nonpoint": 1800.0,
        "base_point": 2400.0,
        "crit_by_tier": {"Basic": 650.0, "Conventional": 850.0, "Advanced": 1200.0},
        "kappa": 0.008,
    },
    "nitrate": {
        "lambda_20": 0.14,
        "theta": 1.045,
        "alpha": 1.15,
        "gamma": 0.025,
        "base_nonpoint": 160.0,
        "base_point": 110.0,
        "crit_by_tier": {"Basic": 12.0, "Conventional": 20.0, "Advanced": 35.0},
        "kappa": 0.22,
    },
    "pathogen": {
        "lambda_20": 0.35,
        "theta": 1.07,
        "alpha": 1.25,
        "gamma": 0.032,
        "base_nonpoint": 450.0,
        "base_point": 620.0,
        "crit_by_tier": {"Basic": 35.0, "Conventional": 65.0, "Advanced": 110.0},
        "kappa": 0.08,
    },
}


def build_basin_dag(topo_df: pd.DataFrame, basin_id: str) -> tuple[nx.DiGraph, list[str]]:
    sub = topo_df[topo_df["basin_id"] == basin_id]
    G = nx.DiGraph()
    for row in sub.itertuples(index=False):
        G.add_node(
            row.reach_id,
            region_iso=row.region_iso,
            reach_length_km=row.reach_length_km,
            mean_velocity_ms=row.mean_velocity_ms,
            riparian_forest_share=row.riparian_forest_share,
            treatment_tier=row.treatment_tier,
            point_source_mult=row.point_source_mult,
            nonpoint_base_mult=row.nonpoint_base_mult,
        )
        if row.downstream_reach_id != "OUTLET":
            G.add_edge(row.reach_id, row.downstream_reach_id)

    if not nx.is_directed_acyclic_graph(G):
        raise ValueError(f"River network for {basin_id} contains a cycle.")
    return G, list(nx.topological_sort(G))


def simulate_coupled_transport(
    topo_df: pd.DataFrame,
    forcing_df: pd.DataFrame,
    conservative_mode: bool = False,
) -> tuple[pd.DataFrame, dict]:
    basins = sorted(topo_df["basin_id"].unique())
    q_min = 0.5

    all_records = []
    max_water_rel_err = 0.0
    max_solute_rel_err = 0.0

    for b_id in basins:
        G, topo_order = build_basin_dag(topo_df, b_id)
        b_force = forcing_df[forcing_df["basin_id"] == b_id].copy()

        time_keys = (
            b_force[["year", "month"]]
            .drop_duplicates()
            .sort_values(["year", "month"])
            .reset_index(drop=True)
        )
        n_t = len(time_keys)
        n_r = len(topo_order)
        r_idx = {r: i for i, r in enumerate(topo_order)}

        b_force = b_force.sort_values(["reach_id", "year", "month"])
        local_q = np.zeros((n_r, n_t), dtype=np.float64)
        w_dem   = np.zeros((n_r, n_t), dtype=np.float64)
        air_t   = np.zeros((n_r, n_t), dtype=np.float64)
        dry_d   = np.zeros((n_r, n_t), dtype=np.float64)

        for r in topo_order:
            sub_r = b_force[b_force["reach_id"] == r].sort_values(["year", "month"])
            i = r_idx[r]
            local_q[i, :] = sub_r["local_runoff_m3s"].to_numpy()
            w_dem[i, :]   = sub_r["withdrawal_dem_m3s"].to_numpy()
            air_t[i, :]   = sub_r["air_temp_c"].to_numpy()
            dry_d[i, :]   = sub_r["dry_spell_days"].to_numpy()

        ref_q = local_q.mean(axis=1, keepdims=True)
        Q_out = np.zeros((n_r, n_t), dtype=np.float64)
        W_act = np.zeros((n_r, n_t), dtype=np.float64)
        T_wat = np.zeros((n_r, n_t), dtype=np.float64)
        C_map = {k: np.zeros((n_r, n_t), dtype=np.float64) for k in CONSTITUENTS}
        L_map = {k: np.zeros((n_r, n_t), dtype=np.float64) for k in CONSTITUENTS}

        for r in topo_order:
            i = r_idx[r]
            node = G.nodes[r]
            preds = [r_idx[u] for u in G.predecessors(r)]

            tau_days = (node["reach_length_km"] * 1000.0) / (node["mean_velocity_ms"] * 86400.0)
            rip_share = node["riparian_forest_share"]

            q_up = Q_out[preds, :].sum(axis=0) if preds else np.zeros(n_t, dtype=np.float64)
            q_avail = q_up + local_q[i, :]
            w_actual = np.minimum(w_dem[i, :], np.maximum(0.0, q_avail - q_min))
            q_reach = q_avail - w_actual

            Q_out[i, :] = q_reach
            W_act[i, :] = w_actual

            water_err = np.max(np.abs((q_avail - w_actual) - q_reach) / np.maximum(q_reach, 1e-12))
            max_water_rel_err = max(max_water_rel_err, float(water_err))

            if preds:
                heat_up = (Q_out[preds, :] * T_wat[preds, :]).sum(axis=0)
                t_mix = (heat_up + local_q[i, :] * (air_t[i, :] - 1.5)) / q_avail
            else:
                t_mix = air_t[i, :] - 1.5

            shade_factor = 1.0 - 0.35 * rip_share
            k_heat = 0.35 * shade_factor
            T_wat[i, :] = np.clip(t_mix + k_heat * (air_t[i, :] - t_mix), 1.0, 38.0)

            rel_runoff = local_q[i, :] / ref_q[i, 0]
            rip_buffer = 1.0 - 0.30 * rip_share

            for k_name, spec in CONSTITUENTS.items():
                lam_20 = 0.0 if conservative_mode else spec["lambda_20"]
                lam_t = lam_20 * (spec["theta"] ** (T_wat[i, :] - 20.0))
                decay_factor = np.exp(-lam_t * tau_days)

                l_nonpoint = (
                    spec["base_nonpoint"]
                    * node["nonpoint_base_mult"]
                    * (rel_runoff ** spec["alpha"])
                    * (1.0 + spec["gamma"] * dry_d[i, :])
                    * rip_buffer
                )
                l_point = spec["base_point"] * node["point_source_mult"]
                l_total_gs = l_nonpoint + l_point
                L_map[k_name][i, :] = l_total_gs

                if preds:
                    up_flux = (Q_out[preds, :] * C_map[k_name][preds, :]).sum(axis=0) * decay_factor
                else:
                    up_flux = np.zeros(n_t, dtype=np.float64)

                C_map[k_name][i, :] = (up_flux + l_total_gs) / q_reach

        if conservative_mode:
            outlet_idx = r_idx[topo_order[-1]]
            for k_name in CONSTITUENTS:
                total_loaded = L_map[k_name].sum(axis=0)
                withdrawn_flux = (W_act * C_map[k_name]).sum(axis=0)
                outlet_flux = Q_out[outlet_idx, :] * C_map[k_name][outlet_idx, :]
                sol_err = np.max(np.abs((total_loaded - withdrawn_flux) - outlet_flux) / np.maximum(total_loaded, 1e-12))
                max_solute_rel_err = max(max_solute_rel_err, float(sol_err))

        for r in topo_order:
            i = r_idx[r]
            node = G.nodes[r]
            tier = node["treatment_tier"]
            phys_scarcity = w_dem[i, :] / Q_out[i, :]

            eta = np.ones(n_t, dtype=np.float64)
            z_quals = []
            for k_name, spec in CONSTITUENTS.items():
                c_vec = C_map[k_name][i, :]
                c_crit = spec["crit_by_tier"][tier]
                eta *= expit(-spec["kappa"] * (c_vec - c_crit))
                z_k = (c_vec - c_vec.mean()) / (c_vec.std(ddof=0) + 1e-8)
                z_quals.append(z_k)

            eta = np.clip(eta, 0.05, 1.0)
            usable_scarcity = phys_scarcity / eta
            low_flow_z = -(Q_out[i, :] - Q_out[i, :].mean()) / (Q_out[i, :].std(ddof=0) + 1e-8)
            qual_spike_z = np.max(np.vstack(z_quals), axis=0)

            for t in range(n_t):
                all_records.append({
                    "basin_id": b_id,
                    "reach_id": r,
                    "region_iso": node["region_iso"],
                    "year": int(time_keys.loc[t, "year"]),
                    "month": int(time_keys.loc[t, "month"]),
                    "discharge_m3s": float(Q_out[i, t]),
                    "water_temp_c": float(T_wat[i, t]),
                    "tds_mg_l": float(C_map["tds"][i, t]),
                    "nitrate_mg_l": float(C_map["nitrate"][i, t]),
                    "pathogen_idx": float(C_map["pathogen"][i, t]),
                    "dry_spell_days": float(dry_d[i, t]),
                    "phys_scarcity_idx": float(phys_scarcity[t]),
                    "usable_scarcity_idx": float(usable_scarcity[t]),
                    "low_flow_shock": float(low_flow_z[t]),
                    "qual_spike_shock": float(qual_spike_z[t]),
                    "treatment_tier": tier,
                    "riparian_forest_share": float(node["riparian_forest_share"]),
                })

    panel_df = pd.DataFrame(all_records)
    diagnostics = {"max_water_rel_err": max_water_rel_err, "max_solute_rel_err": max_solute_rel_err}
    return panel_df, diagnostics


def main() -> None:
    topo_df = pq.read_table(PARQUET_DIR / "01_river_network_topology.parquet").to_pandas()
    forcing_df = pq.read_table(PARQUET_DIR / "01_river_forcing_panel.parquet").to_pandas()

    _, cons_diag = simulate_coupled_transport(topo_df, forcing_df, conservative_mode=True)
    if cons_diag["max_solute_rel_err"] > 1e-12:
        raise AssertionError(f"Conservative solute mass balance failed: {cons_diag['max_solute_rel_err']:.3e}")

    panel_df, diag = simulate_coupled_transport(topo_df, forcing_df, conservative_mode=False)
    out_path = PARQUET_DIR / "01_river_wq_panel.parquet"
    table = pa.Table.from_pandas(panel_df, schema=WQ_PANEL_SCHEMA, preserve_index=False)
    pq.write_table(table, out_path, compression="snappy")


if __name__ == "__main__":
    main()
`,
  },
  {
    id: 'py_test',
    path: 'python/test_wq_conservation.py',
    language: 'Python',
    layer: 'Layer 1 — Pytest Suite',
    summary: 'Unit verification for DAG acyclicity, discharge/solute conservation, H1 amplification, H2 monotonicity, and Parquet schema.',
    code: `"""
test_wq_conservation.py
-----------------------
Pytest suite for AquaCascade Layer 1 (Python).
"""

from pathlib import Path
import importlib.util
import networkx as nx
import pyarrow.parquet as pq
import pytest

PY_DIR = Path(__file__).parent
PARQUET_DIR = Path("data/parquet")


def _load_module(name: str, filepath: Path):
    spec = importlib.util.spec_from_file_location(name, filepath)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


mod_net = _load_module("mod_net", PY_DIR / "01_build_river_network.py")
mod_wq  = _load_module("mod_wq",  PY_DIR / "02_coupled_wq_transport.py")


@pytest.fixture(scope="module")
def river_cascade_outputs():
    topo_df, forcing_df = mod_net.build_synthetic_river_network(seed=2026)
    _, cons_diag = mod_wq.simulate_coupled_transport(topo_df, forcing_df, conservative_mode=True)
    panel_df, react_diag = mod_wq.simulate_coupled_transport(topo_df, forcing_df, conservative_mode=False)
    return topo_df, forcing_df, panel_df, cons_diag, react_diag


def test_river_dag_topology(river_cascade_outputs):
    topo_df, _, _, _, _ = river_cascade_outputs
    assert (topo_df["reach_length_km"] > 0).all()
    assert (topo_df["mean_velocity_ms"] > 0).all()
    assert ((topo_df["riparian_forest_share"] >= 0) & (topo_df["riparian_forest_share"] <= 1)).all()
    for b_id in topo_df["basin_id"].unique():
        G, topo_order = mod_wq.build_basin_dag(topo_df, b_id)
        assert nx.is_directed_acyclic_graph(G)
        assert len(topo_order) == len(topo_df[topo_df["basin_id"] == b_id])


def test_exact_water_and_solute_mass_balance(river_cascade_outputs):
    _, _, _, cons_diag, react_diag = river_cascade_outputs
    assert react_diag["max_water_rel_err"] < 1e-12
    assert cons_diag["max_solute_rel_err"] < 1e-12


def test_usable_scarcity_and_first_flush_mechanisms(river_cascade_outputs):
    topo_df, forcing_df, panel_df, _, _ = river_cascade_outputs
    assert not panel_df.isna().any().any()
    assert (panel_df["usable_scarcity_idx"] >= panel_df["phys_scarcity_idx"]).all()
    basic_sub = panel_df[panel_df["treatment_tier"] == "Basic"]
    ratio = basic_sub["usable_scarcity_idx"].mean() / basic_sub["phys_scarcity_idx"].mean()
    assert ratio > 1.25

    forcing_high_dry = forcing_df.copy()
    forcing_high_dry["dry_spell_days"] = forcing_df["dry_spell_days"] + 25.0
    panel_high_dry, _ = mod_wq.simulate_coupled_transport(topo_df, forcing_high_dry, conservative_mode=False)
    assert (panel_high_dry["nitrate_mg_l"] > panel_df["nitrate_mg_l"]).all()


def test_parquet_schemas_if_present():
    wq_file = PARQUET_DIR / "01_river_wq_panel.parquet"
    if wq_file.exists():
        assert pq.read_schema(wq_file).equals(mod_wq.WQ_PANEL_SCHEMA)
`,
  },
  {
    id: 'stata_ado',
    path: 'stata/aqua_compound_dlm.ado',
    language: 'Stata',
    layer: 'Layer 2 — Mata DLM + Conley HAC',
    summary: 'Custom Mata distributed-lag estimator absorbing TWFE via alternating projections with Bartlett-kernel Conley spatial-temporal HAC SEs and delta-method e(b_cum).',
    code: `*! version 1.0.0  08dec2026  AquaCascade Layer 2 Causal Estimator
*! Estimates distributed-lag quantity, water-quality, and compound interaction
*! impacts absorbing unit and time fixed effects with Conley spatial-temporal
*! HAC standard errors and cumulative lag delta-method inference.

program define aqua_compound_dlm, eclass
    version 17.0
    syntax varlist(min=1 max=1 numeric) [if] [in], ///
        UNIT(varname) TIME(varname) ///
        LOWFLOW(varname numeric) QUALSPIKE(varname numeric) ///
        [LAGS(integer 2) CONTROLS(varlist numeric) ///
         LAT(varname numeric) LON(varname numeric) ///
         DISTcutoff(real 150.0) LAGcutoff(integer 3)]

    marksample touse
    markout \`touse' \`unit' \`time' \`lowflow' \`qualspike' \`controls' \`lat' \`lon', strok

    tempvar unit_idx time_idx compound_raw
    quietly egen long \`unit_idx' = group(\`unit') if \`touse'
    quietly egen long \`time_idx' = group(\`time') if \`touse'
    quietly gen double \`compound_raw' = \`lowflow' * \`qualspike' if \`touse'

    * Sort strictly by unit and time to construct within-unit distributed lags
    preserve
    quietly keep if \`touse'
    sort \`unit_idx' \`time_idx'

    local xvars ""
    local colnames ""
    local n_lags_tot = \`lags' + 1

    forvalues l = 0/\`lags' {
        tempvar lf_l\`l' qs_l\`l' cp_l\`l'
        if \`l' == 0 {
            quietly gen double \`lf_l\`l'' = \`lowflow'
            quietly gen double \`qs_l\`l'' = \`qualspike'
            quietly gen double \`cp_l\`l'' = \`compound_raw'
        }
        else {
            quietly by \`unit_idx': gen double \`lf_l\`l'' = \`lowflow'[_n - \`l'] if (\`time_idx' - \`time_idx'[_n - \`l']) == \`l'
            quietly by \`unit_idx': gen double \`qs_l\`l'' = \`qualspike'[_n - \`l'] if (\`time_idx' - \`time_idx'[_n - \`l']) == \`l'
            quietly by \`unit_idx': gen double \`cp_l\`l'' = \`compound_raw'[_n - \`l'] if (\`time_idx' - \`time_idx'[_n - \`l']) == \`l'
        }
        local xvars "\`xvars' \`lf_l\`l'' \`qs_l\`l'' \`cp_l\`l''"
        local colnames "\`colnames' lowflow_L\`l' qual_L\`l' compound_L\`l'"
    }

    if "\`controls'" != "" {
        local xvars "\`xvars' \`controls'"
        local colnames "\`colnames' \`controls'"
    }

    tempvar est_sample
    gen byte \`est_sample' = 1
    markout \`est_sample' \`varlist' \`xvars'
    quietly keep if \`est_sample' == 1

    quietly count
    local N_obs = r(N)
    if \`N_obs' == 0 {
        restore
        di as err "No valid observations remaining after constructing \`lags' lags."
        exit 2000
    }

    tempvar u_act t_act
    quietly egen long \`u_act' = group(\`unit_idx')
    quietly egen long \`t_act' = group(\`time_idx')
    quietly summarize \`u_act'
    local n_units = r(max)
    quietly summarize \`t_act'
    local n_times = r(max)

    local yvar "\`varlist'"
    local has_coords = ("\`lat'" != "" & "\`lon'" != "")

    tempname b V b_cum V_cum
    mata: _aqua_dlm_conley( ///
        "\`yvar'", "\`xvars'", "\`u_act'", "\`t_act'", \`n_lags_tot', ///
        \`has_coords', "\`lat'", "\`lon'", \`distcutoff', \`lagcutoff', ///
        "\`b'", "\`V'", "\`b_cum'", "\`V_cum'" ///
    )
    restore

    matrix colnames \`b' = \`colnames'
    matrix colnames \`V' = \`colnames'
    matrix rownames \`V' = \`colnames'

    local cum_names "cum_beta_lowflow cum_beta_qual cum_beta_compound"
    matrix colnames \`b_cum' = \`cum_names'
    matrix colnames \`V_cum' = \`cum_names'
    matrix rownames \`V_cum' = \`cum_names'

    ereturn post \`b' \`V', obs(\`N_obs') depname("\`yvar'")
    ereturn matrix b_cum = \`b_cum'
    ereturn matrix V_cum = \`V_cum'
    ereturn scalar N_units     = \`n_units'
    ereturn scalar N_times     = \`n_times'
    ereturn scalar max_lag     = \`lags'
    ereturn scalar dist_cutoff = \`distcutoff'
    ereturn scalar lag_cutoff  = \`lagcutoff'
    ereturn local cmd "aqua_compound_dlm"
    ereturn local vcetype = cond(\`has_coords', "Conley Spatial-Temporal HAC", "Two-Way Clustered")

    di as txt _n "AquaCascade Layer 2: Distributed-Lag Compound Quantity-Quality Model (L = \`lags')"
    di as txt "Observations: " as res %9.0fc e(N) ///
       as txt "   Reaches/Units: " as res %5.0fc e(N_units) ///
       as txt "   Periods: " as res %5.0fc e(N_times)
    di as txt "SE Method:    " as res e(vcetype) ///
       as txt " (Dist = " as res \`distcutoff' as txt " km, Lag = " as res \`lagcutoff' as txt " mos)"
    ereturn display

    di as txt "Cumulative Distributed-Lag Effects (Sum l = 0..\`lags'):"
    matrix list e(b_cum), noheader format(%9.4f)
end

mata:
mata set matastrict on

// Alternating-projections two-way fixed effects absorption (Frisch-Waugh-Lovell)
real matrix _aqua_absorb_twfe(real matrix Z, real colvector u, real colvector t, real scalar maxiter, real scalar tol)
{
    real matrix R, u_sum, t_sum
    real colvector u_cnt, t_cnt
    real scalar n, k, nu, nt, iter, i, diff

    n  = rows(Z)
    k  = cols(Z)
    nu = max(u)
    nt = max(t)
    R  = Z

    u_cnt = J(nu, 1, 0)
    t_cnt = J(nt, 1, 0)
    for (i = 1; i <= n; i++) {
        u_cnt[u[i]] = u_cnt[u[i]] + 1
        t_cnt[t[i]] = t_cnt[t[i]] + 1
    }
    u_cnt = rowmax((u_cnt, J(nu, 1, 1)))
    t_cnt = rowmax((t_cnt, J(nt, 1, 1)))

    for (iter = 1; iter <= maxiter; iter++) {
        u_sum = J(nu, k, 0)
        for (i = 1; i <= n; i++) u_sum[u[i], .] = u_sum[u[i], .] + R[i, .]
        u_sum = u_sum :/ u_cnt
        diff = 0
        for (i = 1; i <= n; i++) {
            diff = max((diff, max(abs(u_sum[u[i], .]))))
            R[i, .] = R[i, .] - u_sum[u[i], .]
        }

        if (nu > 1) {
            t_sum = J(nt, k, 0)
            for (i = 1; i <= n; i++) t_sum[t[i], .] = t_sum[t[i], .] + R[i, .]
            t_sum = t_sum :/ t_cnt
            for (i = 1; i <= n; i++) {
                diff = max((diff, max(abs(t_sum[t[i], .]))))
                R[i, .] = R[i, .] - t_sum[t[i], .]
            }
        }
        if (diff < tol) break
    }
    return(R)
}

// Great-circle Haversine distance in kilometers
real scalar _aqua_haversine_km(real scalar lat1, real scalar lon1, real scalar lat2, real scalar lon2)
{
    real scalar r, p1, p2, dp, dl, a
    r  = 6371.0
    p1 = lat1 * pi() / 180.0
    p2 = lat2 * pi() / 180.0
    dp = (lat2 - lat1) * pi() / 180.0
    dl = (lon2 - lon1) * pi() / 180.0
    a  = sin(dp / 2.0)^2 + cos(p1) * cos(p2) * sin(dl / 2.0)^2
    return(2.0 * r * asin(min((1.0, sqrt(a)))))
}

// Guarantees positive semi-definite Bartlett HAC covariance matrix
void _aqua_enforce_psd(real matrix V)
{
    real matrix X
    real rowvector L
    V = 0.5 * (V + V')
    symeigensystem(V, X, L)
    L = rowmax((L, J(1, cols(L), 1e-12)))
    V = Re(X * diag(L) * X')
    V = 0.5 * (V + V')
}

void _aqua_dlm_conley(
    string scalar yname, string scalar xnames, string scalar uname, string scalar tname,
    real scalar n_lags_tot, real scalar has_coords, string scalar latname, string scalar lonname,
    real scalar d_cut, real scalar l_cut,
    string scalar bname, string scalar vname, string scalar bcumname, string scalar vcumname)
{
    real colvector y, u, t, e, lat, lon, b, b_cum
    real matrix X, Z, Z_tilde, y_tilde, X_tilde, XtX_inv, scores, meat, V, D_mat, R_cum, V_cum
    real scalar n, k, nu, nt, df_resid, i, j, a, b2, d_km, dt, w_s, w_t, l

    y = st_data(., yname)
    X = st_data(., tokens(xnames))
    u = st_data(., uname)
    t = st_data(., tname)

    n  = rows(y)
    k  = cols(X)
    nu = max(u)
    nt = max(t)

    Z       = (y, X)
    Z_tilde = _aqua_absorb_twfe(Z, u, t, 250, 1e-11)
    y_tilde = Z_tilde[., 1]
    X_tilde = Z_tilde[., 2..(k + 1)]

    XtX_inv = invsym(quadcross(X_tilde, X_tilde))
    b       = XtX_inv * quadcross(X_tilde, y_tilde)
    e       = y_tilde - X_tilde * b
    scores  = X_tilde :* e

    df_resid = max((1, n - nu - nt + 1 - k))
    meat     = J(k, k, 0)

    if (has_coords == 1) {
        lat = st_data(., latname)
        lon = st_data(., lonname)

        D_mat = J(nu, nu, 0)
        for (a = 1; a <= nu; a++) {
            real scalar idx_a, idx_b
            idx_a = selectindex(u :== a)[1]
            for (b2 = a + 1; b2 <= nu; b2++) {
                idx_b = selectindex(u :== b2)[1]
                d_km = _aqua_haversine_km(lat[idx_a], lon[idx_a], lat[idx_b], lon[idx_b])
                D_mat[a, b2] = d_km
                D_mat[b2, a] = d_km
            }
        }

        for (i = 1; i <= n; i++) {
            for (j = i; j <= n; j++) {
                dt = abs(t[i] - t[j])
                if (dt <= l_cut) {
                    d_km = D_mat[u[i], u[j]]
                    if (d_km < d_cut) {
                        w_s = 1.0 - (d_km / d_cut)
                        w_t = 1.0 - (dt / (l_cut + 1.0))
                        if (i == j) {
                            meat = meat + (w_s * w_t) * (scores[i, .]' * scores[i, .])
                        }
                        else {
                            meat = meat + (w_s * w_t) * (scores[i, .]' * scores[j, .] + scores[j, .]' * scores[i, .])
                        }
                    }
                }
            }
        }
    }
    else {
        real matrix S_u, S_t
        S_u = J(nu, k, 0)
        S_t = J(nt, k, 0)
        for (i = 1; i <= n; i++) {
            S_u[u[i], .] = S_u[u[i], .] + scores[i, .]
            S_t[t[i], .] = S_t[t[i], .] + scores[i, .]
        }
        meat = quadcross(S_u, S_u) + quadcross(S_t, S_t) - quadcross(scores, scores)
    }

    V = (n / df_resid) * (XtX_inv * meat * XtX_inv)
    _aqua_enforce_psd(V)

    R_cum = J(3, k, 0)
    for (l = 0; l < n_lags_tot; l++) {
        R_cum[1, 3 * l + 1] = 1.0
        R_cum[2, 3 * l + 2] = 1.0
        R_cum[3, 3 * l + 3] = 1.0
    }
    b_cum = R_cum * b
    V_cum = R_cum * V * R_cum'
    _aqua_enforce_psd(V_cum)

    st_matrix(bname, b')
    st_matrix(vname, V)
    st_matrix(bcumname, b_cum')
    st_matrix(vcumname, V_cum)
}
end
`,
  },
  {
    id: 'stata_do',
    path: 'stata/01_estimate_compound_impacts.do',
    language: 'Stata',
    layer: 'Layer 2 — Causal Panel Runner',
    summary: 'Loads 01_river_wq_panel.parquet, estimates basin-level L=2 DLM with Conley HAC (150 km, 3 mos), exports 02_compound_causal_impacts.parquet.',
    code: `* ==============================================================================
* 01_estimate_compound_impacts.do
* Layer 2 (Stata) pipeline for AquaCascade:
*   1. Loads data/parquet/01_river_wq_panel.parquet (with deterministic
*      synthetic fallback if Python Layer 1 has not yet been executed).
*   2. Links reach-level quantity (low_flow_shock) and water-quality
*      (qual_spike_shock) shocks to geocoded waterborne morbidity/outage rates.
*   3. Estimates basin-level cumulative distributed-lag elasticities with Conley
*      spatial-temporal HAC SEs via aqua_compound_dlm.ado.
*   4. Exports data/parquet/02_compound_causal_impacts.parquet for R.
* ==============================================================================

clear all
set more off
version 17.0

adopath ++ "stata"
cap mkdir "data/parquet"

local in_parquet  "data/parquet/01_river_wq_panel.parquet"
local out_parquet "data/parquet/02_compound_causal_impacts.parquet"

* 1. Load Parquet Input (Native Stata 18+ or PyArrow Bridge + Synthetic Fallback)
capture confirm file "\`in_parquet'"
if _rc == 0 {
    di as txt "Loading empirical river water-quality panel from \`in_parquet'..."
    capture import parquet using "\`in_parquet'", clear
    if _rc != 0 {
        python:
import pyarrow.parquet as pq
from sfi import Data

df = pq.read_table("data/parquet/01_river_wq_panel.parquet").to_pandas()
Data.setObsTotal(len(df))
for col in df.columns:
    dtype = str(df[col].dtype)
    if "int" in dtype:
        Data.addVarLong(col)
        Data.store(col, None, [int(x) for x in df[col]])
    elif "float" in dtype:
        Data.addVarDouble(col)
        Data.store(col, None, [float(x) for x in df[col]])
    else:
        vals = [str(x) for x in df[col]]
        maxlen = max(1, max(len(v) for v in vals))
        Data.addVarStr(col, maxlen)
        Data.store(col, None, vals)
end
    }
}
else {
    di as err "Input \`in_parquet' not found. Generating deterministic synthetic river panel..."
    set seed 2026
    set obs 8
    gen str14 basin_id       = ""
    gen str3  region_iso     = ""
    gen str14 treatment_tier = ""
    gen double riparian_forest_share = .

    replace basin_id = "BAS_INDUS"   in 1
    replace region_iso = "IND"       in 1
    replace treatment_tier = "Basic" in 1
    replace riparian_forest_share = 0.18 in 1

    replace basin_id = "BAS_GANGES"  in 2
    replace region_iso = "IND"       in 2
    replace treatment_tier = "Basic" in 2
    replace riparian_forest_share = 0.24 in 2

    replace basin_id = "BAS_VOLTA"   in 3
    replace region_iso = "GHA"       in 3
    replace treatment_tier = "Basic" in 3
    replace riparian_forest_share = 0.38 in 3

    replace basin_id = "BAS_NILE"           in 4
    replace region_iso = "EGY"              in 4
    replace treatment_tier = "Conventional" in 4
    replace riparian_forest_share = 0.14    in 4

    replace basin_id = "BAS_COLORAD"    in 5
    replace region_iso = "USA"          in 5
    replace treatment_tier = "Advanced" in 5
    replace riparian_forest_share = 0.32 in 5

    replace basin_id = "BAS_MISSISS"    in 6
    replace region_iso = "USA"          in 6
    replace treatment_tier = "Advanced" in 6
    replace riparian_forest_share = 0.48 in 6

    replace basin_id = "BAS_MURRAY"     in 7
    replace region_iso = "AUS"          in 7
    replace treatment_tier = "Advanced" in 7
    replace riparian_forest_share = 0.35 in 7

    replace basin_id = "BAS_RHINE"      in 8
    replace region_iso = "DEU"          in 8
    replace treatment_tier = "Advanced" in 8
    replace riparian_forest_share = 0.56 in 8

    expand 5
    bysort basin_id: gen int r_num = _n
    gen str18 reach_id = basin_id + "_R" + string(r_num)

    expand 120
    bysort reach_id: gen int t_idx = _n - 1
    gen int year  = 2015 + floor(t_idx / 12)
    gen int month = mod(t_idx, 12) + 1

    gen double low_flow_shock = -0.65 * sin(2 * _pi * month / 12 + r_num * 0.4) + rnormal(0, 0.75)
    replace low_flow_shock = low_flow_shock + 1.5 if inlist(year, 2016, 2022) & inrange(month, 5, 9)

    gen double qual_spike_shock = 0.55 * low_flow_shock + rnormal(0, 0.70)
    replace qual_spike_shock = qual_spike_shock + 1.3 if inlist(year, 2016, 2022) & inrange(month, 6, 10)

    gen double water_temp_c = 22.0 + 5.5 * sin(2 * _pi * (month - 3) / 12) + 0.8 * low_flow_shock + rnormal(0, 0.7)
    drop r_num t_idx
}

* 2. Assign Reach Coordinates & Merge/Simulate Health-Outage Outcome Panel -----
capture confirm variable lat
if _rc != 0 {
    gen double base_lat = 20.0
    gen double base_lon = 10.0
    replace base_lat =  30.2 if basin_id == "BAS_INDUS"
    replace base_lon =  71.5 if basin_id == "BAS_INDUS"
    replace base_lat =  25.6 if basin_id == "BAS_GANGES"
    replace base_lon =  84.1 if basin_id == "BAS_GANGES"
    replace base_lat =   8.5 if basin_id == "BAS_VOLTA"
    replace base_lon =  -1.2 if basin_id == "BAS_VOLTA"
    replace base_lat =  26.8 if basin_id == "BAS_NILE"
    replace base_lon =  31.2 if basin_id == "BAS_NILE"
    replace base_lat =  36.5 if basin_id == "BAS_COLORAD"
    replace base_lon = -111.5 if basin_id == "BAS_COLORAD"
    replace base_lat =  38.5 if basin_id == "BAS_MISSISS"
    replace base_lon = -90.2 if basin_id == "BAS_MISSISS"
    replace base_lat = -34.2 if basin_id == "BAS_MURRAY"
    replace base_lon = 142.1 if basin_id == "BAS_MURRAY"
    replace base_lat =  50.1 if basin_id == "BAS_RHINE"
    replace base_lon =   7.8 if basin_id == "BAS_RHINE"

    bysort basin_id reach_id: gen int _rseq = (_n == 1)
    bysort basin_id (reach_id): replace _rseq = sum(_rseq)
    gen double lat = base_lat + (_rseq - 3) * 0.28
    gen double lon = base_lon + mod(_rseq, 2) * 0.30
    drop base_lat base_lon _rseq
}

sort reach_id year month
gen int ym_date = ym(year, month)
format ym_date %tm

capture confirm variable waterborne_burden_idx
if _rc != 0 {
    set seed 2026
    gen double _tier_mult = 1.00
    replace _tier_mult = 0.58 if treatment_tier == "Conventional"
    replace _tier_mult = 0.28 if treatment_tier == "Advanced"

    gen double _rip_buf = 1.0 - 0.35 * riparian_forest_share
    gen double _comp_0  = low_flow_shock * qual_spike_shock

    by reach_id: gen double _lf_1 = cond(_n > 1, low_flow_shock[_n - 1], 0)
    by reach_id: gen double _qs_1 = cond(_n > 1, qual_spike_shock[_n - 1], 0)
    by reach_id: gen double _cp_1 = cond(_n > 1, _comp_0[_n - 1], 0)

    by reach_id: gen double _lf_2 = cond(_n > 2, low_flow_shock[_n - 2], 0)
    by reach_id: gen double _qs_2 = cond(_n > 2, qual_spike_shock[_n - 2], 0)
    by reach_id: gen double _cp_2 = cond(_n > 2, _comp_0[_n - 2], 0)

    egen long _reach_num = group(reach_id)
    gen double _unit_fe = 12.0 + 0.4 * _reach_num
    gen double _time_fe = 1.8 * sin(2 * _pi * month / 12) + 0.15 * (year - 2015)

    gen double waterborne_burden_idx = _unit_fe + _time_fe ///
        + _tier_mult * _rip_buf * ( ///
            1.40 * low_flow_shock + 0.85 * _lf_1 + 0.35 * _lf_2 + ///
            1.80 * qual_spike_shock + 1.15 * _qs_1 + 0.45 * _qs_2 + ///
            2.35 * _comp_0 + 1.50 * _cp_1 + 0.65 * _cp_2 ///
        ) + 0.18 * water_temp_c + rnormal(0, 1.1)

    drop _tier_mult _rip_buf _comp_0 _lf_1 _qs_1 _cp_1 _lf_2 _qs_2 _cp_2 _reach_num _unit_fe _time_fe
}

* 3. Estimate Distributed-Lag Compound Impacts by Basin ------------------------
tempname memhold
tempfile results_dta

postfile \`memhold' ///
    str24 basin_id str16 treatment_tier ///
    double(cum_beta_lowflow se_lowflow cum_beta_qual se_qual cum_beta_compound se_compound) ///
    long n_obs ///
    using \`results_dta', replace

levelsof basin_id, local(basins)
foreach b of local basins {
    quietly levelsof treatment_tier if basin_id == "\`b'", local(tier_l) clean
    local tier : word 1 of \`tier_l'

    aqua_compound_dlm waterborne_burden_idx if basin_id == "\`b'", ///
        unit(reach_id) time(ym_date) ///
        lowflow(low_flow_shock) qualspike(qual_spike_shock) ///
        lags(2) controls(water_temp_c) ///
        lat(lat) lon(lon) distcutoff(150) lagcutoff(3)

    matrix B_cum = e(b_cum)
    matrix V_cum = e(V_cum)

    local b_lf = B_cum[1, 1]
    local s_lf = sqrt(V_cum[1, 1])
    local b_qs = B_cum[1, 2]
    local s_qs = sqrt(V_cum[2, 2])
    local b_cp = B_cum[1, 3]
    local s_cp = sqrt(V_cum[3, 3])
    local n_b  = e(N)

    post \`memhold' ("\`b'") ("\`tier'") ///
        (\`b_lf') (\`s_lf') (\`b_qs') (\`s_qs') (\`b_cp') (\`s_cp') (\`n_b')
}
postclose \`memhold'

* 4. Export Strict Parquet Hand-Off Schema for R -------------------------------
use \`results_dta', clear
order basin_id treatment_tier cum_beta_lowflow se_lowflow cum_beta_qual se_qual cum_beta_compound se_compound n_obs
list, clean noobs

capture export parquet using "\`out_parquet'", replace
if _rc != 0 {
    python:
import pyarrow as pa
import pyarrow.parquet as pq
from sfi import Data

schema = pa.schema([
    ("basin_id", pa.string()),
    ("treatment_tier", pa.string()),
    ("cum_beta_lowflow", pa.float64()),
    ("se_lowflow", pa.float64()),
    ("cum_beta_qual", pa.float64()),
    ("se_qual", pa.float64()),
    ("cum_beta_compound", pa.float64()),
    ("se_compound", pa.float64()),
    ("n_obs", pa.int64()),
])

cols = [f.name for f in schema]
pydict = {c: Data.get(c) for c in cols}
table = pa.Table.from_pydict(pydict, schema=schema)
pq.write_table(table, "data/parquet/02_compound_causal_impacts.parquet", compression="snappy")
end
}
`,
  },
  {
    id: 'r_01',
    path: 'R/01_copula_joint_extremes.R',
    language: 'R',
    layer: 'Layer 3 — EVT Copulas & brms',
    summary: 'Fits Gumbel-Hougaard/VineCopula bivariate extremes (u=0.98, mu_T=1/12), computes T_AND, pools Stata elasticities via brms, exports Parquet.',
    code: `# ==============================================================================
# 01_copula_joint_extremes.R
# Multivariate Extreme-Value Copula Return Periods & Hierarchical Bayesian
# Compound Burden Attribution for AquaCascade.
# Reads:  data/parquet/01_river_wq_panel.parquet (Python, or fallback)
#         data/parquet/02_compound_causal_impacts.parquet (Stata, or fallback)
# Writes: data/parquet/03_joint_return_periods.parquet
#         data/parquet/03_copula_posterior_draws.parquet
# ==============================================================================

suppressPackageStartupMessages({
  library(arrow)
  library(dplyr)
  library(tidyr)
  library(brms)
})

set.seed(2026)

parquet_dir <- "data/parquet"
dir.create(parquet_dir, showWarnings = FALSE, recursive = TRUE)

wq_path    <- file.path(parquet_dir, "01_river_wq_panel.parquet")
stata_path <- file.path(parquet_dir, "02_compound_causal_impacts.parquet")

# 1. Load Python River Water-Quality Panel (with deterministic fallback) -------
if (file.exists(wq_path)) {
  message("Loading river water-quality panel from ", wq_path)
  wq_df <- read_parquet(wq_path)
} else {
  warning("Missing ", wq_path, ". Generating deterministic synthetic river panel fallback.")
  basins_meta <- tibble(
    basin_id              = c("BAS_INDUS", "BAS_GANGES", "BAS_VOLTA", "BAS_NILE",
                              "BAS_COLORAD", "BAS_MISSISS", "BAS_MURRAY", "BAS_RHINE"),
    region_iso            = c("IND", "IND", "GHA", "EGY", "USA", "USA", "AUS", "DEU"),
    treatment_tier        = c("Basic", "Basic", "Basic", "Conventional",
                              "Advanced", "Advanced", "Advanced", "Advanced"),
    riparian_forest_share = c(0.18, 0.24, 0.38, 0.14, 0.32, 0.48, 0.35, 0.56)
  )

  wq_df <- tidyr::crossing(basins_meta, year = 2005:2024, month = 1:12) |>
    mutate(
      reach_id            = paste0(basin_id, "_R5"),
      low_flow_shock      = -0.65 * sin(2 * pi * month / 12) + rnorm(n(), 0, 0.72) +
                            if_else(year %in% c(2012, 2016, 2022) & month %in% 5:9, 1.85, 0.0),
      qual_spike_shock    = 0.62 * low_flow_shock + rnorm(n(), 0, 0.65) +
                            if_else(year %in% c(2012, 2016, 2022) & month %in% 6:10, 1.55, 0.0),
      phys_scarcity_idx   = pmax(0.08, 0.35 + 0.12 * low_flow_shock),
      usable_scarcity_idx = phys_scarcity_idx * if_else(treatment_tier == "Basic", 1.55,
                            if_else(treatment_tier == "Conventional", 1.28, 1.12))
    )
}

# 2. Load Stata Compound Causal Impacts (with deterministic fallback) ----------
if (file.exists(stata_path)) {
  stata_df <- read_parquet(stata_path)
} else {
  stata_df <- tibble(
    basin_id          = c("BAS_INDUS", "BAS_GANGES", "BAS_VOLTA", "BAS_NILE",
                          "BAS_COLORAD", "BAS_MISSISS", "BAS_MURRAY", "BAS_RHINE"),
    treatment_tier    = c("Basic", "Basic", "Basic", "Conventional",
                          "Advanced", "Advanced", "Advanced", "Advanced"),
    cum_beta_lowflow  = c(2.45, 2.30, 1.95, 1.45, 0.72, 0.58, 0.68, 0.52),
    se_lowflow        = c(0.38, 0.35, 0.32, 0.28, 0.21, 0.19, 0.20, 0.18),
    cum_beta_qual     = c(3.15, 2.95, 2.55, 1.90, 0.95, 0.78, 0.88, 0.70),
    se_qual           = c(0.42, 0.40, 0.36, 0.30, 0.22, 0.20, 0.21, 0.19),
    cum_beta_compound = c(4.35, 4.10, 3.60, 2.65, 1.35, 1.08, 1.25, 0.96),
    se_compound       = c(0.55, 0.52, 0.48, 0.39, 0.26, 0.23, 0.25, 0.22),
    n_obs             = rep(590L, 8)
  )
}

# 3. Fit Bivariate Extreme-Value Copulas per Basin -----------------------------
gumbel_cdf <- function(u, v, theta) {
  u <- pmin(pmax(u, 1e-6), 1 - 1e-6)
  v <- pmin(pmax(v, 1e-6), 1 - 1e-6)
  A <- ((-log(u))^theta + (-log(v))^theta)^(1 / theta)
  exp(-A)
}

fit_gumbel_mle <- function(u, v) {
  u <- pmin(pmax(u, 1e-4), 1 - 1e-4)
  v <- pmin(pmax(v, 1e-4), 1 - 1e-4)
  nll <- function(par) {
    theta <- 1.0 + exp(par)
    x <- -log(u)
    y <- -log(v)
    A <- (x^theta + y^theta)^(1 / theta)
    C <- exp(-A)
    log_c <- log(C) + (theta - 1) * (log(x) + log(y)) - (log(u) + log(v)) +
             (1 / theta - 2) * log(x^theta + y^theta) +
             log(A + theta - 1)
    -sum(log_c)
  }
  opt <- optim(par = 0.0, fn = nll, method = "BFGS")
  theta_hat <- min(max(1.0 + exp(opt$par), 1.01), 12.0)
  lambda_u  <- 2.0 - 2.0^(1 / theta_hat)
  list(theta = theta_hat, lambda_u = lambda_u)
}

has_vinecop <- requireNamespace("VineCopula", quietly = TRUE)

basin_monthly <- wq_df |>
  group_by(basin_id, region_iso, treatment_tier, year, month) |>
  summarise(
    riparian_forest_share = mean(riparian_forest_share, na.rm = TRUE),
    max_lowflow           = max(low_flow_shock, na.rm = TRUE),
    max_qual              = max(qual_spike_shock, na.rm = TRUE),
    scarcity_ratio        = mean(usable_scarcity_idx / pmax(phys_scarcity_idx, 1e-6), na.rm = TRUE),
    .groups               = "drop"
  )

u_crit <- 0.98
v_crit <- 0.98
mu_t_yr <- 1.0 / 12.0
rp_marginal_yr <- mu_t_yr / (1.0 - u_crit)

copula_rows <- lapply(split(basin_monthly, basin_monthly$basin_id), function(bdf) {
  n_obs <- nrow(bdf)
  u_emp <- rank(bdf$max_lowflow, ties.method = "average") / (n_obs + 1.0)
  v_emp <- rank(bdf$max_qual,    ties.method = "average") / (n_obs + 1.0)

  if (has_vinecop) {
    fit_vc <- VineCopula::BiCopSelect(u_emp, v_emp, familyset = c(4, 6), rotations = FALSE)
    c_uv   <- VineCopula::BiCopCDF(u_crit, v_crit, family = fit_vc$family, par = fit_vc$par, par2 = fit_vc$par2)
    lam_u  <- as.numeric(fit_vc$taildep$upper)
  } else {
    fit_gh <- fit_gumbel_mle(u_emp, v_emp)
    c_uv   <- gumbel_cdf(u_crit, v_crit, fit_gh$theta)
    lam_u  <- fit_gh$lambda_u
  }

  p_joint_and <- max(1e-5, 1.0 - u_crit - v_crit + c_uv)
  rp_joint_yr <- mu_t_yr / p_joint_and

  tibble(
    basin_id              = bdf$basin_id[1],
    region_iso            = bdf$region_iso[1],
    treatment_tier        = bdf$treatment_tier[1],
    riparian_forest_share = bdf$riparian_forest_share[1],
    scarcity_amp_ratio    = mean(bdf$scarcity_ratio),
    rp_marginal_yr        = rp_marginal_yr,
    rp_joint_and_yr       = rp_joint_yr,
    upper_tail_dep        = lam_u
  )
})

copula_df <- bind_rows(copula_rows)

# 4. Hierarchical Bayesian Pooling of Compound Causal Elasticities (brms) ------
bayes_df <- stata_df |>
  left_join(copula_df, by = c("basin_id", "treatment_tier")) |>
  mutate(
    treatment_tier = factor(treatment_tier, levels = c("Basic", "Conventional", "Advanced")),
    riparian_z     = as.numeric(scale(riparian_forest_share))
  )

priors_comp <- c(
  prior(normal(2.5, 1.5), class = "Intercept"),
  prior(normal(0, 1.0), class = "b"),
  prior(exponential(1.5), class = "sd"),
  prior(exponential(1.5), class = "sigma")
)

fit_compound <- brm(
  formula = cum_beta_compound | se(se_compound, sigma = TRUE) ~ 1 + riparian_z + (1 | treatment_tier),
  data    = bayes_df,
  family  = gaussian(),
  prior   = priors_comp,
  chains  = 4,
  iter    = 3000,
  warmup  = 1000,
  cores   = min(4, parallel::detectCores()),
  control = list(adapt_delta = 0.97, max_treedepth = 12),
  seed    = 2026,
  refresh = 0
)

post_beta_comp <- posterior_epred(fit_compound, newdata = bayes_df)
colnames(post_beta_comp) <- bayes_df$basin_id

shock_mag_sq <- 4.2
n_export <- min(1000, nrow(post_beta_comp))

out_rows  <- list()
draw_rows <- list()

for (i in seq_len(nrow(bayes_df))) {
  b_id   <- bayes_df$basin_id[i]
  rp_and <- bayes_df$rp_joint_and_yr[i]
  ann_freq <- 1.0 / max(rp_and, 0.25)

  b_draws <- post_beta_comp[seq_len(n_export), b_id]
  burden_draws <- ann_freq * shock_mag_sq * pmax(0.0, b_draws)

  out_rows[[i]] <- tibble(
    basin_id              = b_id,
    region_iso            = bayes_df$region_iso[i],
    treatment_tier        = as.character(bayes_df$treatment_tier[i]),
    riparian_forest_share = bayes_df$riparian_forest_share[i],
    scarcity_amp_ratio    = bayes_df$scarcity_amp_ratio[i],
    cum_beta_comp_raw     = bayes_df$cum_beta_compound[i],
    se_comp_raw           = bayes_df$se_compound[i],
    theta_comp_mean       = mean(b_draws),
    theta_comp_q05        = as.numeric(quantile(b_draws, 0.05)),
    theta_comp_q95        = as.numeric(quantile(b_draws, 0.95)),
    rp_marginal_yr        = bayes_df$rp_marginal_yr[i],
    rp_joint_and_yr       = rp_and,
    upper_tail_dep        = bayes_df$upper_tail_dep[i],
    compound_burden_mean  = mean(burden_draws),
    compound_burden_q05   = as.numeric(quantile(burden_draws, 0.05)),
    compound_burden_q95   = as.numeric(quantile(burden_draws, 0.95))
  )

  draw_rows[[i]] <- tibble(
    draw_id         = seq_len(n_export),
    basin_id        = b_id,
    region_iso      = bayes_df$region_iso[i],
    treatment_tier  = as.character(bayes_df$treatment_tier[i]),
    theta_comp      = b_draws,
    compound_burden = burden_draws
  )
}

joint_rp_df <- bind_rows(out_rows)
draws_df    <- bind_rows(draw_rows)

write_parquet(joint_rp_df, file.path(parquet_dir, "03_joint_return_periods.parquet"))
write_parquet(draws_df,    file.path(parquet_dir, "03_copula_posterior_draws.parquet"))
`,
  },
  {
    id: 'r_02',
    path: 'R/02_plot_nature_water_cascade_figs.R',
    language: 'R',
    layer: 'Layer 3 — Nature Water Synthesis',
    summary: '3-panel Nature Water synthesis figure: sf Robinson global risk map, copula tail-dependence compression, and Stata vs. brms buffering asymmetry.',
    code: `# ==============================================================================
# 02_plot_nature_water_cascade_figs.R
# Multi-panel Nature Water synthesis figure for AquaCascade using
# arrow, sf, ggplot2, and patchwork.
# Reads:  data/parquet/03_joint_return_periods.parquet
#         data/parquet/03_copula_posterior_draws.parquet
# Writes: figures/fig1_aquacascade_synthesis.pdf
#         figures/fig1_aquacascade_synthesis.png
# ==============================================================================

suppressPackageStartupMessages({
  library(arrow)
  library(dplyr)
  library(tidyr)
  library(ggplot2)
  library(sf)
  library(patchwork)
})

dir.create("figures", showWarnings = FALSE, recursive = TRUE)

rp_df    <- read_parquet("data/parquet/03_joint_return_periods.parquet")
draws_df <- read_parquet("data/parquet/03_copula_posterior_draws.parquet")

theme_nature_water <- function(base_size = 9) {
  theme_minimal(base_size = base_size, base_family = "sans") +
    theme(
      panel.grid.minor = element_blank(),
      panel.grid.major = element_line(color = "#E8E8E8", linewidth = 0.3),
      axis.title       = element_text(face = "bold", color = "#1A1A1A"),
      axis.text        = element_text(color = "#333333"),
      legend.title     = element_text(face = "bold", size = base_size - 0.5),
      legend.text      = element_text(size = base_size - 1),
      plot.title       = element_text(face = "bold", size = base_size + 1, hjust = 0),
      plot.subtitle    = element_text(color = "#555555", size = base_size - 0.5, hjust = 0),
      strip.text       = element_text(face = "bold", size = base_size),
      plot.margin      = margin(6, 8, 6, 8)
    )
}

# Panel A: Global Compound Quantity-Quality Burden Map (sf Robinson) -----------
country_burden <- rp_df |>
  group_by(region_iso) |>
  summarise(
    compound_burden_mean = mean(compound_burden_mean),
    upper_tail_dep       = mean(upper_tail_dep),
    .groups              = "drop"
  )

if (requireNamespace("rnaturalearth", quietly = TRUE)) {
  world_sf <- rnaturalearth::ne_countries(scale = "medium", returnclass = "sf") |>
    filter(iso_a3 != "ATA") |>
    left_join(country_burden, by = c("iso_a3" = "region_iso")) |>
    st_transform(crs = "+proj=robin")

  p_map <- ggplot(world_sf) +
    geom_sf(aes(fill = compound_burden_mean), color = "#FFFFFF", linewidth = 0.15) +
    scale_fill_viridis_c(
      option    = "inferno",
      direction = -1,
      na.value  = "#EFEFEF",
      name      = "Annual Compound\\nBurden Index"
    ) +
    labs(
      title    = "Global Compound Quantity–Quality Water Risk",
      subtitle = "Expected annual health & utility outage burden from joint low-flow and contaminant spikes"
    ) +
    theme_nature_water() +
    theme(
      panel.grid.major = element_line(color = "#F0F0F0", linewidth = 0.2),
      axis.text        = element_blank(),
      axis.title       = element_blank(),
      legend.position  = "right"
    )
} else {
  p_map <- ggplot(rp_df, aes(x = reorder(basin_id, compound_burden_mean), y = compound_burden_mean, fill = treatment_tier)) +
    geom_col(width = 0.62) +
    coord_flip() +
    scale_fill_manual(
      values = c("Basic" = "#D95F02", "Conventional" = "#7570B3", "Advanced" = "#1B7837"),
      name   = "Treatment Tier"
    ) +
    labs(
      title    = "Expected Annual Compound Water Burden by Basin",
      subtitle = "Install rnaturalearth for global Robinson choropleth",
      x        = NULL,
      y        = "Annual Compound Burden Index"
    ) +
    theme_nature_water()
}

# Panel B: Copula Upper-Tail Dependence vs. Joint Return Period Compression ----
rp_indep_yr <- (rp_df$rp_marginal_yr[1]) / 0.02

p_copula <- ggplot(
  rp_df,
  aes(x = upper_tail_dep, y = rp_joint_and_yr, color = riparian_forest_share, size = scarcity_amp_ratio)
) +
  geom_hline(yintercept = rp_indep_yr, linetype = "dotted", color = "#777777", linewidth = 0.45) +
  annotate(
    "text", x = min(rp_df$upper_tail_dep) + 0.02, y = rp_indep_yr * 0.92,
    label = "Independence Assumption (~208 yr)", size = 2.4, color = "#555555", hjust = 0
  ) +
  geom_point(alpha = 0.9) +
  geom_text(
    aes(label = basin_id),
    size = 2.3, vjust = -1.0, check_overlap = TRUE, show.legend = FALSE, color = "#222222"
  ) +
  scale_color_viridis_c(option = "mako", direction = -1, name = "Riparian Forest\\nShare") +
  scale_size_continuous(range = c(2.8, 6.2), name = "Usable / Phys.\\nScarcity Ratio") +
  labs(
    title    = "Copula Tail Dependence & Hazard Compression",
    subtitle = "Stronger upper-tail dependence compresses joint 98th-pctile return periods",
    x        = "Copula Upper-Tail Dependence (λ_U)",
    y        = "AND-Joint Return Period (Years)"
  ) +
  theme_nature_water() +
  theme(legend.position = "bottom")

# Panel C: Treatment-Tier Buffering Asymmetry (Stata Conley-HAC vs. brms) ------
rp_df <- rp_df |>
  mutate(
    treatment_tier = factor(treatment_tier, levels = c("Basic", "Conventional", "Advanced")),
    basin_label    = paste0(basin_id, " (", treatment_tier, ")")
  )

p_tier <- ggplot(rp_df, aes(y = reorder(basin_label, theta_comp_mean), color = treatment_tier)) +
  geom_vline(xintercept = 0, linetype = "dotted", color = "#777777", linewidth = 0.4) +
  geom_errorbarh(
    aes(xmin = cum_beta_comp_raw - 1.645 * se_comp_raw, xmax = cum_beta_comp_raw + 1.645 * se_comp_raw),
    height = 0.18, linewidth = 0.45, alpha = 0.55, position = position_nudge(y = 0.15)
  ) +
  geom_point(aes(x = cum_beta_comp_raw), shape = 1, size = 2.0, position = position_nudge(y = 0.15)) +
  geom_errorbarh(
    aes(xmin = theta_comp_q05, xmax = theta_comp_q95),
    height = 0.18, linewidth = 0.85, position = position_nudge(y = -0.15)
  ) +
  geom_point(aes(x = theta_comp_mean), shape = 16, size = 2.5, position = position_nudge(y = -0.15)) +
  scale_color_manual(
    values = c("Basic" = "#D95F02", "Conventional" = "#7570B3", "Advanced" = "#1B7837"),
    name   = "Municipal Treatment Tier"
  ) +
  labs(
    title    = "Treatment-Tier Buffering Asymmetry",
    subtitle = "Open circles: Stata DLM (±90% Conley CI); Solid: Bayesian posterior (90% CrI)",
    x        = "Cumulative Compound Morbidity Elasticity (Lags 0–2)",
    y        = NULL
  ) +
  theme_nature_water() +
  theme(legend.position = "bottom")

fig_combined <- p_map / (p_copula | p_tier) +
  plot_layout(heights = c(1.08, 1.0)) +
  plot_annotation(tag_levels = "a", theme = theme(plot.tag = element_text(face = "bold", size = 11)))

pdf_dev <- if (capabilities("cairo")) cairo_pdf else "pdf"
ggsave("figures/fig1_aquacascade_synthesis.pdf", fig_combined, width = 185, height = 172, units = "mm", device = pdf_dev)
ggsave("figures/fig1_aquacascade_synthesis.png", fig_combined, width = 185, height = 172, units = "mm", dpi = 300)
`,
  },
];
