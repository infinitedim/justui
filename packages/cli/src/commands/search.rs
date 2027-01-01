//! Search the registry by component name, description, category, alias, or typo.
//!
//! # Invariants
//! - Untrusted custom registries are verified with `trust_store::ensure_registry_trusted_for_preview`
//!   before fetching `index.json`.
//! - JSON output keeps the `SearchResults` (`version` + `ComponentSummary`) schema.

use anyhow::{Context, Result};
use serde::Serialize;
use std::collections::HashMap;

use super::inspection::{ComponentSummary, SCHEMA_VERSION, print_json};
use crate::config::JustUIConfig;
use crate::registry::{RegistryClient, RegistryComponent};
use crate::utils::{logger, trust_store};

const SEARCH_ALIASES: &[(&str, &[&str])] = &[
    ("btn", &["button"]),
    ("modal", &["dialog"]),
    ("popup", &["dialog", "popover"]),
    ("snackbar", &["toast"]),
    ("notification", &["toast", "alert"]),
    ("dropdown", &["select"]),
    ("combobox", &["select"]),
    ("navbar", &["bottom-nav", "sidebar"]),
    ("nav", &["bottom-nav", "sidebar", "breadcrumb", "tabs"]),
    ("textfield", &["input"]),
    ("textbox", &["input"]),
    ("input", &["input"]),
    ("divider", &["separator"]),
    ("loader", &["progress", "skeleton"]),
    ("spinner", &["progress", "skeleton"]),
    ("toggle", &["switch"]),
    ("tag", &["badge", "chip"]),
];

const EMPTY_SEARCH_HINT: &str = "run \"justui list\" to see all components";

#[derive(Serialize)]
struct SearchResults<'a> {
    version: u8,
    components: Vec<ComponentSummary<'a>>,
}

struct NormalizedQuery {
    tokens: Vec<String>,
    compact: String,
}

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
struct MatchScore {
    tier: u8,
    sub_rank: usize,
    name_len: usize,
}

/// Searches the registry and emits text or versioned JSON.
///
/// # Errors
/// Returns an error if the registry is untrusted, cannot be fetched, or JSON serialization fails.
pub fn run(query: &str, category: Option<&str>, json: bool) -> Result<()> {
    let registry_url = match std::fs::read_to_string(JustUIConfig::CONFIG_FILE_NAME) {
        Ok(content) => {
            JustUIConfig::try_from_yaml(&content)
                .with_context(|| format!("parsing {}", JustUIConfig::CONFIG_FILE_NAME))?
                .registry_url
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            JustUIConfig::DEFAULT_REGISTRY_URL.to_string()
        }
        Err(e) => {
            return Err(e).with_context(|| format!("reading {}", JustUIConfig::CONFIG_FILE_NAME));
        }
    };
    trust_store::ensure_registry_trusted_for_preview(&registry_url)?;
    let index = RegistryClient::new(registry_url).fetch_index()?;
    let category_lc = category.map(str::to_lowercase);
    let results = search_components(&index.components, query, category_lc.as_deref());

    if json {
        return print_json(&SearchResults {
            version: SCHEMA_VERSION,
            components: results.into_iter().map(ComponentSummary::from).collect(),
        });
    }

    print_results(&index.components, &results, query, category_lc.as_deref());
    Ok(())
}

fn normalize_tokens(text: &str) -> Vec<String> {
    text.to_lowercase()
        .split(|c: char| c == '-' || c == '_' || c.is_whitespace())
        .filter(|tok| !tok.is_empty())
        .map(ToString::to_string)
        .collect()
}

fn compact_normalized(text: &str) -> String {
    text.to_lowercase()
        .chars()
        .filter(|c| *c != '-' && *c != '_' && !c.is_whitespace())
        .collect()
}

fn parse_query(query: &str) -> NormalizedQuery {
    NormalizedQuery {
        tokens: normalize_tokens(query),
        compact: compact_normalized(query),
    }
}

