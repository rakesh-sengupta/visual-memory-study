# What differs from the approved protocol

The study was approved by the Krea IRB on 21 April 2026, and changes need the committee's approval. These are the
differences between that application and this repository.

| Item | Approved | Here | Why |
|---|---|---|---|
| Software | PsychoPy in the Rh2 Psychology lab | jsPsych in Chrome, same lab, no data leave the computer | Runs without installation |
| Color task | "Testing memory for object features" | Color of a small piece between two shapes | Matches the physical change in the ownership task |
| Delay | Not stated in the application | 300 and 900 ms, mixed within each task | Shows whether imagery matters at encoding or during the delay |
| Recruitment | Convenience sample, up to 50 | Unchanged. **Screening by VVIQ is recommended but would be a change** | Few students have very low scores |

Unchanged: one session, written consent, VVIQ on paper, three tasks with practice, varied order, imagery not mentioned
until the debrief, coded data, students aged 18 to 25.

`articulatorySuppression` in `src/config.js` is off because it is not in the approved protocol.

# What differs from the handbook's PsychoPy listings

| Handbook | Problem | Here |
|---|---|---|
| Set sizes 2-4 for ownership, 3-7 for the others, unequal trials | Can create a false advantage for ownership | 2, 3, 4 and 30 trials everywhere |
| Reversing the pair also recolors the overlap | Can be solved from color alone | Color task with the same pixel change |
| Pair positions 2 and 3 | The two pairs overlap each other | Six separate positions |
| Colors of a pair drawn independently | Front and back can be the same color | All colors in a display differ |
| Moved square only kept away from the *other* squares | It can land almost where it was | Moves at least 130 pixels |
| `random() > 0.5` decides each change | Unequal numbers of change trials | Exactly half in every condition and block |
| Set sizes run in order, 2 then 3 then 4 | Practice and fatigue are mixed with set size | All conditions mixed within blocks |
| `core.wait` for durations | Real durations are not checked | Locked to the screen refresh and recorded |
