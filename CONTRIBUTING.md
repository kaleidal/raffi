# Contributing

Pull requests are welcome. For anything big, open an issue first so we can talk it through.

## Getting started

You'll need [Bun](https://bun.sh).

```bash
git clone https://github.com/kaleidal/raffi.git
cd raffi
bun install

bun run dev:desktop
bun run dev:web
```

Android also needs JDK 25 and the Android SDK:

```bash
bun run apk:android
```

Before opening a pull request, run the type checks and every test suite. The desktop tests start Electron and decode real audio, so on a machine with no display, run this under `xvfb-run`:

```bash
bun run validate
```

## Layout

| Path | What's there |
| --- | --- |
| [`packages/app`](packages/app) | The Svelte app itself, shared by every platform |
| [`apps/desktop`](apps/desktop) | Electron shell |
| [`apps/web`](apps/web/README.md) | SvelteKit build, live at [web.raffi.al](https://web.raffi.al) |
| [`apps/android`](apps/android/README.md) | Kotlin host for phones and TVs, with native playback through Media3 |
| [`services/sync`](services/sync/README.md) | Accounts, cloud sync and Trakt, on Cloudflare Workers |
| [`marketing`](marketing) | The [raffi.al](https://raffi.al) site |

## Playback

Streams that the browser can play go straight to a `<video>` element, with HLS.js for HLS. Everything else goes through [MediaBunny](https://mediabunny.dev), which remuxes the stream in the app and decodes audio the browser can't, so there's no FFmpeg to ship. On Android, Media3 plays the video on a surface underneath the page.

Seek previews fetch only the keyframe they show. For MKV, Raffi reads the file's cue index itself, because going through MediaBunny would download the whole cluster around each frame.

## Building packages

```bash
bun --filter @raffi/desktop dist -- --win
bun --filter @raffi/desktop dist -- --mac
bun --filter @raffi/desktop dist -- --linux
```

Packages end up in `apps/desktop/release`. Build each one on its own system.

## Releasing

From an up-to-date `main`, with `gh` signed in and Wrangler logged in:

```bash
scripts/publish.sh 1.2.3
```

The script applies pending sync migrations, bumps the version, runs the release workflow, which builds the desktop packages and the Android APK, and publishes the release on GitHub and [Schelf](https://schelf.store/kaleidal/raffi). `--notes FILE` skips the editor, `--draft` leaves the GitHub release unpublished, and `--yes` skips the confirmation.

Android only installs an update signed with the same key as the version it replaces, so every release has to use the same one. Create it once, with one password for both the keystore and the key, and keep a backup of the file and the password somewhere safe:

```bash
keytool -genkeypair -keystore raffi.keystore -alias raffi -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Raffi"
base64 -w0 raffi.keystore | gh secret set ANDROID_KEYSTORE_BASE64
gh secret set ANDROID_KEYSTORE_PASSWORD
```

Pushing to `main` deploys the sync service and the website, so database migrations have to go out first. The script handles that for releases.
