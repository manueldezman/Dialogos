# Dialogos — design handoff

This folder is the complete, self-contained handoff of the Dialogos visual redesign from the Doop canvas **Tui4bwIhIG** ("adeleke's first canvas"). It was generated from the live canvas on 2026-12-18.

- **Canvas (for people):** https://doop.design/c/Tui4bwIhIG
- **All 15 frames:** `dialogos-screens.pdf` (one frame per page, vector, selectable text)
- **Canvas status:** every frame is `Ready for review` on Doop — reviewed, not yet human-signed-off. If the owner has flipped frames to `Approved`, that is the sign-off to build.

## For the coding agent: start here

| Path | What it is | How to use it |
| --- | --- | --- |
| `screens/NN-*.png` | 2× exports (780×1688) of every frame, in flow order | **The visual target.** Look at the PNG for the screen you are building before writing UI. |
| `frames/NN-*.html` | The exact HTML + CSS of every frame (self-contained except Doop tokens) | **The spec for layout, spacing, type sizes, colors, copy and motion.** Read it for exact values and `@keyframes`. Port it — do not paste it (see "Doop-only bits" below). |
| `tokens.css`, `tokens.json`, `tokens.md` | Canvas design tokens (colors, fonts, weights, type scale, radii, spacing) | **The source of truth for the theme.** Replace the current light palette in `src/theme.ts` with these. `tokens.css` is drop-in CSS variables; `tokens.json` is structured. |
| `components.md`, `components.json` | The 13 shared mock components (StatusBar, TabBar, Button, Badge, ProgressBar, PlayButton, SectionLabel, SearchField, Toggle, Waveform, DocRow, SettingRow, **VoiceOrb**) | Reference for look and props when building the React Native component library. |
| `frames.json` | Frame ids, names, canvas URLs, status, file paths | Cross-reference between local files and the live canvas. |
| `dialogos-screens.pdf` | All 15 frames in one PDF | Quick overview / attaching to an issue or PR. |

**Doop-only bits in `frames/*.html`:** `<doop-use component="Name" …>` tags are instances of the shared components (they are plain HTML/CSS in `components.json`), and `var(--token)` variables come from `tokens.css`. Everything else in the frames — layout, type, colors, copy, shadows, `@keyframes` — is real CSS you can lift directly. Icons are inline SVGs (stroke width 1.7–1.9, round caps/joins) and should become `react-native-svg` components or equivalent vector icons.

**What the redesign changes in this repo**

1. The app currently uses a **light** palette in `src/theme.ts` (`#F6F1E7` ground, `#1F5C52` green accent). This design replaces it with a **dark listening-room** palette and an **apricot ember** accent. Every screen, including ones outside this folder's frames, should take colors from the new tokens.
2. Three font families replace the system font: **Source Serif 4** (display, answers, book text), **DM Sans** (UI), **JetBrains Mono** (eyebrows, counters, metadata). None are bundled yet; load via `expo-font` with font files or the matching `@expo-google-fonts/*` packages. Weights used: Source Serif 4 300/400/500, DM Sans 400/500/600, JetBrains Mono 400/500.
3. New UI territory: Reader text selection with a context card, the silent **Explain** sheet, and the voice **Ask** sheet. The app already has voice conversations with document retrieval (see `README.md`); **Explain** (a one-shot, silent LLM answer grounded in the selected passage + surrounding pages) is new and needs an implementation decision.
4. The Preparation screen's three-row stage list is replaced by **one morphing stage line**. Reader gains a **page-turn** transition and an **Ask / Explain** path from selected text. Player's Ask entry point is the `Ask the book` pill.
5. New document features beyond PDF: format detection with a processor per format, a normal-reading EPUB view, chapter contents, an audiobook player that keeps the original audio and syncs companion text, and Notes with source-linked saved points. The five-paragraph audio availability rule is internal plumbing, not a screen.

**Screens are 390×844 Android logical px.** Status bar (44px) and home indicator in the frames are Doop mock components — use the real Android system bars / safe areas. Tab screens use 20px side gutters; bottom sheets use 22px.

---

## Design direction

- **Mood:** Brew's dark listening room after dark + Resurf's light editorial serif. Warm near-black ground, not pure black; cream "paper" for the book page; one warm lamp-like accent.
- **One accent only:** apricot ember `#FF9A62` for primary actions, progress fills, the live word, focus highlights and the currently spoken phrase. Everything else is ink / muted / faint on dark surfaces with hairline borders (`#2B2924` at 1px).
- **Type as hierarchy:** big, tight, light serif for titles and numbers; quiet mono uppercase eyebrows with wide tracking; DM Sans for controls and UI body.
- **Shape:** pills (`999px`) for chips/buttons/transport circles; cards 16–24px radius; sheets 26px top radius. Soft deep shadows, no hard drop shadows on text.
- **Motion:** everything enters with the same easing `cubic-bezier(.32,.72,0,1)` — short rise + fade; loops are slow and calm. Only the live audio matters (waveforms, pulsing dots, breathing play ring).
- **Content:** real books and real passages — Marcus Aurelius (George Long), Plato (Benjamin Jowett), Sun Tzu, Seneca, Cal Newport — and real counts. No lorem ipsum, no emoji, no gradient text. Icons are 1.7–1.9px stroke SVGs.

---

## Shared voice orb (Reader + Player)

The same floating button component, `VoiceOrb`, sits on the **Reader** and **Player** screens. It is not a separate screen.

