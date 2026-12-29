# Matn Notetaker

A study notebook for the mutun you read in your Islamic studies programs. Open a matn from
al-Maktaba al-Shamela (or paste one in), then mark it up the way you would a printed copy:

- **Highlighter, underline and margin notes** on exact passages, in six ink colours
- **Pen** for free-hand marks drawn straight onto the page
- **Tags** on notes (تعريفات, خلاف, فائدة…) to gather them across books
- **Bold, italic and underline** in notes (`Ctrl+B`/`I`/`U`)
- **Quote the Quran and the six books** from inside a note: type `\quran.2:255`, `\bukhari.1234`
  or `\مسلم.٨٫١` for a reference, or `\quran."الحمد لله"` to search, then pick from the list.
  English or Arabic command names and digits both work; typing `\` alone lists the sources
- **Notes index**: search every note and marked passage, with or without harakat
  (`واقسامه` finds `وَأَقْسَامُهُ`, `الي` finds `إِلَى`), and filter by book, tag or kind of mark
- **PDF export**, either as a list of excerpts or as the annotated pages themselves, each note
  in the margin beside its passage, with your drawings, typeset in Amiri. You can also print from the browser.
- **Folders, like a file manager**: nest folders, drag books and folders onto a folder to move them,
  hold Ctrl or Alt while dropping to keep a book in two places (each item's ⋯ menu, or a right-click,
  does the same without dragging)
- **Books made from pages**: for a work printed inside a larger one, a book's ⋯ menu makes a new
  book of your own from a range of its pages (both ends included), with its own title, the same
  author, and the part of the contents that falls in those pages
- **Notebooks**: notes of your own that belong to no book, written in Markdown with a live
  preview beside them. They sit on the shelf like books: create one in any folder, then drag,
  move or copy it like a book. Notebooks have the same bold, italic and underline as notes, and
  the same `\` commands for quoting ayat and ahadith. They save themselves as you type, and export
  to PDF in Amiri or download as `.md`
- **Search inside a book** (⌕ Search, or `Ctrl+F` in the reader), with or without harakat: matches
  are listed by page with their surroundings and lit up on the page, and `Enter`/`Shift+Enter` step
  through them. For a book still being fetched from shamela.ws, only the pages fetched so far are searched,
  and the panel says how many those are
- **Shelf search and sorting**: `/` jumps to the search box, which looks through the whole shelf by
  title, author or folder; sort books by date added, last read or title
- **Links between your notes and your books**: in a note or notebook, `\link.زاد:112` links to a
  page of a book on your shelf, `\page.112` to a page of the book you're in. Links open in the app
- **Quote your own books and notebooks**: `\<title>."<words>"`, e.g. `\زاد المستقنع."الماء طهور"`, finds
  the words in that book or notebook and inserts them with a link to the page they're on
  (`«الماء طهور» (زاد المستقنع، ج1 ص8)`). Titles are typed in their own language; typing `\` and the
  start of a title lists matching books and notebooks next to the commands. Shamela books are searched
  over the pages opened so far, and the list says so
- **Honorifics as single characters**: start writing one out (`رضي ال`, `صلى الله`, `رحمه`…) or a
  bracketed short form (`(ra)`, `(saw)`, `(swt)`), and `Tab` replaces it with its character
  (﵁ ﷺ ﷾ ﵀…). Covers Allah, the Prophet, the prophets, the Companions and scholars who have passed
  away. For living scholars (حفظه الله), Unicode added the characters only in 2025 and no font draws
  them yet, so those are completed as words
- **Revision cards**: turn any highlight or note into a card (＋ Revise on the note, or "Revise these"
  in the notes index for everything a search matches). Review shows the passage hidden in its
  surroundings, you recall it, reveal it (`Space`) and say how well you knew it (`1`–`4`); cards you
  know come back later and later, cards you forgot come back in the same sitting. The header shows
  how many are due
- **Your data**: download everything you've made as one file, and restore it into this account or
  another server. Restoring shows first what it would add, then adds only what's missing, so the same
  file can be restored twice safely. Books from Shamela are saved as references and fetched again
- A bookmark ribbon: every book reopens at the page you left it on

## Running it

You need Docker with Compose v2.

```sh
./run.sh                 # Linux or macOS; on Windows: .\run.cmd
```

The launcher creates `.env` with random secrets on first run, picks a free port, uses a local
Shamela library if it finds one, builds and starts everything, and prints the link. To do it by
hand:

```sh
cp .env.example .env     # then set POSTGRES_PASSWORD and JWT_SECRET (openssl rand -base64 48)
docker compose up -d --build --wait
```

Open http://localhost:8080 and create an account. Change the port with `WEB_PORT` in `.env`.

The stack has these containers:

| Service    | Image                                   | Role                                                     |
| ---------- | --------------------------------------- | -------------------------------------------------------- |
| `web`      | nginx (unprivileged) with the built SPA | Serves the app and proxies `/api` to the backend          |
| `backend`  | Node 24 + Chromium + Arabic fonts       | NestJS API; runs database migrations on start; renders PDFs |
| `postgres` | PostgreSQL 17                           | All data, in the `postgres-data` volume                  |
| `backup`   | PostgreSQL 17 client                    | Dumps the database on start and then daily               |
| `library-reader` | Java 25 + Lucene (optional)       | Reads a local Shamela 4 library, read-only               |

Only `web` publishes a port. Every container restarts on its own after a crash or reboot, and
each keeps at most 30 MB of logs.

### Deploying on a home server

```sh
git clone <your repository> matn-notetaker && cd matn-notetaker
./run.sh --library /srv/shamela      # or --no-library
```

The first start builds every image from source, which takes several minutes. To upgrade later:
`git pull && ./run.sh`. Database migrations run when the backend starts.

To import from your Shamela library, copy its `database` folder to the server: the reader needs
only `master.db`, `book/`, `store/page/`, `store/title/` and `store/book/` (about 15 GB with
1,500 books). Close Shamela, then from Windows:

```powershell
$src = 'C:\shamela\database'; $dst = '\\server\shamela'
robocopy $src $dst master.db
foreach ($dir in 'book', 'store\page', 'store\title', 'store\book') { robocopy "$src\$dir" "$dst\$dir" /MIR }
```

Run it again after downloading more books; only new files are sent. Books you have already
imported live in the database, so the server works without the library too.

Keep the app on your home network. To reach it from outside, use a VPN such as Tailscale or
WireGuard rather than forwarding a port: the app has open sign-up and serves plain HTTP.

### Backups

Each student can download their own work from **Your data** (top right) and restore it there.
That is the backup to suggest to students; the dumps below are for whoever runs the server.

The `backup` service writes a `pg_dump` of the whole database to `BACKUP_DIR` (default
`./backups`) when the stack starts and then every `BACKUP_INTERVAL_HOURS` (24), and deletes
dumps older than `BACKUP_KEEP_DAYS` (14). Point `BACKUP_DIR` at a different disk or a NAS mount,
so one dead disk can't take both the database and its backups. The files belong to root on
Linux and hold everyone's notes and password hashes.

To restore one, replacing the current data:

```sh
docker compose stop backend
docker compose exec backup pg_restore --clean --if-exists --no-owner \
  --dbname=matn /backups/matn-2026-12-19T213101Z.dump
