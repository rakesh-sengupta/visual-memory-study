# Data dictionary

One row per trial, including practice. Files are named `P01_date-time.csv` (UTC).

| Column | Meaning |
|---|---|
| participant_id | P and the participant number |
| version, simulated, started_at, seed | Version of the study, 1 for fake data, start time (UTC), seed of the trial list |
| task_order, task_position, task | Order for this person, position of this task (1-3), `location`, `color` or `ownership` |
| phase | `practice_slow`, `practice` or `main` |
| block, trial | Block within the task (0 = practice), running trial number |
| display_id | Display. The same `pair` number appears once in the color task and once in the ownership task |
| set_size, delay_ms | 2, 3 or 4 items; 300 or 900 ms |
| is_change, change_index | 1 if something changed; the item that changed, or would have changed (0 = first) |
| response, key, rt_ms | `same`, `different` or `none`; the key; time from the test display in ms |
| correct | 1 or 0 (0 if no response) |
| memory_shown_ms, delay_shown_ms | Durations measured from the screen refresh |
| refresh_hz, window_width, window_height, pixel_ratio | Screen information |
| left_window | How often the person had left the window so far |
| items | The display: positions, colors, which shape is in front (`a` or `b`), and the new position of a moved square |
