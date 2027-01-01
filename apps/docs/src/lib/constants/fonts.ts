import { IBM_Plex_Mono, Plus_Jakarta_Sans } from 'next/font/google';

/** Ink and Paper UI and display face everywhere (DP-6). */
export const jakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

/**
 * Monospace for code, commands, paths, token names and keys everywhere.
 * The generic fallback keeps code monospace while a face is still loading
 * (the page-curl raster can catch a face mid-load).
 */
export const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  fallback: ['ui-monospace', 'monospace'],
});

/** Class names that expose every font variable on `<body>`. */
export const fontVariables = `${jakartaSans.variable} ${plexMono.variable}`;
