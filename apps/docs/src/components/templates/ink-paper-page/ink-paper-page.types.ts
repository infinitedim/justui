import type { ReactNode } from 'react';

export interface InkPaperPageProps {
  nav: ReactNode;
  footer: ReactNode;
  children: ReactNode;
  landingScrollbars?: boolean;
}
