# Cost sheets in Google Drive

Status: approved by the owner 16 Dec 2026 (one Google Drive per company), built.

## What the operator gets

- **Settings → Google Drive** (admins): connect the company's Google Drive once, or disconnect it.
- **Save to Google Drive** in the Quote Builder, beside *Download costs (Excel)*. It saves the same sheet as a Google Sheet and gives a link to open it. It shows only once a Drive is connected, and never to viewers.
- Folders: `Autoura - <company> › <year the trip starts> › <client> - <trip>`. Each save adds a new dated sheet. Nothing is replaced or deleted.

## Rules

- **One Drive per company.** Two companies may use one Google account; each keeps its own main folder.
- **Only Autoura's own files.** The permission asked for is `drive.file`: the files and folders Autoura makes, nothing else in the Drive.
- **Separate from Gmail.** Its own consent and its own token (migration 531, service role only, sealed like the Gmail ones).
- **Disconnecting** forgets the token and leaves the files. Google revokes a whole account's permission at once, so it is revoked only when no Gmail inbox or other company here uses that account. The other way round, disconnecting Gmail revokes the whole account, and a Drive on the same account then asks to be connected again.
- **One way.** Changes in the Google Sheet do not come back to Autoura.

## Setup, once, in the Google Cloud project already used for Gmail

1. APIs & Services → Library → **Google Drive API** → Enable.
2. Google Auth Platform (OAuth consent screen) → Data access → add the scope `https://www.googleapis.com/auth/drive.file`.

The redirect address is the one Gmail already uses, so nothing is added there.

## Later, not in this change

Quote PDFs, invoices and other documents in the same trip folders.
