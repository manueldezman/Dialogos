# 17–26 · Local narration

Narration is generated on the phone. There is no server mode, no server
address, and no laptop server section. Settings keeps its existing Narration
group (Narration speed, Voice sample, Model). Model status lives in a small
bottom sheet over dimmed Settings; Voice sample is a full screen; preparation
errors reuse the 07 Preparation layout.

- **Frames:** 07 Preparation `u_PB29wbD3` / `iz0c1R6UfB` · 08 Settings
  `jaX6dLjIKa` / `-SK0LRwM7F` · 17 Model · Not downloaded `qpbakxcaYg` /
  `-DTHbWtT-F` · 18 Model · Downloading `7-Z4axIoVe` / `shh8u3ilIl` ·
  19 Model · Ready `1oClWNNett` / `L4sczyU2Gk` · 20 Model · Failed
  `NW2DrvNEs5` / `gUjeZTgyPs` · 21 Voice sample · Empty `6jl0C6hvLQ` /
  `JFdwJ94sRR` · 22 Voice sample · Recording `R9ymf_6trp` / `OvNGnQEq8F` ·
  23 Voice sample · Review `KEPGd2pOC1` / `BwlDXTOexK` · 24 Voice sample ·
  Replace `7_9mi3PIZW` / `T8nqmwS-O3` · 25 Preparation error · Missing model
  `1exqaCNPGq` / `kc_G4yEM_f` · 26 Preparation error · Missing voice sample
  `j0vpvXI8_s` / `XG4mHkh4c8`
- **References:** `refs/17-model-not-downloaded/`,
  `refs/24-voice-sample-replace/`
- **Export images:** `../export/light/` and `../export/dark/` (`07-preparation`,
  `08-settings`, `17-model-not-downloaded` … `26-*`)

## 08 Settings — Narration group

The existing Narration group is unchanged as a section; only its rows change:

| Row | Subtitle | Value |
| --- | --- | --- |
| Narration speed | How fast the cloned voice reads | 1.0× |
| Voice sample | — | Default voice (or the saved sample name) |
| Model | — | Not downloaded · Downloading · Ready |

Voice conversations (Conversation voice, Deepgram API key) and Playback
(Resume where you left off) stay as they are. There is no Server group.

## 07 Preparation — status row

The status row above the bottom action reads: mic icon, **Local narration**,
second line `On this phone · My voice`, right value `● Ready`. Everything else
in 07 is unchanged.

## 17–20 Model sheet

A bottom sheet (`.ql-sheet`: sheet background, 1 px top border, padding
14/22/16) over dimmed Settings (`.ql-dim`: opacity .34, blur 1.2 px). Settings
stays mounted behind it with Narration speed, Voice sample, and Model visible
through the dim.

Sheet header: small uppercase kicker `Model`, title in `.ql-stitle`
(Newsreader), close X button (`.ql-x`, 36 × 36) on the right.

| # | State | Title | Body | Action |
| --- | --- | --- | --- | --- |
| 17 | Not downloaded / first-time setup | Download the model | Newsreader sentence `The narration model downloads once to this phone.` · meta `Not downloaded · 184 MB` | Download (`.ql-mainbtn`) + Not now (`.ms-secondary`, 46 px outline) side by side, 10 px gap |
| 18 | Downloading | Downloading the model | `42%` (Inter 600 23 px tabular) left, `78 of 184 MB` meta right · 4 px `--line` bar with `--accent` fill at 42% · no bottom buttons, X closes | Close X only |
| 19 | Ready | Model ready | Ledger row `Narration model` / `On this phone` / `184 MB` inside top+bottom hairlines, 56 px min height · danger button `.ms-danger`: 46 px, 1 px `--danger` border, `--danger-soft` fill, danger label `Remove` | Remove (danger) |
| 20 | Failed | Download failed | Danger box `.ms-err`: 1 px `--danger` border, `--danger-soft` fill, radius 6, padding 12/14, `The download stopped at 38%.` in Inter 500 13/1.5 | Retry (`.ql-mainbtn`) |

Values `184 MB`, `42%`, `78 of 184 MB`, `38%` are placeholders. 17 doubles as
the first-time setup state: tapping the Model row while `Not downloaded` opens
it. `Not now` and the X close the sheet without changing anything.

## 21–24 Voice sample

Full screen on `--ground` with the standard top bar: back chevron to Settings,
centered meta `Settings`, right spacer. Title `Voice sample` in `.ql-title`
(Newsreader 27 px).

**Current sample block** — `margin: 20px 22px 0`, 1 px top and bottom
hairlines, padding 13/0/12:

- Meta label `Current sample` (uppercase).
- Empty/default: name `Default voice` (Newsreader 500 24/1.15), no duration and
  no play button.
- Saved sample: name `My voice` with meta duration `0:12`, then on the right
  the **Remove sample** icon button and the 40 px `--accent` play circle
  (`.ql-play`). Remove sample is a 36 × 36 button, 17 px trash stroke icon
  (1.8 stroke), `--danger` color, `aria-label="Remove sample"`. No visible
  label and no text button.