fn alias_targets(term: &str) -> &'static [&'static str] {
    SEARCH_ALIASES
        .iter()
        .find(|(alias, _)| *alias == term)
        .map_or(&[], |(_, targets)| *targets)
}

fn damerau_levenshtein(a: &str, b: &str) -> usize {
    let a_chars: Vec<char> = a.chars().collect();
    let b_chars: Vec<char> = b.chars().collect();
    let (m, n) = (a_chars.len(), b_chars.len());
    if m == 0 {
        return n;
    }
    if n == 0 {
        return m;
    }
    let mut dp = vec![vec![0usize; n + 1]; m + 1];
    for (i, row) in dp.iter_mut().enumerate() {
        row[0] = i;
    }
    for (j, cell) in dp[0].iter_mut().enumerate() {
        *cell = j;
    }
    for i in 1..=m {
        for j in 1..=n {
            let cost = usize::from(a_chars[i - 1] != b_chars[j - 1]);
            let mut best = (dp[i - 1][j] + 1)
                .min(dp[i][j - 1] + 1)
                .min(dp[i - 1][j - 1] + cost);
            if i > 1
                && j > 1
                && a_chars[i - 1] == b_chars[j - 2]
                && a_chars[i - 2] == b_chars[j - 1]
            {
                best = best.min(dp[i - 2][j - 2] + 1);
            }
            dp[i][j] = best;
        }
    }
    dp[m][n]
}

fn strict_fuzzy_limit(len: usize) -> Option<usize> {
    match len {
        0..=2 => None,
        3..=5 => Some(1),
        _ => Some(2),
    }
}

fn loose_fuzzy_limit(query_len: usize, target_len: usize) -> Option<usize> {
    let raw = match query_len {
        0..=2 => return None,
        3 => 1,
        4..=6 => 2,
        _ => 3,
    };
    let cap = query_len.max(target_len) / 2;
    (cap > 0).then_some(raw.min(cap))
}

fn min_fuzzy_distance(
    term: &str,
    name_compact: &str,
    name_tokens: &[String],
    limit_fn: fn(usize, usize) -> Option<usize>,
) -> Option<usize> {
    let term_len = term.chars().count();
    let mut best: Option<usize> = None;
    for candidate in std::iter::once(name_compact).chain(name_tokens.iter().map(String::as_str)) {
        let Some(limit) = limit_fn(term_len, candidate.chars().count()) else {
            continue;
        };
        let dist = damerau_levenshtein(term, candidate);
        if dist <= limit {
            best = Some(best.map_or(dist, |prev| prev.min(dist)));
        }
    }
    best
}

fn alias_rank(term: &str, name_compact: &str, name_tokens: &[String]) -> Option<usize> {
    let mut best: Option<usize> = None;
    for target in alias_targets(term) {
        let target_compact = compact_normalized(target);
        let target_tokens = normalize_tokens(target);
        let rank = if name_compact == target_compact {
            Some(0)
        } else if name_tokens.iter().any(|t| t == &target_compact)
            || (!target_tokens.is_empty()
                && target_tokens.iter().all(|tt| name_tokens.contains(tt)))
        {
            Some(1)
        } else if name_compact.contains(&target_compact) {
            Some(2)
        } else {
            None
        };
        if let Some(r) = rank {
            best = Some(best.map_or(r, |prev| prev.min(r)));
        }
    }
    best
}

fn token_matches_component(
    token: &str,
    name_compact: &str,
    name_tokens: &[String],
    desc_compact: &str,
    cat_compact: &str,
) -> Option<bool> {
    if name_compact.contains(token) || alias_rank(token, name_compact, name_tokens).is_some() {
        return Some(true);
    }
    if desc_compact.contains(token) || cat_compact.contains(token) {
        return Some(false);
    }
    None
}

