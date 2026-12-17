# Shared mock components (Doop canvas "Components" page)

These 12 components back the Dialogos frames. In `frames/*.html` they appear as `<doop-use component="Name" ...>` tags;
the HTML/CSS below is what Doop renders for each. They are **web mocks** — rebuild them as React Native components.
Where a description says "gold", it means the accent token (now apricot ember `#FF9A62`).

## Button

Pill action button. tone=primary (gold, main action), secondary (raised surface with hairline), ghost (text-only). Set label to the action text.

| Prop | Type | Values / default |
| --- | --- | --- |
| `tone` | enum | `primary`, `secondary`, `ghost` (default `primary`) |
| `label` | text | text |

```html
<button class="btn" type="button"><span data-doop-prop="label">Start listening</span></button>
```

```css
.btn{display:inline-flex;align-items:center;justify-content:center;height:50px;padding:0 24px;border:1px solid transparent;border-radius:var(--radius-full);font-family:var(--font-ui);font-size:var(--text-body);font-weight:var(--weight-medium);letter-spacing:0;cursor:pointer;white-space:nowrap;transition:transform .2s ease,filter .2s ease,background .2s ease}
.btn:hover{filter:brightness(1.06)}
.btn:active{transform:scale(.975)}
.btn[data-tone="primary"]{background:var(--color-accent);color:var(--color-accent-ink)}
.btn[data-tone="secondary"]{background:var(--color-raised);color:var(--color-ink);border-color:var(--color-line)}
.btn[data-tone="secondary"]:hover{background:var(--color-surface)}
.btn[data-tone="ghost"]{background:transparent;color:var(--color-ink);padding:0 14px}
.btn[data-tone="ghost"]:hover{background:color-mix(in srgb, var(--color-ink) 7%, transparent)}
```

## Badge

Small mono status pill with a dot. tone=ready (gold, completed or connected), active (ink on raised, in progress), neutral (muted), muted (outline, queued). Set label to the short status.

| Prop | Type | Values / default |
| --- | --- | --- |
| `tone` | enum | `ready`, `active`, `neutral`, `muted` (default `neutral`) |
| `label` | text | text |

```html
<span class="badge" data-tone="neutral"><span data-doop-prop="label">Ready</span></span>
```

```css
.badge{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px;border-radius:var(--radius-full);font-family:var(--font-mono);font-size:var(--text-micro);font-weight:var(--weight-medium);letter-spacing:.05em;text-transform:uppercase;white-space:nowrap}
.badge::before{content:"";width:5px;height:5px;border-radius:50%;background:currentColor;flex:none}
.badge[data-tone="ready"]{color:var(--color-accent);background:color-mix(in srgb, var(--color-accent) 13%, transparent)}
.badge[data-tone="active"]{color:var(--color-ink);background:var(--color-raised)}
.badge[data-tone="neutral"]{color:var(--color-muted);background:var(--color-raised)}
.badge[data-tone="muted"]{color:var(--color-faint);background:transparent;border:1px solid var(--color-line)}
```

## ProgressBar

Thin gold listening/preparation progress line. value is the filled percentage (0,15,25,40,60,75,90,100).

| Prop | Type | Values / default |
| --- | --- | --- |
| `value` | enum | `0`, `15`, `25`, `40`, `60`, `75`, `90`, `100` (default `60`) |

```html
<div class="progress" data-value="60" role="progressbar"><span class="progress-fill"></span></div>
```

```css
.progress{position:relative;display:block;width:100%;height:4px;border-radius:var(--radius-full);background:var(--color-line);overflow:hidden}
.progress-fill{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:inherit;background:var(--color-accent);transition:width .7s cubic-bezier(.32,.72,0,1)}
.progress[data-value="0"] .progress-fill{width:0%}
.progress[data-value="15"] .progress-fill{width:15%}
.progress[data-value="25"] .progress-fill{width:25%}
.progress[data-value="40"] .progress-fill{width:40%}
.progress[data-value="60"] .progress-fill{width:60%}
.progress[data-value="75"] .progress-fill{width:75%}
.progress[data-value="90"] .progress-fill{width:90%}
.progress[data-value="100"] .progress-fill{width:100%}
```

## PlayButton

Circular gold transport button with play/pause states; lg carries a slow breathing ring. size=sm|md|lg, state=play|pause.

| Prop | Type | Values / default |
| --- | --- | --- |
| `size` | enum | `sm`, `md`, `lg` (default `md`) |
| `state` | enum | `play`, `pause` (default `play`) |

