# VoiceOrb

The single movable Ask entry point on Reader and Player surfaces. It is one shared
button, not a screen.

## Anatomy

1. Button (`52×52`, `border-radius:50%`, absolutely positioned, `z-index:4`)
2. Mic glyph (`19×19`, stroke 1.9, round caps, `currentColor`)
3. Ring (`box-shadow: 0 0 0 3px var(--ground), 0 0 0 4.5px var(--accent)`)
4. Depth shadow (`0 14px 26px -12px rgba(0,0,0,.6)`)

## Dimensions

| Property | Value |
| --- | --- |
| Visual size | 52 × 52 px |
| Hit area | 52 × 52 px (minimum is 48) |
| Edge inset | 10 px from the snapped edge |
| Ring | 3 px ground gap + 1.5 px accent |
| Glyph | 19 × 19 px |

Reference position in the frames: `right:10px; top:520px`.

## Tokens

| Part | Light | Dark |
| --- | --- | --- |
| Fill | `--orb-bg` `#0B1410` | `--orb-bg` `#C9F24A` |
| Glyph | `--orb-fg` `#C9F24A` | `--orb-fg` `#0B1410` |
| Ring | `--accent` `#C9F24A` | `--accent` `#C9F24A` |
| Ring gap | `--ground` `#EDE8D8` | `--ground` `#0B1410` |

## States

- **Idle** — mic glyph.
- **Listening** — stop square; two pulsing rings; the live context bubble reports
  `● Live`, the timer and the context line (bubble not drawn in the static frames).
- **Dragging** — lifted, with a snap preview at the nearest edge.
- **Reset** — long-press opens Reset position.

## Behavior

- Tap starts listening; tap again stops.
- Drag moves it. On release it snaps to the nearest left or right edge at a 10 px
  inset and the position is remembered per screen across launches.
- Vertical drag is clamped below the app bar and above the TabBar, listen bar,
  transport, or chapter row.
- Long-press resets the position.
- Context: Reader uses the highlighted passage when one is active, otherwise the
  open page; Player uses the current paragraph and book.
- It steps aside in sheets and selection states where another action owns the
  surface.

## Accessibility

- Role: button.
- Label: `Talk to the book`.
- State changes are announced: listening, speaking, idle.
- 52 px target, well above the 48 px minimum.
- State is not carried by color alone: the mic becomes a stop square while listening.

## Do / Don't

- Do keep exactly one orb per surface.
- Don't add a second Ask button on a screen that already has the orb.
- Don't place it over text, the TabBar, the listen bar, the transport or the chapter row.
- Don't change the glyph to a chat bubble; the mic is the affordance.
- Don't use it inside modal sheets.
