//! Interactive ratatui front-end for `justui list`: event loop, key handling and
//! rendering. Command entry and local status resolution live in `mod.rs`.
//!
//! # Invariants
//! - Bulk install enforces `trust_store::ensure_registry_trusted` and
//!   `confirm_missing_pub_deps` before writing any files.
//! - Untrusted registry strings pass through `logger::terminal_text` before rendering.
//! - Terminal color styles come solely from `logger::stdout_has_color()`.

use anyhow::Result;
use crossterm::event::{Event, KeyCode};
use ratatui::{
    Terminal,
    backend::CrosstermBackend,
    layout::{Alignment, Constraint, Direction, Layout},
    style::{Color, Modifier, Style},
    text::{Line, Span},
    widgets::{Block, Borders, List, ListItem, ListState, Paragraph, Wrap},
};
use std::collections::HashSet;
use std::io;

use crate::commands::add::{
    AddComponentOptions, InstallDirs, OperationDetail, PubDepsPolicy, add_component_with_options,
    confirm_missing_pub_deps, resolve_all_components, resolve_dependencies_recursive,
};
use crate::config::JustUIConfig;
use crate::registry::{RegistryClient, RegistryComponent, RegistryIndex};
use crate::utils::{logger, prompt, trust_store};

use super::{InputMode, KeyAction, get_component_status};

struct BulkInstallOutcome {
    succeeded: Vec<String>,
    failed: Vec<(String, anyhow::Error)>,
}

pub(super) fn run_interactive_tui<W: io::Write, E: FnMut() -> Result<Option<Event>>>(
    terminal: &mut Terminal<CrosstermBackend<W>>,
    mut next_event: E,
    index: &RegistryIndex,
    config: &JustUIConfig,
    guard: &mut crate::utils::terminal_guard::TerminalGuard,
) -> Result<()> {
    let mut list_state = ListState::default();
    list_state.select(Some(0));
    let mut selected_names = HashSet::<String>::new();
    let mut search_query = String::new();
    let mut input_mode = InputMode::Normal;
    let mut session_errors: Vec<anyhow::Error> = Vec::new();

    loop {
        let filtered = filter_components(index, &search_query);
        sync_list_selection(&mut list_state, filtered.len());

        terminal.draw(|f| {
            draw_ui(
                f,
                &mut list_state,
                &search_query,
                input_mode,
                &filtered,
                config,
                &selected_names,
                index,
            );
        })?;

        let Some(Event::Key(key)) = next_event()? else {
            continue;
        };
        let action = handle_key_code(
            key.code,
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            filtered.len(),
        );

        let keep_running = dispatch_action(
            action,
            &filtered,
            index,
            config,
            guard,
            terminal,
            &mut list_state,
            &mut selected_names,
            &mut session_errors,
        )?;
        if !keep_running {
            break;
        }
    }

    finalize_session_errors(session_errors)
}

#[allow(
    clippy::too_many_arguments,
    reason = "event dispatcher borrows TUI session state"
)]
fn dispatch_action<W: io::Write>(
    action: KeyAction,
    filtered: &[&RegistryComponent],
    index: &RegistryIndex,
    config: &JustUIConfig,
    guard: &mut crate::utils::terminal_guard::TerminalGuard,
    terminal: &mut Terminal<CrosstermBackend<W>>,
    list_state: &mut ListState,
    selected_names: &mut HashSet<String>,
    session_errors: &mut Vec<anyhow::Error>,
) -> Result<bool> {
    match action {
        KeyAction::Quit => return Ok(false),
        KeyAction::ToggleSelect(idx) => toggle_selection(filtered, idx, selected_names),
        KeyAction::SelectAll => {
            for comp in filtered {
                selected_names.insert(comp.name.clone());
            }
        }
        KeyAction::DeselectAll => {
            for comp in filtered {
                selected_names.remove(&comp.name);
            }
        }
        KeyAction::InstallSelected => {
            let to_install = collect_install_targets(index, filtered, list_state, selected_names);
            if !to_install.is_empty() {
                let keep_running = run_install_cycle(
                    &to_install,
                    index,
                    config,
                    guard,
                    selected_names,
                    session_errors,
                )?;
                let _ = guard.re_enter();
                let _ = terminal.clear();
                return Ok(keep_running);
            }
        }
        KeyAction::None => {}
    }
    Ok(true)
}

