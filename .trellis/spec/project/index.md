# Project Layer — Algo Learning Platform

> The files under `../backend/`, `../frontend/`, `../shared/`, `../guides/` and `../big-question/` are the
> **electron-fullstack template, kept verbatim**. They are the standard this project is converging to.
> This directory holds only what the template cannot know: domain red lines, the git workflow the
> developer chose, and the migration status from the pre-Trellis layout to the template layout.

Decision recorded 2026-09-17 by the developer: the template is the single standard; no legacy habit is
preserved for cost reasons. Where a template file says "use X" (zod, Drizzle, electron-log,
electron-store, pnpm, Unix-millisecond timestamps, kebab-case files, BEM, `window.api`), that is the
target, even though the current code still does something else. `migration-status.md` says which is
which today.

---

## Files

| File | What it covers | When to read |
| --- | --- | --- |
| [domain-rules.md](./domain-rules.md) | Non-negotiable product/security rules: WebContentsView only, cookie and credential boundaries, OJ page isolation, submission monitoring, rated-contest silence, local-first data | Always, before touching browser, IPC, cookies, credentials, submissions, coach, backup |
| [git-workflow.md](./git-workflow.md) | Branch model (master ← dev ← feat/fix), merge strategy, commit format with Chinese description, scope enum, tooling gates | Before committing or opening a PR |
| [migration-status.md](./migration-status.md) | Current path → template path mapping per layer, what is already aligned, what is still legacy, which phase moves it | Before writing code in any layer; tells you whether to follow the current file or the template target |
| [ci-dependency-install.md](./ci-dependency-install.md) | Bounded native header connect-timeout recovery without weakening install or test gates | When editing CI dependency installation |
| [regression-checks.md](./regression-checks.md) | Executable regression checks for IPC scanner migrations and lazy renderer test teardown | When moving IPC entrypoints, changing guards, or testing lazy routes |
| [data-refresh.md](./data-refresh.md) | Committed-write notifications, transaction scopes, query invalidation and live snapshot races | When changing persisted writes, refresh subscriptions or query hooks |
| [historical-database-fixtures.md](./historical-database-fixtures.md) | Pinned-source schema reconstruction, evidence provenance and historical time-writer contracts | When validating upgrades without an original old user database |
| [unix-millisecond-time.md](./unix-millisecond-time.md) | Migration 030, strict legacy time compatibility, numeric IPC and safe import/statistics contracts | When changing any stored or cross-process instant |
| [drizzle-adoption.md](./drizzle-adoption.md) | Incremental ORM adoption, physical schema parity and existing connection ownership | Before phase 3 schema, client or migration changes |
| [drizzle-submission-reads.md](./drizzle-submission-reads.md) | A3a full-row/raw-time/nullability, native LIMIT and exact aggregate bind-count contracts | Before submission read or caller-contract changes |
| [drizzle-submission-writes.md](./drizzle-submission-writes.md) | A3b bounded INSERT/first-AC parity, prepare/iterator order and transaction notifications | Before submission write changes |
| [drizzle-stats-reads.md](./drizzle-stats-reads.md) | A4a native scalar/NULL aggregate/overflow and raw latest-time contracts | Before basic statistics read changes |
| [drizzle-daily-reads.md](./drizzle-daily-reads.md) | A4b daily read/chart safety and ordered streak validation | Before daily trend, streak or chart changes |
| [drizzle-insight-lists.md](./drizzle-insight-lists.md) | A4c nullable list outputs, native aggregates/limits/clocks and Dashboard row identity | Before insight list or consumer changes |
| [drizzle-stats-recompute.md](./drizzle-stats-recompute.md) | A4d runtime-only writes, frozen historical branch, native effects and explicit refresh exceptions | Before runtime recompute or later historical relocation planning |
| [drizzle-notes-file-path.md](./drizzle-notes-file-path.md) | A5a explicit-handle file-path reads, original storage/error ordering and isolated native-app evidence | Before notes file-path queries or their test harness changes |
| [drizzle-notes-title-type.md](./drizzle-notes-title-type.md) | A5b explicit-handle metadata writes, raw bindings, native results and unchanged file storage | Before notes title/type updates |
| [drizzle-notes-delete.md](./drizzle-notes-delete.md) | A5c explicit-handle DELETE, files-first effects, native results and batch/transaction ordering | Before notes deletion changes |
| [drizzle-notes-content.md](./drizzle-notes-content.md) | A5d single-row CTE preserving content bind order, ignored results and file-first catch/event semantics | Before notes content updates |
| [drizzle-notes-create.md](./drizzle-notes-create.md) | A5e eager INSERT factory, original nine bindings, getter/file/event sequencing and frozen030 qualification | Before notes creation changes |
| [drizzle-notes-reads.md](./drizzle-notes-reads.md) | A5f full raw reads, read/create types, bounded list actions and private nullable batch boundary | Before notes full reads or their consumers change |
| [drizzle-site-detail.md](./drizzle-site-detail.md) | A6a raw16/one-bind detail, stored-ID narrowing and unchanged credential/import boundaries | Before site detail changes |
| [drizzle-site-toggle-delete.md](./drizzle-site-toggle-delete.md) | A6b raw mutation bindings, native results and SQL-only builtin deletion protection | Before site toggle/delete changes |
| [drizzle-site-create.md](./drizzle-site-create.md) | A6c eager fourteen-bind creation, ignored result/getter/import ordering and frozen030/cost qualification | Before site creation changes |
| [drizzle-site-update.md](./drizzle-site-update.md) | A6d thirteen-bind update, full spread/dual handles, ignored results and bounded native/cost proof | Before site update changes |
| [drizzle-site-lists.md](./drizzle-site-lists.md) | A6g raw lists, nullable read IDs and bounded credential/parser/script/UI contracts | Before site list or nullable consumer changes |
| [drizzle-site-seeding.md](./drizzle-site-seeding.md) | Accepted A6e/A6f native seed UPDATE and INSERT OR IGNORE exceptions, with conflict/binding evidence | Before seed changes or moving its native statements |
| [drizzle-user-script-detail.md](./drizzle-user-script-detail.md) | A7a raw27 point reads, nullable identity output and unchanged string detail contract | Before user-script point lookup changes |
| [drizzle-user-script-lists.md](./drizzle-user-script-lists.md) | A7b full nullable lists, runtime/import/update boundaries and guarded UI actions | After A7a integration, before list consumer changes |
| [drizzle-user-script-delete.md](./drizzle-user-script-delete.md) | A7c physical one-bind deletion, native result/cascades and unchanged file-reference ordering | After A7b integration, before parent deletion changes |
| [drizzle-user-script-create.md](./drizzle-user-script-create.md) | A7d eager 26-bind/27-column creation, getter/result/event preservation and installer cleanup boundaries | After A7c integration and exact feasibility GO, before creation changes |
| [drizzle-user-script-update.md](./drizzle-user-script-update.md) | A7e selected-only dynamic UPDATE, ordered raw bindings, getter/no-op/result/caller contracts | After A7d integration and exact feasibility GO, before ordinary update changes |
| [drizzle-user-script-legacy-claim.md](./drizzle-user-script-legacy-claim.md) | A7f accepted standalone native UPDATE OR IGNORE exception, conflict/trigger evidence and original order | Before changing or moving standalone legacy identity claim |
| [drizzle-user-script-transactional-claim.md](./drizzle-user-script-transactional-claim.md) | A7g two ordinary transactional UPDATEs, exact clocks/bindings/selection and installer rollback | After exact feasibility GO, before transactional legacy claim changes |
| [drizzle-user-script-values.md](./drizzle-user-script-values.md) | A7h nullable GM value rows, raw timestamps, JSON mapping and runtime consumer | After A7g exact integration, before value-read changes |
| [drizzle-user-script-value-delete.md](./drizzle-user-script-value-delete.md) | A7i single GM value DELETE, raw native result, events and runtime cache order | After A7h exact integration, before value deletion changes |
| [drizzle-user-script-value-set.md](./drizzle-user-script-value-set.md) | A7j GM value identity lookup and writes, nullable return, raw bindings and cache order | After A7i exact integration, before value setter changes |
| [drizzle-user-script-resource-reads.md](./drizzle-user-script-resource-reads.md) | A7k resource raw13 reads, BLOB/time values, nullable identity and original kind/order | After A7j exact integration, before resource reads changes |
| [drizzle-user-script-resource-delete.md](./drizzle-user-script-resource-delete.md) | A7l single resource DELETE, native count/events and existing replacement/installer boundaries | After A7k exact integration, before resource deletion changes |
| [drizzle-user-script-resource-upsert.md](./drizzle-user-script-resource-upsert.md) | A7m resource identity lookup, UPDATE and INSERT, schema-ordered bindings and nullable return | After A7l exact integration, before resource upsert changes |
| [config-normalization-protection.md](./config-normalization-protection.md) | Verified raw config backup, staged automatic normalization and safe failure diagnostics | When changing config load/writeback or its backup helper |
| [release-evidence.md](./release-evidence.md) | Release identity, artifact evidence and guarded publication lifecycle | When changing release scripts, packaging or publication gates |
| [upgrade-recovery.md](./upgrade-recovery.md) | Verified migration checkpoints, interruption and explicit resolution | When changing database initialization, backup, restore or maintenance startup |
| [recovery-scratch-cleanup.md](./recovery-scratch-cleanup.md) | Bounded native retries for verified recovery scratch, preserved terminal errors and controlled native proof | When changing successful reconstruction cleanup |

---

## Reading order for a coding task

1. `../shared/index.md` and `../shared/code-quality.md` (mandatory rules).
2. The layer index: `../backend/index.md` or `../frontend/index.md`.
3. `migration-status.md` to find out whether the area you touch is already on the template layout.
4. `domain-rules.md` if the task touches anything listed there.
5. `../guides/pre-implementation-checklist.md`.

---

## Precedence

1. `domain-rules.md` overrides everything (security and product red lines).
2. Template files (`../backend`, `../frontend`, `../shared`, `../guides`) define how code is written.
3. `git-workflow.md` narrows `../shared/git-conventions.md` (Chinese description, fixed scope enum, dev branch); it does not relax it.
4. `migration-status.md` is descriptive only. It never justifies writing new code in the legacy style; new code goes to the template location even inside a legacy module.

---

**Language**: Files in `.trellis/spec/` are written in English (template rule in `../shared/index.md`).
Repository documentation under `docs/`, commit descriptions, PR bodies and issue templates stay in Chinese.
