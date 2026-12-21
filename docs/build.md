# Build instructions

## Running Web App

- `pnpm install`
- `pnpm web` starts the Rolldown web dev server with full-page reload on successful rebuilds.

Use `pnpm build-web` for the production build. `pnpm web` no longer launches a
combined native and web dev server; run native targets separately with
`pnpm start`, `pnpm android`, or `pnpm ios`.

### Web browser support

The production Browserslist policy in `package.json` sets fixed minimums:

| Browser | Minimum version |
| --- | --- |
| Chrome (desktop and Android), Edge | 97 |
| Firefox (desktop and Android) | 104 |
| Safari (macOS and iOS) | 15.4 |
| Samsung Internet | 18 |

Run `pnpm build-web` and then `pnpm check-web-browser-support` to check every
Rolldown JavaScript chunk against these targets. The deploy workflow runs the
check after its web build, without building a second bundle.
`es-check` reports unsupported syntax and recognized built-ins, including the
affected chunk and browser version. It ignores `Uint8Array.fromBase64` and
`Uint8Array.prototype.toBase64` because `@atproto/lex-data` guards those
native fast paths and provides ponyfill fallbacks. This exception also means
the check will not catch a future unguarded use of those two APIs.

This is a static JavaScript check, not a guarantee about CSS, unrecognized Web
APIs, or behavior at runtime. Smoke-test the minimum browser versions before
calling them fully supported.

## iOS/Android Build

### Native Environment Setup

This is NOT required when developing for web.