fn filter_components<'a>(
    index: &'a RegistryIndex,
    search_query: &str,
) -> Vec<&'a RegistryComponent> {
    let query_lc = search_query.to_lowercase();
    index
        .components
        .iter()
        .filter(|c| {
            c.name.to_lowercase().contains(&query_lc)
                || c.description.to_lowercase().contains(&query_lc)
        })
        .collect()
}

fn sync_list_selection(list_state: &mut ListState, filtered_len: usize) {
    if let Some(selected) = list_state.selected() {
        if filtered_len == 0 {
            list_state.select(None);
        } else if selected >= filtered_len {
            list_state.select(Some(filtered_len - 1));
        }
    } else if filtered_len > 0 {
        list_state.select(Some(0));
    }
}

fn toggle_selection(
    filtered: &[&RegistryComponent],
    idx: usize,
    selected_names: &mut HashSet<String>,
) {
    if let Some(comp) = filtered.get(idx)
        && !selected_names.remove(&comp.name)
    {
        selected_names.insert(comp.name.clone());
    }
}

fn collect_install_targets(
    index: &RegistryIndex,
    filtered: &[&RegistryComponent],
    list_state: &ListState,
    selected_names: &HashSet<String>,
) -> Vec<String> {
    if selected_names.is_empty() {
        return list_state
            .selected()
            .and_then(|idx| filtered.get(idx))
            .map(|comp| vec![comp.name.clone()])
            .unwrap_or_default();
    }
    index
        .components
        .iter()
        .filter(|c| selected_names.contains(&c.name))
        .map(|c| c.name.clone())
        .collect()
}

fn run_install_cycle(
    to_install: &[String],
    index: &RegistryIndex,
    config: &JustUIConfig,
    guard: &mut crate::utils::terminal_guard::TerminalGuard,
    selected_names: &mut HashSet<String>,
    session_errors: &mut Vec<anyhow::Error>,
) -> Result<bool> {
    guard.leave_temporarily()?;

    match execute_bulk_install(to_install, index, config) {
        Ok(outcome) => {
            for name in &outcome.succeeded {
                selected_names.remove(name);
            }
            for (name, err) in outcome.failed {
                session_errors.push(anyhow::anyhow!("{}: {err}", logger::terminal_text(&name)));
            }
        }
        Err(err) => {
            logger::error(&format!(
                "Bulk installation aborted: {}",
                logger::terminal_text(&err.to_string())
            ));
            session_errors.push(err);
        }
    }

    Ok(pause_before_returning())
}

fn execute_bulk_install(
    to_install: &[String],
    index: &RegistryIndex,
    config: &JustUIConfig,
) -> Result<BulkInstallOutcome> {
    trust_store::ensure_registry_trusted(&config.registry_url, false)?;
    let resolved_components = resolve_all_components(to_install, index)?;
    let install_pub_deps = confirm_missing_pub_deps(&resolved_components, index, false)?;
    let pub_deps_policy = if install_pub_deps {
        PubDepsPolicy::Install
    } else {
        PubDepsPolicy::Skip
    };

    logger::stdout(&format!(
        "\nInstalling {} component(s)...",
        resolved_components.len()
    ));

    let total_files = count_total_files(&resolved_components, index, &config.preset);
    let pb_files = create_progress_bar(total_files);
    let client = RegistryClient::new(config.registry_url.clone());
    let opts = AddComponentOptions {
        dirs: InstallDirs {
            components: &config.components_dir,
            tokens: &config.tokens_dir,
            shared: &config.shared_dir,
        },
        dry_run: false,
        show_diff: false,
        auto_yes: false,
        pb: pb_files.as_ref(),
        preset: &config.preset,
        dart_target: config.dart_target,
        pub_deps_policy,
    };

    let mut visited = HashSet::new();
    let mut all_details = Vec::<OperationDetail>::new();
    let mut succeeded = Vec::new();
    let mut failed = Vec::new();

    for comp_name in &resolved_components {
        match add_component_with_options(comp_name, index, &client, &mut visited, &opts) {
            Ok((_stats, details)) => {
                succeeded.push(comp_name.clone());
                all_details.extend(details);
            }
            Err(e) => failed.push((comp_name.clone(), e)),
        }
    }

    if let Some(ref pb) = pb_files {
        pb.finish_and_clear();
    }

    report_install_outcome(&succeeded, &failed, all_details);
    Ok(BulkInstallOutcome { succeeded, failed })
}

