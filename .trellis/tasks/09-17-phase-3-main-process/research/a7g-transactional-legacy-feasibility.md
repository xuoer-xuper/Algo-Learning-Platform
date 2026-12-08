# A7g transactional legacy update feasibility

Date: 2026-12-07. Baseline: `b84538507edfb830eb51d9072419ca83f65aafa5`.

Status: **FIRST_NATIVE_PASS; independent final feasibility review pending.** Independent `PRE_NATIVE_GO` preceded the parent-owned first native run. The finite differential and actual installer cases passed with all 176 handles closed and the 418-input freeze unchanged. This report does not activate permanent implementation or claim performance equivalence.

## Scope and source

All executable proof files are isolated in `algo-electron/tmp/a7g-transactional-legacy-feasibility/` of the managed `release-2-0-1` worktree. No product, permanent test, schema, dependency, global profile, application window, or Git state was changed by this implementer. The original `D:/Algo-Learning-Platform` checkout was not modified.

`prepare-core.py` read the exact Git object for `electron/db/repositories/userScript/mutations.ts` at the baseline. `original-mutations.git.txt`, `original-wrapper.ts.txt`, and `oracle-provenance.json` retain the complete source, the full 3,373-byte transactional wrapper, both SQL templates, Git blob identity, and SHA-256 hashes. `oracle.ts` preserves the original function body, including SQL template whitespace, inside dependency injection. The injected dependencies only expose the existing connection, clock, notification, and notification-scope seams.

`helpers.ts` implements the two candidate statements through public Drizzle APIs. The claim helper prepares eagerly before the first clock; its one-row CTE preserves namespace/clock/id raw binding order. The content helper accepts only the finite 17 content columns plus `updated_at`, constructs a selected-only SET, and preserves selected values/clock/id/original namespace raw order. Neither helper owns a clock, catch, connection, event, or transaction. Their native result is returned without copying or extra property reads.

`candidate.ts` and `candidate-wrapper.ts.txt` change only the claim initializer, the finite column-name type/strings, and the content initializer. The local namespace guard, constructor/catch boundary, two strict `changes !== 1` checks, all 17 ordered double reads, ignored settings, empty-content rollback, two clocks, original namespace predicate, event placement, and actual transaction invocation stay in the original wrapper.

Independent `core-review.md` records **CORE_STATIC_GO**. The implementer did not repeat or modify the four reviewed core TS files after that review.

## Static checks and initial diagnostic

`static-core.mjs first` passed complete production and test strict TypeScript programs and explicit typed lint of all four temporary TS files. `type-scope-first.json` confirms all original file entries remain included: production 486 → 490 and tests 355 → 359, both strict. Commands, exit codes, source hashes, and logs are stored separately as `types-production-first.*`, `types-tests-first.*`, and `typed-lint-first.*`.

`static-all.mjs first` passed nine JavaScript syntax checks, JavaScript lint, and the complete production TypeScript program with the production mutation module replaced only in the compiler host. Its static bundle posterior check then failed because esbuild legally renamed local `db` to `db2`; the check had incorrectly required the original spelling. `static-first-build.json` and all first artifacts preserve that diagnostic. This was a proof-check issue; the candidate and product source were unchanged. The generated-code check now accepts esbuild's numeric local suffix while the exact source replacement, function-body and prefix/suffix byte checks remain strict.

`static-all.mjs corrected` exited 0. `static-all-corrected.json` records nine syntax exits and JavaScript lint exit 0. `injected-production-types-corrected.json` records strict compilation of the complete production program, exactly one production-module replacement, and no diagnostics. `static-corrected-build.json` records all three static bundles, their inputs, external imports, output hashes, and exact substitution provenance. These are construction checks only; no bundle was executed by the implementer.

## Actual installer candidate provenance

