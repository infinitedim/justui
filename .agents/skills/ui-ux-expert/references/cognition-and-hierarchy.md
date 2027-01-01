# Cognition, Cognitive Load, and Visual Hierarchy

Portable empirical rules for working memory limits, progressive disclosure,
reading geometry, information scent, and Gestalt grouping.

## 1. Working Memory Capacity (3-5 Chunks)

Folk lore cites Miller's `7 +/- 2`, which conflated unchunked items with
chunked rehearsal. Controlled experiments establish a tighter core limit:

| Source       | Empirical Finding                                                                          | UI Design Ceiling                                                                         |
| ------------ | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Cowan (2001) | Core short-term memory holds `3-5` chunks (~4) when chunking and rehearsal are controlled. | Cap ungrouped peer elements (nav links, toolbar actions, KPI cards) at `3-5` (`4 +/- 1`). |
| Cowan (2010) | Young adults hold `3-5` meaningful items (~3 when verbal rehearsal is suppressed).         | Never expect users to hold >3 unprinted IDs, rules, or cross-screen values in memory.     |

### Chunking Rules

- Once a flat group exceeds `5` items, split it into named semantic chunks
  (grouped headings, `3-5` items per group) rather than one long scan list.
- Externalize state on screen: keep active filters, step progress, and field
  constraints visible instead of relying on recall across steps.

## 2. Cognitive Load and Expertise Reversal

Cognitive load theory (van Merrienboer & Sweller 2010; Klepsch et al. 2017)
separates load into three components:

| Load Type  | Definition                                                                   | Engineering Action                                                                                       |
| ---------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Intrinsic  | Inherent task complexity (element interactivity + user prior knowledge).     | Sequence multi-step workflows, show defaults, and split complex decisions cleanly.                       |
| Extraneous | Mental effort caused by UI clutter or layout friction unrelated to the task. | Eliminate decorative containers, overly long menus, and irrelevant graphics/colors (Faudzi et al. 2024). |
| Germane    | Effort spent building a durable mental model of the product.                 | Use consistent component anatomy, clear mental-model grouping, and concrete microcopy.                   |

### Expertise Reversal and Attentional Cueing

- **Attentional cueing (`Xie et al. 2017`)**: Meta-analysis (`32` studies,
  `N = 3,597`) found visual/spatial cues lower subjective load (`d = -0.11`,
  `p < 0.05`) and improve retention (`d = 0.27`) and transfer (`d = 0.34`).
- **Expertise reversal effect (`van Merrienboer & Sweller 2010`)**: Scaffolding
  and verbose explanations that aid novices become extraneous load that slows
  experts down.
- **Boundary rule**: Combine **progressive disclosure** (NN/g) with lightweight
  contextual cues for novices, while keeping direct expert paths unblocked:
  - Keep advanced controls in secondary disclosures (`More options`, drawers)
    so basic flows stay uncluttered.
  - Never gate repeat tasks behind mandatory onboarding modals or forced tool
    tours; keep hints inline, optional, or dismissible.
  - Preserve keyboard shortcuts, direct search/command triggers, and compact
    defaults for experienced users.

## 3. Reading and Scanning Geometry

Web users read roughly `28%` of words on an average page; concise rewrites
double recall (`33% -> 65%`, Nielsen 2015). Eye-tracking shows four dominant
scanning modes (Pernice 2017, 2019):

| Pattern    | Trigger                                                            | Comprehension Outcome                                                            | Design Fix                                                                     |
| ---------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| F-pattern  | Unformatted walls of text with weak typography hierarchy.          | Poor: users skip trailing lines and miss deep content; worsens on mobile reflow. | Break prose into descriptive subheadings, short bullets, and bold key phrases. |
| Spotted    | Scattered links, numerals, or bold words inside dense blocks.      | Fragmented: users hunt anchors without reading surrounding context.              | Highlight only actionable terms and key numbers, not decorative keywords.      |
| Layer-cake | Distinct, descriptive headings and subheadings stacked vertically. | High: eyes jump cleanly down headings and dip into matching sections.            | Make every heading carry the specific point; front-load descriptive keywords.  |
| Commitment | High-intent deep reading once relevance is proven.                 | Highest: requires calm layout and readable measure.                              | Protect prose column width and suppress competing visual noise.                |

