# @raffi/android

Raffi for Android phones and Android TV, including Google TV devices such as the Chromecast with Google TV. One APK covers both.

The app is a small Kotlin host around the shared `@raffi/app` interface. The interface runs in a WebView and video plays natively underneath it. On a TV the interface is driven by the remote and laid out for the couch; on a phone it's driven by touch and uses the phone's own layout.

## How it works

- **Interface**: the shared Svelte app is bundled into the APK and served from `https://tv.raffi.al` inside the WebView, so sync and addons treat it like the web app. Nothing is loaded from that address over the network. The host tells the page whether it's on a TV or a phone when it loads it.
- **Getting around** (TV): a menu on the left leads to Search, Home, Movies, Shows, Lists, Live and Settings. Press Left at the edge of a page to open it. Home opens on a featured title, and as you move through the rows below it, the picture behind them follows the title you're on. Further down are rows for the genres you watch most. Movies and Shows have a row for every genre, and Lists has one for each of your lists, with the card at its end for renaming, moving or deleting it. Hold OK on a title, an episode or a channel for more, such as marking it watched or adding it to your favourites.
- **Remote** (TV): arrow keys move focus to the nearest item in that direction, OK activates it, and Back closes the open dialog, steps back a page, or leaves the app from the top of Home. OK on something in "Jump back into it" resumes it right away. Hold OK on a title in a row to add it to a list or watch its trailer, and in "Jump back into it" also to pick another source or remove it. Moving sideways stays on what's on screen. A white outline follows whatever is focused and takes its shape. Text fields only raise the on-screen keyboard when OK is pressed on them.
- **Touch** (phone): the page sits between the status bar and the navigation bar while you browse. Playing something turns the screen sideways and hides both bars; tap the video to show or hide the controls and drag the seek bar to jump. The system Back gesture closes dialogs and steps back, the same as the remote's Back.
- **Voice search** (TV): the microphone under the keyboard in Search opens the TV's voice prompt and searches for what you say.
- **Voice typing** (TV): with the keyboard open, hold the remote's Assistant button and speak to fill in a text field. The TV's keyboard turns this off for passwords.
- **Control from other devices** (TV): while Raffi is open, other devices can play titles on the TV, control playback and type into its search. See [Controlling the TV](#controlling-the-tv).
- **Trailers**: trailers open in the YouTube app, and play inside Raffi only on devices without it. Home and list previews show the title's backdrop instead of playing a trailer.
- **Playback**: streams play through Media3 (ExoPlayer) on a surface beneath the transparent page, while the page draws the controls. MKV and MP4 play directly with hardware decoding, including HEVC and HDR where the device supports them, and Dolby audio passes through to the TV or receiver over HDMI. Audio the device can't play itself, such as DTS and Dolby TrueHD, is decoded in software, so every track in a release can be picked. Raffi starts with the track in the device's language, falling back to English. Embedded subtitles show up alongside addon subtitles, which are fetched only when picked.
- **Updates**: a released build checks Schelf for a new version when it opens and every six hours after that, downloads it in the background and installs it once you've left Raffi. See [Updates](#updates).
- **Bridge**: the page and the host talk over `window.raffiAndroid`, a JSON message channel. The host also makes requests on the page's behalf, for the few services that don't allow browser origins and for Limbo on your network.

Debrid, direct HTTP, and torrent streams play. Provider web players and local files aren't supported on Android yet.

## Torrents

The app doesn't run a torrent client itself. Torrent streams come from [Limbo](https://limbo.kaleid.al) running on a computer on the same network, which downloads the torrent and serves the video to the phone or TV as it arrives.

To set it up once:

1. In Limbo on the computer, open Settings → Torrents and turn on **Devices on your network**.
2. In Raffi, open Settings and turn on **Allow Torrenting**. Raffi looks for Limbo on the network and lists the computers it finds.
3. In Limbo, choose **Pair**, then type the six-digit code Limbo shows into Raffi.

After that, picking a torrent stream starts it in Limbo and plays it as soon as enough is buffered. If the computer's address changes, Raffi finds it again on its own. Unpair from either side: **Unpair** in Raffi, or the remove button next to the device in Limbo's device list.

Limbo is found over mDNS (`_limbo._tcp`). If your network or the computer's firewall blocks that, choose **Enter an address** and type the computer's IP address. The computer has to accept incoming connections on TCP port 17890, Limbo's API port, and UDP port 5353 for discovery. On Android 17 and later, Raffi asks for permission to reach devices on your local network the first time.

## Controlling the TV

While Raffi is open on the TV, **Play on TV** appears on every title in Raffi on your other devices. The TV picks the source itself, using its own addons and settings, and starts where you left off.

- **With an account**: sign in to the same account on both and it works right away. The devices find each other through the sync service and switch to your local network when both are on it.
- **Without one**: Raffi on desktop finds TVs on the same network. The first time, type the six-digit code the TV shows into Raffi on the computer.

The TV announces itself over mDNS (`_raffi._tcp`) and listens on a port the system picks. A device has to prove it holds the right key before the TV listens to anything it says, whether that key came from pairing or through the account. To turn all of this off and forget paired devices, turn off **Control from other devices** in Settings on the TV.

## Updates

The first time a new version is out, Raffi asks for permission to install apps, which Android needs before an app can update itself. After that, updates install when you exit Raffi, or ten minutes after you switch to something else. Nothing installs while you're watching.

Android 11 and earlier confirm every install, and Play Protect can stop one on any version. Raffi then shows that the new version is ready and installs it when you choose **Update now**.

Only builds signed with Raffi's release key update themselves. One you build yourself doesn't, because Android refuses an update signed with a different key.

## Requirements

- Bun
- JDK 25
- Android SDK with platform 37 and build tools 37 (`ANDROID_HOME` pointing at it)

## Building

```bash
bun install            # from the repository root
bun run apk:android    # builds the web bundle and the APK
```

The APK ends up at `native/app/build/outputs/apk/release/app-release.apk`. Its version is the desktop app's.

It's signed with your local Android debug key, so it can replace an earlier build made on the same computer but not one from somewhere else. To move between your own build and a released one, uninstall Raffi first. The release workflow signs with Raffi's own key by setting `ANDROID_KEYSTORE` to the keystore's path and `ANDROID_KEYSTORE_PASSWORD` to its password.

## Installing

On a phone, turn on developer options (Settings → About phone, tap Build number seven times) and USB or wireless debugging. On a TV, it's Settings → System → About, pressing Build seven times. Then connect and install:

```bash
adb connect <device-ip-address>
bun --filter @raffi/android install:device
```

## Debugging

The emulator sits behind its own network, so it can't see Limbo announcing itself. Pair it with **Enter an address** and `10.0.2.2`, the emulator's address for the computer it runs on.

Debug builds allow Chrome DevTools to attach to the WebView, but start slower and run slower than the normal build. Make one with `bun --filter @raffi/android apk:debug`, which puts it at `native/app/build/outputs/apk/debug/app-debug.apk`. With a device or an emulator connected over adb, open `chrome://inspect` in Chrome and pick the Raffi page.