`build.mjs` produces a wrapper probe plus two independent installer bundles. The old installer bundle uses the unchanged production imports. The candidate installer bundle uses an esbuild onLoad plugin targeted at exactly `electron/db/repositories/userScript/mutations.ts`; it replaces the one frozen function and adds a relative import of the reviewed proof helpers. It requires exactly one match and one plugin replacement. Every other source byte in that module is checked unchanged, preserving CRLF where present. The resulting in-memory module is saved as `static-corrected-candidate-mutations.ts.txt`.

The candidate factory body, candidate extracted wrapper body, and injected production function body must be equal. The oracle body must equal the Git-extracted original. Reconstructing the original module from the injected prefix/wrapper/suffix must recover the exact original bytes. No installer, resource repository, state repository, writer, or event-bus product module is substituted.

## Finite native evidence executed

`probe.mjs` uses new isolated SQLite fixtures and retains their files. It compares complete 27-column parent and four-child snapshots, native results, raw parameter vectors, events, callback completion, error stages, clocks, and actual pragmas. Groups are finite:

- Each of the 17 fields once, sparse/full patches, selected-only UPDATE OF trigger observation, and unchanged ignored fields.
- Empty/unknown/ignored/all-undefined content rollback; missing, claimed, tombstone, and NULL-ID cases; canonical UNIQUE, NOT NULL, JSON CHECK, IGNORE/ABORT/FAIL, namespace-changing and post-content-delete triggers.
- Representative raw clocks and parameter containers, nullable/NOT NULL second-read undefined, read-only and query-only cases.
- Top-level deferred-FK COMMIT failure; nested outer success, callback failure, outer COMMIT failure after inner savepoint success, and caught inner rollback with sites-only outer notification.
- Controlled getter/clock/prepare/run/result/event/transaction seams, strict nonnumeric or non-one changes values, early local guard and malformed namespace, inherited changing getters, and unchanged native result identity.
- Causal negative controls for empty success, merged clocks, dropped namespace predicate, all-column SET, early getters, relaxed claim/content checks, and a both-success raw-order mismatch.
- Four single/full × no-trigger/selected-trigger plan groups; three helper-cost groups (single 64 bytes, full 64 bytes, full 4 MiB), each with one warmup and three measured samples per implementation. Helper cost uses two direct DELETE/FULL autocommit writes, no listener; it is not the production installer transaction.

`installer-probe.mjs` uses the real connection initializer, import decision resolver, `persistUserScriptInstall`, file writer, resource/state repositories, and event bus. It verifies the legacy branch is selected. It compares four sourceUrl forms (including preserving an existing URL when omitted), five failure sites × new/reused destinations, and three samples at 64 bytes and 4 MiB. Failure sites are canonical collision, content rejection, resource rejection, state rejection, and a real deferred outer COMMIT failure. New destinations must be removed on failure; reused destinations and all prior rows must survive. Inner callback completion and outer callback completion are recorded separately for COMMIT evidence.

Installer samples measure actual WAL/NORMAL transaction, file and child writes, notification, and callback observation reads; fixture initialization and later assertions are outside the timing. They have no dedicated warmup. The runner compares every recorded semantic field except elapsed time; timing is descriptive and not a performance-equivalence threshold. The actual initializer used here is the existing legacy-only `initDbAtPath` test helper with the production `openDatabase` WAL behavior. Packaged startup/migration safety, actual IPC handlers, and UpdateService remain later permanent-test responsibilities.

## Freeze and parent command

`worker-source-freeze.json` has SHA-256 `e67107ab072b1ae10bbdc2a607c214e53914e67ac7400c2513217f72385786ce` and freezes 418 unique files. This includes all 284 unique metafile inputs across the three bundles, exact baseline/schema resources, temporary sources and static evidence, external driver/native addon, logger, Electron executable/resources, and build/runtime tooling. Review reports and task documents are excluded because execution does not consume them.

After independent **PRE_NATIVE_GO** (`pre-native-review.md` and `pre-native-static-review.json`), the parent executed from `algo-electron` using pinned Node 22.23.2:

```powershell
node tmp/a7g-transactional-legacy-feasibility/run-native.mjs native-first
```