fn progress_bar_template(has_color: bool) -> &'static str {
    if has_color {
        "{spinner:.green} [{elapsed_precise}] [{bar:40.cyan/blue}] {pos}/{len} {msg}"
    } else {
        "{spinner} [{elapsed_precise}] [{bar:40}] {pos}/{len} {msg}"
    }
}

fn create_progress_bar(total_files: usize) -> Option<indicatif::ProgressBar> {
    if total_files == 0 || logger::is_quiet() {
        return None;
    }
    let pb = indicatif::ProgressBar::new(total_files as u64);
    pb.set_style(
        indicatif::ProgressStyle::default_bar()
            .template(progress_bar_template(logger::stdout_has_color()))
            .expect("invariant: progress bar template is valid")
            .progress_chars("#>-"),
    );
    Some(pb)
}

fn report_install_outcome(
    succeeded: &[String],
    failed: &[(String, anyhow::Error)],
    all_details: Vec<OperationDetail>,
) {
    if failed.is_empty() {
        logger::success(&format!(
            "Bulk installation completed ({} component(s) installed).",
            succeeded.len()
        ));
    } else if succeeded.is_empty() {
        logger::error(&format!(
            "Bulk installation failed ({} component(s) failed).",
            failed.len()
        ));
    } else {
        logger::warning(&format!(
            "Bulk installation partially completed: {} succeeded, {} failed.",
            succeeded.len(),
            failed.len()
        ));
    }

    for (name, err) in failed {
        logger::error(&format!(
            "Failed to install component \"{}\": {}",
            logger::terminal_text(name),
            logger::terminal_text(&err.to_string())
        ));
    }

    if !all_details.is_empty() {
        let summary_items: Vec<logger::SummaryItem> = all_details
            .into_iter()
            .map(|detail| logger::SummaryItem {
                label: logger::terminal_text(&detail.file_name).into_owned(),
                value: logger::terminal_text(&detail.path).into_owned(),
            })
            .collect();
        logger::summary("File Summary", &summary_items);
    }
}

fn pause_before_returning() -> bool {
    if std::env::var("CI").is_ok()
        || std::env::var("JUSTUI_NON_INTERACTIVE").is_ok()
        || !prompt::is_interactive()
    {
        return true;
    }
    // Returning false exits the TUI loop cleanly on 'n', EOF, Ctrl-C, or prompt failure.
    prompt::confirm("Return to the component list?", true).unwrap_or(false)
}

fn finalize_session_errors(mut session_errors: Vec<anyhow::Error>) -> Result<()> {
    match session_errors.len() {
        0 => Ok(()),
        1 => Err(session_errors.remove(0)),
        n => {
            let messages: Vec<String> = session_errors.into_iter().map(|e| e.to_string()).collect();
            anyhow::bail!(
                "bulk installation failed for {n} item(s): {}",
                messages.join("; ")
            )
        }
    }
}

fn count_total_files(resolved: &[String], index: &RegistryIndex, preset: &str) -> usize {
    resolved
        .iter()
        .map(|name| {
            index
                .components
                .iter()
                .find(|c| c.name == *name)
                .map_or(0, |c| c.files_for_preset(preset).len())
        })
        .sum()
}

pub(super) fn handle_key_code(
    code: KeyCode,
    input_mode: &mut InputMode,
    search_query: &mut String,
    list_state: &mut ListState,
    filtered_len: usize,
) -> KeyAction {
    match input_mode {
        InputMode::Normal => handle_normal_key(code, input_mode, list_state, filtered_len),
        InputMode::Searching => handle_search_key(code, input_mode, search_query),
    }
}

