# Figma token names

`src/styles/tokens/figma-variables.json` is a snapshot of Design System 2.0's
variables (Primitives, Semantics, Spacing) and its text and effect styles,
with their resolved values. Dev Mode uses it to name what it inspects the
way Figma does: `text/primary`, `spacingVerticalM(12)`, `Label/Medium | Med`.

`figma-variables-mobile.json` beside it is the same snapshot for the **Mobile
Design System** (`jw2lHLibFTG28oIpKLAOIj`), Light mode only. Dev Mode answers
from it inside anything marked `data-figma-ds="mobile"` — the JustCall mobile
app — so a dev reads `color/text/primary` and `Heading 3` there.

Both are read-only data, not token sources: the CSS tokens under
`src/styles/tokens/` stay the source of truth for the UI.

## Re-pulling

There is no script: the Figma REST variables endpoint needs an Enterprise
token, so the snapshot is taken through the Figma MCP plugin API instead.
Ask Claude Code to "re-pull figma-variables.json from Design System 2.0":
it reads `getLocalVariablesAsync()` / `getLocalTextStylesAsync()` /
`getLocalEffectStylesAsync()` and rewrites the file in the same shape.

Keep by hand when re-pulling:

- `text[].code` — the Tailwind utility for each text style.
- `effects[].code` — the shadow utility for each effect style.
- Leave out the `_layer-accent _depriciated_` variables.