The runner verifies the full freeze, rebuilds three byte-identical bundles, creates one unique execution root, and serializes wrapper probe → old installer → candidate installer with `ELECTRON_RUN_AS_NODE=1`. It records each child's exact argv, environment overrides, timeout, bundle hash, and log path before launch. First errors and logs remain on disk; it stops on the first failed child. Probe and installer finally blocks close all tracked handles and subscriptions and record remaining-open counts. The runner verifies frozen inputs and the freeze file again after execution. No installed dependency/ABI rebuild, retained-fixture rerun, or user profile access is part of this command.

## First native result and evidence

The only native execution is `native-first`, with fresh execution root `native-first-run-wg3hoR`. `native-first-result.json` is PASS: all three actual Electron child exits were 0; `sourceStable` is true; the native-built bundle hashes equal the corresponding static-built hashes. Runtime records are Electron 43.4.0, embedded Node 24.18.1, ABI 148, and SQLite 3.53.4; frozen package versions are better-sqlite3 13.0.3 and Drizzle 0.45.4. The runner measured 134.739 seconds, including serial children, bundle reconstruction, and input hashing; child times were 124.792 seconds for the wrapper probe, 3.792 seconds for the old installer, and 3.798 seconds for the candidate installer.

`probe-evidence.json` records 55 native entries: 53 old/candidate differential cases and two candidate-helper closed-handle checks. It also records 32 paired controlled seams, eight discriminating negative controls, four plan groups, and three helper-cost groups. Every expected positive/negative assertion passed. All 136 probe handles closed without a close error, and none remained open. The finite cases preserved complete 27-column parent/four-child state, selected UPDATE OF triggers, raw binding order, strict changes checks, getter/clock/error sequencing, and notifications.

Each actual installer bundle records 14 semantic cases and six cost samples, 20 tracked handles, zero close errors, zero remaining-open handles, and stable sources. The runner compared all recorded case and cost semantic fields between the actual old and candidate installers, excluding only `elapsedMs`; comparison passed. Thus the complete execution closed 136 + 20 + 20 = 176 handles. `sourceUrl` omission preserved `https://example.invalid/previous`, explicit null cleared it, empty string remained empty, and an explicit URL replaced it. Settings, values, permissions, resource replacement and update-state results matched.

The real failure traces distinguish the two COMMIT boundaries. In the standalone top-level wrapper, the callback completed with claimed identity and changed content while still inside a transaction; a deferred foreign-key failure occurred only at actual COMMIT. The public wrapper returned false, restored prior state, and emitted no scripts event. In actual installer `commit-new` and `commit-reused`, the inner legacy callback completed first with the new parent and old resources/idle state. The outer installer callback then completed with new resources/current state and value `legacy`, both still inside the transaction. Actual outer COMMIT raised `SQLITE_CONSTRAINT_FOREIGNKEY`; all prior rows were restored and no event escaped. The new destination was absent afterward, while the reused destination remained. Resource and state rejection occurred after the inner callback had completed and also rolled back the parent and file effects. The caught-inner-rollback control retained only the outer sites notification.

Eight wrong implementations were distinguished: empty-success, clock-merged, namespace-predicate, selected-only, early-getter, loose-claim, loose-content, and both-success-raw-order. They are intentional negative controls and are not candidate failures. No native retry or repair was necessary. The only failed execution preparation was the already documented static bundle-variable-spelling check; its first diagnostic remains preserved.

Primary saved evidence hashes (SHA-256; paths relative to the proof directory):

