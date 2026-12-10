# Catalog Review & Merge (design)

**Status:** Proposed — design only, no code shipped yet.
**Date:** 2026-12-10
**Decision:** ADR-036 · **Tasks:** T-062…T-066 · **Depends on:** ADR-033 (organic catalog)

## 1. Problem

The in-system catalog (`authors`, `translators`, `publishers`, `works`) is organic:
every book write upserts reference rows by normalized name (ADR-033). Spelling
variants therefore create duplicate identities — «فیودور داستایوسکی» vs
«فیودور داستایفسکی» — which split suggestion results and author pages. Members can
list any book, so the variant stream never stops. Today there is no way to clean it up.

Physical **books are not duplicates by nature** (each row is one owner's copy).
Merging targets the reference entities that books and works point at.

## 2. Decisions (confirmed with product owner, 2026-12-10)

1. **Scope:** merge `authors`, `translators`, `publishers`, `works`. Books are never
   merged; only their reference FKs are re-pointed.
2. **Roles:** `admin` and `support` may review and merge (new capability
   `ManageCatalog`, audited). `dispute_reviewer` has no access.
3. **Detection:** automatic similarity job + member reports; admins work a queue.
4. **Display text:** the denormalized strings on `books` (`author`, `translator`,
   `publisher`) stay as the owner typed them (ADR-033 snapshot rule). Only identity
   (`*_id`) and catalog surfaces unify.

## 3. Data model (migration `000011_catalog_review`, forward-only)

### 3.1 Soft merge with one-hop redirect

Each mergeable table gains a self-reference and a timestamp:

```sql
ALTER TABLE authors     ADD COLUMN merged_into_id UUID REFERENCES authors(id),
                        ADD COLUMN merged_at     TIMESTAMPTZ;
ALTER TABLE translators ADD COLUMN merged_into_id UUID REFERENCES translators(id),
                        ADD COLUMN merged_at     TIMESTAMPTZ;
ALTER TABLE publishers  ADD COLUMN merged_into_id UUID REFERENCES publishers(id),
                        ADD COLUMN merged_at     TIMESTAMPTZ;
ALTER TABLE works       ADD COLUMN merged_into_id UUID REFERENCES works(id),
                        ADD COLUMN merged_at     TIMESTAMPTZ;
```

Rules that keep redirects acyclic and bounded:

- Only rows with `merged_into_id IS NULL` can be merged **into** (survivor must be
  live).
- A merged row is terminal: it can never become a survivor later. Therefore
  `merged_into_id` always points at a live row — redirect depth is exactly one hop,
  no cycle detection is needed at read time.
- Merged rows are kept (never deleted): they hold `name_norm`/`title_norm` unique
  slots, so re-typing the old spelling resolves to the survivor instead of creating
  the duplicate again (see 3.3). This is the whole point of keeping them.
- `works` is suggestion metadata only (no FK points at it), so a merged work row is
  inert; its unique `isbn` is moved to the survivor when needed (§4.4).

### 3.2 Review queue

```sql
CREATE TABLE catalog_duplicate_candidates (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type  TEXT NOT NULL
               CHECK (entity_type IN ('author','translator','publisher','work')),
  left_id      UUID NOT NULL,
  right_id     UUID NOT NULL,
  score        NUMERIC(4,3) CHECK (score BETWEEN 0 AND 1),
  reason       TEXT NOT NULL
               CHECK (reason IN ('name_similarity','title_similarity','isbn_match',
                                 'user_report','manual','cascade')),
  status       TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending','merged','dismissed')),
  reported_by  UUID REFERENCES users(id),
  resolved_by  UUID REFERENCES admin_users(id),
  resolved_at  TIMESTAMPTZ,
  note         VARCHAR(500),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (left_id <> right_id)
);

CREATE UNIQUE INDEX cdc_pending_pair
  ON catalog_duplicate_candidates
     (entity_type, LEAST(left_id, right_id), GREATEST(left_id, right_id))
  WHERE status = 'pending';
CREATE INDEX cdc_queue_idx
  ON catalog_duplicate_candidates (status, entity_type, created_at DESC);
```

- `left_id`/`right_id` are polymorphic (no FK) because one table serves four entity
  types; referential safety is guaranteed by the merge transaction.
- The partial unique index makes the job and user reports idempotent: a pair can be
  pending once. Dismissed pairs may re-enter the queue only if a *new* signal creates
  a new row later (job re-inserts only when no pending row exists; dismissed pairs are
  not re-created by the same similarity score — the job inserts `ON CONFLICT` only).
- Queue rows are append-only in content; only `status`/`resolved_*` transition once.

### 3.3 New indexes

```sql
CREATE INDEX authors_trgm     ON authors     USING gin (name_norm gin_trgm_ops);
CREATE INDEX translators_trgm ON translators USING gin (name_norm gin_trgm_ops);
CREATE INDEX publishers_trgm  ON publishers  USING gin (name_norm gin_trgm_ops);

CREATE INDEX books_author_id_idx     ON books (author_id);
CREATE INDEX books_translator_id_idx ON books (translator_id);
CREATE INDEX books_publisher_id_idx  ON books (publisher_id);
CREATE INDEX works_author_id_idx     ON works (author_id);
CREATE INDEX works_translator_id_idx ON works (translator_id);
CREATE INDEX works_publisher_id_idx  ON works (publisher_id);
```

Trigram indexes back `%`/`similarity()` candidate detection; the FK indexes back
usage counts and the merge cascade updates.

### 3.4 Code touch-points

- `reference::find_or_create_named` returns `COALESCE(merged_into_id, id)` in the
  upsert `RETURNING` clause, so a re-typed merged spelling resolves to the survivor
  in the same statement (single query, concurrency-safe as today).
- All suggestion queries (`suggest_authors|translators|publishers|works`) filter
  `merged_into_id IS NULL`.
- `sync_references` in `services/books.rs` needs no change beyond the redirect
  resolution above: it already uses the returned id for `books.*_id` and the
  `works` upsert `(title_norm, author_id)`.
- Loan, payment, ledger and dispute code are untouched — none of them reference the
  catalog tables.

## 4. Merge algorithms

All merges run in one transaction, lock both rows `SELECT … FOR UPDATE` **ordered by
id** (stable lock order), validate, cascade, mark the loser, resolve the candidate,
and write one `admin_audit_log` entry.

### 4.1 Common guards

- `survivor_id != loser_id`, both rows exist, both `merged_into_id IS NULL`
  (`CAT_002` self-merge, `CAT_003` already merged).
- Survivor policy: the queue UI defaults to the row with **more book/works usage**,
  then **older `created_at`**. The reviewer can switch; the choice is recorded.
- Merging is idempotent from the API's view: repeating a resolved merge returns
  `CAT_001` (candidate not pending), never a partial cascade.

### 4.2 Author merge

1. Repoint non-colliding works: `UPDATE works SET author_id = survivor
   WHERE author_id = loser AND merged_into_id IS NULL` — but first resolve collisions
   (§4.3) because updating would violate `works_title_author_unique`.
2. `UPDATE books SET author_id = survivor WHERE author_id = loser` (display strings
   untouched).
3. `UPDATE authors SET merged_into_id = survivor, merged_at = now() WHERE id = loser`.

### 4.3 Works collisions during an author merge

`works` is unique on `(title_norm, author_id)`. Two duplicate authors commonly own the
same title. For each loser works row `W` that collides with a live survivor works row
`S` (`S.title_norm = W.title_norm`, `S.author_id = survivor`):

- Metadata coalesce into `S`: `translator_id = COALESCE(S, W)`,
  `publisher_id = COALESCE(S, W)`, `isbn` per §4.4.
- Mark `W.merged_into_id = S.id`, `W.merged_at = now()` (W stays as a hidden row; it
  keeps its old `author_id`, so the unique pair stays satisfied).
- Non-colliding rows are re-pointed in step 4.2.1.
- If several loser works collide with one survivor work, they all redirect to it.

### 4.4 Works merge and ISBN handling

- A direct works merge coalesces the same metadata into the survivor, marks the loser
  merged, and leaves nothing else to re-point (nothing FKs to `works`).
- `works.isbn` is `UNIQUE`. If survivor has no ISBN and loser has one, the ISBN moves
  to the survivor and the loser's is set to `NULL` in the same transaction. If both
  have ISBNs, both are kept on their own rows (they differ); the loser's ISBN stays
  attached to a hidden row and is never suggested.
- ISBN does not create queue candidates today (`works.isbn` is already unique); it is
  a merge-time reconciliation rule, not a detection signal. `reason='isbn_match'` is
  reserved for future cross-table checks.

### 4.5 Translator / publisher merge

Repoint `books.translator_id|publisher_id` and `works.translator_id|publisher_id`
(no unique constraints involved), then mark the loser merged.

### 4.6 Audit entry

`action = 'catalog_merge'`, `target_type = 'catalog_<entity>'`, `target_id = candidate
id`, `before_json = { loser, survivor (ids + names), usage counts }`,
`after_json = { candidate status, redirected rows count }`, `reason` from the reviewer.
`catalog_merge_dismiss` is logged the same way for dismissals.

## 5. Detection

### 5.1 Background job `api/src/jobs/catalog_dedupe.rs`

- Runs daily (low-traffic window, alongside existing jobs) and on demand from the
  admin panel; idempotent and safe to re-run.
- Similarity threshold `0.55` (`CATALOG_SIMILARITY_THRESHOLD` env override), batch cap
  200 pending inserts per run, per entity type.
- SQL shape (one per named entity):

```sql
INSERT INTO catalog_duplicate_candidates (entity_type, left_id, right_id, score, reason)
SELECT 'author', a.id, b.id, similarity(a.name_norm, b.name_norm), 'name_similarity'
FROM authors a
JOIN authors b
  ON b.id > a.id
 AND b.name_norm % a.name_norm                      -- trgm index prefilter
 AND left(b.name_norm, 1) = left(a.name_norm, 1)    -- same first letter
WHERE a.merged_into_id IS NULL AND b.merged_into_id IS NULL
  AND similarity(a.name_norm, b.name_norm) >= $1
ON CONFLICT DO NOTHING
LIMIT $2;
```

- Works: same `author_id`, `similarity(title_norm) >= threshold`,
  `reason='title_similarity'`. `author_merge` collisions (§4.3) that could not be
  auto-coalesced are inserted with `reason='cascade'` for visibility.
- Merged rows and already-pending/dismissed pairs are naturally excluded by the
  filters and the partial unique index.

### 5.2 Member report

`POST /references/reports` — an authenticated member, from a book page, reports that
one of the book's reference rows duplicates another catalog row picked from the
suggest autocomplete. Creates a pending candidate with `reason='user_report'` and
`reported_by`. Idempotent per pair (returns the existing pending row). Rate limit:
5 reports/day/user (`429 RATE_001`). No phone/PII in the payload beyond ids.

The book detail response gains `author_id`, `translator_id`, `publisher_id` (additive,
non-breaking) so the report dialog can reference the rows without new lookups.

## 6. API surface (planned; spec §2.2 and §8 updated)

| Endpoint | Role / capability | Notes |
|---|---|---|
| `POST /references/reports` | member | body `{ entity_type, entity_id, duplicate_of_id, note? }`; 5/day |
| `GET /admin/catalog/duplicates?entity_type=&status=pending&page=` | `ManageCatalog` | queue with both sides + usage counts |
| `GET /admin/catalog/duplicates/:id` | `ManageCatalog` | candidate + entity details + usage |
| `POST /admin/catalog/duplicates/:id/merge` | `ManageCatalog` | `{ survivor_id, reason }`; survivor must be one of the pair (`CAT_004`) |
| `POST /admin/catalog/duplicates/:id/dismiss` | `ManageCatalog` | `{ reason }` |
| `GET /admin/catalog/entities/:type?q=&page=` | `ManageCatalog` | manual search incl. merged badge |
| `POST /admin/catalog/merges` | `ManageCatalog` | manual merge without a candidate; records a resolved `manual` candidate for traceability |
| `POST /admin/catalog/dedupe/run` | `ManageCatalog` | triggers §5.1 job now |

Error codes (registered in `ERROR_HANDLING.md` during implementation):
`CAT_001` candidate already resolved (409), `CAT_002` self-merge (422),
`CAT_003` entity already merged (409), `CAT_004` survivor not in candidate pair (422).
Validation (`reason` 3–500 chars, bounded ids, known `entity_type`) uses
`VALIDATION_001`; unknown ids → `NOT_FOUND_001`; CSRF header required as for every
mutation.

## 7. UI

### 7.1 Admin review queue (`/admin/catalog`)

- Forest admin rail entry «بازبینی کاتالوگ» under content moderation, visible to
  `admin` + `support`.
- Tabs per entity type with a pending-count badge; queue table: side-by-side cards
  (name, usage `n کتاب / n اثر`, created date, similarity %, source chip
  «خودکار»/«گزارش کاربر»), actions «ادغام» and «رد».
- Merge dialog: survivor radio (default per §4.1), required reason, live preview of
  usage counts that will move; confirm button is a destructive-styled action with
  explanation of what is re-pointed. Success toast + queue refresh.
- Manual merge: entity search (trgm `q`), pick two, same dialog.
- Copy, dates (Jalali), digits (Persian) and layout follow the design system; page
  spec added to `PAGES.md` before implementation (2.B rule).

### 7.2 Member report dialog (book page)

- «گزارش تکراری» in the book detail overflow area for the book's author/translator/
  publisher row; SuggestInput picks the *correct existing* row (or «در فهرست نیست»
  disabled — duplicate target is required); optional note. Persian success state:
  «گزارش شما ثبت شد و در صف بازبینی قرار گرفت.»

## 8. Security review mapping (BSS-Security)

- AuthZ: every admin route requires the new `ManageCatalog` capability
  (`role_can`: admin + support; dispute_reviewer denied ⇒ `admin_denied` audit).
  Members cannot hit admin routes; the report endpoint is member-auth only.
- Audit: merge/dismiss/manual-merge/job-run and denied access all write
  `admin_audit_log` with before/after JSON.
- Input: ids parsed as UUID, enums whitelisted, `reason` bounded, parameterized SQL
  only, `deny_unknown_fields` on bodies; report rate limit 5/day; admin list capped
  (`limit ≤ 100`).
- Logging/PII: no phones or member display names in logs; queue responses show entity
  names (public catalog data) — reporter id is visible to admins only.
- Consistency: merge runs under one transaction with row locks; no money/loan tables
  touched, so custody and money invariants are unaffected.

## 9. Testing plan

- Unit: redirect resolution (re-typed merged spelling returns survivor); guards
  (self/double merge); works collision coalesce (translator/publisher/isbn matrix);
  usage-count ordering; candidate pairing canonicalization.
- Integration (SeaORM against Postgres): job run twice ⇒ no duplicate pending rows;
  merge cascades `books` + `works` counts exactly once; suggestions exclude merged;
  book display strings unchanged after merge; report idempotent + rate limit;
  RBAC matrix (`admin`✓ `support`✓ `dispute_reviewer`✗ `user`✗) + audit rows; CSRF.
- E2E (later, with T-049): admin merges a reported pair; member sees unified author
  suggestions; merged variant no longer appears in autocomplete.

## 10. Rollout & operations

- Migration 000011 is additive; rollback = drop new columns/indexes/table (documented
  in the migration file; no data backfill needed).
- Ship with the job enabled but capped; monitor `catalog_duplicate_candidates`
  volume and dismiss rate. Tune the threshold via env without redeploying code.
- No frontend behavior changes for borrowing flows beyond the additive book-detail
  ids and the report dialog.

## 11. Open questions

- OQ-21: final similarity threshold after seeing real pilot data (fallback 0.55).
- OQ-22: whether merged spellings should still *match* search as aliases (fallback:
  hidden from suggestions; typed variants resolve silently to the survivor on write).

## 12. Out of scope

- Merging physical book listings (never per decision 1); merging users/profiles.
- Cross-entity merges (author ↔ translator), ISBN-based work detection across
  different authors, external bibliographic enrichment.
- Public "author page" redesign — the author identity cleanup enables it later.