- Set up your environment [using the expo instructions](https://docs.expo.dev/guides/local-app-development/).
  - make sure that the JAVA_HOME points to the zulu-17 directory in your `.zshrc` or `.bashrc` file: `export JAVA_HOME=/Library/Java/JavaVirtualMachines/zulu-17.jdk/Contents/Home`. DO NOT use another JDK or you will encounter build errors.
- If you're running macOS, make sure you are running the correct versions of Ruby and Cocoapods:-
  - If you are using Apple Silicon and this is the first time you are building for RN 0.74+, you may need to run:
    - `arch -arm64 brew install llvm`
    - `sudo gem install ffi`
  - Check if you've installed Cocoapods through `homebrew`. If you have, remove it:
    - `brew info cocoapods`
    - If output says `Installed`:
    - `brew remove cocoapods`
  - If you have not installed `rbenv`:
    - `brew install rbenv`
    - `rbenv install 2.7.6`
    - `rbenv global 2.7.6`
    - Add `eval "$(rbenv init - zsh)"` to your `~/.zshrc`
  - From inside the project directory:
    - `bundler install` (this will install Cocoapods)
- After initial setup:
  - Copy `google-services.json.example` to `google-services.json` or provide your own `google-services.json`. (A real firebase project is NOT required)
  - `pnpm prebuild` -> you will also need to run this anytime `app.json` or native `package.json` deps change

### Running the Native App

- iOS: `pnpm ios`
  - Xcode must be installed for this to run.
    - A simulator must be preconfigured in Xcode settings.
      - if no iOS versions are available, install the iOS runtime at `Xcode > Settings > Platforms`.
      - if the simulator download keeps failing you can download it from the developer website.
        - [Apple Developer](https://developer.apple.com/download/all/?q=Simulator%20Runtime)
        - `xcode-select -s /Applications/Xcode.app`
        - `xcodebuild -runFirstLaunch`
        - `xcrun simctl runtime add "~/Downloads/iOS_17.4_Simulator_Runtime.dmg"` (adapt the path to the downloaded file)
    - In addition, ensure Xcode Command Line Tools are installed using `xcode-select --install`.
  - Expo will require you to configure Xcode Signing. Follow the linked instructions. Error messages in Xcode related to the signing process can be safely ignored when installing on the iOS Simulator; Expo merely requires the profile to exist in order to install the app on the Simulator.
    - Make sure you do have a certificate: open Xcode > Settings > Accounts > (sign-in) > Manage Certificates > + > Apple Development > Done.
    - If you still encounter issues, try `rm -rf ios` before trying to build again (`pnpm ios`)
- Android: `pnpm android`
  - Install "Android Studio"
    - Make sure you have the Android SDK installed (Android Studio > Tools > Android SDK).
      - In "SDK Platforms": "Android x" (where x is Android's current version).
      - In "SDK Tools": "Android SDK Build-Tools" and "Android Emulator" are required.
      - Add `export ANDROID_HOME=/Users/<your_username>/Library/Android/sdk` to your `.zshrc` or `.bashrc` (and restart your terminal).
    - Setup an emulator (Android Studio > Tools > Device Manager).
- Web: `pnpm web` (see the top of this file).

Run native commands with `pnpm start` or `expo start --dev-client`; the web
dev server is separate and does not open native emulators. If you make native
changes, run `pnpm prebuild -p ios` / `pnpm prebuild -p android` and then
`pnpm ios` / `pnpm android` again.

### App releases without a Mac

`.github/workflows/release.yml` builds the Android APK on `ubuntu-latest` and two unsigned iOS IPAs on `macos-latest` in the same run, then publishes them from one job:

```
tag    witchsky-v<N>
files  witchsky-v<N>.apk         (arm)
       witchsky-v<N>.ipa         (unsigned, iOS 17, device)
       witchsky-v<N>-ios16.ipa   (unsigned, iOS 16, no on-device alt text)
```

`<N>` is one past the highest published `witchsky-v<N>` release, not `github.run_number`, so the series continues across workflow rewrites and a run that publishes nothing cannot consume a number. Every binary gets the same number as its version code / build number. A `workflow_dispatch` with `targets: android` or `targets: ios` builds and publishes just that platform; `architectures` limits the APK ABIs.

There are no Apple credentials in CI, so nothing is signed and no entitlements are applied - not the app groups, push notifications, or the App Clip. Re-sign an IPA with Sideloadly, AltStore/SideStore, or TrollStore before installing; only a jailbroken device takes one as-is. Re-signing with a certificate that supports those capabilities restores them.

Two optional repository variables change the iOS build without a code change: `WITCHSKY_BUNDLE_ID` (default `app.witchsky`) picks the bundle identifier, so a build can sit next to an App Store install, and `WITCHSKY_APPLE_TEAM_ID` sets `DEVELOPMENT_TEAM`.

The IPA installs on iOS 17.0 and later. `react-native-executorch` (on-device alt text) ships ExecuTorch xcframeworks whose every slice is built for iOS 17.0 - `ExecutorchLib`, `CoreMLBackend`, `XnnpackBackend`, `MLXBackend` and the `libthreadpool` archives - and its podspec declares that same floor, so `ios.deploymentTarget` in `app.config.js` is 17.0 rather than the Expo SDK 58 default of 16.4; anything lower fails `pod install` with "required a higher minimum deployment target". This drops the devices that cap at iOS 16: iPhone 8, 8 Plus and X, plus the 5th-generation iPad and the first iPad Pro. Lowering it again means rebuilding ExecuTorch and its backends from source, because neither the number in the podspec nor the vendored binaries can be moved down on their own.

`witchsky-v<N>-ios16.ipa` is the build for those devices. The `ios` job is a two-leg matrix and the legacy leg sets `EXPO_PUBLIC_LEGACY_IOS=1`, which changes two things. `react-native.config.js` returns `{platforms: {ios: null}}` for `react-native-executorch`, so the Expo autolinker reports no config for it and `use_native_modules!` never writes the pod; nothing else in the tree declares more than 16.4 (`BottomSheet` and `ExpoDomWebView` are the highest), so `deploymentTarget` stays at the Expo default. And the app reads the same variable as `IS_LEGACY_IOS` to hide the on-device toggle and the composer button, rather than offering a call into a module that is not there. Android is untouched, so the flag cannot change an Android build. A step after `pod install` asserts `Podfile.lock` matches the leg, which fails the run rather than shipping a mislabelled IPA if the exclusion ever stops being read.

The legacy IPA has no on-device alt text; a hosted provider still generates it. The variant exists only until upstream drops iOS 16 - delete the matrix leg and this paragraph when it does.

Both platforms compile React Native from source (`buildReactNativeFromSource`), which is the bulk of the runtime. The iOS job deletes the unused Xcode installs and simulator runtimes first to make room on the runner disk. Xcode 26 ships the iOS platform as a downloadable component and some `macos-26-arm64` image instances come up without it, so the job probes `xcodebuild -showdestinations` and runs `xcodebuild -downloadPlatform iOS` when no device destination resolves. Every run restores and saves these caches:

| Cache | Covers |
| --- | --- |
| `.ccache` (workspace) | compiler results, through ccache: `pod install` for iOS (the Podfile template turns it on for `USE_CCACHE=1`), and `ReactAndroid`'s CMake for Android when `ccache` is on `PATH` |
| `~/.cocoapods`, `~/Library/Caches/CocoaPods`, `~/Library/Caches/ReactNative` | CocoaPods spec shards and pod source archives, Hermes/prebuilt RN tarballs |
| Gradle User Home | dependencies and, with `--build-cache`, task outputs |

The ccache entries are keyed by content, so a regenerated `ios/` project (new UUIDs every prebuild) still hits; the first run after a lockfile change pays the full compile, later runs do not.

### Tips

- Copy the `.env.example` to `.env` and fill in any necessary tokens. (The Sentry token is NOT required; see instructions below if you want to enable Sentry.)
- To run on the device, add `--device` to the command (e.g. `pnpm android --device`). To build in production mode (slower build, faster app), also add `--variant release` on Android or `--configuration Release` on iOS.
- If you want to use Expo EAS on your own builds without ejecting from Expo, make sure to change the `owner` and `extra.eas.projectId` properties. If you do not have an Expo account, you may remove these properties.
- `pnpm exec react-native info` Checks what has been installed.
- If the Android simulator frequently hangs or is very sluggish, [bump its memory limit](https://stackoverflow.com/a/40068396)
- The Android simulator won't be able to access localhost services unless you run `adb reverse tcp:{PORT} tcp:{PORT}`
  - For instance, the locally-hosted dev-wallet will need `adb reverse tcp:3001 tcp:3001`
- For some reason, the typescript compiler chokes on platform-specific files (e.g. `foo.native.ts`) but only when compiling for Web thus far. Therefore we always have one version of the file that doesn't use a platform specifier, and that should be the Web version. ([More info](https://stackoverflow.com/questions/44001050/platform-specific-import-component-in-react-native-with-typescript).)

### Running E2E Tests

- Start in various console tabs:
  - `pnpm e2e:mock-server`
  - `pnpm e2e:start`
- Run once: `pnpm e2e:build`
- Each test run: `pnpm e2e:run`

### Adding Sentry

Adding Sentry is NOT required. You can keep `SENTRY_AUTH_TOKEN=` in `.env` which will build the app without Sentry.

However, if you're a part of the Bluesky team and want to enable Sentry, fill in `SENTRY_AUTH_TOKEN` in your `.env`. It can be created on the Sentry dashboard using [these instructions](https://docs.expo.dev/guides/using-sentry/#sign-up-for-a-sentry-account-and-create-a-project).

If you change `SENTRY_AUTH_TOKEN`, you need to do `pnpm prebuild` before running `pnpm ios` or `pnpm android` again.

### Adding bitdrift

Adding bitdrift is NOT required. You can keep `EXPO_PUBLIC_BITDRIFT_API_KEY=` in `.env` which will avoid initializing bitdrift during startup.

However, if you're a part of the Bluesky team and want to enable bitdrift, fill in `EXPO_PUBLIC_BITDRIFT_API_KEY` in your `.env` to enable bitdrift.

### Adding and Updating Locales

- `pnpm intl:build` -> you will also need to run this anytime `./src/locale/{locale}/messages.po` change

## Running the Backend Locally

This is NOT required for app development but if you also want to develop the Bluesky *backend* locally too, you'll need this.

- Start the dev servers
  - `git clone git@github.com:bluesky-social/atproto.git`
  - `cd atproto`
  - `brew install pnpm`
  - optional: `brew install jq`
  - `pnpm i`
  - `pnpm build`
  - Start the docker daemon (on MacOS this entails starting the Docker Desktop app)
  - Launch a Postgres database on port 5432
  - `cd packages/dev-env && pnpm start`
  
Run the account with the AppView proxy DID passed in as an environment variable: `EXPO_PUBLIC_BLUESKY_PROXY_DID=did:plc:dw4kbjf5mn7nhenabiqpkyh3 pnpm start`

Then, when logging in or creating an account, point it to the localhost port of the devserver.

## Go-Server Build

The Go server in this repository is only used for serving the web app in production. Usually you won't need to touch it.

### Prerequisites

- [Go](https://go.dev/)
- [pnpm](https://pnpm.io/)

### Steps

To run the build with Go, use staging credentials, your own, or any other account you create.

```
cd social-app
pnpm install && pnpm build-web
cd bskyweb/
go mod tidy
go build -v -tags timetzdata -o bskyweb ./cmd/bskyweb
./bskyweb serve --appview-host=https://public.api.bsky.app
```

On build success, access the application at [http://localhost:8100/](http://localhost:8100/). Subsequent changes require re-running the above steps in order to be reflected.

## Various notes

### Debugging

- Note that since 0.70, debugging using the old debugger (which shows up using CMD+D) doesn't work anymore. Follow the instructions below to debug the code: https://reactnative.dev/docs/next/hermes#debugging-js-on-hermes-using-google-chromes-devtools

### Developer Menu

To open the [Developer Menu](https://docs.expo.dev/debugging/tools/#developer-menu) on an `expo-dev-client` app you can do the following:

- Android Device: Shake the device vertically, or if your device is connected via USB, run adb shell input keyevent 82 in your terminal
- Android Emulator: Either press Cmd ⌘ + m or Ctrl + m or run adb shell input keyevent 82 in your terminal
- iOS Device: Shake the device, or touch 3 fingers to the screen
- iOS Simulator: Press Ctrl + Cmd ⌘ + z on a Mac in the emulator to simulate the shake gesture or press Cmd ⌘ + d

### Running E2E Tests

See [testing.md](./testing.md).

### Polyfills

`./platform/polyfills.*.ts` adds polyfills to the environment. Currently, this includes:

- TextEncoder / TextDecoder
- Array#findLast (on web)
- Array#findLastIndex (on web)
- setImmediate (on web)
- ErrorUtils error-guard (on web)
- global/process/nextTick shims (on web)

### Sentry sourcemaps

Sourcemaps should automatically be updated when a signed build is created using `eas build` and published using `eas submit` due to the postPublish hook setup in `app.json`. However, if an update is created and published OTA using `eas update`, we need to take the following steps to upload sourcemaps to Sentry:

- Run eas update. This will generate a dist folder in your project root, which contains your JavaScript bundles and source maps. This command will also output the 'Android update ID' and 'iOS update ID' that we'll need in the next step.
- Copy or rename the bundle names in the `dist/bundles` folder to match `index.android.bundle` (Android) or `main.jsbundle` (iOS).
- Next, you can use the Sentry CLI to upload your bundles and source maps:
  - release name should be set to `${bundleIdentifier}@${version}+${buildNumber}` (iOS) or `${androidPackage}@${version}+${versionCode}` (Android), so for example `com.domain.myapp@1.0.0+1`.
  - `dist` should be set to the Update ID that `eas update` generated.
- Command for Android:
  `node_modules/@sentry/cli/bin/sentry-cli releases \
files <release name> \
upload-sourcemaps \
--dist <Android Update ID> \
--rewrite \
dist/bundles/index.android.bundle dist/bundles/android-<hash>.map`
- Command for iOS:
  `node_modules/@sentry/cli/bin/sentry-cli releases \
files <release name> \
upload-sourcemaps \
--dist <iOS Update ID> \
--rewrite \
dist/bundles/main.jsbundle dist/bundles/ios-<hash>.map`

### OTA updates

To create OTA updates, run `eas update` along with the `--branch` flag to indicate which branch you want to push the update to, and the `--message` flag to indicate a message for yourself and your team that shows up on https://expo.dev. All the channels (which make up the options for the `--branch` flag) are given in `eas.json`. [See more here](https://docs.expo.dev/eas-update/getting-started/)

The clients which can receive an OTA update are governed by the `runtimeVersion` property in `app.json`. Right now, it is set so that only apps with the same `appVersion` (same as `version` property in `app.json`) can receive the update and install it. However, we can manually set `"runtimeVersion": "1.34.0"` or anything along those lines as well. This is useful if very little native code changes from update to update. If we are manually setting `runtimeVersion`, we should increment the version each time the native code is changed. [See more here](https://docs.expo.dev/eas-update/runtime-versions/)
