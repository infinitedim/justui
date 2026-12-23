import { SITE_URL } from '@/lib/constants/site';
import type { InstallPlatform } from '@/lib/types/install-commands';

/** Operating systems the install command is offered for. */
export const INSTALL_PLATFORMS = ['unix', 'windows'] as const;

/** Visible tab labels (product names, not translated). */
export const INSTALL_PLATFORM_LABELS = {
  unix: 'macOS / Linux',
  windows: 'Windows',
} as const satisfies Record<InstallPlatform, string>;

/** One-line installer for each platform, served by this site. */
export const INSTALL_COMMANDS = {
  unix: `curl -fsSL ${SITE_URL}/install.sh | sh`,
  windows: `irm ${SITE_URL}/install.ps1 | iex`,
} as const satisfies Record<InstallPlatform, string>;