fn score_name_or_alias(
    query: &NormalizedQuery,
    name_compact: &str,
    name_tokens: &[String],
    name_len: usize,
) -> Option<MatchScore> {
    let score = |tier, sub_rank| {
        Some(MatchScore {
            tier,
            sub_rank,
            name_len,
        })
    };
    if name_compact == query.compact {
        return score(0, 0);
    }
    if name_compact.starts_with(&query.compact) {
        return score(1, 0);
    }
    if !query.tokens.is_empty() && query.tokens.iter().all(|qt| name_tokens.contains(qt)) {
        return score(2, 0);
    }
    if name_compact.contains(&query.compact) {
        return score(3, 0);
    }
    alias_rank(&query.compact, name_compact, name_tokens).and_then(|sub_rank| score(4, sub_rank))
}

fn score_component(component: &RegistryComponent, query: &NormalizedQuery) -> Option<MatchScore> {
    let name_tokens = normalize_tokens(&component.name);
    let name_compact = compact_normalized(&component.name);
    let name_len = component.name.chars().count();
    if query.compact.is_empty() {
        return Some(MatchScore {
            tier: 0,
            sub_rank: 0,
            name_len,
        });
    }
    if let Some(score) = score_name_or_alias(query, &name_compact, &name_tokens, name_len) {
        return Some(score);
    }

    let desc_compact = compact_normalized(&component.description);
    let cat_compact = compact_normalized(&component.category);
    let mut name_hits = 0usize;
    let mut all_match = !query.tokens.is_empty();
    for tok in &query.tokens {
        if let Some(in_name) = token_matches_component(
            tok,
            &name_compact,
            &name_tokens,
            &desc_compact,
            &cat_compact,
        ) {
            name_hits += usize::from(in_name);
        } else {
            all_match = false;
            break;
        }
    }
    if all_match {
        return Some(MatchScore {
            tier: 5,
            sub_rank: query.tokens.len().saturating_sub(name_hits),
            name_len,
        });
    }
    if query.tokens.len() == 1
        && let Some(dist) =
            min_fuzzy_distance(&query.compact, &name_compact, &name_tokens, |q_len, _| {
                strict_fuzzy_limit(q_len)
            })
    {
        return Some(MatchScore {
            tier: 6,
            sub_rank: dist,
            name_len,
        });
    }
    None
}

fn search_components<'a>(
    components: &'a [RegistryComponent],
    query: &str,
    category: Option<&str>,
) -> Vec<&'a RegistryComponent> {
    let parsed = parse_query(query);
    let mut scored: Vec<(MatchScore, &'a RegistryComponent)> = components
        .iter()
        .filter(|component| {
            category.is_none_or(|filter| filter == component.category.to_lowercase())
        })
        .filter_map(|component| score_component(component, &parsed).map(|score| (score, component)))
        .collect();

    if !parsed.compact.is_empty() {
        scored.sort_by(|(sa, ca), (sb, cb)| sa.cmp(sb).then_with(|| ca.name.cmp(&cb.name)));
    }
    scored.into_iter().map(|(_, component)| component).collect()
}

fn suggest_did_you_mean<'a>(
    components: &'a [RegistryComponent],
    query: &str,
    category: Option<&str>,
) -> Vec<&'a str> {
    let parsed = parse_query(query);
    if parsed.compact.is_empty() {
        return Vec::new();
    }

    let mut candidates: Vec<(usize, &'a str)> = components
        .iter()
        .filter(|component| {
            category.is_none_or(|filter| filter == component.category.to_lowercase())
        })
        .filter_map(|component| {
            let name_compact = compact_normalized(&component.name);
            let name_tokens = normalize_tokens(&component.name);
            min_fuzzy_distance(
                &parsed.compact,
                &name_compact,
                &name_tokens,
                loose_fuzzy_limit,
            )
            .map(|dist| (dist, component.name.as_str()))
        })
        .collect();
    candidates.sort_by(|(da, na), (db, nb)| da.cmp(db).then_with(|| na.cmp(nb)));
    candidates
        .into_iter()
        .take(3)
        .map(|(_, name)| name)
        .collect()
}

