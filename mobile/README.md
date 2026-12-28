# Hanchu for iPhone and Android

These apps show the same screens as the website and use the same groups. The screens ship inside the app, so it opens offline with the last balances. Changing a screen on the website doesn't change the apps until you release a new version. Changes to the API reach both at once, so keep it working for older app versions.

## Getting into the stores

Do these in order. Store rules here were checked on December 27, 2026.

### 1. Before anything else

1. Merge the pull request, so the live website accepts calls from the apps.
2. In [Vercel's settings](https://vercel.com/bite-bill/hanchu/settings/environment-variables), add `SUPPORT_EMAIL` with an address you're happy to make public, then redeploy. It appears on [/privacy](https://hanchu.vercel.app/privacy) and [/support](https://hanchu.vercel.app/support).
3. Decide whether `app.vercel.hanchu` is the app id you want. It can't change once the app is in a store. To change it, search this repository for it before step 3.

### 2. Open the developer accounts

| | Google Play | App Store |
|---|---|---|
| Sign up | [Play Console](https://play.google.com/console/signup) | [Apple Developer Program](https://developer.apple.com/programs/enroll/) |
| Cost | [$25 once](https://support.google.com/googleplay/android-developer/answer/6112435) | [$99 a year](https://developer.apple.com/support/enrollment/) |
| You need | Government ID, a card in your legal name, an Android phone | An Apple Account with two-factor authentication |
| Shown publicly | [Your legal name, country and developer email](https://support.google.com/googleplay/android-developer/answer/13628312) | Your legal name as the seller |

Google requires an [organization account](https://support.google.com/googleplay/android-developer/answer/13634885) for banking, loans, trading, investing and crypto. Hanchu does none of those and moves no money, so a personal account should fit, but Google decides.

### 3. Android

**Make your upload key (once).** Open [Google Cloud Shell](https://shell.cloud.google.com), which is free and runs in the browser, and paste:

```sh
keytool -genkeypair -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000 -dname CN=Hanchu
base64 -w0 upload.jks; echo
cloudshell download upload.jks
```

Pick a password when asked. Keep the downloaded file and the password somewhere safe, and never put them in this repository or a chat. In [the repository's secrets](https://github.com/ramajaya/hanchu/settings/secrets/actions), add:

- `ANDROID_KEYSTORE_BASE64`: the long line of text
- `ANDROID_KEYSTORE_PASSWORD`: the password

**Build it.** Open [Release the apps](https://github.com/ramajaya/hanchu/actions/workflows/mobile-release.yml), choose **Run workflow** with only the Google Play box ticked, and download the file from the finished run. Unzip it to get `app-release.aab`.

**Submit it.**

1. In Play Console, create the app and fill in the listing with the text and answers below.
2. Upload `app-release.aab` to a **closed test**, and keep Play App Signing on.
3. New personal accounts need [at least 12 testers who stay opted in for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465). Start inviting people early.
4. Then choose **Apply for production** on the dashboard. Google says its review usually takes seven days or less.

**Make group links open the app (optional).** Copy the SHA-256 certificate fingerprint of the *app signing key* from Play Console's app signing page into Vercel as `ANDROID_CERT_SHA256`, then redeploy.

### 4. iPhone, without a Mac

1. In the Apple Developer site, [register an App ID](https://developer.apple.com/account/resources/identifiers/list) for `app.vercel.hanchu` and tick **Associated Domains**.
2. In [App Store Connect](https://appstoreconnect.apple.com/apps), create the app with that id.
3. Under **Users and Access > Integrations**, create a team API key with the **Admin** role, which Apple needs for signing without a Mac. You can download it only once.
4. In [the repository's secrets](https://github.com/ramajaya/hanchu/settings/secrets/actions), add `APPLE_API_KEY` (all the text in the `.p8` file), `APPLE_API_KEY_ID`, `APPLE_API_ISSUER_ID` and `APPLE_TEAM_ID`.
5. Open [Release the apps](https://github.com/ramajaya/hanchu/actions/workflows/mobile-release.yml) and run it with only the App Store box ticked. The build appears in App Store Connect after Apple processes it. If the run stops with "not acquired by Runner", GitHub had no Mac free, so run it again later.
6. Try it on an iPhone with TestFlight, fill in the listing below, and submit it for review.

**Make group links open the app (optional).** Add `APPLE_TEAM_ID` in Vercel too, then redeploy.

**If Apple rejects it as a repackaged website ([guideline 4.2](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality)):** this is the main risk. Reply that the screens are part of the app and work offline, that it uses the share sheet, and that it's a working tool for shared bills. If they still say no, the next step is more iPhone-only features, such as payment reminders or a widget.

## What to put in the listings

**Name:** `Hanchu: Split Expenses` (the App Store needs a name no other app uses)

**Short description (Google Play):** `Share costs at home and on trips`

**Subtitle (App Store, 30 characters at most):** `Share home and trip costs`

**Description:**

> Hanchu keeps shared costs fair at home, on trips or in any group.
>
> Create a group, send its link, and everyone taps their name. There are no accounts to set up.
>
> • Add an expense and split it equally or by custom amounts
> • See who owes whom at a glance
> • Repeat monthly bills such as rent and internet
> • Settle up in as few payments as possible
> • See spending by category, by month or for the whole trip
> • Check your last balances offline
>
> Hanchu keeps the record. It doesn't move money or connect to your bank. Amounts are in US dollars.
>
> Anyone with a group's link can view and edit that group, so share it only with people in it.

**Keywords (App Store):** `roommates,bills,rent,shared,costs,iou,settle,trip,group,budget,friends,owe`

**Category:** Finance

**Privacy policy:** `https://hanchu.vercel.app/privacy` **Support:** `https://hanchu.vercel.app/support`

**Artwork, in `store/`:** `app-store/` for iPhone, `google-play/` for Android, plus the Play icon and feature graphic. The iPhone icon is already in the app.

**Privacy questions, in both stores:**

- Collected: *Name*, and *Other financial info* (shared expenses). Both are needed for the app to work, and used only for that.
- Linked to the person: yes. Used for tracking: no. Shared with other companies: no.
- Encrypted in transit: yes. People can ask for deletion: yes, by the privacy page.
- Accounts: none. Ads: none.

**Note for the reviewers:**

> No login is needed. Enter any group name and two names, then tap Create home. To see it as a second person, tap Send the link, then on another device choose "Join with a link instead". Hanchu only records shared expenses. It doesn't process payments, hold money or connect to banks.

You'll also answer questions about age rating, Google's financial features, and whether you're a trader under EU law. Those are about you and your plans, so answer them yourself.

## Deleting a group when someone asks

Run this in Neon's SQL editor, with the last part of the group's link. It can't be undone.

```sql
begin;
delete from expenses where home_id = (select id from homes where token = 'PASTE');
delete from homes where token = 'PASTE';
commit;
```

## Working on it

You need Node 24. Run `npm ci` in the main folder and in `mobile/` first.

| Command, in `mobile/` | What it does |
|---|---|
| `npm run sync` | Builds the screens and copies them into both apps. Then open `android/` in Android Studio, or `ios/App/App.xcodeproj` in Xcode 27 on a Mac |
| `npm test` | Runs the app's screens in Chrome. `tests/app.mjs` says what to start first |
| `npm run assets` | Redraws the icons and launch images |
| `npm run screenshots` | Retakes the store screenshots |

For a new release, raise `version` in `mobile/package.json`. The build number goes up by itself. When the website gets a new screen, add it to `src/screens.tsx` too.
