# Design rules

The interface of Tact follows a few fixed rules. They are read from the pages as they are (`index.html`, `art.html` and the parts they share in `ui/`), not invented for it. Anyone who changes the interface follows them, people and coding agents alike, and `tests/design/check.mjs` checks the ones a program can check.

## The idea

- **One thing to do per screen.** The first screen is a question, a microphone and a text box. You speak or type and it works.
- **The sentence chooses, not a menu.** A memory game, labels or collectible cards are asked for in words ("a memory with farm animals"). No row of buttons per module. The text box shows examples that change, and the help panel explains what can be asked.
- **Text first.** Everything a screen reader needs is real text with a label. Nothing is said only by colour, position or an icon.
- **Quiet.** Black ink on warm paper, no hues, no badges, no decoration that carries meaning.

## Colours

Only these, as named in the `:root` of `ui/tact.css`:

| Name | Value | Use |
|---|---|---|
| `--ink` | `#0a0a0c` | text, primary buttons, focus ring |
| `--ink-soft` | `#1a1a1e` | text on large dark areas |
| `--paper` | `#fafaf7` | page background, text on ink |
| `--paper-warm` | `#f4f2ec` | quiet surfaces |
| `--hairline` | ink at 8% | borders |
| `--hairline-strong` | ink at 14% | borders of ghost buttons |
| `--muted` | ink at 66% | secondary text (passes 4.5:1 on paper) |
| `--muted-soft` | ink at 60% | small labels (passes 4.5:1 on paper) |

Transparencies of ink (`rgba(10,10,12,a)`) and paper (`rgba(250,250,247,a)`) are allowed for surfaces and shadows, and white or black only inside shadows and highlights. Text never goes below the contrast of `--muted-soft`. No other colour, and no Tailwind colour classes (`text-blue-500`, `bg-neutral-100`, ...).

## Type

| Family | Where |
|---|---|
| Geist (300 to 700) | all interface text |
| Instrument Serif (400, italic allowed) | headings and the big question |
| Geist Mono (400, 500) | small uppercase labels and technical details |

- Body text 15 px or more. New text is never under 13 px.
- Small uppercase labels in Geist Mono with wide tracking (0.18 to 0.22 em) are the only text under 13 px. The page still has a few at 9 to 11 px: they are not a model to copy.
- No other font, and no font loaded from anywhere else than Google Fonts as today.

## Shapes

- Buttons are pills (`border-radius: 999px`). `.btn` is the primary action, ink on paper: **at most one per screen**. `.btn-ghost` is every other action.
- Panels are `.card`: radius 22 px, hairline border, soft shadow, translucent paper.
- Focus is always visible: `.focus-ring`, a 2 px ink outline 4 px away.
- Hairlines, never heavy borders. No hard drop shadows.

## Motion

Only the animations already in the page (`rise`, `rise-slow`, `drift`, `wave`, `mic-pulse`, `float-soft`, `idea-in`, `idea-out`). Every animation stops for readers who ask for less motion (`prefers-reduced-motion`). Nothing blinks, and nothing moves on its own faster than the ideas in the text box: one every 4 seconds, the old one floating up, the new one rising letter by letter, still while the reader is in the box.

## Words

- Every string exists in English and Italian.
- Plain words, short sentences, no jargon, no em dashes.
- Buttons say what happens ("Make my story", "Download for 3D printer"), never "OK" or "Submit".

## Accessibility

- Every control can be reached and used with the keyboard, in reading order.
- Every control has a visible name or an `aria-label`; pictures that carry meaning have a text alternative, decorative ones `aria-hidden`.
- Status changes (listening, generating, ready) are announced to screen readers.
- Touch targets at least 44 × 44 px.

## Code

- No build step and no new libraries: React, Tailwind and Babel as loaded today, pinned.
- No request to a new host.
- The interface only calls `window.TACT` and the functions of `core/`; it never changes `core/`, `tests/`, `worker/` or `paper/`.
- Examples and test content are invented. Never a real child's story or name.