docker compose start backend
```

To check a dump without touching your data, restore it into a scratch database:

```sh
docker compose exec backup sh -c 'createdb restore_check &&
  pg_restore --no-owner --dbname=restore_check /backups/<file>.dump &&
  psql -d restore_check -c "SELECT count(*) FROM users"; dropdb restore_check'
```

`docker compose down -v` deletes the database volume; the backups survive it.

**HTTPS.** Session cookies are `Secure` by default, which browsers accept on `http://localhost`.
Put the app behind a TLS-terminating proxy for any other address. If you must serve plain HTTP on
a LAN address, set `COOKIE_SECURE=false`.

### Where books come from

**Your own Shamela library (recommended).** Install the free Shamela 4 desktop program from
shamela.ws and download the books you study in it. `run.ps1` finds the library at
`C:\shamela\database` (or pass `-ShamelaLibrary <path>`; `run.sh --library <path>` elsewhere), and the import dialog gains a
**My Shamela library** tab: search by title or author, without worrying about harakat or hamza
forms, and click **Add**. Imports are instant and complete: text, footnotes with each editorial
layer labelled, volume and printed page numbers, and the full table of contents.

The library is read by the `library-reader` service and mounted **read-only**; the app never
changes the Shamela program's files. Without `run.ps1`:

```sh
# .env: SHAMELA_LIBRARY_PATH=C:/shamela/database
docker compose -f docker-compose.yml -f docker-compose.library.yml up -d --build --wait
```

Books you download later in Shamela show up in the search without a restart.

An imported book is copied in full into the notebook's own database in the background (a few
seconds for most mutun, about a minute for the largest works), so once copied it reads even when
the library or the reader is unavailable. A copy cut short by a restart resumes when the backend
starts. The reader is optional: the app starts and works without it; only library search and
imports need it.

**shamela.ws links.** Without a local library the backend fetches pages from shamela.ws one at a
time, honestly identified (`MatnNotetaker/1.0`) and at most one request per
`SHAMELA_MIN_INTERVAL_MS`. shamela.ws currently puts automated requests behind a Cloudflare
challenge (HTTP 403), so this usually fails; the app says so.