- Row gap 12 px, name column `flex:1`.

**Center area** (`.vs-rec`, centered):

- Empty: big time `0:00` (Inter 600 34 px, tabular).
- Recording: `0:07` plus a line with 6 px `--danger` dot and uppercase
  `Recording` (Inter 600 9 px, .1em, `--muted`).
- Review / Replace: 58 px `--accent` play circle (`.ql-bigplay`) with the
  duration (`0:12` or `0:09`) beside it, 16 px gap; below, a small text action
  `Record again` (Inter 600 10 px, `--muted`, min-height 40) inside a
  `.vs-take` / column.

**Bottom actions** — `.vs-actions`, padding 0 22 18, 10 px gap:

- Primary `.ql-mainbtn` (46 px, ink fill): `Record` (empty), `Stop`
  (recording), `Save sample` (review), `Replace sample` (replace).
- Secondary `.vs-import` (46 px, 1 px `--line-strong` outline): `Import WAV`.
  Disabled at opacity .4 in the recording state (22) while keeping layout.

## 25–26 Preparation errors

Same shell as 07 Preparation (top bar `Preparing`, back + More, title
`Deep Work` 27 px, meta `Cal Newport · 296 pages`):

- Overall `0%`, 4 px empty bar, caption `0 of 218 paragraphs voiced` /
  `Stopped`.
- Stages: `01 Text extraction` Done with check · `02 Audio generation` Failed
  (danger number and label, 8 px `--danger` dot) · `03 Word timestamps`
  Waiting.
- Danger box `.pe-err`: margin 18 22 0, 1 px `--danger` border,
  `--danger-soft` fill, radius 6, padding 13/14, Inter 500 13/1.5, danger
  color.
  - 25 copy: `The narration model isn't downloaded.` → bottom action
    `Open Settings`
  - 26 copy: `The voice sample is missing.` → bottom action `Open Voice sample`
- Bottom action is the same `.ql-mainbtn` pinned at the bottom (padding 0 22 18).

## Tokens

- `--danger`: `#A33B2B` light / `#FF7A6B` dark
- `--danger-soft`: `rgba(163,59,43,.12)` light / `rgba(255,122,107,.14)` dark
- Sheets and screens use the existing `--sheet`, `--ground`, `--ink`,
  `--muted`, `--line`, `--line-strong`, `--accent`, `--danger`.

## Interactions

- 08 Model row → opens the Model sheet in its current state (17/18/19/20).
- 17 Download → 18; 18 X → closes, download continues in background.
- 19 Remove → confirm, returns to 17 (not downloaded).
- 20 Retry → 18.
- 08 Voice sample row → 21 (or 24 when a sample exists).
- 21 Record → 22; 22 Stop → 23; 23 Save sample → 08 shows the saved name;
  23 Record again → returns to 22; 21/23/24 Import WAV opens the file picker.
- 24 Replace sample → replaces the saved sample and returns to 08; Remove
  sample → returns to 21 with `Default voice`.
- 25 Open Settings → 08; 26 Open Voice sample → 21.

## Edge cases

- Download fails mid-way (20) keeps the partial bytes out of Ready; Retry
  restarts cleanly.
- Recording interrupted: keep the partial take and show 23 so it can be
  played or recorded again; Import WAV disabled during recording.
- Missing sample file on disk: show 21 (Default voice), not 24.
- Long custom sample name: ellipsis in the current-sample name column; it never
  pushes the icon buttons off-screen.
- Remove sample has no visible text; accessibility label is `Remove sample`.

## Copy

`Narration` · `Narration speed` · `How fast the cloned voice reads` · `Voice sample` ·
`Model` · `Not downloaded` · `Downloading` · `Ready` · `Default voice` · `My voice` ·
`Model` · `Download the model` · `The narration model downloads once to this phone.` ·
`Not downloaded · 184 MB` · `Download` · `Not now` · `Downloading the model` ·
`42%` · `78 of 184 MB` · `Model ready` · `Narration model` · `On this phone` ·
`184 MB` · `Remove` · `Download failed` · `The download stopped at 38%.` · `Retry` ·
`Voice sample` · `Current sample` · `Record` · `Stop` · `Recording` · `Import WAV` ·
`Record again` · `Save sample` · `Replace sample` ·
`The narration model isn't downloaded.` · `Open Settings` ·
`The voice sample is missing.` · `Open Voice sample`

## Do / Don't

- Do keep narration local only. Don't add a server row, server address, or a new
  Settings section.
- Do keep 17 as both Not downloaded and first-time setup. Don't add a separate
  onboarding screen.
- Do make destructive actions icon-only (`Remove sample`). Don't use text
  buttons for them.
- Don't add explanatory or reassurance lines beyond the copy listed above.
- Do reuse the 07 shell for preparation errors; don't design a new error page.
