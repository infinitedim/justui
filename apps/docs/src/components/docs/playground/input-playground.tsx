'use client';

// Client leaf: initial configuration and transient input state are separate.
import { useState } from 'react';
import { KitInput } from '@/components/runner-kit/kit-fields';
import type { Locale } from '@/lib/types/i18n';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import {
  AdvancedControls,
  BooleanField,
  ControlGroup,
  TextField,
} from './controls';
import { PlaygroundShell } from './playground-shell';

interface InputConfig {
  label: string;
  hint: string;
  initialValue: string;
  validation: boolean;
  showClearButton: boolean;
  disabled: boolean;
  readOnly: boolean;
}

const INITIAL: InputConfig = {
  label: 'Project name',
  hint: 'my_project',
  initialValue: 'just_ui',
  validation: true,
  showClearButton: false,
  disabled: false,
  readOnly: false,
};

/** Complete stateful usage with an owned text controller. */
export function inputDartCode(config: InputConfig, error: string): string {
  const argumentsList = [
    `      label: ${dartString(config.label)},`,
    `      hint: ${dartString(config.hint)},`,
    '      controller: _controller,',
  ];
  if (config.validation)
    argumentsList.push(
      "      errorText: RegExp(r'^[a-z][a-z0-9_]*$').hasMatch(_controller.text)",
      `          ? null : ${dartString(error)},`,
      '      onChanged: (_) => setState(() {}),'
    );
  if (config.disabled) argumentsList.push('      enabled: false,');
  if (config.readOnly) argumentsList.push('      readOnly: true,');
  if (config.showClearButton && !config.readOnly)
    argumentsList.push('      showClearButton: true,');
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/input/just_input.dart';",
    '',
    'class ExampleInput extends StatefulWidget {',
    '  const ExampleInput({super.key});',
    '  @override',
    '  State<ExampleInput> createState() => _ExampleInputState();',
    '}',
    '',
    'class _ExampleInputState extends State<ExampleInput> {',
    `  final TextEditingController _controller = TextEditingController(text: ${dartString(config.initialValue)});`,
    '  @override',
    '  void dispose() {',
    '    _controller.dispose();',
    '    super.dispose();',
    '  }',
    '  @override',
    '  Widget build(BuildContext context) {',
    '    return JustInput(',
    ...argumentsList,
    '    );',
    '  }',
    '}',
  ].join('\n');
}

export function InputPlayground({ lang }: { lang: Locale }) {
  const [config, setConfig] = useState(INITIAL);
  const t = playgroundTranslations[lang];
  const error = getKitDictionary(lang).badProject;
  const update = (patch: Partial<InputConfig>) =>
    setConfig((old) => ({ ...old, ...patch }));
  return (
    <PlaygroundShell
      scene="input"
      lang={lang}
      layout="wide"
      props={{ ...config }}
      onReset={() => setConfig(INITIAL)}
      code={inputDartCode(config, error)}
      preview={
        <KitInput
          key={config.initialValue}
          className="max-w-60"
          label={config.label}
          defaultValue={config.initialValue}
          placeholder={config.hint}
          rule={config.validation ? 'project' : 'none'}
          errorMessage={error}
          disabled={config.disabled}
          readOnly={config.readOnly}
          clearLabel={config.showClearButton ? t.clear : undefined}
        />
      }
      controls={
        <>
          <ControlGroup label={t.content}>
            <TextField
              label={t.label}
              value={config.label}
              hint={t.textHint}
              onChange={(label) => update({ label })}
            />
            <TextField
              label={t.placeholder}
              value={config.hint}
              hint={t.textHint}
              onChange={(hint) => update({ hint })}
            />
            <TextField
              label={t.initialValue}
              value={config.initialValue}
              hint={t.textHint}
              onChange={(initialValue) => update({ initialValue })}
            />
          </ControlGroup>
          <ControlGroup label={t.behavior}>
            <BooleanField
              label={t.validation}
              checked={config.validation}
              onChange={(validation) => update({ validation })}
            />
            <BooleanField
              label={t.clear}
              checked={config.showClearButton}
              onChange={(showClearButton) => update({ showClearButton })}
            />
          </ControlGroup>
          <AdvancedControls label={t.advanced} className="@xl:col-span-2">
            <BooleanField
              label={t.disabled}
              checked={config.disabled}
              onChange={(disabled) => update({ disabled })}
            />
            <BooleanField
              label={t.readOnly}
              checked={config.readOnly}
              onChange={(readOnly) => update({ readOnly })}
            />
          </AdvancedControls>
        </>
      }
    />
  );
}
