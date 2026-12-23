export type PartLookup =
  | { readonly kind: 'empty' }
  | { readonly kind: 'exact'; readonly slug: string }
  | { readonly kind: 'near'; readonly best: string }
  | { readonly kind: 'none' };