fn handle_normal_key(
    code: KeyCode,
    input_mode: &mut InputMode,
    list_state: &mut ListState,
    filtered_len: usize,
) -> KeyAction {
    match code {
        KeyCode::Char('q') | KeyCode::Esc => KeyAction::Quit,
        KeyCode::Up | KeyCode::Char('k') => {
            if let Some(selected) = list_state.selected()
                && selected > 0
            {
                list_state.select(Some(selected - 1));
            }
            KeyAction::None
        }
        KeyCode::Down | KeyCode::Char('j') => {
            if let Some(selected) = list_state.selected()
                && filtered_len > 0
                && selected < filtered_len - 1
            {
                list_state.select(Some(selected + 1));
            }
            KeyAction::None
        }
        KeyCode::Char(' ') => list_state
            .selected()
            .filter(|&selected| selected < filtered_len)
            .map_or(KeyAction::None, KeyAction::ToggleSelect),
        KeyCode::Char('a' | 'A') => KeyAction::SelectAll,
        KeyCode::Char('n' | 'N') => KeyAction::DeselectAll,
        KeyCode::Char('/') => {
            *input_mode = InputMode::Searching;
            KeyAction::None
        }
        KeyCode::Char('i') | KeyCode::Enter => KeyAction::InstallSelected,
        _ => KeyAction::None,
    }
}

fn handle_search_key(
    code: KeyCode,
    input_mode: &mut InputMode,
    search_query: &mut String,
) -> KeyAction {
    match code {
        KeyCode::Esc | KeyCode::Enter => {
            *input_mode = InputMode::Normal;
            KeyAction::None
        }
        KeyCode::Backspace => {
            search_query.pop();
            KeyAction::None
        }
        KeyCode::Char(c) => {
            search_query.push(c);
            KeyAction::None
        }
        _ => KeyAction::None,
    }
}

fn color_style(use_color: bool, style: Style) -> Style {
    if use_color { style } else { Style::default() }
}

fn fg_span(text: String, use_color: bool, color: Color) -> Span<'static> {
    Span::styled(text, color_style(use_color, Style::default().fg(color)))
}

#[allow(
    clippy::too_many_arguments,
    reason = "ratatui render function requires multiple UI state references"
)]
pub(super) fn draw_ui(
    f: &mut ratatui::Frame,
    list_state: &mut ListState,
    search_query: &str,
    input_mode: InputMode,
    filtered_components: &[&RegistryComponent],
    config: &JustUIConfig,
    selected_names: &HashSet<String>,
    index: &RegistryIndex,
) {
    let use_color = logger::stdout_has_color();
    let chunks = Layout::default()
        .direction(Direction::Vertical)
        .constraints([
            Constraint::Length(3),
            Constraint::Min(0),
            Constraint::Length(3),
        ])
        .split(f.area());

    let header = Paragraph::new(" JustUI Component Explorer ")
        .alignment(Alignment::Center)
        .block(
            Block::default()
                .borders(Borders::ALL)
                .border_style(color_style(use_color, Style::default().fg(Color::Cyan)))
                .style(Style::default().add_modifier(Modifier::BOLD)),
        );
    f.render_widget(header, chunks[0]);

    let main_chunks = Layout::default()
        .direction(Direction::Horizontal)
        .constraints([Constraint::Percentage(35), Constraint::Percentage(65)])
        .split(chunks[1]);

    let list_widget = build_list_widget(
        search_query,
        input_mode,
        filtered_components,
        config,
        selected_names,
        use_color,
    );
    f.render_stateful_widget(list_widget, main_chunks[0], list_state);

    let details_panel = build_details_panel(
        list_state,
        filtered_components,
        config,
        selected_names,
        index,
        use_color,
    );
    f.render_widget(details_panel, main_chunks[1]);

    let footer = Paragraph::new(build_footer_line(
        input_mode,
        selected_names.len(),
        use_color,
    ))
    .alignment(Alignment::Center)
    .block(
        Block::default()
            .borders(Borders::ALL)
            .border_style(color_style(use_color, Style::default().fg(Color::Gray))),
    );
    f.render_widget(footer, chunks[2]);
}

fn build_details_panel(
    list_state: &ListState,
    filtered_components: &[&RegistryComponent],
    config: &JustUIConfig,
    selected_names: &HashSet<String>,
    index: &RegistryIndex,
    use_color: bool,
) -> Paragraph<'static> {
    let details_title = if selected_names.is_empty() {
        " Component Details ".to_string()
    } else {
        format!(" Component Details ({} Selected) ", selected_names.len())
    };
    let details_block = Block::default()
        .borders(Borders::ALL)
        .title(details_title)
        .border_style(color_style(use_color, Style::default().fg(Color::Gray)));

    let detail_lines = build_details_lines(
        list_state,
        filtered_components,
        config,
        selected_names,
        index,
        use_color,
    );
    if detail_lines.is_empty() {
        Paragraph::new("No component selected.")
            .block(details_block)
            .alignment(Alignment::Center)
    } else {
        Paragraph::new(detail_lines)
            .block(details_block)
            .wrap(Wrap { trim: true })
    }
}