```html
<button class="play-btn" type="button" data-state="play" aria-label="Play">
  <svg class="ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.6v12.8a.8.8 0 0 0 1.22.68l10.1-6.4a.8.8 0 0 0 0-1.36L9.72 4.92A.8.8 0 0 0 8.5 5.6Z" fill="currentColor"/></svg>
  <svg class="ic-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/></svg>
</button>
```

```css
.play-btn{display:inline-flex;align-items:center;justify-content:center;border:none;border-radius:50%;background:var(--color-accent);color:var(--color-accent-ink);cursor:pointer;position:relative;flex:none;transition:transform .2s ease,filter .2s ease}
.play-btn:hover{filter:brightness(1.06)}
.play-btn:active{transform:scale(.96)}
.play-btn svg{width:42%;height:42%}
.play-btn .ic-play{margin-left:4%}
.play-btn[data-state="pause"] .ic-play{display:none}
.play-btn[data-state="play"] .ic-pause{display:none}
.play-btn[data-size="sm"]{width:40px;height:40px}
.play-btn[data-size="md"]{width:54px;height:54px}
.play-btn[data-size="lg"]{width:72px;height:72px}
.play-btn[data-size="lg"]::before{content:"";position:absolute;inset:-10px;border-radius:50%;border:1px solid var(--color-accent);opacity:.35;animation:play-breathe 2.8s cubic-bezier(.32,.72,0,1) infinite;pointer-events:none}
@keyframes play-breathe{0%{transform:scale(.92);opacity:.5}70%{transform:scale(1.12);opacity:0}100%{transform:scale(1.12);opacity:0}}
```

## SectionLabel

Editorial section marker: mono uppercase eyebrow followed by a hairline rule. label is the section name.

| Prop | Type | Values / default |
| --- | --- | --- |
| `label` | text | text |

```html
<div class="sl"><span class="sl-label" data-doop-prop="label">Recent documents</span><span class="sl-line"></span></div>
```

```css
.sl{display:flex;align-items:center;gap:12px;width:100%}
.sl-label{font-family:var(--font-mono);font-size:var(--text-micro);font-weight:var(--weight-medium);letter-spacing:var(--tracking-label);text-transform:uppercase;color:var(--color-muted);white-space:nowrap}
.sl-line{flex:1;height:1px;background:var(--color-line)}
```

## SearchField

Library search input look: magnifier, placeholder text and a filter glyph. placeholder is the hint text.

| Prop | Type | Values / default |
| --- | --- | --- |
| `placeholder` | text | text |

```html
<div class="search">
  <svg class="sf-mag" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8 20 20"/></svg>
  <span class="sf-text" data-doop-prop="placeholder">Search documents, authors, chapters</span>
  <svg class="sf-filter" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"/></svg>
</div>
```

```css
.search{display:flex;align-items:center;gap:10px;height:50px;padding:0 16px;border-radius:var(--radius-full);background:var(--color-surface);border:1px solid var(--color-line)}
.search svg{width:18px;height:18px;flex:none;color:var(--color-faint)}
.sf-text{flex:1;min-width:0;font-family:var(--font-ui);font-size:var(--text-body);color:var(--color-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
```

## Toggle

On/off switch pill. on=true shows the gold state; default false is a quiet raised track.

| Prop | Type | Values / default |
| --- | --- | --- |
| `on` | enum | `true`, `false` (default `false`) |

```html
<button class="toggle" type="button" role="switch" data-on="false" aria-label="Toggle"><span class="knob"></span></button>
```

```css
.toggle{position:relative;display:inline-flex;align-items:center;width:46px;height:28px;padding:3px;border-radius:var(--radius-full);background:var(--color-raised);border:1px solid var(--color-line);cursor:pointer;transition:background .25s ease,border-color .25s ease}
.knob{width:20px;height:20px;border-radius:50%;background:var(--color-muted);transition:transform .25s cubic-bezier(.32,.72,0,1),background .25s ease}
.toggle[data-on="true"]{background:var(--color-accent);border-color:var(--color-accent)}
.toggle[data-on="true"] .knob{transform:translateX(18px);background:var(--color-accent-ink)}
```

## Waveform

Animated 36-bar audio waveform; bars up to the played point are gold, the rest are hairline grey. Pure motion, no props.

