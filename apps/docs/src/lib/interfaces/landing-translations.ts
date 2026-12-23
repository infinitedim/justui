import type { JustUIPreset } from '@/lib/types/presets';

/**
 * Landing copy. `{name}` placeholders are filled with `formatMessage`;
 * counts always come from `src/lib/parts.ts`, never from the copy.
 */
export interface LandingDictionary {
  metaTitle: string;
  heroTitle: string;
  heroDescription: string;
  runners: string;
  presetNotes: Record<JustUIPreset, string>;
  partsCount: string;
  landsAs: string;
  cutTitle: string;
  cutLead: string;
  cutPart: string;
  cutInspect: string;
  cutViewA: string;
  cutDeal: string;
  cutCodeEmpty: string;
  runnersTitle: string;
  runnersLead: string;
  runnersTraceHint: string;
  runnersTail: string;
  partsUsed: string;
  removeDevice: string;
  deviceRemoved: string;
  digestOffTitle: string;
  digestOffBody: string;
  installTitle: string;
  installLead: string;
  stepInstall: string;
  stepInstallBody: string;
  stepInstallAdds: string;
  stepInstallPath: string;
  stepInit: string;
  stepInitBody: string;
  stepInitWrites: string;
  stepAdd: string;
  stepAddBody: string;
  stepAddLands: string;
  moreFiles: string;
  installBridge: string;
  featuresTitle: string;
  featuresLead: string;
  checksumVerified: string;
  sourceTitle: string;
  sourceBody: string;
  dryRunNote: string;
  diffNote: string;
  textTitle: string;
  textBody: string;
  surfaceColumn: string;
  textColumn: string;
  onPaper: string;
  onInk: string;
  landingPartsLead: string;
}
