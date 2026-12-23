import type { INSTALL_PLATFORMS } from '@/lib/constants/install-commands';

export type InstallPlatform = (typeof INSTALL_PLATFORMS)[number];
