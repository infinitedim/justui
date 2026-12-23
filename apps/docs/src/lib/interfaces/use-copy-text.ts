/** State and action of a copy-to-clipboard control. */
export interface CopyText {
  /** True for 1.6s after a successful copy. */
  copied: boolean;
  /** Writes [text] to the clipboard. */
  copy: () => Promise<void>;
}