fn format_results_lines(
    all_components: &[RegistryComponent],
    results: &[&RegistryComponent],
    query: &str,
    category: Option<&str>,
) -> (Vec<String>, Option<&'static str>) {
    let safe_query = logger::terminal_text(query);
    if results.is_empty() {
        let mut lines = vec![format!("No components found matching \"{safe_query}\".")];
        let suggestions = suggest_did_you_mean(all_components, query, category);
        if !suggestions.is_empty() {
            let formatted: Vec<String> = suggestions
                .into_iter()
                .map(|s| logger::terminal_text(s).into_owned())
                .collect();
            lines.push(format!("Did you mean: {}?", formatted.join(", ")));
        }
        return (lines, Some(EMPTY_SEARCH_HINT));
    }

    let mut lines = vec![format!("Search results for \"{safe_query}\":\n")];
    let mut groups: HashMap<&str, Vec<&RegistryComponent>> = HashMap::new();
    let mut category_order = Vec::new();
    for &component in results {
        let cat = component.category.as_str();
        if !groups.contains_key(cat) {
            category_order.push(cat);
        }
        groups.entry(cat).or_default().push(component);
    }

    let name_width = results
        .iter()
        .map(|c| logger::terminal_text(&c.name).chars().count())
        .max()
        .unwrap_or(0)
        .max(16);
    let query_lc = query.to_lowercase();
    let dot = logger::paint_stdout("\u{25cf}", 32);

    for cat in category_order {
        let mut chars = cat.chars();
        let title = chars.next().map_or_else(String::new, |c| {
            c.to_uppercase().to_string() + chars.as_str()
        });
        lines.push(format!("  {}:", logger::terminal_text(&title)));

        for component in &groups[cat] {
            let safe_name = logger::terminal_text(&component.name);
            let highlighted = highlight_name(&safe_name, &query_lc);
            let padding = " ".repeat(name_width.saturating_sub(safe_name.chars().count()));
            let version = format!("(v{})", logger::terminal_text(&component.version));
            let description = logger::terminal_text(&component.description);
            lines.push(format!(
                "    {dot} {highlighted}{padding} {version:<10} {description}"
            ));
        }
    }

    lines.push(String::new());
    lines.push(format!("{} component(s) found.", results.len()));
    (lines, None)
}

fn print_results(
    all_components: &[RegistryComponent],
    results: &[&RegistryComponent],
    query: &str,
    category: Option<&str>,
) {
    let (lines, hint) = format_results_lines(all_components, results, query, category);
    for line in lines {
        logger::stdout(&line);
    }
    if let Some(hint_msg) = hint {
        logger::hint(hint_msg);
    }
}

fn highlight_name<'a>(name: &'a str, query: &str) -> std::borrow::Cow<'a, str> {
    use std::borrow::Cow;

    if !logger::stdout_has_color() || query.is_empty() {
        return Cow::Borrowed(name);
    }

    let haystack = if name.is_ascii() && query.is_ascii() {
        Cow::Owned(name.to_ascii_lowercase())
    } else {
        Cow::Borrowed(name)
    };
    let needle = if name.is_ascii() && query.is_ascii() {
        Cow::Owned(query.to_ascii_lowercase())
    } else {
        Cow::Borrowed(query)
    };

    let mut highlighted = String::new();
    let mut last = 0;
    for (start, matched) in haystack.match_indices(needle.as_ref()) {
        highlighted.push_str(&name[last..start]);
        let end = start + matched.len();
        highlighted.push_str(&logger::paint_stdout(&name[start..end], 33));
        last = end;
    }
    if last == 0 {
        return Cow::Borrowed(name);
    }
    highlighted.push_str(&name[last..]);
    Cow::Owned(highlighted)
}

