# Translation review examples

| Risk | Compare | Decision |
| --- | --- | --- |
| Necessary and sufficient conditions | &#x53EA;&#x6709;&#x542F;&#x7528;&#x7F13;&#x5B58;&#x65F6;&#xFF0C;&#x7CFB;&#x7EDF;&#x624D;&#x4F1A;&#x91CD;&#x7528;&#x7ED3;&#x679C;&#x3002; vs. &#x53EA;&#x8981;&#x542F;&#x7528;&#x7F13;&#x5B58;&#xFF0C;&#x7CFB;&#x7EDF;&#x5C31;&#x4F1A;&#x91CD;&#x7528;&#x7ED3;&#x679C;&#x3002; | The second promises a result whenever caching is enabled. Keep the first if the source only makes caching necessary. |
| Lost actor | &#x91CD;&#x65B0;&#x8FDE;&#x63A5;&#x540E;&#x4F1A;&#x91CD;&#x8BD5;&#x3002; vs. &#x7CFB;&#x7EDF;&#x5C06;&#x5728;&#x91CD;&#x65B0;&#x8FDE;&#x63A5;&#x540E;&#x91CD;&#x8BD5;&#x3002; | Name the system when retry happens automatically. Name or address the user when the source calls for manual action. |
| Count dropped | `{name} / {name} / {count}` vs. `{count} / {name}` | The order may change. The count of `{name}` references must remain the same. |
| Lost mechanism | &#x9700;&#x8981;&#x663E;&#x793A;&#x4E3A;&#x52A0;&#x8F7D;&#x9AA8;&#x67B6;&#x7684;&#x7EC4;&#x4EF6;&#x6811;&#x3002; vs. &#x9700;&#x8981;&#x88AB;&#x906E;&#x7F69;&#x4E3A;&#x52A0;&#x8F7D;&#x9AA8;&#x67B6;&#x7684;&#x7EC4;&#x4EF6;&#x6811;&#x3002; | Preserve the masking relationship if the source specifies it. |
| Harmless spacing | 3&#x6761;&#x672A;&#x8BFB;&#x6D88;&#x606F; vs. 3 &#x6761;&#x672A;&#x8BFB;&#x6D88;&#x606F; | Follow the surface's style. Both preserve the count and its classifier. |
