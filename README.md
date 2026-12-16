# Visual memory study

Three change detection tasks in jsPsych 8, for the project "Borders, Imagery, and the Mind's Memory"
(Computational Cognition Laboratory, Krea University).

![Memory and test displays of the three tasks](docs/displays.png)

| Task | What is remembered | What can change |
|---|---|---|
| Location | Where each square is | One square moves |
| Color | The color of each small piece | One piece changes color |
| Ownership | Which shape of each pair is in front | One pair reverses its depth order |

The color task uses the same displays as the ownership task, with a thin gap around the overlap. On a change
trial, **exactly the same pixels change in both**. The only difference is whether a surface changes place.

**Design:** 3 tasks x set sizes 2, 3, 4 x delays 300 and 900 ms x 30 trials = 540 trials, half with a change.
About 27 minutes of trials, or 35 to 40 minutes with practice and breaks.

## Run a session

1. Download the repository to the lab computer. No installation or internet is needed.
2. Open `index.html` in Chrome.
3. Enter the participant number (1, 2, 3, ...), confirm consent, and begin. The number sets the task order and the trial list.
4. At the end a CSV file is saved to the Downloads folder. Check it, then delete the browser copy.

If a session is interrupted, the data so far are listed on the start page under "Copies kept in this browser".

To try it out, add `?quick=1` to the address for a short demo (about 3 minutes), or `?simulate=1` to create a full fake data file.
Files are then named `DEMO_` or `SIM_`. The analysis skips demo files and stops if it finds simulated ones.

## Analyse

```bash
pip install -r analysis/requirements.txt
python analysis/analyse.py
```

Put the participant files in `data/`. Copy `data/vviq_template.csv` to `data/vviq.csv` and enter the paper totals
(16 = no imagery, 80 = most vivid).

## Read before collecting data

- [`docs/protocol_changes.md`](docs/protocol_changes.md): what differs from the approved protocol and needs the IRB
- [`docs/session_protocol.md`](docs/session_protocol.md): the session, step by step
- [`docs/analysis_plan.md`](docs/analysis_plan.md): main test, exclusions, pilot checks
- [`docs/data_dictionary.md`](docs/data_dictionary.md): every column in the data file

## Put it on GitHub

```bash
cd visual-memory-study
git init -b main && git add . && git commit -m "Visual memory study, version 1.0.0"
gh repo create visual-memory-study --private --source=. --push
```

**Keep the repository private until data collection ends.** The documents here state what the study is about, and
participants must not know that before the debrief. For the same reason, run it from a folder and not from a public
GitHub Pages site.

## Change or test it

All settings are in `src/config.js`. Change `VERSION` whenever you change a setting.

```bash
npm test                                   # trial lists and balance (Node 20 or later)
pytest tests/test_analysis.py              # analysis
pytest tests/test_browser.py               # full run in Chrome (pip install playwright pytest)
```