#[cfg(test)]
mod tests {
    use super::*;

    struct TestTrustConfigGuard;

    impl TestTrustConfigGuard {
        fn new(dir: &std::path::Path) -> Self {
            trust_store::set_test_config_dir(Some(dir.to_path_buf()));
            Self
        }
    }

    impl Drop for TestTrustConfigGuard {
        fn drop(&mut self) {
            trust_store::set_test_config_dir(None);
        }
    }

    fn comp(name: &str, category: &str, description: &str) -> RegistryComponent {
        RegistryComponent {
            name: name.to_string(),
            version: "1.0.0".to_string(),
            description: description.to_string(),
            category: category.to_string(),
            internal: false,
            supported_presets: vec!["default".to_string()],
            registry_dependencies: vec![],
            pub_dependencies: HashMap::new(),
            files: HashMap::new(),
        }
    }

    fn sample_catalog() -> Vec<RegistryComponent> {
        vec![
            comp("icon-button", "controls", "Icon only button"),
            comp("button-group", "controls", "Grouped actions"),
            comp("button", "controls", "Clickable button"),
            comp("accordion", "disclosure", "Collapsible sections"),
            comp("date-picker", "forms", "Calendar selection input"),
            comp("dialog", "overlays", "Modal window"),
            comp("toast", "feedback", "Temporary notification"),
            comp("select", "forms", "Pick from options"),
            comp("bottom-nav", "navigation", "Bottom bar navigation"),
            comp("sidebar", "navigation", "Side rail navigation"),
            comp("input", "forms", "Includes button actions"),
            comp("separator", "layout", "Visual divider line"),
            comp("progress", "feedback", "Loading indicator"),
            comp("skeleton", "feedback", "Placeholder shimmer"),
        ]
    }

    #[test]
    fn test_search_run_uninitialized() {
        let _lock = crate::utils::lock_test_mutex();
        let temp_dir = tempfile::tempdir().unwrap();
        let _guard = crate::utils::set_dir(temp_dir.path());
        assert!(run("button", None, false).is_err());
    }

    #[test]
    fn test_search_enforces_preview_trust_and_runs_when_trusted() {
        let _lock = crate::utils::lock_test_mutex();
        let temp_dir = tempfile::tempdir().unwrap();
        let _guard = crate::utils::set_dir(temp_dir.path());
        let _cfg = TestTrustConfigGuard::new(&temp_dir.path().join("user-config"));
        trust_store::set_trust_registry_flag(false);

        let registry_dir = temp_dir.path().join("registry");
        std::fs::create_dir_all(&registry_dir).unwrap();
        std::fs::write(
            registry_dir.join("index.json"),
            serde_json::json!({
                "version": "0.1.0",
                "presets": ["default"],
                "components": [comp("button", "primitives", "Button component")]
            })
            .to_string(),
        )
        .unwrap();
        std::fs::write(
            "justui.config.yaml",
            format!("registry_url: {}\n", registry_dir.display()),
        )
        .unwrap();

        let err = run("button", None, false).unwrap_err();
        assert!(matches!(
            err.downcast_ref::<crate::errors::CliError>(),
            Some(crate::errors::CliError::Usage(_))
        ));

        let _trust = trust_store::TestTrustGuard::new();
        assert!(run("button", None, false).is_ok());
        assert!(run("nonexistent", None, false).is_ok());
    }

