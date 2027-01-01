# Round-trip review examples

Use the source and context in each case to assess the candidate. Review the
meaning first and check the file contract separately. The Mandarin samples
use HTML entities in Markdown source. Read the rendered characters during
review.

## 1. id to en

- **Context.** Instructions for retrying a CLI action during a download.
- **Source.** Jangan jalankan ulang perintah sampai unduhan selesai.
- **Candidate.** Rerun the command when the download fails.
- **Expected review.** `Meaning shift`. The candidate removes the prohibition
  and changes the point at which the user may retry.
- **Equivalent target.** Do not rerun the command until the download finishes.
- **Acceptable reverse.** Tunggu unduhan selesai sebelum menjalankan kembali
  perintah. The prohibition and required order are preserved.

## 2. en to id

- **Context.** Label for a button that opens a closed menu.
- **Source.** Open
- **Candidate.** Terbuka
- **Expected review.** `Meaning shift`. The candidate describes a state.
  The label needs to name a user action.
- **Equivalent target.** Buka

## 3. en to cn

- **Context.** Status and next step in the same dictionary field. The
  formatter replaces every occurrence of the two placeholders.
- **Source.** {name} was copied. Add {name} to {target}.
- **Candidate.** &#x5DF2;&#x590D;&#x5236; {name}&#x3002;&#x5C06;&#x5176;&#x6DFB;&#x52A0;&#x5230; {target}&#x3002;
- **Expected review.** `Equivalent` in context. The file contract fails
  because the candidate uses `{name}` once instead of twice.
- **Equivalent target with matching placeholders.** &#x5DF2;&#x590D;&#x5236; {name}&#x3002;&#x5C06; {name} &#x6DFB;&#x52A0;&#x5230; {target}&#x3002;

## 4. cn to en

- **Context.** A button API explains one sufficient condition for preventing
  interaction. Other conditions may also prevent it.
- **Source.** &#x5982;&#x679C; `onPressed` &#x4E3A; `null`&#xFF0C;&#x6309;&#x94AE;&#x65E0;&#x6CD5;&#x4EA4;&#x4E92;&#x3002;
- **Candidate.** The button is non-interactive only if `onPressed` is `null`.
- **Expected review.** `Meaning shift`. The candidate treats `null` as
  necessary for preventing interaction. The source says `null` is sufficient.
  Both literals should remain as written in the API.
- **Equivalent target.** If `onPressed` is `null`, the button is non-interactive.
- **Acceptable reverse.** `onPressed` &#x4E3A; `null` &#x65F6;&#xFF0C;&#x65E0;&#x6CD5;&#x4E0E;&#x6309;&#x94AE;&#x4EA4;&#x4E92;&#x3002;

## 5. id to cn

- **Context.** Status shown after a background download finishes.
- **Source.** Unduhan selesai.
- **Candidate.** &#x8BF7;&#x5B8C;&#x6210;&#x4E0B;&#x8F7D;&#x3002;
- **Expected review.** `Meaning shift`. The candidate directs the user to
  finish the download. The source reports completion.
- **Equivalent target.** &#x4E0B;&#x8F7D;&#x5DF2;&#x5B8C;&#x6210;&#x3002;

## 6. cn to id

- **Context.** Selection hint explaining that the user may select up to a
  maximum number of components.
- **Source.** &#x6700;&#x591A;&#x53EF;&#x4EE5;&#x9009;&#x62E9; 3 &#x4E2A;&#x7EC4;&#x4EF6;&#x3002;
- **Candidate.** Pilih tepat 3 komponen.
- **Expected review.** `Meaning shift`. An optional selection with an upper
  limit becomes a requirement for an exact count.
- **Equivalent target.** Kamu bisa memilih paling banyak 3 komponen.

## When the source needs clarification

- **Source.** Open
- **Available context.** A string in an export with no key or UI location.
- **Expected review.** `Needs clarification`. Ask whether the string labels an
  action, describes a state, or has another use. Wait for that context before
  choosing a target word or updating the peers.

See [Translation sync](../references/translation-sync.md) for the review
workflow.