fn build_list_widget(
    search_query: &str,
    input_mode: InputMode,
    filtered_components: &[&RegistryComponent],
    config: &JustUIConfig,
    selected_names: &HashSet<String>,
    use_color: bool,
) -> List<'static> {
    let safe_query = logger::terminal_text(search_query);
    let list_title = match (
        input_mode == InputMode::Searching,
        selected_names.is_empty(),
    ) {
        (true, true) => format!(" Components (Filter: {safe_query}) "),
        (true, false) => format!(
            " Components (Filter: {safe_query}) ({} selected) ",
            selected_names.len()
        ),
        (false, true) => " Components ".to_string(),
        (false, false) => format!(" Components ({} selected) ", selected_names.len()),
    };

    let items: Vec<ListItem> = filtered_components
        .iter()
        .map(|comp| build_list_item(comp, config, selected_names, use_color))
        .collect();

    let border_color = if input_mode == InputMode::Searching {
        Color::Yellow
    } else {
        Color::Gray
    };
    let highlight_style = if use_color {
        Style::default()
            .bg(Color::Rgb(59, 130, 246))
            .fg(Color::White)
            .add_modifier(Modifier::BOLD)
    } else {
        Style::default().add_modifier(Modifier::BOLD)
    };

    List::new(items)
        .block(
            Block::default()
                .borders(Borders::ALL)
                .title(list_title)
                .border_style(color_style(use_color, Style::default().fg(border_color))),
        )
        .highlight_style(highlight_style)
        .highlight_symbol("> ")
}

fn build_list_item(
    comp: &RegistryComponent,
    config: &JustUIConfig,
    selected_names: &HashSet<String>,
    use_color: bool,
) -> ListItem<'static> {
    let is_checked = selected_names.contains(&comp.name);
    let checkbox_span = if is_checked {
        Span::styled(
            "[x] ",
            color_style(
                use_color,
                Style::default()
                    .fg(Color::Cyan)
                    .add_modifier(Modifier::BOLD),
            ),
        )
    } else {
        fg_span("[ ] ".to_string(), use_color, Color::DarkGray)
    };

    let status = get_component_status(comp, config);
    let status_color = match status.as_str() {
        "Installed" => Color::Green,
        "Outdated / Modified" => Color::Yellow,
        "Partially Installed" => Color::LightYellow,
        "Invalid Path" | "Read Error" | "Invalid Checksum" => Color::Red,
        _ => Color::DarkGray,
    };
    let safe_name = logger::terminal_text(&comp.name);
    let content = Line::from(vec![
        checkbox_span,
        Span::raw(format!("{safe_name:<16}")),
        fg_span(format!(" [{status}]"), use_color, status_color),
    ]);
    ListItem::new(content)
}

fn build_details_lines(
    list_state: &ListState,
    filtered_components: &[&RegistryComponent],
    config: &JustUIConfig,
    selected_names: &HashSet<String>,
    index: &RegistryIndex,
    use_color: bool,
) -> Vec<Line<'static>> {
    let mut lines = Vec::new();
    if let Some(comp) = list_state
        .selected()
        .and_then(|idx| filtered_components.get(idx))
    {
        append_component_details(&mut lines, comp, config, use_color);
    }

    if !selected_names.is_empty() {
        if !lines.is_empty() {
            lines.push(Line::from(""));
        }
        append_selection_summary(&mut lines, selected_names, index, &config.preset, use_color);
    }
    lines
}