| Evidence | SHA-256 |
| --- | --- |
| `native-first-result.json` | `a4511b1bffb2a9104504b799c49c68a996ad0320f09db2baa5928d426f8886e4` |
| `native-first-build.json` | `49c2fca63f0a799b61d758f3cb8cc3efc247da3e9c4138887f47f5875a3f9929` |
| `native-first-run-wg3hoR/probe-evidence.json` | `e19738d29396fcbeb897da829e267a42145273766600f1386885a3b468c7cea5` |
| `native-first-run-wg3hoR/old-installer-evidence.json` | `1ed23ec3ea5e64480146da95178972bd09f89f9836f45c739ca7fb500709e86c` |
| `native-first-run-wg3hoR/candidate-installer-evidence.json` | `6e2c3e958bcfd5e69bd5d73fe97747be3fa47ec21502db8c0cbfcfbc9c1ce989` |

Every child also has its retained invocation, result, stdout/stderr log and completed-case trace in that run directory. The JSON serializer uses `{ "undefined": true }` and explicit bigint markers; these are serialization tags, not changed runtime values. The final report was prepared by reading these saved JSON files only, without reopening a retained database or running either implementation again.

## Query plans and bounded cost observations

All 16 recorded plans (four groups × two implementations × two statements) retain an indexed parent lookup: `SEARCH user_scripts USING INDEX sqlite_autoindex_user_scripts_1 (id=?)`. None scans `user_scripts` or includes an `OpenEphemeral` opcode. Both versions use 3 claim variables and 4/20 content variables for single/full patches. The candidate's one-row CTE adds scalar subqueries and co-routines: 3 for claim and 4/20 for content. This is real additional statement machinery, not a free translation.

| Statement / selected UPDATE OF triggers | Old EXPLAIN instructions | Candidate EXPLAIN instructions |
| --- | ---: | ---: |
| Claim / absent | 93 | 137 |
| Single content / absent | 53 | 112 |
| Full content / absent | 115 | 414 |
| Claim / present | 143 | 187 |
| Single content / present | 103 | 162 |
| Full content / present | 341 | 640 |

These are the sums of saved EXPLAIN opcode counts, including trigger programs where present, not measured executed instruction counts or peak-memory observations. They show that the cost grows with the selected field count, which is bounded by this wrapper's 17 content fields.

Observed medians in milliseconds (three measured samples per cell):

| Path / payload | Old | Candidate |
| --- | ---: | ---: |
| Two helpers, single field / 64 B | 19.051 | 18.865 |
| Two helpers, full patch / 64 B | 18.200 | 21.031 |
| Two helpers, full patch / 4 MiB | 37.192 | 38.278 |
| Actual WAL installer / 64 B | 5.645 | 5.724 |
| Actual WAL installer / 4 MiB | 66.254 | 65.106 |

The helper measurements use DELETE journal/FULL synchronous, one warmup, two autocommit writes, no listeners, and include construction/prepare/run. Actual installer measurements use the observed WAL/NORMAL settings (`journal_mode=wal`, `synchronous=1`, foreign keys on), fresh fixtures, no dedicated warmup, real file/resource/state operations and a real event listener, plus the callback observation reads. The listed installer byte counts describe the generated comment body; the userscript metadata envelope is additional. The measured ranges overlap: installer 64 B old 4.742–7.820 ms versus candidate 5.494–6.654 ms; installer 4 MiB old 58.847–73.459 ms versus candidate 62.312–77.666 ms. Setup/initializer and later snapshots/assertions are excluded from these sample timings.

The candidate's full-small helper median was higher by about 2.831 ms in this run. Other medians varied in both directions. These small samples, serial ordering and filesystem contribution do not establish a speedup, zero overhead, asymptotic equivalence, stable percentile, or peak-memory bound. The recorded finite observations expose the CTE overhead while demonstrating an actual installer path at both sizes; they are not a performance acceptance threshold.

## Remaining gate

The native and actual installer evidence supports proceeding to independent final feasibility review for this bounded wrapper migration. Permanent implementation still requires that review and parent-owned specification activation. This proof does not execute the registered local/remote IPC entrypoints, UpdateService, packaged startup, or the complete repository/UI suite. Their focused permanent regressions and normal quality/CI gates remain required. The UpdateService's checking/error state operations are separate existing operations and must not be described as participating in the installer rollback. No product file has been changed by this implementer at this report revision.