- **Look:** 54px apricot ember orb in a 64px touch target (above the 48px minimum). Idle: **microphone glyph** + a slow breathing halo, so it reads as “tap to talk” rather than “audio is playing”. Listening: stop square + two pulsing rings; the bubble above reports `● Live` + timer and the context line.
- **Placement:** it appears on all four reading/listening surfaces, always in a margin clear of that screen's controls. PDF Reader and EPUB Reader — right edge, 12px inset, 520px down (above the listen bar / reading-progress card). Player — left edge, 12px inset, 204px down (beside the cover). Audiobook Player — left edge, 154px down (beside the compact cover, above the transport). Each is a `<doop-use component="VoiceOrb" state="idle">` instance wrapped in `.voice-slot` (absolute positioning).
- **Behaviour:** tap to start listening, tap again to stop. Press-and-hold drags it; on release it snaps to the nearest left/right edge at a 12px inset and the position is remembered across launches (per screen, so it never lands on that screen's controls). Vertical drag is clamped inside the safe band: below the app bar, above the TabBar and the listen bar (PDF Reader) / reading-progress card (EPUB Reader) / transport + utility pills (Player, Audiobook Player). Never covers the TabBar, listen bar, transport controls, progress card or the selection card.
- **Context:** Reader uses the highlighted passage when one is active (the selection card's Ask is the full-conversation path); otherwise the open page/paragraph. Player uses the current paragraph and book. The context travels with the session.
- **Reset:** long-press the orb for **Reset position**. Resets to the default edge/height.
- **States not drawn:** the orb's live context bubble, drag preview and reset menu are behaviour, not separate mocks; the full voice transcript is the **Reader — Ask** sheet.

---

## Tokens

Full table in `tokens.md`; values below.

### Color

| Token | Hex | Role |
| --- | --- | --- |
| `--color-ground` | `#0E0E0C` | App background / listening room |
| `--color-surface` | `#161613` | Cards, sheets, controls |
| `--color-raised` | `#201F1B` | Inputs, chips, secondary buttons, user bubble |
| `--color-line` | `#2B2924` | Hairline borders and dividers |
| `--color-ink` | `#F4F0E6` | Primary text — and the paper color of the Reader page |
| `--color-muted` | `#A6A092` | Secondary text, metadata |
| `--color-faint` | `#6E6A60` | Tertiary labels, inactive icons, decorative ticks |
| `--color-accent` | `#FF9A62` | Apricot ember: primary actions, progress, live word, highlights |
| `--color-accent-ink` | `#14120C` | Text/icons on accent fill |

Contrast (computed): accent on ground **9.25:1**, accent-ink on accent **8.96:1**, ink on ground **16.98:1**, muted on ground **7.42:1**, muted on surface **6.96:1**, accent on surface **8.68:1**. `faint` is only **3.58:1** on ground / **3.36:1** on surface — it is used for mono labels, timestamps and inactive glyphs; for any real body copy use `muted` or `ink`, and consider lifting `faint` if it carries required information.

Soft accent tints are made with `color-mix(in srgb, var(--color-accent) N%, transparent)` / over `--color-surface` (5–14%); the equivalent in RN is an RGBA accent with alpha. Shadows are plain black at low alpha.

### Type

| Token | Value | Notes |
| --- | --- | --- |
| `--font-display` | `"Source Serif 4", Georgia, serif` | Book titles, page display, answer copy, big numbers |
| `--font-ui` | `"DM Sans", system-ui, sans-serif` | Controls, labels, body UI |
| `--font-mono` | `"JetBrains Mono", ui-monospace, monospace` | Eyebrows, counts, metadata, timestamps |
| `--weight-light` / `regular` / `medium` / `semibold` | 300 / 400 / 500 / 600 | Display serif 300; book/answer serif 400; UI labels 500 |
| `--text-display` / `title` / `heading` / `lead` / `body` / `small` / `micro` | 42 / 30 / 21 / 17 / 15 / 13 / 11 | Library hero 42; Player cover title 31; sheet titles 23; prep big % 88; see screens for exact local sizes |
| `--leading-display` / `title` / `body` | 1.02 / 1.15 / 1.5 | |
| `--tracking-display` / `label` | -0.03em / 0.12em | Tight serif display; wide mono eyebrows |

Mono eyebrow pattern used across screens: `font-family: mono; font-size: 8.5–10px; font-weight: 500; letter-spacing: .10–.17em; text-transform: uppercase`.

### Radii & spacing

`--radius-sm: 10px`, `--radius-md: 16px`, `--radius-lg: 24px`, `--radius-full: 999px`.
Spacing scale: `4, 8, 12, 16, 20, 24, 32, 40` (`--space-1` … `--space-10`). Screen gutter 20px; card padding 16–20px; sheet padding 22px; card-to-card gap 12–18px.

---

## Screens

Order follows the reading flow. Frame ids link to the live canvas (`https://doop.design/c/Tui4bwIhIG?frame=<id>`).

### 01 · Library — `01-library.png` · frame `nFlWW-9loW`

- **Top line:** eyebrow "Good evening, Adeleke" (muted mono), right: "14 DOCS" + 36px round **Notes** button (bookmark glyph) + 36px round import button with plus.
- **Hero (42px light serif, tight):** "Your library," then a rotating second line in `muted`: "read aloud." → "in your voice." → "word by word." (12s loop in the mock, each line visible ~4.8s; see `frames/01-library.html` `.hero-rot` / `@keyframes rot`).
- **Lead:** "Every book, read aloud — in your voice or its own."
- **SearchField:** "Search documents, authors, chapters" with magnifier and filter glyph.
- **Continue listening card** (surface, 24px radius, faint accent radial wash top-left): header "Continue listening" (accent mono) / "5h 40m left"; accent book tile "Marcus Aurelius / Meditations"; title "Meditations" 30px serif; author muted; progress bar 15%; meta "1h 02m of 6h 42m" / "15%"; circular PlayButton md on the right.
- **Recent documents** section label (mono eyebrow + hairline rule). DocRow list with 42×54 cover tiles, serif title and mono meta (format · pages · duration), trailing control:
  - The Art of War — "EPUB · 68 pp. · 2h 14m" — progress 40%
  - On the Shortness of Life — "PDF · 34 pages · 1h 08m" — progress 15%
  - Deep Work — "PDF · 296 pages · 7h 40m" — `Preparing` badge
- **TabBar** Library active.

### 02 · Reader — `02-reader.png` · frame `jIsX1LZuv9`

- **App bar:** round "Aa" text-settings button; centered title "Meditations" + page line "Page 34 of 212"; right: bookmark (active, accent) and more.
- **Paper:** 340×530 cream (`--color-ink`) page with 4px radius, deep shadow, 30/32px padding. Running head "Marcus Aurelius / Meditations", kicker "The Fourth Book", big serif "Book Four" (36px), short rule, 2 paragraphs of real Meditations text with drop cap. The spoken sentence is underlined with a 62%-accent highlight wash (`.speak`) and the live word ("places.") is bold. Page footer: "George Long, trans." and page number "34" with an accent dot.
- **Listen bar** (350px card above the TabBar): sm PlayButton, "Listen from page 34" serif 19px, "1h 02m / 6h 42m" mono with accent "15%", ProgressBar 15%.
- **Voice orb:** `VoiceOrb` at the lower-right edge of the page (see "Shared voice orb" above), above the listen bar and clear of the live sentence.
- **TabBar** Reader active.
- **Motion — 10s page-turn demo loop** (implement as a real swipe page turn, not a loop):
  - 1.3–3.0s: translucent 30px touch dot (with trail + ripple) glides from right `(282,452)` to left `(52,452)` over the lower page — the swipe gesture.
  - 1.5–3.0s: page 34 (`.sheet-a`, `transform-origin: left center`, `perspective: 1600px`, `backface-visibility: hidden`) lifts from `rotateY(0)` to `rotateY(-7deg)`.
  - 3.0–4.25s: flips to `rotateY(-180deg)` with `cubic-bezier(.55,.05,.3,1)`; page 35 underneath becomes visible at 3.0s; shading overlays darken (`.a-shade` to 0.85, `.b-shade` to 0.85 by 3.6s).
  - 4.25–7.3s: holds open on page 35 (Book Four continued: "A man cannot any whither retire better than to his own soul…", "By tranquillity I understand…", "Let these precepts be brief…", footer page 35).
  - 7.3–8.55s: page swings back to `rotateY(0)`; page 35 is hidden again at 8.6s.
  - Crossfades (3.8–4.2s, back 8.4–8.65s): app bar "Page 34 of 212" ↔ "Page 35 of 212", listen-bar "Listen from page 34" ↔ "from page 35".
  - The page tucks under the app bar and listen bar (`z-index` on chrome) — see `.appbar{z-index:6}`, `.listenbar{z-index:6}`.

### 03 · Reader — Selection — `03-reader-selection.png` · frame `PakPCcqDuF`

The state after long-pressing / selecting text on page 35.

- **Focus mode:** everything on the page except the selected passage is blurred (`blur(1.7px)`) and dimmed to 34%; the unselected remainder of the selected paragraph fades to 30% ink. The selected sentence stays crisp with an apricot highlight wash (`accent` at 42%), radius 2px, weight 500:
  > "By tranquillity I understand a decent orderly disposition and carriage, free from all confusion and tumultuousness."
- **Bottom context card** replaces the listen bar (350px, surface, 20px radius, shadow, 11/14/12px padding):
  - Meta row: accent dot + "16 words selected" (mono 9px) + 18px clear `×`.
  - Actions row (44px tall, radius 13px, 7px gaps): **Explain** (accent fill, accent-ink text, sparkle icon), **Ask** (raised surface + line, waveform icon), **Save to notes** (accent-tint surface, bookmark icon) — opens the Save to notes sheet (frame `15`).
  - Secondary row (32px, 7px gap): **Copy quote** and **Share quote** as quiet outlined buttons.
- Rationale: the action bar is a bottom card rather than a floating popup so it never covers the passage on a phone and sits in thumb reach. The blur is the "keep focus on the selection" treatment; the same treatment (fuller blur) is intended for exported quote/share cards.
- App bar says "Page 35 of 212". The paper is 340×482 so the taller card still clears the page and the TabBar.

### 04 · Reader — Explain — `04-reader-explain.png` · frame `NvrB2yH9Zd`

The silent, on-screen answer. A bottom sheet (top at y=330, 514px tall, 26px top radius, surface with a 5% accent wash fading out by 150px) rises over the blurred page; the visible page strip above is blurred/dimmed (same `focus-off` treatment).

- **Header:** 40px accent-tinted sparkle tile; eyebrow "Explain · silent" (accent mono); title **"The quiet you carry"** (23px serif); 34px close button.
- **Quote card:** raised surface, 15px radius, accent left bar. Top row "You highlighted" (accent) / "Meditations · p.35" (faint); serif quote in full.
- **Answer** (Source Serif 4, 14.3px, line-height 1.52, ink at 92%; 3 paragraphs, 7px gaps):
  1. "For Marcus Aurelius, tranquillity is not a quiet room. It is the state of a mind that is not being pulled in several directions at once."
  2. "“A decent orderly disposition and carriage” means your judgments and your actions line up. You meet what happens without panic or complaint, so nothing inside is trying to escape."
  3. "That is why you can retire into yourself anywhere. The sea-shore is only a picture of the calm you are able to carry with you."
- **Footer** (hairline divider, 13/18px padding): left chips **Simpler** (− icon) and **Deeper** (+ icon) — 35px pills, surface, muted text; right **"Ask about this"** pill (waveform icon, accent text, accent 11% fill, accent-42% border) → opens the Ask sheet.
- Purpose: a one-shot LLM explanation grounded in the selected passage plus surrounding pages, for moments when you cannot or do not want audio. The exact answer text is illustrative copy.

### 05 · Reader — Ask — `05-reader-ask.png` · frame `T1v5Re7mrN`

The spoken conversation. Same sheet geometry over the blurred page.

- **Header:** accent tile with waveform icon; eyebrow "Ask · voice"; title **"Talking it through"** (23px serif); timer pill with pulsing accent dot `0:38`; 34px minimize chevron button (dismisses the sheet while keeping the conversation running — reading continues and the session stays live).
- **Pinned quote strip:** one-line preview `“By tranquillity I understand a decent…”` with accent left bar and `p.35` on the right.
- **Transcript:**
  - You (right-aligned): "So tranquillity is something I make, not something I find?" — 13px DM Sans in a raised bubble (radius 16/16/5/16).
  - Dialogos (left-aligned, accent mini-waveform + "DIALOGOS"): "Yes. The quiet is in the ruling part of the mind, Marcus keeps saying. The places we run to are only a picture of it. **If the mind is ordered, you carry the quiet with you.**" — 14.5px serif; the text currently being voiced is accent, matching the Player's live word.
- **Live voice:** 31-bar accent waveform (heights bell-shaped, bars oscillate `scaleY(.28)→1` at .62–.96s, negative delays, soft accent glow behind) + status "● Dialogos is speaking".
- **Controls:** three 64px columns — **Mute** (48px raised circle, mic icon), **End** (58px accent circle with dark stop square, 12px accent glow shadow), **Type** (48px raised circle, keyboard icon) — each with 8.5px mono uppercase label. Type is the silent fallback.
- Entry from Explain "Ask about this", from the selection card's Ask button, and from the Player's "Ask the book" pill (whole-book context).

### 06 · Player — `06-player.png` · frame `Qj2j14nnjf`

- **App bar:** minimize chevron (down), "Now playing" (accent eyebrow) / "Book Four · Page 34", more button.
- **Cover tile** 200×268 in accent with accent-ink: "Marcus Aurelius / IV", small line-art sunrise/bookplate SVG, title "Meditations" 31px serif, footer "The Fourth Book / 212 pp.", inset hairline frame and spine gradient.
- **Narrating now** (centered, 18px serif, 350px): "They seek for themselves private retiring places, as country villages, the sea-shore, mountains; yea thou thyself art wont to long much after such places." — live word "places." accent 500.
- **Waveform:** 36 animated bars, played portion accent, rest hairline; times "10:52" (accent) / "7:50 left in chapter" / "18:42" (mono 10px).
- **Transport:** previous-chapter round button, large PlayButton (pause state, slow breathing ring), next-chapter round button.
- **Utility pills** (bottom, above TabBar): `1.25×`, `Sections` (list icon), and `Ask the book` (accent-outline pill with chat/waveform icon) → voice Ask with the whole book in context.
- **Voice orb:** the same `VoiceOrb` component, snapped to the left edge beside the cover (see "Shared voice orb" above), clear of the transport controls and utility pills.
- **TabBar** Player active.

### 07 · Preparation — `07-preparation.png` · frame `YKyYWqClZC`

- **Doc head:** "Deep Work" (38px light serif) + "Cal Newport · 296 pages" (mono 10.5px) + `Preparing` badge (active).
- **Overall progress card** (surface with 10% accent wash at top-left, 24px radius):
  - "Overall progress" eyebrow + right stage label "Stage 1/2/3 of 3".
  - Big accent serif percentage, 88px: 07% → 15% → 24% → 32% → 40% → 49% → 57% → 64% → 71% → 80% → 89% → 97% → 100%.
  - Hint line: "Lifting text from the PDF" → "About 18 minutes left" → "About a minute left" → "Narration is ready to play".
  - Overall bar fills 0→15→64→100.
  - Captions row: "296 pages parsed into Markdown" → "142 of 218 paragraphs voiced" → "Matching words to audio" → "218 of 218 paragraphs timed"; right side: "On this phone" → "Pocket TTS" → "Deepgram".
- **Single morphing stage line** (surface card, 22/18px padding, 2px accent bar on the left; 36px row): one line where the same spot changes in place. Each stage shows a mono step number (`01/02/03`), serif name 24px, inline progress bar, and a right value slot with ticking mono percentage that swaps for an accent check disc when done; the name dims to muted on completion.
  1. **Text extraction** — 44% → 87%; check pops at 1.88s.
  2. **Audio generation** — 12% → 23% → 33% → 44% → 55% → 64%; no check needed (moves on at 64%).
  3. **Word timestamps** — 17% → 35% → 54% → 72% → 93% → 100%; check pops at 13.95s; holds, then loop restarts.
- **Server card:** server glyph, "Laptop TTS server" / "192.168.1.24:3000 · my-voice", `Connected` badge (ready tone); sits directly above the privacy note (pushed to bottom via auto margin).
- **Privacy note:** lock icon + "Paragraph text goes only to your laptop server. Finished audio and the PDF stay on this phone."
- **Footer:** "Finished steps stay saved. Pause any time and resume." + full-width primary pill "Pause preparation"; home indicator.
- **Motion — 16s synced demo loop** (all timings in seconds; exact keyframes in `frames/07-preparation.html`):
  - App bar subtitle: "Step 1 of 3 · Text" (0.05–3.95) → "Step 2 of 3 · Audio" (4.0–10.42) → "Step 3 of 3 · Timing" (10.5–15.88).
  - Phase A **0–4.0s** Text extraction: row visible; stage bar 0→100% over 0.3–1.65s; overall 07→15% over 1.15–3.62s; row slides out 3.5–3.95s.
  - Phase B **4.0–10.5s** Audio generation: row slides in 4.0–4.5s; stage bar 0→64% over 4.6–10.0s; overall bar 15→64% over 4.3–10.0s; big % ticks 24/32/40/49/57/64; row out 10.05–10.5s.
  - Phase C **10.5–16.0s** Word timestamps: row in 10.5–11.0s; stage bar 0→100% over 11.2–13.9s; overall bar 64→100% over 11.2–13.9s; big % ticks 71/80/89/97 at 0.6–0.65s each, then 100% 13.78–15.62s; done state (check, muted name, "Narration is ready to play", "218 of 218 paragraphs timed", "Deepgram") from 13.95s; row out 15.5–15.95s; loop.
  - Row transitions: incoming row rises from +14px, outgoing rises to −10px, 0.45–0.5s each. Percentage ticks slide ±10px/±14px with 0.12–0.16s fades. Check pops scale .35 → 1.16 → 1 over ~0.32s.
  - In the real app this is **state-driven** from the actual preparation pipeline (extract → Pocket TTS audio → Deepgram word timestamps); the 16s loop only demonstrates all three stages on the canvas.

### 08 · Settings — `08-settings.png` · frame `4H9rn_o8BO`

- **Header:** eyebrow "Local preferences", h1 "Settings" (38px light serif).
- **Narration:** Narration speed (`1.0×`, accent) / "How fast the cloned voice reads"; Narration voice (`My voice`) / "Cloned from you by Pocket TTS".
- **Voice conversations:** Conversation voice (`Asteria`) / "Used when you ask the book by voice"; Deepgram API key (key glyph pill `dg_••••3f9a`, faint) / "Timestamps and spoken answers".
- **Laptop TTS server:** Pocket TTS server / "192.168.1.24:3000 · http" / `Connected` badge (ready).
- **Playback:** Resume where you left off / "Continue at the exact word after a break" / Toggle on.
- **Note** pinned near bottom: "**Stored on this phone only.** No account, no sync. Keys are used only when you start a narration or a conversation."
- Section labels: mono eyebrow + hairline rule. Rows: title 14px 500 ink, sub 11.5px muted, trailing value mono 11px or chevron.
- **TabBar** Settings active.


### 09 · Import — Format detected — `09-import.png` · frame `xfaB5KZVpF`

The import step that runs before a document enters the library. A bottom sheet (top at 232px) rises over the dimmed Library.

- **Header:** accent document tile; eyebrow "Import"; title **"Ready to add"** (25px serif); 34px close.
- **File card:** mini accent cover; "Meditations.epub" serif 19px; "2.4 MB · 212 pp." mono; accent dot + "EPUB detected".
- **Format rail:** `PDF · EPUB · HTML · TXT · Audio`; EPUB is active (accent tint + dot). This is a detected state, not a picker.
- **What happens next** (one processor per format):
  - **Chapters from the book's contents** — 14 chapters keep their own names and order.
  - **Reading order and styling kept** — spine order, original fonts and images preserved.
  - **Read now, narrate later** — open it straight away, or prepare voice narration.
- **Footer:** primary **Add to library**; "The file stays on this phone. PDF, HTML, TXT and audiobooks use their own readers and processors."
- **Format rules behind the sheet:** PDF uses embedded text with OCR for scanned pages; EPUB reads its content, navigation and styles; HTML preserves headings; TXT extracts paragraphs and detects chapter headings; audiobook audio is kept as the original performance and is never sent to Pocket TTS.

### 10 · Reader — EPUB — `10-reader-epub.png` · frame `ZFybE7pIJs`

Normal on-screen reading of extracted content, with no narration started. It is the **same Reader language as the PDF screen**: same app-bar circles, same 340×530 cream paper book page, same bottom card geometry. Only the content and the footer source are EPUB's own.

- **App bar:** round Contents button (list glyph) on the left; centered "The Republic" / "Chapter 7 of 10"; Aa text settings and kebab on the right.
- **Paper page** (identical sheet to the PDF Reader): 340×530 cream page, 4px radius, 30/32/26px padding, deep shadow.
  - Running head "Plato" / "The Republic"; mono kicker "Book VII"; 36px serif title **"The Cave"**; short rule.
  - Body: the opening of Republic Book VII (Jowett) in 12.4px Source Serif 4 at 1.66 leading, 88% ink, with the dark drop cap. Two paragraphs, trimmed so they clear the orb.
  - Footer: "Benjamin Jowett, trans." and **64%** with the accent dot — chapter progress in place of a fixed page number, since EPUB text reflows.
- **Reading progress card** replaces the listen bar until narration exists (same 350px surface card, 24px radius, 13/16px padding): serif 19px "64% of The Republic", mono row "Book VII of 10" / accent "64%", ProgressBar 64. This is reading progress, not audio progress.
- **Voice orb:** the shared orb at the right edge, 520px down — the exact spot it occupies on the PDF Reader — clear of the copy and the card.
- **TabBar** Reader active.
- **Why it matters:** reading is a first-class path. The same extracted text that feeds narration also feeds this view, search and word sync; opening a book never requires preparing audio first.

### 11 · Reader — Contents — `11-reader-contents.png` · frame `dfIgh8MvVA`

Chapter navigation for the open document, presented as a sheet over the blurred reader (top at 224px).

- **Header:** accent list tile; "Contents · 10 chapters" / **"The Republic"**; close.
- **Source line:** accent dot + "Chapters from the EPUB's navigation"; right "Jump to".
- **List:** 01–10, Book I–X, each with its start percentage. The current row (**Book VII**, 64%) is accent-tinted with an inset accent bar, the subtitle "The Cave" and a live dot; the rest are quiet rows with hairline separators.
- **Footer note:** "Chapter headings drive navigation. EPUB contents and audiobook markers are used when present; TXT and HTML headings are detected when not."
- **Rule:** chapters are for navigation only. Audio generation and timestamps stay paragraph-level, so a chapter list never blocks playback.
- **Used by:** the EPUB Reader's Contents button and the audiobook Player's Chapters pill.

### 12 · Player — Audiobook — `12-player-audiobook.png` · frame `bSa7wuK-zX`

The separate audiobook path: the file's own performance, with text that follows it. This is not Pocket TTS narration.

- **App bar:** minimize chevron; accent "Now playing" / "Audiobook · Original audio"; more.
- **Compact cover:** 108×144 accent cover ("Plato / VII", sun-over-cave line art, "The Republic", "Book VII / Unabridged"); title "The Republic" 24px serif; meta "Plato · Book VII · 11h 18m".
- **Synced text card:** accent dot + "Synced text"; right "Companion EPUB". One paragraph of the real Republic text; the current word **"enlightened"** is accent with a soft accent wash. The rest stays ink at 82%.
- **Waveform & times:** "2:14:08" (accent) / "Book VII · 4:52 left" / "2:19:00".
- **Transport:** previous chapter, large pause PlayButton, next chapter.
- **Utility pills:** `1.0×`, `Chapters`, `Ask the book` (accent outline).
- **Voice orb:** shared orb at the left edge beside the cover, clear of the transport and pills. **TabBar** Player active.
- **Source rules:** Deepgram pre-recorded transcription supplies the transcript and word timestamps. With a companion document, the reader displays that document's text and aligns the recognised words to it; audiobook-only uses the transcript for display. Either way the audio stays the original file.

### 13 · Notes — `13-notes.png` · frame `IXPUXzFMTC`

Notes collect saved passages across documents, designed as an **editorial index** rather than a grid of equal cards. The books and note names shown are illustrative content — Notes are general-purpose, not only for research. Entry point: the Notes icon in the Library top bar.

- **Top bar:** round back button; **New note** accent pill with plus.
- **Header:** eyebrow "All notes" with right-aligned mono "4 notes · 12 points"; h1 **"Notes"** (40px light serif); sub "Passages you kept, with your thoughts beside them."
- **Featured latest note** (one accent-washed 22px card, accent-28% border, 16/17/14px padding, soft radial glow):
  - Mono "Latest note" with live accent dot / "Today".
  - Title **"Attention & solitude"** 27px serif.
  - Full quote in 16px serif with an accent opening quote: "By tranquillity I understand a decent orderly disposition and carriage, free from all confusion and tumultuousness."
  - Footer: stacked mono "3 POINTS · 2 DOCUMENTS" / "MEDITATIONS · DEEP WORK" and a 34px accent-tint round arrow on the right. Tapping the card opens the note.
- **More notes** section label (mono eyebrow + hairline rule). The other three notes are **quiet open rows**, not boxes, separated by hairlines:
  - **The cave and the light** — Dec 12 — "The prison-house is the world of sight…" — 4 points · 2 documents — The Republic · Meditations.
  - **Strategy & restraint** — Dec 8 — "To secure ourselves against defeat…" — 2 points · 1 document — The Art of War.
  - **On time & mortality** — Dec 3 — "It is not that we have a short time to live…" — 3 points · 2 documents — On the Shortness of Life · Meditations.
  - Row anatomy: 21px serif title with mono date on the right; one-line serif quote preview in 72% ink; stacked mono meta (point/document counts above document names); 14px chevron. No pills, no tag chips.
- **Footer:** lock glyph + "Saved on this phone only".
- Point count is the number of saved passages; documents are counted uniquely. The full list scrolls; the latest note is promoted to the feature card.

### 14 · Note detail — `14-note-detail.png` · frame `Pl9NBWHrld`

One note as a single notebook page: **one continuous list divided by hairlines**, never cards nested inside cards. The source passage stays visually distinct from the reader's own comment.

- **App bar:** round back button; centered "Note" / "Saved points"; kebab for rename, edit and delete note.
- **Header:** **"Attention & solitude"** (34px light serif); mono meta "3 points · 2 documents · Updated today".
- **Sort control:** quiet text tabs on a hairline, not pills — label "Order", then **Oldest first** (active: accent text + 2px accent underline — the default order added), **Newest**, **By document**.
- **Point anatomy** (each point separated by a hairline, no box):
  - **Source row:** 30px accent monogram tile (serif "M" or "D", accent-12% fill, accent-30% border); document title in 12.5px DM Sans; mono author/book/page line; on the right a 30px accent round open-source arrow (reopens the document at that passage) and a kebab for editing or deleting the point.
  - **Quote:** 16px serif at 1.46 leading, 94% ink, with an accent opening quote. No left bar, no wash.
  - **My note:** indented under a 2px accent-46% left rule; mono **MY NOTE** label with an accent dot; comment in 12.3px DM Sans at 1.48 leading, 84% ink. Serif quote vs sans comment plus the rule and label keeps them clearly separate.
  - Points shown:
    1. Meditations · Marcus Aurelius · Book IV · p. 34 — "By tranquillity I understand a decent orderly disposition and carriage, free from all confusion and tumultuousness." — **MY NOTE** "Tranquility is a discipline of ordering the mind, not a retreat from the world."
    2. Deep Work · Cal Newport · p. 112 — "Clarity about what matters provides clarity about what does not." — **MY NOTE** "Same move as Marcus: decide what deserves attention before the day decides for you."
    3. Meditations · Marcus Aurelius · Book IV · p. 35 — "At what time soever thou wilt, it is in thy power to retire into thyself, and to be at rest, and free from all businesses." — **MY NOTE** "A retreat you can take anywhere — no country village required."
- **Footer:** ↗ glyph + "Open a source at the exact passage".
- **Rules:** source passage, document and location are stored with the point; the comment is a separate field; deleting a point or note never deletes the source document; source links survive app restarts and fall back gracefully if the document is gone.

### 15 · Save to notes — `15-save-note.png` · frame `S2BvMWAnzc`

The sheet opened by **Save to notes** on the Reader selection card. It appears over the dimmed, blurred selected page (bottom-anchored, top around 330px).

- **Header:** accent bookmark tile; "Save passage" / **"Save to notes"**; close.
- **Selected passage:** mono meta row "16 words selected" (accent) / "Meditations · p. 35" (faint). Below it a **cream paper slip** — a clipping from the same book paper as the Reader: 6px radius, accent left edge, deep shadow, 15px serif dark text, with the selected sentence under an accent highlight wash that echoes the Reader's selection. This replaces the generic quote card and ties the saved passage to the page it came from.
- **Add to note:** label "Add to note" / "Choose one"; compact chips instead of a radio list — **Attention & solitude · 3** selected (accent tint, accent border, accent check disc), **The cave and the light · 4**, **Strategy & restraint · 2**, and a dashed accent **+ New note** chip. Chips wrap into two rows and cut the form height roughly in half.
- **Personal comment:** label "Personal comment" / "Kept separate from the quote"; focused field (accent-30% border, raised fill) with example "Tranquility is a discipline of ordering the mind, not a retreat from the world." and an accent caret. It is clearly a comment, not part of the quote.
- **Footer:** primary **Save to notes**; "Saved with a link back to Meditations, page 35."
- **Empty state:** if there are no notes yet, the chips reduce to the dashed New note chip, which asks for a note name first; after creation it returns to the comment field and saves the point.

---

## Cross-screen flows and state

```
Library ──import +──▶ Import sheet (format detected) ──Add to library──▶ Library
Library ──open PDF──▶ Reader (PDF pages, listen bar)
Library ──open EPUB──▶ Reader — EPUB ──Contents──▶ Reader — Contents ──chapter──▶ Reader — EPUB
Reader ──long-press text──▶ Selection (blurred page + bottom context card)
  Selection ──Explain──▶ Explain sheet (silent, one-shot)
  Selection ──Ask─────▶ Ask sheet (voice conversation, passage context)
  Selection ──Save to notes──▶ Save to notes sheet ──▶ Notes
  Selection ──Copy / Share──▶ copy quote / share quote card (rest of page blurred; not mocked)
  Explain   ──"Ask about this"──▶ Ask sheet
  Explain   ──Simpler / Deeper──▶ regenerate answer at another level (not mocked)
  Ask       ──minimize chevron──▶ Reader with session still live (not mocked: minimized bar)
  Ask       ──Type──▶ typed question in same thread (not mocked)
  Ask       ──End / Mute──▶ end / toggle mic
Player ──"Ask the book"──▶ Ask sheet (whole-book context)
Player ──Chapters──▶ Reader — Contents
Voice orb (Reader / Player) ──tap──▶ quick voice session; tap again ──▶ end
Voice orb ──drag──▶ snap to nearest edge; position remembered; long-press ──▶ Reset position
Library ──Notes icon──▶ Notes ──open note──▶ Note detail ──source link──▶ document at passage
Audiobook import ──▶ Player — Audiobook (original audio + synced companion text)
Library ──Deep Work row──▶ Preparation ──done──▶ Player / Library
```

**Explain vs Ask** is the key product distinction: Explain is silent, on-screen, one-shot, grounded in the highlighted passage + surrounding context; Ask is a spoken back-and-forth with the same material, with transcript shown for reading. Explain's primary color is the accent fill; Ask's sheet adds the live audio layer (waveform, pulsing dot, live spoken phrase in accent) and keeps the silent typing fallback. The floating **VoiceOrb** is the quick entry into a voice session from the Reader and Player without leaving the page. Audiobooks take the separate original-audio path, and Notes collect passages across all of these documents.

**Selection blur:** live selection uses gentle blur + dim (1.7px / 34%) so you keep a sense of where you are on the page; for share/quote cards the surroundings should be fully blurred while the quote stays sharp. A text share sends only the quote; blur applies to image/card exports.

---

## Motion spec

- **Easing:** primary `cubic-bezier(.32,.72,0,1)`; page flip uses `cubic-bezier(.55,.05,.3,1)`; drag lift `cubic-bezier(.3,.5,.4,1)`.
- **Entrance rise:** `translateY(14–18px)` + opacity 0→1, 0.75–0.85s, `both`; stagger 0.05–0.10s per block (see each frame's `.rise`, `.d1…d5`).
- **Sheet up (Explain / Ask):** `translateY(44px)` + fade → rest, 0.85s.
- **Reader page turn & Preparation loop:** tables above; exact CSS keyframes in `frames/02-reader.html` and `frames/07-preparation.html`.
- **Continuous audio motion (real, keep in app):**
  - Waveform bars: height percentages per bar (22–92%), animation `scaleY` breathing with negative delays (~0.14s stagger) in the shared `Waveform`; Ask's live voice bars use `scaleY(.28)→1`, .62–.96s alternate.
  - Live dot pulse: opacity 1→0.35 + scale 1→.8, 1.6s ease-in-out infinite.
  - PlayButton lg has a slow breathing ring (see `components.json`).
  - Mini waveform next to "Dialogos" in the transcript: 4 bars, 900ms alternate.
- **Library headline rotator:** 12s loop, three spans at delays −0.6/3.4/7.4s, each ~4.8s visible (rise 14px→0 in 4%, hold to 30%, out to −12px by 34%).
- **Do not ship the demo loops as loops:** page turn must follow real swipe gestures; preparation must follow real pipeline events; selection/sheets appear on user action. The loops exist only so the static canvas shows the motion.

---

## Implementation notes for this repo

- **Stack:** Expo SDK 58 (`expo ~58.1.3`), React Native 0.88.2, React 19.3, Expo Router (`src/app/(tabs)/…`), TypeScript 6. Check the exact SDK 58 docs (`https://docs.expo.dev/versions/v58.0.0/`) before using any Expo API, per `AGENTS.md`.
- **Theme:** replace `src/theme.ts` (currently light: `background #F6F1E7`, `surface #FFFDF8`, `text #201C16`, `accent #1F5C52`) with the token values above. Existing screens not redesigned here will still read from theme, so changing it reskins them; update them deliberately.
- **Not currently installed** (check before adding, use `npx expo install <pkg>`): `react-native-svg`, `expo-blur`, `expo-linear-gradient`, `react-native-reanimated`, `react-native-gesture-handler`, Google Fonts packages. `@expo/vector-icons` and `expo-font` are installed.
  - Icons: the frames' icons are simple 24×24 stroke SVGs (1.7–1.9px, round caps). `react-native-svg` is the most faithful; `@expo/vector-icons` is a quicker substitute for standard glyphs (mic, keyboard, bookmark, search, share, copy, sparkle) if you accept slight shape drift.
  - Fonts: load Source Serif 4 (300/400/500 + italic 400 if quotes are italicized), DM Sans (400/500/600) and JetBrains Mono (400/500) with `expo-font` at app start; keep a splash/loading state until ready.
  - Blur: `expo-blur` (`BlurView`) for the selection/background blur, or approximate with dimmed opacity + a dark scrim on lower-end devices. The design's blur is `blur(1.7px)` + 34% opacity over the page.
  - Gradients/glows: `expo-linear-gradient` or layered Views with accent RGBA alpha for the radial washes behind cards, sheets and the waveform glow.
- **Status bar / home indicator** in the frames are mocks (44px "9:41" row and 4px pill). Use the real system status bar, safe-area insets (`react-native-safe-area-context`), and the existing tab layout; keep content 20px from the side edges and avoid placing interactive controls under system gesture areas.
- **Reader architecture:** the Reader renders the real PDF with PDF.js inside a WebView (`src/pdf`, `react-native-webview`). The designed paper page (typography, page 34/35 copy) is a high-fidelity visual of the PDF page; the real screen should keep the WebView as the page surface and apply the new chrome (app bar, listen bar, TabBar) around it. The page-turn transition needs to wrap/pair the WebView pages: render the current page in a perspective container (`rotateY` 0→−180° with `backfaceVisibility: 'hidden'`), reveal the next page underneath while the turn runs, and commit the WebView page change at ~180°. Use RN `Animated` (built-in) or Reanimated; respect swipe direction (left edge turn back, right edge turn forward) and don't loop. Text selection on the real PDF is a separate piece: if PDF.js text-layer selection is available in the WebView, bridge the selected quote + rect up to native to show the context card; otherwise offer a native equivalent (select paragraph/text via long-press overlay).
- **Format detection and processing:** detect the file type before extraction and route to a dedicated processor; do not use one extractor for every format. PDF uses embedded text and OCR for scanned pages; EPUB unzips and reads the package/navigation plus styles; HTML parses headings and structure; TXT extracts paragraphs and detects chapter headings; audiobook files keep their original audio. Normalise the result into one reading model (ordered blocks, headings, source locations) so the Reader, narration, search and sync all read the same content.
- **Chapter model:** build the chapter list from the best available source — EPUB navigation, audiobook markers, then detected headings for HTML/TXT. Keep it separate from the paragraph list used for audio generation; chapters only navigate. The contents sheet and chapter jumps must work even while narration is unprepared.
- **Audiobook path:** never send imported audiobook audio to Pocket TTS. Transcribe with Deepgram's pre-recorded API for a transcript plus word-level timestamps. If a companion document is attached, display that document's text and align recognised words to it; otherwise display the transcript. Store the alignment with the audiobook and use it to drive the live word highlight. Treat audiobook playback as a separate player mode from generated narration.
- **Five-paragraph batches (internal only):** keep the paragraph as the generation/timestamp unit, but gate playback availability at five-paragraph boundaries. A group becomes playable only after all five paragraphs have audio and timestamps; prepare the next group while the current one plays. Keep this rule in the pipeline and data layer — **do not surface batches in the UI**: no batch screen, no batch list or batch counts in Preparation. If playback ever reaches a boundary before the next five are ready, it waits like any buffer underrun; that is an internal state, not a designed screen.
- **Notes data model:** a note has a name and ordered points; a point stores the source passage, a document reference, an exact location and a separate personal comment. Persist the source reference so it survives restarts and can reopen the document at the passage. Deleting a point or note must not delete the document; handle a missing source without broken references. Sorting is order added (default), oldest/newest first, or grouped by document.
- **Preparation:** the current screen has the three-row stage list; replace with the single morphing stage line + overall card. Map pipeline phases to the three stages (text extraction, Pocket TTS audio generation, Deepgram word timestamps), drive percentage from real progress where available and use step counts/phases otherwise. Keep Pause/Resume and error/retry behavior from the existing screen; success holds the done state ("Narration is ready to play" / 100%) instead of looping.
- **Demo data vs real data:** every number, title and quote in the frames is sample content for review (Deep Work 296 pages/218 paragraphs, Meditations 212 pages/6h 42m/15%, 14 docs, 192.168.1.24:3000, dg_••••3f9a, 0:38 timer). Real screens must render library/prep/playback data from the app's stores. The Meditations p.34/35 text is the real George Long translation.
- **EPUB reader:** render the normalised extracted content (not a PDF canvas) in the same paper-page component as the PDF reader: the 340×530 cream sheet, running head, chapter kicker, serif title, drop cap and paper footer, with chapter progress in place of a fixed page number. Until narration exists for the document, show the reading-progress card where the listen bar would sit. Keep chapter navigation independent from audio preparation.
- **Ask / Explain plumbing:** Ask should reuse the existing voice-conversation + document-retrieval path (already in the app), seeded with the selected passage when opened from selection and the whole book when opened from Player. Explain needs a new one-shot LLM call (selected quote + page context + book metadata → 3 short paragraphs in the app's editorial voice); keep it silent (no TTS playback) and offer Simpler/Deeper as re-prompts. Both are product/backend decisions beyond this package.
- **Accessibility:** preserve the `aria-label`s from the frames as `accessibilityLabel`s (clear selection, copy quote, share quote, minimize voice conversation, mute microphone, end voice conversation, type instead, etc.). Icon-only buttons should get ≥44×44 hit areas (`hitSlop`). Sheets should trap focus on web/Android TV contexts if relevant; announce "Dialogos is speaking" / status changes via accessibility live regions where available. Don't rely on color alone: selected text also has weight 500 + highlight; active tab has accent + label.

---

## Not designed (open items)

- Explain: loading/streaming state, error/no-key state, history, saving an explanation; Share sheet / exported quote card mock; copy confirmation toast.
- Ask: typed-question UI, minimized "session live" bar on Reader, voice picker, permission-denied state, conversation history.
- Voice orb: live context bubble, drag preview and Reset-position menu are specified in words only, not drawn as mocks; the orb is currently placed on Reader and Player only (not Selection/sheets, where it steps aside).
- Reader: highlights/annotations, footnote/links, search inside the document, the Aa text-settings sheet, landscape/tablet, pinch-zoom.
- Library: empty state, unsupported-format and OCR-progress states, duplicate/cancel import, search results, filters, delete confirmation, rename.
- Player: speed picker, chapter-end, audiobook-only transcript variant, lock-screen controls (existing behavior).
- Preparation: failed step, resume prompt, cancel confirmation, server offline.
- Settings: sub-screens for speed/voice/key entry, delete-data flow.
- Notes: empty state, new-note naming dialog, rename/delete confirmations, point edit/delete confirmations, search/filter, grouped-by-document layout (specified, not drawn), export.
- Import/format handling: detection error, unsupported file, OCR in progress, very large audiobook transcription chunking (explicitly deferred in the addendum).
- Global: light theme (none planned — the design is dark-only), onboarding, tablet layouts, error/offline states across screens.
- Canvas prototype: interactions are **not wired** on Doop; the frames are static screens with demo loops. If a clickable prototype is wanted, wire Reader Selection → Explain/Ask and Explain "Ask about this" → Ask with Doop prototype attributes.
- Product spec addendum: `docs/document_reader_spec_addendum.md` now has matching screens in frames 09–15. Still open from that document: very large audiobook transcription chunking (deliberately deferred), OCR progress/error handling, and the audiobook-only transcript variant (described, not drawn).

---

## Keeping in sync

The live canvas is the source of truth; this folder is a snapshot. To refresh after design changes:

1. Ask the design agent to re-export, or export frames from Doop (`export_frame` PNG/PDF) and copy the frame HTML (`get_frame`).
2. Update `screens/`, `frames/`, `frames.json` and `dialogos-screens.pdf`.
3. Record what changed. The design rationale lives in the Doop canvas Memory (decisions), not in the canvas content — ask the designer/agent for any new decisions if this README is stale.