fn append_component_details(
    lines: &mut Vec<Line<'static>>,
    comp: &RegistryComponent,
    config: &JustUIConfig,
    use_color: bool,
) {
    let safe_name = logger::terminal_text(&comp.name).into_owned();
    let safe_version = logger::terminal_text(&comp.version);
    lines.push(Line::from(vec![
        Span::styled(
            safe_name,
            color_style(
                use_color,
                Style::default()
                    .fg(Color::Cyan)
                    .add_modifier(Modifier::BOLD),
            ),
        ),
        Span::raw(format!(" (v{safe_version})")),
    ]));
    append_metadata_lines(lines, comp, use_color);

    let heading_style = color_style(use_color, Style::default().fg(Color::DarkGray))
        .add_modifier(Modifier::UNDERLINED);
    lines.push(Line::from(""));
    lines.push(Line::from(Span::styled("Description:", heading_style)));
    lines.push(Line::from(
        logger::terminal_text(&comp.description).into_owned(),
    ));
    lines.push(Line::from(""));
    lines.push(Line::from(Span::styled("Files:", heading_style)));

    for file in comp.files_for_preset(&config.preset) {
        let safe_file_name = logger::terminal_text(&file.name).into_owned();
        let safe_file_path = logger::terminal_text(&file.path);
        lines.push(Line::from(vec![
            Span::raw("  - "),
            fg_span(safe_file_name, use_color, Color::LightGreen),
            fg_span(format!(" ({safe_file_path})"), use_color, Color::DarkGray),
        ]));
    }
}

fn append_metadata_lines(
    lines: &mut Vec<Line<'static>>,
    comp: &RegistryComponent,
    use_color: bool,
) {
    let safe_category = logger::terminal_text(&comp.category).into_owned();
    lines.push(Line::from(vec![
        fg_span("Category:     ".to_string(), use_color, Color::DarkGray),
        Span::raw(safe_category),
    ]));
    let presets = join_sanitized_or(&comp.supported_presets, "default");
    lines.push(Line::from(vec![
        fg_span("Presets:      ".to_string(), use_color, Color::DarkGray),
        Span::raw(presets),
    ]));
    let reg_deps = join_sanitized_or(&comp.registry_dependencies, "none");
    lines.push(Line::from(vec![
        fg_span("Registry Deps:".to_string(), use_color, Color::DarkGray),
        Span::raw(reg_deps),
    ]));
    let pub_deps = if comp.pub_dependencies.is_empty() {
        "none".to_string()
    } else {
        comp.pub_dependencies
            .iter()
            .map(|(k, v)| format!("{}: {}", logger::terminal_text(k), logger::terminal_text(v)))
            .collect::<Vec<_>>()
            .join(", ")
    };
    lines.push(Line::from(vec![
        fg_span("Pub.dev Deps: ".to_string(), use_color, Color::DarkGray),
        Span::raw(pub_deps),
    ]));
}

fn join_sanitized_or(values: &[String], fallback: &str) -> String {
    if values.is_empty() {
        fallback.to_string()
    } else {
        values
            .iter()
            .map(|v| logger::terminal_text(v).into_owned())
            .collect::<Vec<_>>()
            .join(", ")
    }
}

fn append_selection_summary(
    lines: &mut Vec<Line<'static>>,
    selected_names: &HashSet<String>,
    index: &RegistryIndex,
    preset: &str,
    use_color: bool,
) {
    let selected_list: Vec<String> = index
        .components
        .iter()
        .filter(|c| selected_names.contains(&c.name))
        .map(|c| c.name.clone())
        .collect();
    append_selected_items(lines, &selected_list, use_color);

    let (resolved_components, dep_errors) = resolve_selection_deps(&selected_list, index);
    for err in dep_errors {
        lines.push(Line::from(fg_span(
            format!("  ! Dependency error: {err}"),
            use_color,
            Color::Red,
        )));
    }
    append_auto_resolved_deps(
        lines,
        &resolved_components,
        selected_names,
        index,
        preset,
        use_color,
    );
    let total_files = count_total_files(&resolved_components, index, preset);
    lines.push(Line::from(""));
    lines.push(Line::from(vec![
        fg_span(
            "Total files to write: ".to_string(),
            use_color,
            Color::DarkGray,
        ),
        Span::styled(
            format!("{total_files}"),
            color_style(
                use_color,
                Style::default()
                    .fg(Color::Cyan)
                    .add_modifier(Modifier::BOLD),
            ),
        ),
    ]));
}

