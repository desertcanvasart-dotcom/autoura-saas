# Fonts for server-rendered PDFs

`NotoSansJP-Regular.ttf` and `NotoSansJP-Bold.ttf` (SIL Open Font License,
see `OFL.txt`) are registered by `lib/pdf/quote-fonts.ts` for the quote PDFs
(`components/pdf/*`). Helvetica, the built-in face, is Latin-1 only: a
Japanese or Russian client name, trip name or note came out garbled.

Noto Sans JP covers Latin, Cyrillic, Greek and Japanese. It has no Hangul
and only part of simplified Chinese, so a quote in Korean or Chinese uses
`NotoSansKR-*.otf` or `NotoSansSC-*.otf` instead (`quotePdfFont`), each falling
back on the other for a name in the other script. These four are the Regular
and Bold files of `17_NotoSansKR.zip` and `18_NotoSansSC.zip` from the
notofonts/noto-cjk release Sans2.004, under the same licence (`OFL.txt`).
react-pdf embeds only the characters a quote uses, so a quote stays small.

The PDF library does not shape right-to-left scripts correctly, so Arabic is
not supported.

`next.config.js` includes this folder in the traced output of the PDF
routes (`outputFileTracingIncludes`), so serverless builds ship the files.
