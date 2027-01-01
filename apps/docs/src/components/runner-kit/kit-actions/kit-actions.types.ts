import type {
  ButtonHTMLAttributes,
  ComponentPropsWithRef,
  ReactNode,
} from 'react';

export type KitButtonVariant =
  'primary' | 'secondary' | 'destructive' | 'ghost' | 'link';

export type KitButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface KitButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: KitButtonVariant;
  size?: KitButtonSize;
  children: ReactNode;
}

export interface KitIconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name; the button shows only an icon. */
  label: string;
  children: ReactNode;
}
