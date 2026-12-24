# Typography, Legibility, Contrast, and Polarity

Empirical rules for prose measure, text spacing, stroke contrast sensitivity,
normative WCAG 2.2 AA contrast math, polarity safeguards, and CVD legibility.

## 1. Prose Measure and Script Boundaries

Evaluate continuous prose by actual characters or glyphs per line. CSS `ch`
uses the width of the font's zero glyph and is an estimate for layout.

| Regime              | Target / Threshold                                      | Evidence & Standard                                                                             | Boundary Condition                                                                                                                    |
| ------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Latin body measure  | `50-75` characters                                      | Scott / Baymard (2022)                                                                          | Suggested range for continuous Latin prose.                                                                                           |
| Visual presentation | `<= 80` characters or glyphs (`<= 40` CJK)              | [WCAG 2.2 SC 1.4.8 (AAA)](https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html) | One of the settings the user must be able to achieve for blocks of text at AAA.                                                       |
| Narrow or zoomed    | About `13` characters (`8` for low vision in the study) | Atilgan, Xiong, & Legge (2020, `N = 30` + `10`)                                                 | Reading-speed heuristic. For `320` CSS px reflow, check access to content and functionality with the scrolling required by SC 1.4.10. |
| Non-Latin boundary  | Script-specific validation                              | Ganayim & Ibrahim (2013)                                                                        | Arabic single-column reading shows distinct line-length behavior; do not extrapolate Latin caps blindly to RTL/non-Latin scripts.     |

## 2. Line Height, Text Spacing, and Crowding

- **Minimum body line height**: `>= 1.5x` font size for continuous prose;
  short headings (`<= 2-3` lines) may tighten line height provided ascenders
  and descenders never collide.
- **WCAG 2.2 SC 1.4.12 Text Spacing (AA)**. Test for loss of content or functionality
  by applying only these four user overrides together.
  Use the applicable settings for the language and script. Each value is relative
  to the font size.
  - Line height `>= 1.5x` font size
  - Paragraph spacing `>= 2x` font size
  - Letter spacing `>= 0.12x` font size
  - Word spacing `>= 0.16x` font size

  Authored spacing can use different values. See [WCAG 2.2 SC 1.4.12](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html).

- **When spacing helps most**: Blackmore-Wright, Georgeson, & Anderson (2013)
  showed double line + word spacing increased reading speed `+26%` (high
  contrast) and `+46%` (low contrast) and halved errors in macular disease;
  Joo et al. (2018) confirmed spacing gains are specific to visual crowding
  subtypes, and Katzir et al. (2013) bounded effects across reading development.
  Expect spacing to **rescue crowded, low-vision, or low-contrast reading**
  rather than dramatically speeding up typical high-contrast prose.
- **Implementation rule**: Never lock multi-line text containers to fixed `px`
  heights or `overflow: hidden` without expansion; let containers grow vertically
  under font/spacing scaling.

## 3. Stroke Weight, Typeface, and Contrast Sensitivity

| Parameter                    | Empirical Rule                                                                                                                      | Source                                                                                                                                            |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Body font weight             | Use moderate weights (`400-700`) across body and headings; avoid hairline (`< 300`) and ultra-black (`>= 800`) at small/body sizes. | Beier & Oderkerk (2019): overly thin or overly heavy strokes impair letter recognition across sizes; moderate boldness helps small visual angles. |
| Stroke contrast / low vision | Prefer low-stroke-contrast, open-counter faces for UI labels, small text, and low-vision reading.                                   | Minakata et al. (2023); Sheedy et al. (2005) (threshold legibility optimal ~`9 px` / `10 pt`, wide-counter sans beat Times New Roman).            |
| Serif vs sans at normal size | Choose by hierarchy and tone; neither guarantees faster normal-size web reading.                                                    | Vecino et al. (2022, `N = 246`): no significant reading speed, comprehension, or usability difference at standard web sizes.                      |
| Age-related CSF loss         | Older readers exhibit reduced Barten contrast sensitivity function (CSF) at higher spatial frequencies.                             | Joulan et al. (2015): avoid tiny light-weight gray captions; keep secondary text crisp and sufficiently weighted.                                 |
| Tabular numerals             | Enable `font-variant-numeric: tabular-nums` / `FontFeature.tabularFigures()` for tables, prices, timers, and counters.              | Prevents horizontal jitter and aligns decimal/column comparison.                                                                                  |

## 4. Normative Contrast Floor (WCAG 2.2 AA / AAA)

Evaluate color pairs where they render. Apply the AA contrast thresholds to
text, required control or state cues, and meaningful graphics.

