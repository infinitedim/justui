interface KitCheckLabelProps {
  label: string;
  /** Keep the label for assistive tech only. */
  hideLabel?: boolean;
  className?: string;
}

type KitCheckedProps =
  | {
      checked: boolean;
      defaultChecked?: never;
      onCheckedChange: (checked: boolean) => void;
    }
  | {
      checked?: never;
      defaultChecked?: boolean;
      onCheckedChange?: (checked: boolean) => void;
    };

export type KitSwitchProps = KitCheckLabelProps & KitCheckedProps;

export type KitCheckboxProps = KitCheckLabelProps & KitCheckedProps;

export interface KitRadioGroupProps {
  /** Accessible name of the group. */
  label: string;
  /** Shared `name` of the native radios; unique per page. */
  name: string;
  options: readonly string[];
  defaultIndex?: number;
  className?: string;
}

export interface KitToggleProps {
  /** Accessible name; the toggle shows only an icon. */
  label: string;
  defaultPressed?: boolean;
  className?: string;
}
