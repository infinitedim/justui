/** Validation rule applied while the visitor types. */
export type KitInputRule = 'project' | 'email' | 'none';

interface KitInputFieldProps {
  label: string;
  rule: KitInputRule;
  /** Shown with an error icon when the value breaks the rule. */
  errorMessage: string;
  type?: 'text' | 'email';
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  clearLabel?: string;
  className?: string;
}

export type KitInputProps = KitInputFieldProps &
  (
    | {
        value: string;
        defaultValue?: never;
        onValueChange: (value: string) => void;
      }
    | {
        value?: never;
        defaultValue: string;
        onValueChange?: (value: string) => void;
      }
  );

export interface KitSelectProps {
  label: string;
  options: readonly string[];
  className?: string;
}
