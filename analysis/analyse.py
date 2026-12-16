"""Analyse the visual memory study.

    python analysis/analyse.py                      # reads data/*.csv and data/vviq.csv
    python analysis/analyse.py --data DIR --out DIR

Main test (decide before looking at the data):
    Spearman correlation of VVIQ with K_ownership - K_color at the 900-ms delay.
Secondary:
    1. VVIQ with K in each task at 900 ms.
    2. VVIQ with the cost of the longer delay for ownership, K_300 - K_900.
       Negative: feedback acts during the delay. Near zero or positive: it acts at encoding.
"""
import argparse
from pathlib import Path
import numpy as np
import pandas as pd
from scipy.stats import rankdata, t as t_dist

TASKS = ["location", "color", "ownership"]
KEYS = ["participant_id", "task", "delay_ms", "set_size"]
EXPECTED = 540


def k_pashler(hits, n_change, false_alarms, n_same, set_size):
    """Capacity for whole-display tests (Pashler, 1988), with half a trial added to each count."""
    h, f = (hits + 0.5) / (n_change + 1), (false_alarms + 0.5) / (n_same + 1)
    return set_size * (h - f) / (1 - f)


def load(folder, allow_simulated=False):
    files = [f for f in sorted(Path(folder).glob("*.csv")) if not f.name.startswith(("vviq", "DEMO_"))]
    if not files:
        raise SystemExit(f"No data files in {folder}")
    d = pd.concat([pd.read_csv(f, keep_default_na=False).assign(file=f.name) for f in files], ignore_index=True)
    if d["simulated"].astype(int).any() and not allow_simulated:
        raise SystemExit("Simulated files found. Remove them, or add --allow-simulated to test the pipeline.")
    twice = d.groupby("participant_id")["file"].nunique()
    if (twice > 1).any():
        raise SystemExit(f"More than one file for: {', '.join(twice[twice > 1].index)}. Keep one per participant.")
    d = d[d["phase"] == "main"].copy()
    d["rt_ms"] = pd.to_numeric(d["rt_ms"], errors="coerce")
    return d


def clean(d):
    """Drop missing responses, responses under 150 ms, and displays off by more than 25 ms."""
    late = d["response"] == "none"
    fast = d["rt_ms"] < 150
    off = ((d["memory_shown_ms"].astype(float) - 500).abs() > 25) | ((d["delay_shown_ms"].astype(float) - d["delay_ms"]).abs() > 25)
    return d[~(late | fast | off)], late | fast | off


def quality(d, dropped):
    """One row per participant. Ownership accuracy is reported but never used to exclude anyone,
    because poor ownership memory is what the study predicts for people with weak imagery."""
    q = d.assign(dropped=dropped, easy=(d["task"] != "ownership") & (d["set_size"] == 2)).groupby("participant_id").apply(
        lambda g: pd.Series({
            "trials": len(g), "share_dropped": g["dropped"].mean(),
            "easy_accuracy": g.loc[g["easy"] & ~g["dropped"], "correct"].astype(float).mean(),
            **{f"accuracy_{t}": g.loc[(g["task"] == t) & ~g["dropped"], "correct"].astype(float).mean() for t in TASKS},
            "left_window": pd.to_numeric(g["left_window"]).max()}), include_groups=False)
    q["exclude"] = (q["trials"] < EXPECTED) | (q["share_dropped"] > 0.20) | (q["easy_accuracy"] < 0.60)
    return q


def capacity(d):
    g = d.assign(change=d["is_change"].astype(int), diff=(d["response"] == "different").astype(int))
    g = g.assign(hit=g["change"] * g["diff"], fa=(1 - g["change"]) * g["diff"], same=1 - g["change"]).groupby(KEYS)[["hit", "change", "fa", "same"]].sum().reset_index()
    g["K"] = k_pashler(g["hit"], g["change"], g["fa"], g["same"], g["set_size"])
    wide = g.groupby(["participant_id", "task", "delay_ms"])["K"].mean().unstack(["task", "delay_ms"])
    wide.columns = [f"K_{t}_{int(dl)}" for t, dl in wide.columns]
    return g, wide


def spearman(x, y):
    x, y = rankdata(x), rankdata(y)
    return float(np.corrcoef(x, y)[0, 1])


def correlate(x, y, reps=5000, seed=1):
    x, y, n = np.asarray(x, float), np.asarray(y, float), len(x)
    r = spearman(x, y)
    p = float(2 * t_dist.sf(abs(r) * np.sqrt((n - 2) / max(1 - r**2, 1e-12)), n - 2))
    rng = np.random.default_rng(seed)
    with np.errstate(invalid="ignore", divide="ignore"):
        b = [spearman(x[i], y[i]) for i in rng.integers(0, n, (reps, n))]
    lo, hi = np.nanpercentile(b, [2.5, 97.5])
    return dict(n=n, rho=r, ci_low=float(lo), ci_high=float(hi), p=p)


