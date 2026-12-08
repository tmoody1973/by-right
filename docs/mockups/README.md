# Mockups

Six screens. Build the UI to match their layout, labels, controls and states.

| File | Screen | PRD feature |
| --- | --- | --- |
| `Main.dc.html` | Lot selected: map plus rule path | F1, F2 |
| `Search.dc.html` | Find lots: reverse search with filters | F3 |
| `Diff.dc.html` | What-if: changed rule, before and after, lots by neighborhood | F4, F5 |
| `Agent.dc.html` | Ask: agent panel with rule path, plan note, before/after, lot list | F7, F8 |
| `Cookbook.dc.html` | Cookbook index | F9 |
| `Recipe.dc.html` | One cookbook recipe | F9 |

Notes for Claude Code:

- These are design-canvas files. Read them as markup for structure, spacing, colors and copy. They reference a `support.js` runtime that is not in this folder, so they will not render by opening them in a browser; view them at https://claude.ai/artifact/L4CumjUxmkcRafoWP1D3Vk
- Bracketed text such as `[N]`, `[status]` or `[Street address]` marks where real values from the graph go. Never ship a bracketed placeholder and never replace one with an invented value.
- The map area is a stand-in: grey panel, light road bands, dots. The real map is MapLibre GL with parcel centroids.
- Colors: ink `#1B1F23`, muted text `#56606B`, ground `#F6F6F3`, lines `#DDE1E4`, blue `#1B58B8` (allowed / match), orange `#D9730D` (changed). Fonts: Inter for text, Space Grotesk for headings.