    #[test]
    fn test_search_normalizes_separators_aliases_and_multi_token_and() {
        let catalog = sample_catalog();
        for query in ["datepicker", "date-picker", "date_picker", "date picker"] {
            let names: Vec<&str> = search_components(&catalog, query, None)
                .into_iter()
                .map(|c| c.name.as_str())
                .collect();
            assert_eq!(names, vec!["date-picker"], "failed for query {query:?}");
        }

        let modal: Vec<&str> = search_components(&catalog, "modal", None)
            .into_iter()
            .map(|c| c.name.as_str())
            .collect();
        assert_eq!(modal.first().copied(), Some("dialog"));

        let btn: Vec<&str> = search_components(&catalog, "btn", None)
            .into_iter()
            .map(|c| c.name.as_str())
            .collect();
        assert_eq!(btn, vec!["button", "icon-button", "button-group"]);

        let multi: Vec<&str> = search_components(&catalog, "date forms", None)
            .into_iter()
            .map(|c| c.name.as_str())
            .collect();
        assert_eq!(multi, vec!["date-picker"]);
        assert!(search_components(&catalog, "date zebra", None).is_empty());
    }

    #[test]
    fn test_search_ranking_and_typo_tolerance() {
        let catalog = sample_catalog();
        let button_rank: Vec<&str> = search_components(&catalog, "button", None)
            .into_iter()
            .map(|c| c.name.as_str())
            .collect();
        assert_eq!(
            &button_rank[..4],
            &["button", "button-group", "icon-button", "input"]
        );

        let buttn: Vec<&str> = search_components(&catalog, "buttn", None)
            .into_iter()
            .map(|c| c.name.as_str())
            .collect();
        assert_eq!(buttn.first().copied(), Some("button"));

        let accordian: Vec<&str> = search_components(&catalog, "accordian", None)
            .into_iter()
            .map(|c| c.name.as_str())
            .collect();
        assert_eq!(accordian, vec!["accordion"]);

        assert!(search_components(&catalog, "zz", None).is_empty());
    }

    #[test]
    fn test_search_long_slug_alignment_and_empty_hints() {
        let _lock = crate::utils::lock_test_mutex();
        logger::init(false, 0, true);
        let items = vec![
            comp("button", "controls", "Short slug"),
            comp("very-long-component-slug", "controls", "Long slug"),
        ];
        let refs: Vec<&RegistryComponent> = items.iter().collect();
        let (lines, hint) = format_results_lines(&items, &refs, "", None);
        assert!(hint.is_none());
        let short_col = lines
            .iter()
            .find(|l| l.contains("button"))
            .unwrap()
            .find("(v1.0.0)")
            .unwrap();
        let long_col = lines
            .iter()
            .find(|l| l.contains("very-long-component-slug"))
            .unwrap()
            .find("(v1.0.0)")
            .unwrap();
        assert_eq!(short_col, long_col);

        let catalog = sample_catalog();
        assert!(search_components(&catalog, "butonsx", None).is_empty());
        let (did_you_mean_lines, empty_hint) = format_results_lines(&catalog, &[], "butonsx", None);
        assert!(
            did_you_mean_lines
                .iter()
                .any(|l| l.starts_with("Did you mean:") && l.contains("button"))
        );
        assert_eq!(empty_hint, Some(EMPTY_SEARCH_HINT));

        let (no_sugg_lines, no_sugg_hint) =
            format_results_lines(&catalog, &[], "nonexistent_query_xyz", None);
        assert!(!no_sugg_lines.iter().any(|l| l.contains("Did you mean")));
        assert_eq!(no_sugg_hint, Some(EMPTY_SEARCH_HINT));
    }

    #[test]
    fn test_search_json_shape_keeps_version_and_summary() {
        let catalog = sample_catalog();
        let found = search_components(&catalog, "button", None);
        let payload = serde_json::to_value(SearchResults {
            version: SCHEMA_VERSION,
            components: found.into_iter().map(ComponentSummary::from).collect(),
        })
        .unwrap();
        assert_eq!(payload["version"], 1);
        assert_eq!(payload["components"][0]["name"], "button");
        assert_eq!(payload["components"][0]["version"], "1.0.0");
        assert_eq!(payload["components"][0]["category"], "controls");
        assert_eq!(payload["components"][0]["description"], "Clickable button");
    }
}
