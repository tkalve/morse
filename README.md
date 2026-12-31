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

Pushing to `main` runs the tests and deploys via GitHub Actions.
