# Dialogos design handoff

A design contract for a coding agent. It describes the feature and each component
precisely enough to build them to match the design. There is no product narrative here.

## How to read it

- `features/<NN-name>.md` is the contract for a screen: states, layout, components,
  copy, interactions, edge cases.
- `components/<Name>.md` is the contract for a component: anatomy, dimensions,
  tokens, states, behavior, accessibility.
- `refs/<NN-name>/` holds the evidence:
  - `screen.html` is the exact reference markup. Measure from it.
  - `light.png` / `dark.png` are the visual targets at 2×.
- `tokens.json` holds the light and dark values. Light and dark are one design:
  the same layout and type, only the tokens change.
- `manifest.json` maps features and components to their files and frame ids.

If a spec and the markup disagree, the markup is the measurement source and the
spec is the intent. Report the conflict rather than choosing silently.

## Status

Samples only, for format review:

- Component: `VoiceOrb`
- Features: `02-reader`, `local-narration` (screens 07, 08, 17–26)

The rest of the screens are not written yet.