**Pasted text.** **Add a matn → Paste text** works for anything: separate pages with a line
containing only `---`. Pasted books are private to you; Shamela books are shared between accounts
on the same server, while every note stays private to its author.

### Configuration

| Variable                  | Default              | Meaning                                         |
| ------------------------- | -------------------- | ----------------------------------------------- |
| `SHAMELA_LIBRARY_PATH`    | (none)               | The Shamela program's `database` folder, for `docker-compose.library.yml` |
| `POSTGRES_PASSWORD`       | (required)           | Database password                               |
| `JWT_SECRET`              | (required, 32+ chars) | Signs session tokens                            |
| `COOKIE_SECURE`           | `true`               | Send the session cookie over HTTPS only         |
| `WEB_PORT`                | `8080`               | Port the app is published on                    |
| `SHAMELA_MIN_INTERVAL_MS` | `1000`               | Minimum gap between requests to shamela.ws      |
| `AUTH_RATE_LIMIT`         | `10`                 | Sign-in/sign-up attempts per minute per client  |
| `EXPORT_RATE_LIMIT`       | `10`                 | PDF exports per minute per student              |
| `BACKUP_DIR`              | `./backups`          | Where database dumps are written                |
| `BACKUP_INTERVAL_HOURS`   | `24`                 | Hours between dumps                             |
| `BACKUP_KEEP_DAYS`        | `14`                 | Dumps older than this are deleted               |

`backend/src/config/env.schema.ts` lists the rest (session lifetime, pool size, timeouts); the
backend refuses to start if any value is invalid.

## Architecture

An npm-workspaces monorepo:

```
packages/contracts   Zod schemas, DTO types and pure domain logic shared by both sides
backend              NestJS 12 API (ESM), Drizzle ORM, PostgreSQL
frontend             React 19 + Vite SPA
library-reader       Java service reading a local Shamela 4 library (SQLite + Lucene)
e2e                  Playwright tests and a local Shamela stand-in
```

### Shared contracts

Every request body and query is a Zod schema in `@matn/contracts`. The backend validates with it
(`StandardSchemaValidationPipe`) and the frontend types its forms and API calls with it, so the two
can't drift. Logic both sides need lives there once: splitting text into marked segments (reader
and PDF), Arabic search normalization (client and SQL), Shamela link parsing, manual page splitting, and notebook Markdown (`markdown-it`, raw HTML
off), so a notebook's preview and its PDF come from the same renderer.

### Backend

One Nest module per feature: `auth`, `books`, `shelf`, `folders`, `imports`, `annotations`,
`tags`, `notebooks`, `exports`, `sources`, `review`, `backup`, `shamela`, `health`. Controllers only map HTTP; services hold the rules (ownership,
lazy page fetching); repositories own the SQL. External systems sit behind ports — `ShamelaGateway`
(shamela.ws HTML, or the local library reader, chosen by `SHAMELA_SOURCE`), `ShamelaCatalog`
(search of a local library) and `PdfRenderer` (headless Chromium with JavaScript and network
disabled) — which the API tests replace with fakes.

### Library reader

Shamela 4 keeps its catalog in `master.db` (SQLite), each book's page list and contents
structure in `book/NNN/{id}.db`, and all text in Lucene 10 indexes under `store/`. Java reads
those natively, so `library-reader` is a small Java service (JDK HTTP server, no framework) that
answers `GET /books?q=` and `GET /books/{id}/pages/{n}` in the backend's `ShamelaPage` shape. It
turns Shamela's markup into the notebook's plain text: narrator links and hadith tags removed,
printed-page markers ⦗٦⦘ and footnote numbers kept, footnote layers (`<s1>`…) introduced by the
book's own labels such as [التخريج].

- **Auth**: `@nestjs/authentication` with a global guard; a JWT in an httpOnly, `SameSite=Strict`
  cookie; scrypt password hashes compared in constant time.
- **Production**: env validation, JSON logs, `/health` and `/ready` (Terminus), rate limits
  (Throttler), Helmet, OpenAPI docs at `/api/docs`, graceful shutdown, non-root container.

### Database

PostgreSQL, in third normal form. Each fact is stored once:

