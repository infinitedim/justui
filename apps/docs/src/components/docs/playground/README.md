# Component playground adapters

`ComponentPlayground` is the MDX entry point. Add one typed client adapter
per registry slug, then register it in `PLAYGROUND_ADAPTERS` and use
`<ComponentPlayground slug="button" lang="en" />` in each localized page.

An adapter owns its initial configuration, control definitions, React
fallback and Dart serialization. Pass the same validated configuration
to `PlaygroundShell` as scalar `props`, and reset it through `onReset`.
The shell handles the local preset, layout, view reset and clipboard.

Choose `compact` for small controls, `wide` for content/data, and
`interaction` for triggered scenes. Reuse `ChoiceField`, `BooleanField`,
`TextField`, `ControlGroup` and `AdvancedControls` before adding custom
controls. Use `playgroundTranslations` for shared labels and `dartString`
for user-provided Dart string literals. Keep invalid drafts out of the
canonical configuration.

Render a matching Flutter scene by reading validated `SceneContext.props`
with `PlaygroundProps`. Preserve the catalog demo when the props map is
empty. The host is 320 x 344; keep content bounded, including focus rings
and preset shadows. Keep transient interactions inside each renderer;
generated code represents the configured initial state. Offscreen views
may be removed by the existing bridge. Reset recreates the preview.

Add unit tests, locale coverage, fallback and live interaction checks,
and four preset/theme goldens. Check the component against the actual
CLI-installed Dart API and the existing Ink and Paper tokens. Review
existing scene consumers and bundle budgets before expanding the registry.
