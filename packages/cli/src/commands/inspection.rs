//! Shared versioned JSON output for registry inspection commands.

use serde::Serialize;

use crate::registry::RegistryComponent;
use crate::utils::logger;

pub(super) const SCHEMA_VERSION: u8 = 1;

#[derive(Serialize)]
pub(super) struct ComponentSummary<'a> {
    name: &'a str,
    description: &'a str,
    version: &'a str,
    category: &'a str,
}

impl<'a> From<&'a RegistryComponent> for ComponentSummary<'a> {
    fn from(component: &'a RegistryComponent) -> Self {
        Self {
            name: &component.name,
            description: &component.description,
            version: &component.version,
            category: &component.category,
        }
    }
}

pub(super) fn print_json(value: &impl Serialize) -> anyhow::Result<()> {
    logger::stdout(&serde_json::to_string_pretty(value)?);
    Ok(())
}
