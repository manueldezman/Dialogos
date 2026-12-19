# 02 · Reader

One reading surface for every text format: PDF, EPUB, HTML and TXT. The same shell,
the same book page, the same controls. Only the progress model changes: a page
number for fixed layouts, chapter progress for reflowable ones.

- **Frames:** Light `JckJmZOcSs` · Dark `OXTsgQJcHY`
- **Reference:** `refs/02-reader/` (`screen.html`, `light.png`, `dark.png`)

## Layout (390 × 844)

1. **Top bar** — 56 px, padding 8/22/0.
   - Back: 36 × 36, chevron 18 × 18.
   - Document title: centered, Inter 600 8.6 px, letter-spacing .12em, uppercase,
     `--muted`.
   - Bookmark: 36 × 36, 18 × 18 glyph.
2. **Book page** — `flex:1`, padding `20px 66px 12px 30px`, background `--page`.
   The 66 px right lane is reserved for the VoiceOrb.
   - Ribbon: 18 × 52, `right:34`, `--accent`, notched bottom.
   - Running head: Inter 600 7 px, .12em, uppercase, `--muted`.
   - Chapter title: Newsreader italic 500 27 px / 1.15, `--title`.
   - Rule: 44 × 1, `--muted`, 12 px above.
   - Body: Newsreader 400 16.6 px / 1.64, `--body`, 15 px between paragraphs.
   - Page marker: 24 × 24 circle, 1 px `--faint` border, Inter 600 7 px, `--muted`,
     bottom-centered.
3. **Progress row** — 8 px Inter 600, uppercase, `--muted`; left label, right time.
4. **Key row** — 48 px, two equal keys split by a 1 px `--line` rule.
   - Key type: Inter 600 10 px, min height 40 px, icon 14 px.
   - `Contents` (list icon) · `Listen` (play icon).
5. **Tab bar** — 52 px, 1 px `--line` top border. Four equal items:
   Library, Reader (active), Player, Notes. Icon 16 px + Inter 600 6.4 px label.
   Active: `--ink` text and a 2 px `--accent` top rule.

## Content in the sample

- Document: Meditations, Marcus Aurelius.
- Chapter: Book IV, “The retreat within”.
- Body: George Long translation, with the spoken sentence marked.
- Progress: 15%, `1h 02m / 6h 42m`.

## States

- **Reading** — default.
- **Narration available** — Listen enabled.
- **Narration unavailable** — Listen dimmed/disabled, Contents still works.
- **Contents available** — always for chaptered documents; opens 11.
- **Orb** — idle or listening, per VoiceOrb.
- **Selection** — opens 03; the page dims and the action panel takes over.

## Interactions

- Swipe left/right turns the page (page-turn transition).
- Tap `Contents` → Contents (11).
- Tap `Listen` → starts narration at the current page/chapter and opens Player (06).
- Tap the orb → Ask (05).
- Tap bookmark → toggles the bookmark.
- Back → Library (01).

## Edge cases

- Long document title: ellipsis in the top bar, never wraps.
- No narration yet: Listen disabled; reading and Contents keep working.
- Reflowable source: chapter progress replaces the page number; the chapter list
  never blocks reading.
- Missing chapter: fall back to the page model.
- Missing source for a saved note: the note opens without a broken link.

## Copy

`Meditations` · `Book IV: The retreat within` · `15% of Meditations` ·
`1h 02m / 6h 42m` · `Contents` · `Listen` · `Library` · `Reader` · `Player` · `Notes`

## Components used

Reader page · VoiceOrb · PlayButton · ProgressBar · TabBar · SectionLabel

## Do / Don't

- Do keep one Reader for every format. Do not fork an “EPUB reader”.
- Do keep the page as the interface; controls live on the page edge or below it.
- Don't place the orb over text or controls.
- Don't add a second Ask action while the orb is present.
