# Dialogos design

Current design package for the Dialogos app. Canvas:
https://doop.design/c/Tui4bwIhIG

Two themes of one interface — **Light mode** and **Dark mode**, 25 screens each.
Same layout and type; only the palette tokens swap.

## What is here

| Path | What it is |
| --- | --- |
| `export/` | Final export: `light/` and `dark/` 2× PNGs (780×1688), three PDFs, `tokens.css`, `tokens.json`, zip, and `export/README.md` with all frame links. |
| `handoff/` | Design-contract package for a coding agent: manifest, tokens, component and feature specs, reference markup and images. Samples only so far (`VoiceOrb`, `02-reader`, `local-narration`). |
| `fonts/` | Self-hosted typefaces: `Inter-Variable.woff2`, `Newsreader-Variable.woff2`, `Newsreader-Variable-Italic.woff2`, and `fonts.css` with the `@font-face` rules. SIL OFL. |
| `RULES.md` | Binding design rules (copy discipline, parity, type, approvals). |
| `design/export/README.md` | Screen list with light and dark frame links and export notes. |

## Screens (25 per theme)

01 Library · 02 Reader · 03 Selection · 04 Explain · 05 Ask · 06 Player selection ·
07 Preparation · 08 Settings · 09 Import · 11 Contents · 12 Player ·
13 Notes · 14 Note detail · 15 Save note · 16 Transcript ·
17 Model · Not downloaded · 18 Model · Downloading · 19 Model · Ready ·
20 Model · Failed · 21 Voice sample · Empty · 22 Voice sample · Recording ·
23 Voice sample · Review · 24 Voice sample · Replace ·
25 Preparation error · Missing model · 26 Preparation error · Missing voice sample

The numbering keeps the existing hole at 10. Screens 17–26 are the
local-narration round: narration is local only, so Settings has no server
address, server mode, or laptop server section. Its Narration group holds
Narration speed, Voice sample, and Model; the Model sheet (17–20) and Voice
sample screen (21–24) cover their states, and 25–26 reuse the 07 Preparation
layout with a danger message and one fix action.

## Reading order for a coding agent

1. `export/README.md` and `RULES.md`.
2. `export/light/NN-slug.png` for the visual target.
3. `handoff/` for the contract format and current sample specs.
4. `fonts/fonts.css` and `export/tokens.css` for type and palettes.

## Earlier-round files

`frames/`, `screens/`, `dialogos-screens.pdf`, `frames.json`, `tokens.css`,
`tokens.json`, `components.md`, `components.json`, and the old long `README`
were the previous single-theme direction. They are superseded by `export/`,
`handoff/`, and `fonts/`; they are kept only as history. The 13 component
frames on the Doop Components page are from that same earlier round.

The agent-facing build rules and Doop workflow are kept in the
`agent-skills` repository under `skills/dialogos-design/`.
