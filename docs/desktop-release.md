# Desktop release

How the desktop app (`apps/desktop`, ADR-0107) is built, signed and delivered.

## Version

iOS, Android, the Web and the desktop app carry one version: `version` in
`apps/expo/package.json`, which `apps/expo/app.config.ts` and `src-tauri/tauri.conf.json` both
read. The desktop app releases whatever version `master` carries; a version is published only
once, so a desktop-only fix (the Rust, an installer) raises the patch for everyone, and the mobile
apps may skip that number. A suffix does not work: the updater ignores `+1` when it compares, and
`-1` is a pre-release, older than the version it extends. The patch never changes the mobile
runtime (major.minor), so OTA updates are not affected.

The macOS bundle takes the version as its build number too; the Mac App Store refuses a second
upload of one build number, so its first submission needs `bundle.macOS.bundleVersion` in
`tauri.appstore.conf.json`.

## Channels

| System | Package | Updates |
| --- | --- | --- |
| macOS | Notarized DMG (universal: Apple Silicon and Intel) | Signed Tauri updater |
| macOS | Mac App Store, in the iOS app's App Store Connect record | The store |
| Windows | NSIS installer for the current user, x64 and ARM64 (native on Windows on ARM, cross-compiled on the x64 runner) | Signed Tauri updater; each build updates to its own architecture |
| Linux | AppImage and `.deb` | Updater (AppImage), the package manager (`.deb`) |

The updater reads `https://github.com/smontlouis/bible-strong/releases/download/desktop-latest/latest.json`,
a fixed release that only `Desktop promote` writes, so the repository's other releases never
redirect it. The manifest and every installer are signed with the updater key; its public half is
`plugins.updater.pubkey` in `src-tauri/tauri.conf.json`.

Readers download from the site's download page (`bible-strong.app/download`, `/fr/download`), whose
buttons lead to `/download/latest/<file>` (`mac`, `windows`, `windows-arm64`, `linux-appimage`,
`linux-deb`; the page offers `windows-arm64` only for a version that has it). The site reads the same manifest and sends the reader to the installer of that version on GitHub, so a
promoted version reaches the site within ten minutes, with nothing to change there, and a draft
never does. The manifest does not name the DMG: the site takes it beside the Windows installer,
with `universal.dmg` for its end (`apps/site/features/download/desktopRelease.ts`). Renaming the
installers or the product means checking that address.

## Secrets (GitHub environment `desktop-release`)

| Secret | Content |
| --- | --- |
| `BIBLE_STRONG_ARCHIVE_KEYS` | The Offline-copy keys, as in `apps/expo/.env.local`. Without them the app installs nothing, and the workflow refuses to build. |
| `TAURI_SIGNING_PRIVATE_KEY` | The content of `~/.tauri/bible-strong-updater.key` (generated 2026-11-08, never in the repository). |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Empty: the key has no password. |
| `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD` | The Developer ID Application certificate as a base64 `.p12`, and its password. |
| `APPLE_SIGNING_IDENTITY` | Its name, `Developer ID Application: … (TEAM)`. |
| `APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_KEY_CONTENT` | An App Store Connect API key for notarization: issuer id, key id, and the `.p8` content. |
| `APPLE_PROVISIONING_PROFILE` | A Developer ID provisioning profile for `com.smontlouis.biblestrong` with the Associated Domains capability, as base64 (`base64 -i <file>.provisionprofile`). macOS reads the `applinks:bible-strong.app` entitlement only from a profile; without the secret the workflow refuses to build. Locally, save the file as `apps/desktop/src-tauri/embedded.provisionprofile` (git-ignored). |

Losing the updater key means installed apps can no longer update themselves: keep a copy in the
password manager.

## Release

1. Make sure `version` in `apps/expo/package.json` on `master` has no desktop release yet, or
   raise it and push. The CI builds
   `master` as pushed and refuses a version already published.
2. `yarn desktop:release` runs **Desktop release** on `master` (about 20 minutes). It exports
   the web app with the desktop flags, builds the three systems (and Windows ARM64), signs and notarizes macOS, and
   fills the release `desktop-v<version>` with the installers, their signatures and
   `latest.json`. Once every build succeeded, it publishes the release and copies its
   `latest.json` to `desktop-latest`: installed apps offer the update at their next launch.
