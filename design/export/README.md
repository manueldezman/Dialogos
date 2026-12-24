# Dialogos UI export

Two themes of one interface: **Light mode** and **Dark mode**. Same layout, same
typography, same components; only the palette changes.

- 15 screens per theme, 390×844, exported at 2× (780×1688)
- `dialogos-light-mode.pdf` — 15 pages
- `dialogos-dark-mode.pdf` — 15 pages
- `dialogos-light-and-dark.pdf` — 30 pages, light then dark
- `tokens.css` / `tokens.json` — the two palettes
- `dialogos-ui-export.zip` — this folder without the zip

Canvas: https://doop.design/c/Tui4bwIhIG

## Screens

| # | Screen | Light | Dark |
| --- | --- | --- | --- |
| 01 | Library | https://doop.design/c/Tui4bwIhIG?frame=jJydpn5jqN | https://doop.design/c/Tui4bwIhIG?frame=bTzSFEBQP6 |
| 02 | Reader | https://doop.design/c/Tui4bwIhIG?frame=JckJmZOcSs | https://doop.design/c/Tui4bwIhIG?frame=OXTsgQJcHY |
| 03 | Selection | https://doop.design/c/Tui4bwIhIG?frame=gESQFHAcCs | https://doop.design/c/Tui4bwIhIG?frame=VPtpSY4826 |
| 04 | Explain | https://doop.design/c/Tui4bwIhIG?frame=6emX0bDCHj | https://doop.design/c/Tui4bwIhIG?frame=5UM2Gpg-xb |
| 05 | Ask | https://doop.design/c/Tui4bwIhIG?frame=hWlsfOopIG | https://doop.design/c/Tui4bwIhIG?frame=1jNWG_6uoE |
| 06 | Player selection | https://doop.design/c/Tui4bwIhIG?frame=SJ5tKQ-qOP | https://doop.design/c/Tui4bwIhIG?frame=kzWAU12FGr |
| 07 | Preparation | https://doop.design/c/Tui4bwIhIG?frame=u_PB29wbD3 | https://doop.design/c/Tui4bwIhIG?frame=iz0c1R6UfB |
| 08 | Settings | https://doop.design/c/Tui4bwIhIG?frame=jaX6dLjIKa | https://doop.design/c/Tui4bwIhIG?frame=-SK0LRwM7F |
| 09 | Import | https://doop.design/c/Tui4bwIhIG?frame=uKA6V5P4X3 | https://doop.design/c/Tui4bwIhIG?frame=jKrVAHxTcB |
| 11 | Contents | https://doop.design/c/Tui4bwIhIG?frame=cum8IAN94F | https://doop.design/c/Tui4bwIhIG?frame=ryPfr36xrl |
| 12 | Player | https://doop.design/c/Tui4bwIhIG?frame=QRTYFTKlra | https://doop.design/c/Tui4bwIhIG?frame=inA4zrJg54 |
| 13 | Notes | https://doop.design/c/Tui4bwIhIG?frame=rN0rJwvRfn | https://doop.design/c/Tui4bwIhIG?frame=onj49f2SOu |
| 14 | Note detail | https://doop.design/c/Tui4bwIhIG?frame=bbCz7l9v9O | https://doop.design/c/Tui4bwIhIG?frame=dxmmDPg02_ |
| 15 | Save note | https://doop.design/c/Tui4bwIhIG?frame=3-J6coeGL6 | https://doop.design/c/Tui4bwIhIG?frame=MeKCkJiPSY |
| 16 | Transcript | https://doop.design/c/Tui4bwIhIG?frame=25Xqydl0gN | https://doop.design/c/Tui4bwIhIG?frame=HylJDtnR_T |

## Notes

- Navigation is icon + label: Library, Reader, Player, Notes. Settings is not in the
  tab bar; it opens from the Library top bar.
- Light and dark are the same layout and type; only the tokens swap.
- There is one Reader for PDF, EPUB, HTML and TXT, with Contents and Listen keys.
- Notes are named containers of quotes from different books; the list shows names only.
- The Player tab opens on the audio-ready list (06): only books with audio available,
  hairline rows with the same-size Listen / Continue action.
- Player playback (12) is the audiobook shell: lyrics, waveform, chapter selector, speed,
  play, and a bookmark icon. The movable mic orb is the only Ask affordance on Reader
  and Player.
- Transcript uses the Player background and Inter type. Every line is 22px/600; the
  only difference is an inline highlight on the current line.
- Fonts are self-hosted woff2: Inter (UI, lyrics) and Newsreader (book page).
- Button labels are sentence case; one action size everywhere.
