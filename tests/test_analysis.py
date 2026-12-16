"""Analysis tests. Run with: pytest tests/test_analysis.py"""
import subprocess, sys
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "analysis"))
import analyse as A


def person(i, keep, rng, guess=0.4):
    """A full session in which each item is retained with probability keep[task]."""
    rows = []
    for t in A.TASKS:
        for n in (2, 3, 4):
            for delay in (300, 900):
                for change in [0, 1] * 15:
                    held = rng.random(n) < keep[t]
                    diff = (held[0] or rng.random() < guess) if change else (not held.all() and rng.random() < guess)
                    rows.append([f"P{i:02d}", 0, "main", t, n, delay, change, "different" if diff else "same", 700, int(diff == bool(change)), 500, delay, 0])
    return pd.DataFrame(rows, columns="participant_id simulated phase task set_size delay_ms is_change response rt_ms correct memory_shown_ms delay_shown_ms left_window".split())


def cohort(folder, slope, seed=0, people=40):
    rng, v = np.random.default_rng(seed), []
    for i in range(1, people + 1):
        score = int(rng.integers(16, 81)); v.append((f"P{i:02d}", score))
        person(i, {"location": .8, "color": .7, "ownership": .5 + slope * (score - 48) / 64}, rng).to_csv(folder / f"P{i:02d}_x.csv", index=False)
    pd.DataFrame(v, columns=["participant_id", "vviq_total"]).to_csv(folder / "vviq.csv", index=False)


def run(folder, *extra):
    r = subprocess.run([sys.executable, str(ROOT / "analysis" / "analyse.py"), "--data", str(folder), "--out", str(folder / "out"), *extra], capture_output=True, text=True)
    return r


def test_capacity_formula():
    assert abs(A.k_pashler(1e6 * .75, 1e6, 1e6 * .2, 1e6, 4) - 4 * (.75 - .2) / .8) < 1e-4


def test_finds_a_real_effect_and_only_in_ownership(tmp_path):
    cohort(tmp_path, slope=0.9)
    assert run(tmp_path).returncode == 0
    t = pd.read_csv(tmp_path / "out" / "planned_tests.csv").set_index("test")
    main = t.iloc[0]
    assert main["role"] == "main" and main["rho"] > 0.5 and main["p"] < .001 and main["ci_low"] > 0
    assert abs(t.loc["VVIQ with K_color, 900 ms", "rho"]) < 0.4


def test_poor_ownership_memory_does_not_exclude_anyone(tmp_path):
    rng = np.random.default_rng(1)
    d = person(1, {"location": .9, "color": .9, "ownership": 0.0}, rng)
    _, dropped = A.clean(d)
    q = A.quality(d, dropped)
    assert q["accuracy_ownership"].iloc[0] < 0.6 and not q["exclude"].iloc[0]


def test_guessing_missing_trials_and_simulated_files_are_caught(tmp_path):
    rng = np.random.default_rng(2)
    bad = person(1, dict.fromkeys(A.TASKS, 0.0), rng)
    short = person(2, dict.fromkeys(A.TASKS, 0.9), rng).iloc[:500]
    d = pd.concat([bad, short])
    assert A.quality(d, A.clean(d)[1])["exclude"].all()
    person(3, dict.fromkeys(A.TASKS, 0.9), rng).assign(simulated=1).to_csv(tmp_path / "SIM_P03.csv", index=False)
    r = run(tmp_path)
    assert r.returncode != 0 and "Simulated" in r.stderr


def test_two_files_for_one_person_stop_the_analysis(tmp_path):
    d = person(1, dict.fromkeys(A.TASKS, 0.9), np.random.default_rng(3))
    for n in "ab":
        d.to_csv(tmp_path / f"P01_{n}.csv", index=False)
    assert "More than one file" in run(tmp_path).stderr