fn append_selected_items(
    lines: &mut Vec<Line<'static>>,
    selected_list: &[String],
    use_color: bool,
) {
    lines.push(Line::from(Span::styled(
        format!(
            "--- Selection Summary ({} components) ---",
            selected_list.len()
        ),
        color_style(
            use_color,
            Style::default()
                .fg(Color::Yellow)
                .add_modifier(Modifier::BOLD),
        ),
    )));
    let check_style = color_style(
        use_color,
        Style::default()
            .fg(Color::Green)
            .add_modifier(Modifier::BOLD),
    );
    for name in selected_list {
        lines.push(Line::from(vec![
            Span::styled("  x ", check_style),
            Span::raw(logger::terminal_text(name).into_owned()),
        ]));
    }
}

fn resolve_selection_deps(
    selected_list: &[String],
    index: &RegistryIndex,
) -> (Vec<String>, Vec<String>) {
    let mut dep_visited = HashSet::new();
    let mut resolved = Vec::new();
    let mut errors = Vec::new();
    for comp_name in selected_list {
        if let Err(e) =
            resolve_dependencies_recursive(comp_name, index, &mut dep_visited, &mut resolved)
        {
            errors.push(logger::terminal_text(&e.to_string()).into_owned());
        }
    }
    (resolved, errors)
}

fn append_auto_resolved_deps(
    lines: &mut Vec<Line<'static>>,
    resolved_components: &[String],
    selected_names: &HashSet<String>,
    index: &RegistryIndex,
    preset: &str,
    use_color: bool,
) {
    let additional_deps: Vec<&str> = resolved_components
        .iter()
        .filter(|name| !selected_names.contains(*name))
        .map(String::as_str)
        .collect();
    if additional_deps.is_empty() {
        return;
    }

    let heading_style = color_style(use_color, Style::default().fg(Color::DarkGray))
        .add_modifier(Modifier::UNDERLINED);
    lines.push(Line::from(""));
    lines.push(Line::from(Span::styled(
        "Auto-resolved Dependencies:",
        heading_style,
    )));
    for dep in additional_deps {
        let files_preview = index
            .components
            .iter()
            .find(|c| c.name == dep)
            .map(|c| {
                c.files_for_preset(preset)
                    .into_iter()
                    .map(|f| logger::terminal_text(&c.local_file_name(&f.name)).into_owned())
                    .collect::<Vec<_>>()
            })
            .filter(|files| !files.is_empty())
            .map_or_else(|| "no files".to_string(), |files| files.join(", "));
        let safe_dep = logger::terminal_text(dep);
        lines.push(Line::from(vec![
            fg_span("  - ".to_string(), use_color, Color::Cyan),
            Span::raw(format!("{safe_dep} (-> {files_preview})")),
        ]));
    }
}

fn build_footer_line(
    input_mode: InputMode,
    selected_count: usize,
    use_color: bool,
) -> Line<'static> {
    let spans = match input_mode {
        InputMode::Normal => {
            let install_label = if selected_count == 0 {
                "[Enter] Install".to_string()
            } else {
                format!("[Enter] Install ({selected_count})")
            };
            vec![
                fg_span("[Space] Toggle".to_string(), use_color, Color::Cyan),
                Span::raw("  |  "),
                fg_span("[a] All [n] None".to_string(), use_color, Color::Yellow),
                Span::raw("  |  "),
                fg_span("[up/dn] Nav".to_string(), use_color, Color::Cyan),
                Span::raw("  |  "),
                fg_span("[/] Search".to_string(), use_color, Color::Yellow),
                Span::raw("  |  "),
                fg_span(install_label, use_color, Color::Green),
                Span::raw("  |  "),
                fg_span("[q/Esc] Quit".to_string(), use_color, Color::Red),
            ]
        }
        InputMode::Searching => vec![
            fg_span(
                "[Esc/Enter] Normal Mode".to_string(),
                use_color,
                Color::Yellow,
            ),
            Span::raw("  |  "),
            fg_span("[Type] Filter".to_string(), use_color, Color::Cyan),
        ],
    };
    Line::from(spans)
}

#[cfg(test)]
mod tests {
    use super::progress_bar_template;

    #[test]
    fn progress_bar_template_honors_color_flag() {
        let colored = progress_bar_template(true);
        let plain = progress_bar_template(false);
        assert!(colored.contains(".green"));
        assert!(colored.contains(".cyan/blue"));
        assert!(!plain.contains(".green"));
        assert!(!plain.contains(".cyan/blue"));
    }
}