```html
<div class="wave" aria-hidden="true"><span class="bar on" style="height:22%;animation-delay:-0.0s"></span><span class="bar on" style="height:38%;animation-delay:-0.14s"></span><span class="bar on" style="height:54%;animation-delay:-0.27s"></span><span class="bar on" style="height:30%;animation-delay:-0.41s"></span><span class="bar on" style="height:72%;animation-delay:-0.55s"></span><span class="bar on" style="height:88%;animation-delay:-0.69s"></span><span class="bar on" style="height:46%;animation-delay:-0.82s"></span><span class="bar on" style="height:64%;animation-delay:-0.96s"></span><span class="bar on" style="height:34%;animation-delay:-1.1s"></span><span class="bar on" style="height:58%;animation-delay:-1.23s"></span><span class="bar on" style="height:92%;animation-delay:-1.37s"></span><span class="bar on" style="height:70%;animation-delay:-1.51s"></span><span class="bar on" style="height:44%;animation-delay:-0.04s"></span><span class="bar on" style="height:82%;animation-delay:-0.18s"></span><span class="bar on" style="height:60%;animation-delay:-0.32s"></span><span class="bar on" style="height:36%;animation-delay:-0.46s"></span><span class="bar on" style="height:76%;animation-delay:-0.59s"></span><span class="bar on" style="height:52%;animation-delay:-0.73s"></span><span class="bar on" style="height:90%;animation-delay:-0.87s"></span><span class="bar on" style="height:66%;animation-delay:-1.0s"></span><span class="bar on" style="height:40%;animation-delay:-1.14s"></span><span class="bar" style="height:86%;animation-delay:-1.28s"></span><span class="bar" style="height:56%;animation-delay:-1.41s"></span><span class="bar" style="height:74%;animation-delay:-1.55s"></span><span class="bar" style="height:30%;animation-delay:-0.09s"></span><span class="bar" style="height:68%;animation-delay:-0.23s"></span><span class="bar" style="height:48%;animation-delay:-0.36s"></span><span class="bar" style="height:80%;animation-delay:-0.5s"></span><span class="bar" style="height:42%;animation-delay:-0.64s"></span><span class="bar" style="height:62%;animation-delay:-0.77s"></span><span class="bar" style="height:50%;animation-delay:-0.91s"></span><span class="bar" style="height:28%;animation-delay:-1.05s"></span><span class="bar" style="height:70%;animation-delay:-1.18s"></span><span class="bar" style="height:44%;animation-delay:-1.32s"></span><span class="bar" style="height:58%;animation-delay:-1.46s"></span><span class="bar" style="height:34%;animation-delay:-1.59s"></span></div>
```

```css
.wave{display:flex;align-items:center;gap:3px;width:100%;height:56px}
.wave .bar{flex:1;min-width:2px;border-radius:var(--radius-full);background:var(--color-line);transform-origin:center;animation:wave-breathe 1.5s ease-in-out infinite alternate}
.wave .bar.on{background:var(--color-accent)}
@keyframes wave-breathe{from{transform:scaleY(.5)}to{transform:scaleY(1)}}
```

## DocRow

Document list row: PDF cover tile, serif title, mono meta line, and a trailing slot for a ProgressBar or Badge. title/meta are text props; put a trailing child in slot trail.

| Prop | Type | Values / default |
| --- | --- | --- |
| `title` | text | text |
| `meta` | text | text |

```html
<article class="doc">
  <div class="doc-cover" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20V4a.5.5 0 0 1 .5-.5Z"/><path d="M14 3.5V8h4"/><path d="M9.5 12.5h5M9.5 15.5h5M9.5 18h3"/></svg>
  </div>
  <div class="doc-body">
    <h3 class="doc-title" data-doop-prop="title">Meditations</h3>
    <p class="doc-meta" data-doop-prop="meta">PDF · 212 pages · 6h 42m</p>
  </div>
  <div class="doc-trail" data-doop-slot="trail"></div>
</article>
```

```css
.doc{display:flex;align-items:center;gap:14px;padding:13px 0;border-bottom:1px solid var(--color-line);font-family:var(--font-ui)}
.doc-cover{width:44px;height:56px;border-radius:7px;background:var(--color-raised);border:1px solid var(--color-line);display:flex;align-items:center;justify-content:center;color:var(--color-accent);flex:none}
.doc-cover svg{width:19px;height:19px}
.doc-body{min-width:0;flex:1}
.doc-title{font-family:var(--font-display);font-weight:var(--weight-regular);font-size:19px;line-height:1.2;letter-spacing:-0.01em;color:var(--color-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.doc-meta{margin-top:4px;font-family:var(--font-mono);font-size:11px;letter-spacing:.01em;color:var(--color-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.doc-trail{flex:none;display:flex;align-items:center;justify-content:flex-end;min-width:64px}
.doc .progress{width:64px}
```