| Table             | Holds                                         | Key                       |
| ----------------- | --------------------------------------------- | ------------------------- |
| `users`           | Accounts                                      | `id`; `email` unique      |
| `authors`         | Authors, shared between books                 | `id`; Shamela id unique   |
| `books`           | Book metadata, from Shamela, pasted, made from another book's pages (`source_book_id`, `source_first_page`), or a notebook | `id`; Shamela id unique |
| `book_pages`      | Page text and footnotes, fetched once         | `id`; (`book_id`, `page_index`) unique |
| `toc_entries`     | Table of contents, a self-referencing tree    | `id`                      |
| `folders`         | A user's folders, nested through `parent_id`  | `id`; (`user_id`, `parent_id`, lower(`name`)) unique |
| `shelf_entries`   | Which book sits in which of a user's folders (or none) | `id`; (`user_id`, `book_id`, `folder_id`) unique |
| `reading_positions` | The page a user left each book on, and when (`read_at`) | (`user_id`, `book_id`)    |
| `annotations`     | Highlights, underlines, notes and drawings     | `id`                      |
| `tags`            | A user's tags                                 | `id`; (`user_id`, lower(`name`)) unique |
| `notebooks`       | A notebook's Markdown text; the notebook itself is a row of `books` | `book_id`          |
| `annotation_tags` | Which tags are on which annotation            | (`annotation_id`, `tag_id`) |
| `review_cards`    | A highlight or note being revised, with its schedule | `annotation_id`           |
| `quran_ayat`      | The Quran, one row per ayah (read only)       | (`surah`, `ayah`)         |
| `hadiths`         | The six books, one row per numbered narration (read only) | (`collection`, `label`) |
| `source_datasets` | Which version of each source file is loaded   | `name`                    |

Nothing derivable is stored: the quoted passage of a mark is computed from the page text and its
offsets, counts come from aggregates, and the author name lives only in `authors`. Check
constraints keep rows coherent (a Shamela book has a Shamela id, a pasted one an owner; a ranged
mark has offsets, a drawing has a path). Search uses an immutable `normalize_arabic()` SQL function
with trigram GIN expression indexes, so text is stored exactly as written. The notes index pages
with keyset cursors.

The Quran and hadith tables are filled from `backend/data/sources/` by the release step, after the
migrations, and only when a file's version has changed (a first load takes about ten seconds). The
files come from Tanzil (Quran, CC BY 3.0) and fawazahmed0/hadith-api (hadith, public domain); see
[`backend/data/sources/NOTICE.md`](backend/data/sources/NOTICE.md). `node backend/scripts/fetch-sources.mjs`
downloads them again from the pinned versions.

### Frontend

State lives in four places, each for one kind of data:

| Kind                      | Where                       | Examples                                      |
| ------------------------- | --------------------------- | --------------------------------------------- |
| Server data               | TanStack Query              | Shelf, pages, annotations, tags, session      |
| Reader preferences        | Zustand store (persisted)   | Current tool, ink colour, font size           |
| Shareable view state      | URL                         | Current page, notes search and filters        |
| Transient UI              | Component state             | Open dialogs, note drafts, a stroke in progress |

The honorific characters come from a small part of Noto Naskh Arabic (`matn-honorifics.woff2`,
OFL), since Amiri has none of them; the app and the PDF renderer each carry a copy, rebuilt by
`scripts/build-honorifics-font.py`.

Query keys come from one factory. Marking the page is optimistic: a mark appears at once and rolls
back if the server refuses it. Features are folders (`auth`, `library`, `reader`, `notes`, `notebooks`, `tags`, `sources`, `review`, `backup`)
with their own API calls, hooks and components; `shared/` holds the HTTP client and UI primitives.

Reader shortcuts: `→` next page, `←` previous page, `V` select, `H` highlighter, `U` underline, `N` note,
`P` pen, `E` eraser, `Ctrl+F` search the book, `Esc` back to select. On the shelf, `/` searches.
In a review sitting, `Space` or `Enter` shows the passage and `1`–`4` answer.

## Development

Node 24 is required.

```sh
npm install
npm run build:contracts
# Any PostgreSQL 17 with the pg_trgm extension available, then:
export DATABASE_URL=postgres://matn:secret@localhost:5432/matn
export JWT_SECRET=a-development-secret-of-at-least-32-characters
export COOKIE_SECURE=false
npm run build -w backend && npm run db:migrate -w backend
npm run start:dev -w backend          # API on :3000
npm run dev -w frontend               # app on :5173, proxying /api to :3000
```

### Tests

| Command             | What it runs                                                                    |
| ------------------- | ------------------------------------------------------------------------------- |
| `npm run test:unit` | Contracts, backend and frontend unit/component tests (Vitest, MSW, Testing Library) |
| `npm run test:api`  | Backend API tests over HTTP against in-memory PostgreSQL (PGlite)               |
| `npm run test:e2e`  | Playwright, Chromium and Firefox, against the running Docker stack              |
| `npm run test:library-reader` | Library reader unit tests and an HTTP test on a miniature Shamela library (in Docker) |
| `npm test`          | Unit and API tests                                                               |

End-to-end tests need the stack running with the Shamela stand-in:

```sh
docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d --build --wait
npx playwright install chromium firefox   # once
npm run test:e2e                           # E2E_BASE_URL defaults to http://localhost:8080
```

`npm run lint` and `npm run typecheck` cover both apps. CI (`.github/workflows/ci.yml`) runs all of
it, the end-to-end suite included.
