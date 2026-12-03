# Low Bar

*Set the bar low. Show up every day.*

A minimal daily training app: one button starts a ~5 minute core session, the app picks
the exercises, announces everything by voice, and keeps a streak. Optional bonus block
with karate basics (kihon, kata) and mobility.

UI and voice announcements are in German.

## Features

- **No decisions:** each session is 3 exercises × 2 rounds as a circuit, chosen by
  least-recently-used rotation across core categories.
- **Audio-first:** speech synthesis (prefers a `de-DE` voice), countdowns and beeps, so
  the phone can lie on the floor. Screen wake lock during a session.
- **Streak with freezes:** a finished session counts for the day. Missed days use up
  freezes automatically; you earn more freezes as you keep going (max 5).
- **Offline PWA:** installable, works without a network after the first visit.
- **Private by design:** no backend, no account. All state lives in `localStorage`;
  export/import as JSON for backup.

Best supported on Android with Chrome.

## Run locally

No build step and no dependencies. Serve the folder over HTTP:

```sh
npx serve .          # or: python -m http.server
```

Then open the printed URL. Service worker and wake lock need a secure context
(`localhost` or HTTPS).

`device-check.html` is a small test page for voices, beeps and wake lock on a real device.

## Tests

Logic (rotation, timeline, player, streak, storage) is tested with Node's built-in test runner:

```sh
npm test
```

## Deploy

The repo root is the site. On GitHub Pages: *Settings → Pages → Deploy from a branch →
`main` / root*. All paths are relative, so it works under a project subpath.

## License

- Code: [MIT](LICENSE)
- Exercise data (`data/exercises.json`): [CC BY-SA 4.0](data/LICENSE.md)
