# Books

[简体中文](README.zh-Hans.md)

## Overview

Find a particular edition and keep a private reading shelf in an Aides Area. Your progress and short reviews stay in your workspace even if you remove a volume from a remote shelf.

## Features

- Record title, author or translator, language, edition, publisher, publication date and page count. Find a book by any of these text fields or ISBN and narrow the list by progress. Entries work without a cover or an ISBN.
- Keep a five-star rating and short review per edition. **Now reading** opens the shelf and displays up to three recently edited books in progress, with their last edit times. **Plan my reading** estimates a daily pace from unfinished editions.
- Search Open Library for a work or a specific edition. Where enabled, search Google Books or manage one signed-in shelf at a time. Open the original record to see whether a preview is available in your region. No book pages are downloaded.

## Getting started

1. Enable **Local shelf** in an Area and choose a dedicated dataset. Select **Add an edition** and enter your own book details. Only the title is needed beyond the suggested defaults. Use 0 for an unknown page count or no rating.
2. Enter a whole percentage. Zero means to read, 1–99 means reading and 100 means finished. Choose **Check this edition**, verify the details, then **Save to local shelf**. Approve the displayed change and check the saved row.
3. To update progress, choose the edition, change its fields and review the changes before saving. A local deletion also removes the selected short review. For a conflict, refresh and compare the current row to your draft. After a timeout check the receipt and shelf before trying again.
4. Choose a search field and a progress filter, enter a term and press Return or Reload. Results show ten editions at a time. Return to page 1 after changing the filters. A valid ISBN-10 becomes ISBN-13 and remains searchable in both forms. Matching numbers share one record. A checksum cannot prove the edition. Keep translations separate.
5. Preview **Now reading** in **Edit widgets** using fictional books. The preview never reads your shelf. Add it to see your most recently edited title and progress in the small size, up to two titles in medium (default), or three in large. To use Chat, follow the local model permissions below.

## Examples

**Find the second English edition.** In Open Library, search by title with language `eng`. Search shows up to one matching edition per work. Copy the work ID ending in W, select **Editions of a work**, clear both filters and start on page 1. For one edition use its ID ending in M. Confirm the edition statement, language, publisher, date and ISBN against the source. If uncertain, leave the match unresolved. Record your own verified details locally at 0%.

**Plan ten reading days.** Select the local shelf and ask “How many pages a day would finish The lantern in ten reading days?” With 200 pages and 40% complete, the estimate is 12 pages per day. Without a page count, use percentage points. Each approved request covers up to four unfinished editions. A new page requires fresh approval at the same shelf revision.

**Change an online shelf.** If enabled, use **Search Google Books** with `isbn:9780306406157`, `inauthor:` or `inpublisher:`, optional language `en`, and starting positions 0, 10, 20 and so on. In **My Library · Google Books**, select a numeric shelf ID from the `as_coll` URL parameter. For discovery start with 2 (To Read), list the shelves and select the intended ID in settings. Use the exact volume ID to check membership. Confirm the account, shelf, volume and visibility. **Google may make submissions, including your name or nickname, public.** Add an absent volume or remove a present one and verify the receipt against the shelf.

## Requirements

Use Aides 0.8.6 or later with presentation 4, the component runner, service v1 and ecosystem services v2. Local reading records work without internet while the workspace host is reachable. External services require network access and approved host adapters. Their quotas and regional restrictions apply.

Open Library is for interactive public lookup. This client limits requests to one per second per host and backs off on throttling. For regular use, the operator should register the application and configure an approved project contact in AIDES_OPENLIBRARY_CONTACT. See [usage and rate limits](https://openlibrary.org/developers/api).

Google Books access remains blocked until the host passes [attribution and layout review](https://developers.google.com/books/branding), supplies the required original branding and a rights-holder contact, and clears distribution review. [Terms](https://developers.google.com/books/terms) require a separate agreement or written permission for paid use. A dedicated desktop OAuth registration, approved consent and quota are also needed for personal shelves. No production clearance is claimed.

Shelf listing supports up to 100 shelves. Browse ten volumes at a time. Edits require a complete stable membership check of at most 800 volumes and a provider-writable shelf. Candidates are system IDs 0, 2, 3 and 4 and custom IDs above 1000. At 800, additions are blocked. If data is partial, permission expires or the result is unknown, check the original shelf before any new request.

## Permissions

Local saves and deletions require an approved write at the observed dataset revision and record version. Display is the default purpose. For planning, explicitly allow Display and Local model, select this connector for a local MLX turn and approve that read. The plan excludes reviews and ratings. The widget excludes both too. No cloud model, background indexing, remote mirroring or automatic writes. Send changes in another Area to the owner.

Online Views send only explicit requests, including your search or selected IDs, to their respective providers. Providers see the server IP. Open Library needs no key. Use a restricted Books API key for public Google Books search. Personal shelves use separate [Google Books authorization](https://developers.google.com/books/docs/v1/using) with openid and https://www.googleapis.com/auth/books. Allow listing, reading and changes separately. Provider results are for display only. Never put credentials in Chat or a search.

To stop access, disable operations or disconnect the account. Revoke the Google grant or rotate the key separately with the provider. Removing Books retains the dataset. Export your records before an upgrade, keep the previous compatible archive and reselect the dataset after upgrade or rollback. The initial dataset requires no migration.

## Development

Use Node.js 24.12 or later. Set AIDES_COMPONENT_CLI to the absolute path of cli/index.mts in the [pinned tools checkout](https://github.com/Aides-Project/components/tree/62a415fbe88026cf3556d43ffaf778fe7aac7020). Use the CLI and SDK from that same revision. Set AIDES_DEBUG_SERVER to a compatible debug binary. Use only isolated synthetic workspaces. Check [preview fixtures](test/fixtures/README.md) in both languages.

~~~sh
node "$AIDES_COMPONENT_CLI" inspect
node "$AIDES_COMPONENT_CLI" validate
node "$AIDES_COMPONENT_CLI" locales
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" publication check
node "$AIDES_COMPONENT_CLI" publication check --version 1.0.0
node "$AIDES_COMPONENT_CLI" package
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
node "$(dirname "$AIDES_COMPONENT_CLI")/isolated.mts" dist/books-1.0.0.zip test/fixtures/host.json
node "$(dirname "$AIDES_COMPONENT_CLI")/isolated.mts" dist/books-1.0.0.zip test/fixtures/widget-host.json
node test/host-smoke.mjs dist/books-1.0.0.zip
~~~

## Contributing

Follow the [contribution guide](CONTRIBUTING.md). Test edition conflicts, revoked access, regional restrictions and privacy with synthetic data. Keep provider credentials and private shelves out of the repository.

## License

[MIT](LICENSE). Providers retain their own terms and rights.