## 4. Information Scent and Foraging

Under information foraging theory (`Pirolli & Card`, cited in Budiu 2020),
users predict whether a link or control is worth clicking from **label text**
and **surrounding context**:

- Maximize **information scent**: labels must name the destination or exact
  outcome (`Export CSV`, `Billing settings`), never vague verbs (`Submit`,
  `Click here`, `Learn more`, `Manage`).
- Keep navigation cost low: Liu et al. (2016) showed navigation switching costs
  disproportionately degrade foraging efficiency and recall in older adults.
  Avoid scattering identical actions across deep nested menus or multi-tab
  hops when one clear contextual link suffices.

## 5. Gestalt Grouping: Proximity vs Common Region

Visual properties (size, color, contrast) must mirror the user's task
hierarchy rather than aesthetic whim (Saw & Gatzke 2024). In eye-tracking,
Gestalt proximity, continuity, and closure override raw dynamic saliency unless
motion directly aligns with user goals (Zou et al. 2025, `N = 42`).

| Principle                    | Mechanism                                                                             | When to Use                                                                              | Failure Mode                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Proximity (Harley 2020a)     | Related elements sit closer together than unrelated groups (`inner gap < outer gap`). | Default grouping method for labels + inputs, headings + paragraphs, and list clusters.   | Fails when sibling items have wildly uneven heights or narrow inter-column gutters.    |
| Common region (Harley 2020b) | Shared border, surface tint, or card encloses a group; overrides proximity.           | Use when irregular card heights, dense grids, or multi-column layouts blur spacing cues. | Overuse adds visual noise, nested box clutter, and "false floors" that halt scrolling. |

### Card and Container Boundary Rules

- Prefer **whitespace (proximity) first**; add a border or surface fill only
  when spacing alone creates ambiguity.
- **Never fragment tightly coupled controls across separate cards**: keep a
  label with its input, an input with its inline submit/clear button, and a
  list header with its filter bar inside the same immediate region.
- Avoid cards inside cards unless a distinct interactive elevation boundary
  (such as a draggable item or selectable tile) requires it.
- Avoid full-width boxed banners between content blocks that mimic a page footer
  ("false floor") and cause users to stop scrolling early.

## 6. Pre-Attentive Hierarchy Checklist and Failure Modes

Use pre-attentive channels (scale, weight, luminance contrast, spatial position)
to encode importance before conscious reading:

1. Can a user identify the primary action and page purpose at a glance
   without reading body copy?
2. Is visual rank backed by clear typographic scale and weight steps rather
   than competing bright accent colors?
3. Are unchunked peer groups kept within `3-5` items?
4. Do headings follow layer-cake scannability with high information scent?
5. Is every group separated by space first and borders only where needed?

| Failure Mode              | Symptom                                           | Root Cause                                                                  | Concrete Fix                                                                                       |
| ------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Wall-of-prose F-scan      | Users miss critical rules in paragraph 3.         | Missing headings and long unstructured blocks.                              | Split into descriptive `h2`/`h3` layers + `3-5` bullet chunks.                                     |
| Card soup / false floors  | Screen looks busy; users miss content below fold. | Every minor group wrapped in bordered cards.                                | Strip non-essential borders; ensure outer group spacing is visibly larger than inner element gaps. |
| Novice lockout            | Power users abandon repetitive workflows.         | Forced tooltips, confirm modals, or hidden shortcuts (expertise reversal).  | Make guidance inline/dismissible; expose keyboard shortcuts and direct filters.                    |
| Motion-hijacked attention | Users misclick or ignore form errors.             | Unrelated pulsing badges or auto-playing motion overrides static hierarchy. | Reserve motion strictly for task-aligned state changes (Zou et al. 2025).                          |