| Target                 | WCAG 2.2 AA (Normative Floor) | WCAG 2.2 AAA (Enhanced) | Size / Scope Definition                                                                                                                                                                                        |
| ---------------------- | ----------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Normal text            | `>= 4.5:1`                    | `>= 7.0:1`              | `< 18 pt` (`24 CSS px`) regular or `< 14 pt` (`56/3 CSS px`) bold.                                                                                                                                             |
| Large text             | `>= 3.0:1`                    | `>= 4.5:1`              | `>= 18 pt` (`24 CSS px`) regular or `>= 14 pt` (`56/3 CSS px`) bold.                                                                                                                                           |
| Non-text UI & graphics | `>= 3.0:1`                    | --                      | Measure adjacent colors for cues required to identify controls or states and for graphics required to understand content. See [SC 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). |
| Disabled / decorative  | Exempt                        | Exempt                  | Inactive controls (`disabled`) and purely decorative artwork carrying no meaning.                                                                                                                              |

### Exact WCAG 2.2 Relative Luminance Math (Piecewise sRGB `0.04045`)

For 8-bit sRGB channels `R8, G8, B8` in `0..255`:

1. Normalize: `c = C8 / 255.0`.
2. Linearize each channel:
   - If `c <= 0.04045`: `C_lin = c / 12.92`
   - Else: `C_lin = ((c + 0.055) / 1.055) ** 2.4`
3. Compute relative luminance:
   `L = 0.2126 * R_lin + 0.7152 * G_lin + 0.0722 * B_lin`
4. Compute contrast ratio between lighter `L1` and darker `L2`:
   `CR = (L1 + 0.05) / (L2 + 0.05)` (range `1.0` to `21.0`).

If foreground has alpha `< 1.0`, composite it over the opaque background color
first in sRGB (`out = alpha * fg + (1 - alpha) * bg`) before linearizing.

## 5. Polarity, Dark Mode Safeguards, and APCA Boundary

- **Positive polarity (dark text on light background) has a measurable acuity
  advantage**: Piepenbrock, Mayr, & Buchner (2013, 2014a, 2014b) proved positive
  polarity yields higher visual acuity and proofreading accuracy across younger
  and older adults (via smaller pupil diameter reducing optical aberration),
  with an increasing linear advantage at smaller character sizes (`8-14 pt`).
  Muhamad & Nor Amali (2023, `28` studies) and Swiatczak & Schaeffel (2022)
  corroborate polarity effects on visual response.
- **Dark mode (negative polarity) safeguards**:
  - Dobres et al. (2017) found white-on-black glance legibility is worst under
    dark ambient lighting.
  - Fan et al. (2024) measured visual fatigue under negative polarity: white and
    yellow text produced the lowest fatigue, whereas **red text caused the
    highest fatigue**; higher ambient illumination reduced fatigue.
  - **Operational rules for dark surfaces**:
    1. **Never use saturated red for body copy or dense status paragraphs on
       dark backgrounds**; keep error copy high-luminance (soft off-white or
       high-luminance coral/rose with `>= 4.5:1` and icon cue).
    2. Build comfortable luminance margins above the `4.5:1` AA floor for
       dark-mode body text (aiming toward WCAG 2.2 AAA `7:1` for long reading),
       while avoiding pure `#FFFFFF` with hairline (`< 300`) strokes that cause
       halation.
- **APCA vs WCAG 2.2 boundary (`Sareena & Hofmann 2026`; `WCAG 3.0 Draft`)**:
  WCAG 2.x `CR` is polarity-symmetric and ignores continuous stroke-weight and
  spatial-frequency sensitivity; APCA models polarity asymmetrically on a
  separate, non-interchangeable scale. **Binding rule**: keep **WCAG 2.2 AA
  (`4.5:1` / `3:1`) as the normative pass/fail gate**; use stroke weight (`>= 400`)
  and dark-mode luminance margins as perceptual safeguards without replacing WCAG
  thresholds with APCA numbers.

## 6. Color Vision Deficiency (CVD) and Luminance Independence

- **Luminance over hue**: Chromatic contrast cannot substitute for luminance
  contrast (Buchner & Baumgartner 2007). Contrast ratio explained `97.16%` of
  achromatic visual resolution variance vs `77.4%` on chromatic backgrounds
  (Chen & Muhamad 2022).
- **Monotonic luminance palettes (`Stauffer & Zeileis 2024`)**: Rainbow palettes
  collapse under deuteranomaly because luminance rises and falls unevenly;
  sequential and categorical palettes with **monotonic luminance** remain
  legible under deuteranopia and grayscale conversion (corroborated across CVD
  literature: Alabdulkader et al. 2025; Miyazaki et al. 2022; Sidorchuk et al.
  2025; Kunzmann et al. 2020; Mizutani et al. 2026; Haque & Csallner 2026).
- **Hard rule**: Never encode validation state, link identity, chart series, or
  status using hue (especially red vs green) alone. Always pair color with
  explicit luminance contrast (`>= 3:1` / `4.5:1`) plus an icon, pattern,
  underline, or text label.