## SettingRow

Settings row with title, supporting line and a trailing slot (pill, chevron or Toggle). title/sub are text props; put the control in slot trail.

| Prop | Type | Values / default |
| --- | --- | --- |
| `title` | text | text |
| `sub` | text | text |

```html
<div class="set-row">
  <div class="set-text">
    <div class="set-title" data-doop-prop="title">Narration speed</div>
    <div class="set-sub" data-doop-prop="sub">How fast the cloned voice reads</div>
  </div>
  <div class="set-trail" data-doop-slot="trail"></div>
</div>
```

```css
.set-row{display:flex;align-items:center;gap:12px;padding:15px 0;border-bottom:1px solid var(--color-line);font-family:var(--font-ui)}
.set-text{min-width:0;flex:1}
.set-title{font-size:var(--text-body);font-weight:var(--weight-medium);color:var(--color-ink);line-height:1.25}
.set-sub{margin-top:3px;font-size:var(--text-small);color:var(--color-muted);line-height:1.35}
.set-trail{flex:none;display:flex;align-items:center;gap:8px}
```

## StatusBar

Android status bar mock: 9:41 on the left, signal, wifi and battery glyphs on the right. Place at the top of every mobile screen.

```html
<div class="statusbar">
  <span class="sb-time">9:41</span>
  <div class="sb-icons" aria-hidden="true">
    <svg viewBox="0 0 20 16" fill="currentColor"><rect x="0" y="11" width="3" height="5" rx="1"/><rect x="5" y="8" width="3" height="8" rx="1"/><rect x="10" y="5" width="3" height="11" rx="1"/><rect x="15" y="1" width="3" height="15" rx="1"/></svg>
    <svg viewBox="0 0 20 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 6.5a11.5 11.5 0 0 1 16 0"/><path d="M5 9.6a7.2 7.2 0 0 1 10 0"/><circle cx="10" cy="13.2" r="1.3" fill="currentColor" stroke="none"/></svg>
    <svg viewBox="0 0 26 16" fill="none"><rect x="1" y="2.5" width="21" height="11" rx="3" stroke="currentColor" stroke-width="1.6"/><rect x="3.2" y="4.7" width="14" height="6.6" rx="1.6" fill="currentColor"/><path d="M24 6.2v3.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
  </div>
</div>
```

```css
.statusbar{display:flex;align-items:center;justify-content:space-between;height:44px;padding:0 24px;color:var(--color-ink);font-family:var(--font-ui)}
.sb-time{font-size:14px;font-weight:var(--weight-semibold);letter-spacing:.01em}
.sb-icons{display:flex;align-items:center;gap:6px}
.sb-icons svg{height:14px;width:auto;display:block}
```

## TabBar

Bottom navigation with Library, Reader, Player and Settings; active sets the gold destination. Place at the bottom of every main tab screen.

| Prop | Type | Values / default |
| --- | --- | --- |
| `active` | enum | `library`, `reader`, `player`, `settings` (default `library`) |

```html
<nav class="tabbar" data-active="library" aria-label="Primary">
  <button class="tab" type="button" data-tab="library">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.5C10.4 5.2 8.2 4.5 4.5 4.5v13c3.7 0 5.9.7 7.5 2 1.6-1.3 3.8-2 7.5-2v-13c-3.7 0-5.9.7-7.5 2Z"/><path d="M12 6.5v13"/></svg>
    <span>Library</span>
  </button>
  <button class="tab" type="button" data-tab="reader">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20V4a.5.5 0 0 1 .5-.5Z"/><path d="M14 3.5V8h4"/><path d="M9.5 12.5h5M9.5 15.5h5M9.5 18h3"/></svg>
    <span>Reader</span>
  </button>
  <button class="tab" type="button" data-tab="player">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13.5" width="4" height="6.5" rx="1.6"/><rect x="17" y="13.5" width="4" height="6.5" rx="1.6"/></svg>
    <span>Player</span>
  </button>
  <button class="tab" type="button" data-tab="settings">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"/></svg>
    <span>Settings</span>
  </button>
</nav>
```

