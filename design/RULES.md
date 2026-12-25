# Dialogos design rules

Rules for designing any Dialogos frame. These are binding and will be turned
into a skill.

## Copy

- **Never add explanatory, reassurance, privacy or disclaimer lines to a frame
  unless explicitly asked.** Frames carry only the copy the user asked for or
  that is essential to the task. Do not add footer notes or helper sentences such
  as "Stored on this phone only…", "Saved with a link back to…", "Chapter
  headings drive navigation…", "The file stays on this phone…", or "Paragraph
  text goes only to your laptop server…".

## Local narration

- Narration runs on the phone only: no Server mode, no server address, no
  "Laptop TTS server" section. Do not add a new narration section to Settings;
  keep the existing Narration group (Narration speed, Voice sample, Model).
- Model status and first-time setup share one small bottom sheet over dimmed
  Settings (17–20). Not downloaded (17) is the first-time setup state.
- Voice sample (21–24) covers empty, recording, review, and replace. Destructive
  actions are icon-only buttons with an `aria-label`, not text labels.
- Preparation errors (25–26) reuse the 07 Preparation layout with the failed
  stage, a danger message box, and one bottom action. Danger uses `--danger`
  and `--danger-soft`.
