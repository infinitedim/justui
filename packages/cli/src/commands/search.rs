//! Search the registry by component name, description, or category.

use anyhow::Result;
use serde::Serialize;
use std::collections::HashMap;

use super::inspection::{ComponentSummary, SCHEMA_VERSION, print_json};
use crate::config::JustUIConfig;
use crate::registry::{RegistryClient, RegistryComponent};
use crate::utils::logger;

#[derive(Serialize)]
struct SearchResults<'a> {
    version: u8,
    components: Vec<ComponentSummary<'a>>,
}

/// Searches the registry and emits text or versioned JSON.
///
/// # Errors
/// Returns an error if the registry cannot be fetched or the results cannot be serialized.
pub fn run(query: &str, category: Option<&str>, json: bool) -> Result<()> {
    let registry_url = std::fs::read_to_string(JustUIConfig::CONFIG_FILE_NAME).map_or_else(
        |_| JustUIConfig::DEFAULT_REGISTRY_URL.to_string(),
        |content| JustUIConfig::from_yaml(&content).registry_url,
    );
    let index = RegistryClient::new(registry_url).fetch_index()?;
    let query_lc = query.to_lowercase();
    let category_lc = category.map(str::to_lowercase);
    let results = search_components(&index.components, &query_lc, category_lc.as_deref());

    if json {
        return print_json(&SearchResults {
            version: SCHEMA_VERSION,
            components: results.into_iter().map(ComponentSummary::from).collect(),
        });
    }

    print_results(&results, query, &query_lc);
    Ok(())
}

fn search_components<'a>(
    components: &'a [RegistryComponent],
    query: &str,
    category: Option<&str>,
) -> Vec<&'a RegistryComponent> {
    let mut name_matches = Vec::new();
    let mut other_matches = Vec::new();

    for component in components {
        let category_lc = component.category.to_lowercase();
        if category.is_some_and(|filter| filter != category_lc) {
            continue;
        }

        if component.name.contains(query) {
            name_matches.push(component);
        } else if component.description.to_lowercase().contains(query)
            || category_lc.contains(query)
        {
            other_matches.push(component);
        }
    }

    name_matches.extend(other_matches);
    name_matches
}

fn print_results(results: &[&RegistryComponent], query: &str, query_lc: &str) {
    let query = logger::terminal_text(query);
    if results.is_empty() {
        logger::stdout(&format!("No components found matching \"{query}\"."));
        return;
    }

    logger::stdout(&format!("Search results for \"{query}\":\n"));
    let mut groups: HashMap<&str, Vec<&RegistryComponent>> = HashMap::new();
    let mut category_order = Vec::new();
    for &component in results {
        let category = component.category.as_str();
        if !groups.contains_key(category) {
            category_order.push(category);
        }
        groups.entry(category).or_default().push(component);
    }

    let dot = logger::paint_stdout("\u{25cf}", 32);
    for category in category_order {
        let mut chars = category.chars();
        let title = chars.next().map_or_else(String::new, |c| {
            c.to_uppercase().to_string() + chars.as_str()
        });
        logger::stdout(&format!("  {}:", logger::terminal_text(&title)));

        for component in &groups[category] {
            let name = highlight_name(&component.name, query_lc);
            let padding = " ".repeat(16usize.saturating_sub(component.name.len()));
            let version = format!("(v{})", logger::terminal_text(&component.version));
            let description = logger::terminal_text(&component.description);
            logger::stdout(&format!(
                "    {dot} {name}{padding} {version:<10} {description}"
            ));
        }
    }

    logger::stdout("");
    logger::stdout(&format!("{} component(s) found.", results.len()));
}

fn highlight_name<'a>(name: &'a str, query: &str) -> std::borrow::Cow<'a, str> {
    use std::borrow::Cow;

    if !logger::stdout_has_color() || query.is_empty() {
        return Cow::Borrowed(name);
    }

    // Registry slugs are lowercase ASCII, so matching preserves byte boundaries.
    let mut highlighted = String::new();
    let mut last = 0;
    for (start, matched) in name.match_indices(query) {
        highlighted.push_str(&name[last..start]);
        highlighted.push_str(&logger::paint_stdout(matched, 33));
        last = start + matched.len();
    }
    highlighted.push_str(&name[last..]);
    Cow::Owned(highlighted)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_search_run_uninitialized() {
        let _lock = crate::utils::lock_test_mutex();
        let temp_dir = tempfile::tempdir().unwrap();
        let _guard = crate::utils::set_dir(temp_dir.path());

        assert!(run("button", None, false).is_err());
    }

    #[test]
    fn test_search_run_initialized_with_local_registry() {
        let _lock = crate::utils::lock_test_mutex();
        let temp_dir = tempfile::tempdir().unwrap();
        let _guard = crate::utils::set_dir(temp_dir.path());

        let registry_dir = temp_dir.path().join("registry");
        std::fs::create_dir_all(&registry_dir).unwrap();
        std::fs::write(
            registry_dir.join("index.json"),
            serde_json::to_string(&serde_json::json!({
                "version": "0.1.0",
                "presets": ["default"],
                "components": [
                    {
                        "name": "button",
                        "version": "0.1.0",
                        "description": "Button component",
                        "category": "primitives",
                        "supportedPresets": ["default"],
                        "registryDependencies": [],
                        "pubDependencies": {},
                        "files": {}
                    }
                ]
            }))
            .unwrap(),
        )
        .unwrap();

        std::fs::write(
            "justui.config.yaml",
            format!("registry_url: {}\n", registry_dir.display()),
        )
        .unwrap();

        assert!(run("button", None, false).is_ok());
        assert!(run("nonexistent", None, false).is_ok());
    }
}