def williams_t(r12, r13, r23, n):
    """Two correlations that share variable 1 (recommended by Steiger, 1980)."""
    det = 1 - r12**2 - r13**2 - r23**2 + 2 * r12 * r13 * r23
    t = (r12 - r13) * np.sqrt((n - 1) * (1 + r23) / (2 * (n - 1) / (n - 3) * det + ((r12 + r13) / 2) ** 2 * (1 - r23) ** 3))
    return float(t), float(2 * t_dist.sf(abs(t), n - 3))


def planned_tests(m):
    v, out = m["vviq_total"], []
    add = lambda role, name, y: out.append({"role": role, "test": name, **correlate(v, y)})
    add("main", "VVIQ with K_ownership - K_color, 900 ms", m["K_ownership_900"] - m["K_color_900"])
    for t in TASKS:
        add("secondary", f"VVIQ with K_{t}, 900 ms", m[f"K_{t}_900"])
    add("secondary", "VVIQ with delay cost for ownership, K_300 - K_900", m["K_ownership_300"] - m["K_ownership_900"])
    add("control", "VVIQ with delay cost for color, K_300 - K_900", m["K_color_300"] - m["K_color_900"])
    r = lambda a, b: spearman(m[a], m[b])
    t, p = williams_t(r("vviq_total", "K_ownership_900"), r("vviq_total", "K_color_900"), r("K_ownership_900", "K_color_900"), len(m))
    out.append({"role": "comparison", "test": "rho ownership against rho color, 900 ms (Williams' t)", "n": len(m), "t": t, "p": p})
    return pd.DataFrame(out)


def figure(m, path):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    col = dict(location="#257de0", color="#f47230", ownership="#00b894")
    f, ax = plt.subplots(1, 4, figsize=(13, 3.3), constrained_layout=True)
    panels = [(t.capitalize(), m[f"K_{t}_900"], col[t], "K at 900 ms") for t in TASKS]
    panels.append(("Main test", m["K_ownership_900"] - m["K_color_900"], "#444444", "K ownership − K color"))
    for a, (title, y, c, lab) in zip(ax, panels):
        a.scatter(m["vviq_total"], y, s=30, color=c, edgecolor="white", linewidth=0.8)
        a.set(title=f"{title}: ρ = {spearman(m['vviq_total'], y):.2f}", xlabel="VVIQ", ylabel=lab, xlim=(14, 82))
        a.spines[["top", "right"]].set_visible(False)
        if title == "Main test":
            a.axhline(0, color="#bbbbbb", lw=0.8)
    f.savefig(path, dpi=200)


def main():
    root = Path(__file__).resolve().parents[1]
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=root / "data"); ap.add_argument("--out", default=root / "analysis" / "output")
    ap.add_argument("--allow-simulated", action="store_true")
    a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    d = load(a.data, a.allow_simulated)
    kept, dropped = clean(d)
    q = quality(d, dropped)
    q.round(3).to_csv(out / "quality.csv")
    print(f"{len(q)} participants, {int(q['exclude'].sum())} excluded by the rules in docs/analysis_plan.md")
    kept = kept[kept["participant_id"].isin(q.index[~q["exclude"]])]
    if kept.empty:
        raise SystemExit("No participants left. See quality.csv.")
    cells, wide = capacity(kept)
    cells.round(4).to_csv(out / "capacity_by_set_size.csv", index=False)
    wide.round(4).to_csv(out / "capacity.csv")
    print(wide.agg(["mean", "std"]).round(2).T.to_string())
    vf = Path(a.data) / "vviq.csv"
    if not vf.exists():
        print("\nNo vviq.csv yet, so the planned tests were not run."); return
    v = pd.read_csv(vf).dropna(subset=["vviq_total"]).set_index("participant_id")["vviq_total"]
    if not v.between(16, 80).all():
        raise SystemExit("VVIQ totals must lie between 16 and 80.")
    m = wide.join(v, how="inner").dropna()
    missing = sorted(set(wide.index) - set(m.index))
    if missing:
        print("No usable VVIQ total for:", ", ".join(missing))
    if len(m) < 10:
        print(f"\nOnly {len(m)} complete participants, so the planned tests were not run."); return
    r = planned_tests(m)
    r.round(4).to_csv(out / "planned_tests.csv", index=False)
    figure(m, out / "figure.png")
    print("\n" + r.round(3).fillna("").to_string(index=False))


if __name__ == "__main__":
    main()