3. For a risky release (a Tauri upgrade, a change in the Rust), `yarn desktop:release --draft`
   stops at the draft release. Install from it on each system and test: sign in, read online,
   install a Bible and a dictionary, read them with the network off, quit and reopen. Then
   `yarn desktop:release --publish` publishes that draft (**Desktop promote**), without
   rebuilding.

When a system fails to build, nothing is published: fix it and run the same command again. The
draft the failed run left is reused and its installers are replaced. The updater never goes back
to an older version: a bad release is fixed by a newer one.

## Local builds

`yarn workspace @bible-strong/desktop build` builds the installers of the current system on that
machine, with the archive keys of `apps/expo/.env.local` and the updater key of
`~/.tauri/bible-strong-updater.key`. On macOS it skips the DMG window layout, which drives Finder
and needs an automation permission (`CI=true`); the DMG is otherwise the same. The release
workflow lays it out (`TAURI_BUNDLER_DMG_IGNORE_CI`): the background and icon positions of
`bundle.macOS.dmg`. Without a Developer ID certificate in the keychain the app is signed ad hoc:
fine to test, not to distribute.

## Icons and installer images

`yarn workspace @bible-strong/desktop icons` (macOS) regenerates them all: Tauri's icons for
Windows and Linux from the mark (`apps/expo/assets/images/mark.png`, rendered from
`design-system/project/assets/Logos/bible-strong-mark.svg`), the macOS icon from the iOS app's Icon Composer file
(`Assets.car`, named by `CFBundleIconName` in `src-tauri/Info.plist`, drawn to the macOS grid),
and the DMG background and NSIS images in `src-tauri/installer/` (`scripts/icons.mjs`).

## Mac App Store

The App Store build runs sandboxed (`Entitlements.appstore.plist`), without the updater
(`--no-default-features`), under the bundle identifier of the iOS app, so that it joins its App
Store Connect record and replaces the iPad app on Apple Silicon Macs.

1. In App Store Connect, add the macOS platform to the Bible Strong app.
2. Create a Mac App Store provisioning profile for `com.smontlouis.biblestrong`, with the
   Associated Domains capability, and save it as `apps/desktop/src-tauri/embedded.provisionprofile`
   (git-ignored).
3. On the Mac: `yarn workspace @bible-strong/desktop build:appstore`, with the Apple Distribution
   certificate in the keychain (`APPLE_SIGNING_IDENTITY="Apple Distribution: …"`).
4. Package it with `xcrun productbuild --sign "3rd Party Mac Developer Installer: …" --component <app> /Applications Bible-Strong.pkg`
   and upload the `.pkg` with Transporter.

## Windows

The installer is not code-signed yet: Windows SmartScreen warns on the first runs until the app
earns a reputation. A Microsoft Store listing needs an MSIX package, which the Store signs; it is
not built yet.

## Services the desktop app needs

Set up on 2026-11-08. A new service the app reads across origins needs the same.

- The desktop origins, `tauri://localhost` and `https://tauri.localhost`, in the CORS allowlists of
  the Resource API (`RESOURCE_WEB_ORIGINS`, then `yarn resources:worker:deploy`), the assistant
  Worker (`AI_WEB_ORIGINS`, in its own repository) and the media bucket `bible-strong-media-prod`
  (`wrangler r2 bucket cors set`), which serves the catalogs of the portraits and of the timeline
  paintings. Without the last one the app shows neither.
- `createDesktopSignInToken` deployed (`npx firebase-tools deploy --only functions:createDesktopSignInToken`,
  Node.js 22). Its runtime service account, the Compute Engine default one, holds **Service Account
  Token Creator** on itself, and the project has the IAM Service Account Credentials API enabled:
  custom tokens need both.
- The web workspace (automatic from `master`) serves the sign-in page at
  `https://web.bible-strong.app/desktop-sign-in/`.
- The Firebase browser API key has no referrer restriction, so it accepts the desktop origins.
