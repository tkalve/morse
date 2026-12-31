# Morse

Morse code trainer: decode, encode and transcribe by ear. Live at https://morse.tkalve.dev

```sh
npm run dev        # local dev server
npm test           # unit tests (vitest)
npm run test:e2e   # end-to-end tests (Playwright, builds and previews the app)
npm run deploy     # manual deploy to Cloudflare
npm run words      # regenerate src/words/*.json from wordlists/
```

The app is available in English, Norwegian and Swedish. Training uses short real words where the
unlocked letters allow it; those are extracted from the raw lists in `wordlists/` by
`scripts/extract-words.mjs` and loaded per language, so the full lists never ship with the app.

The raw lists are not in the repository (`wordlists/` and `swears/` are git-ignored). To regenerate
the words, add `wordlists/<language>.txt` for any of `english`, `norwegian` and `swedish`, one word
per line, and optionally `swears/<language>-swears.txt` to make sure those words are included.
Languages without a word list are skipped.
Good sources:
[google-10000-english](https://github.com/first20hours/google-10000-english),
[curse](https://github.com/saadeghi/curse), [ordliste](https://github.com/0301/ordliste) and
[wordlist_swedish](https://github.com/martinlindhe/wordlist_swedish).

Pushing to `main` runs the tests and deploys via GitHub Actions.
