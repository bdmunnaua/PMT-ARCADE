# PMT Arcade — Android app (native, Capacitor)

Version 2 is a native app (Capacitor). It shows https://pmtarcade.com inside its own window, so
every website update reaches the app at once, and adds what a browser cannot do:

- **Phone notifications with sound**, also when the app is closed: game invites (loud chime,
  pops up on screen), opponent found / results, PMT received and buy/sell updates. Each kind
  has its own Android channel (Settings → Apps → PMT Arcade → Notifications).
- **Google sign-in with the phone's account picker** (Google blocks its sign-in page inside apps).
- Back button (never leaves a running game by accident), the screen stays on during a game,
  pmtarcade.com links (room invites) open in the app, an offline page when there is no internet.

It has the same package name and signing key as version 1 (the Chrome-based app, kept in
`../android-twa`), so it installs as an update over it.

The web code for all of this is `apps/web/src/lib/native.ts`; the app config is
`apps/web/capacitor.config.json`; push sending is `apps/api/src/services/push.ts`.

## One-time Firebase setup (owner)

1. Firebase console → project **pmt-arcade** → Project settings → **Add app → Android**:
   package name `com.pmtarcade.app`, and add the SHA-1 fingerprint
   `8F:7C:26:EC:6B:90:CE:91:0C:16:18:9C:16:AD:AA:1E:12:7C:60:70`
   (also add the SHA-256 `96:EE:4E:7C:69:FF:DE:03:58:9A:14:E9:C6:69:38:21:B1:94:69:81:CB:87:53:C8:1F:41:DD:E5:73:DA:BC:AF`).
   Download **google-services.json** and put it in `android/app/`.
2. Authentication → Sign-in method → Google must be enabled (it already is for the website).
3. Project settings → **Service accounts → Generate new private key**. Then store the whole file as
   the API secret (from `pmtarcade.com/apps/api`):

       npx wrangler secret put FCM_SERVICE_ACCOUNT --env production < path\to\key.json

   Without it the app works, it just gets no phone notifications.

## Build

    cd apps\web
    npx cap sync android
    cd ..\..\android
    rem Java 21 (Android Studio's own Java 25 is too new for this Gradle)
    set JAVA_HOME=%USERPROFILE%\.jdks\jbr-21.0.11
    gradlew.bat assembleRelease

The signed APK is `app/build/outputs/apk/release/app-release.apk`; copy it to
`apps/web/public/download/pmtarcade.apk` (and update the checksum on the download page).

## Signing key — back it up

The release key is `../private/pmtarcade-release.jks`, its passwords are in
`../private/android-keystore.properties` (both outside git). Every update must be signed with this
same key; if it is lost the app cannot be updated, only re-published under a new name.
`apps/web/public/.well-known/assetlinks.json` holds the key's SHA-256 so invite links open in the app.

## New version

Raise `versionCode` and `versionName` in `app/build.gradle`, then build again.
