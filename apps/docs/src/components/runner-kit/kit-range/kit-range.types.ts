interface KitSliderFieldProps {
  label: string;
  className?: string;
}

export type KitSliderProps = KitSliderFieldProps &
  (
    | {
        value: number;
        defaultValue?: never;
        onValueChange: (value: number) => void;
      }
    | {
        value?: never;
        defaultValue?: number;
        onValueChange?: (value: number) => void;
      }
  );

export interface KitProgressProps {
  label: string;
  /** 0 to 100. */
  value: number;
  className?: string;
}