```css
.tabbar{display:grid;grid-template-columns:repeat(4,1fr);align-items:start;width:100%;padding:10px 14px 18px;border-top:1px solid var(--color-line);background:var(--color-ground)}
.tab{display:flex;flex-direction:column;align-items:center;gap:5px;padding:4px 0;border:none;background:none;color:var(--color-faint);font-family:var(--font-ui);font-size:11px;font-weight:var(--weight-medium);letter-spacing:.01em;cursor:pointer;transition:color .25s ease}
.tab svg{width:22px;height:22px}
.tabbar[data-active="library"] .tab[data-tab="library"],
.tabbar[data-active="reader"] .tab[data-tab="reader"],
.tabbar[data-active="player"] .tab[data-tab="player"],
.tabbar[data-active="settings"] .tab[data-tab="settings"]{color:var(--color-accent)}
```

## VoiceOrb

Floating voice button shared by the Reader and Player. 54px apricot orb in a 64px touch target. state=idle shows a breathing waveform; state=listening shows a stop square with pulsing rings. Drag/snap positioning lives in the screen around it.

| Prop | Type | Values / default |
| --- | --- | --- |
| `state` | enum | `idle`, `listening` (default `idle`) |

```html
<button class="vo" type="button" data-state="idle" aria-label="Start voice conversation" data-doop-part="pddk">
  <span class="vo-halo" aria-hidden="true" data-doop-part="fahp"></span>
  <span class="vo-ring" aria-hidden="true" data-doop-part="lwam"></span>
  <span class="vo-ring r2" aria-hidden="true" data-doop-part="ejtl"></span>
  <span class="vo-face" data-doop-part="vrhb">
    <span class="vo-wave" aria-hidden="true" data-doop-part="kbue"><i data-doop-part="mkbh"></i><i data-doop-part="vvuc"></i><i data-doop-part="szko"></i><i data-doop-part="novw"></i></span>
    <span class="vo-stop" aria-hidden="true" data-doop-part="qbie"></span>
  </span>
</button>
```

```css
@keyframes voWave{from{transform:scaleY(.55)}to{transform:scaleY(1)}}
@keyframes voBreathe{0%,100%{transform:scale(1);opacity:.75}50%{transform:scale(1.12);opacity:.2}}
@keyframes voPulse{0%{transform:scale(1);opacity:.55}70%{opacity:0}100%{transform:scale(1.7);opacity:0}}
.vo {position:relative;width:64px;height:64px;padding:0;border:0;background:transparent;cursor:pointer;display:block;font-family:var(--font-ui)}
.vo-halo {position:absolute;left:1px;top:1px;width:62px;height:62px;border-radius:50%;border:1px solid color-mix(in srgb,var(--color-accent) 30%,transparent);z-index:1}
.vo[data-state="idle"] .vo-halo {animation:voBreathe 4.4s ease-in-out infinite}
.vo-ring {position:absolute;left:5px;top:5px;width:54px;height:54px;border-radius:50%;border:1px solid color-mix(in srgb,var(--color-accent) 50%,transparent);opacity:0;z-index:0}
.vo[data-state="listening"] .vo-ring {animation:voPulse 2.1s cubic-bezier(.2,.6,.3,1) infinite}
.vo[data-state="listening"] .vo-ring.r2 {animation-delay:1.05s}
.vo-face {position:absolute;left:5px;top:5px;width:54px;height:54px;border-radius:50%;background:var(--color-accent);color:var(--color-accent-ink);display:flex;align-items:center;justify-content:center;box-shadow:0 12px 26px -10px color-mix(in srgb,var(--color-accent) 65%,transparent),inset 0 0 0 1px color-mix(in srgb,var(--color-ink) 14%,transparent);z-index:2}
.vo[data-state="listening"] .vo-face {box-shadow:0 0 0 7px color-mix(in srgb,var(--color-accent) 9%,transparent),0 14px 30px -8px color-mix(in srgb,var(--color-accent) 70%,transparent),inset 0 0 0 1px color-mix(in srgb,var(--color-ink) 14%,transparent)}
.vo-wave {display:flex;align-items:center;gap:2.5px;height:18px}
.vo-wave i {display:block;width:2.5px;border-radius:2px;background:currentColor;height:7px;animation:voWave 1.05s ease-in-out infinite alternate}
.vo-wave i:nth-child(2) {height:13px;animation-delay:-.3s}
.vo-wave i:nth-child(3) {height:17px;animation-delay:-.6s}
.vo-wave i:nth-child(4) {height:10px;animation-delay:-.15s}
.vo-stop {display:none;width:13px;height:13px;border-radius:2.5px;background:currentColor}
.vo[data-state="listening"] .vo-wave {display:none}
.vo[data-state="listening"] .vo-stop {display:block}
```
