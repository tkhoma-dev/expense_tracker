# Expense Tracker

A small React Native expense tracker built with Expo and TypeScript. It shows a
running total for the current month, lets you add an expense with a name, amount,
and category, edit any expense in place, and remove expenses from the list.
Expenses are stored in the REST API in [`../server`](../server), so they survive
reloads and are shared across devices.

## Features

- Two tabs: **This Month** for the list, and **Analytics** for spending reports
- Analytics shows each category's percentage and money total for a chosen month
  and year, as a donut chart with a legend sorted largest first
- Total spent in the current month, with the month and expense count
- Add an expense with a name, amount, and category in a modal window that floats
  above the app, opened by tapping "Add an expense"
- Edit an existing expense's name, amount, and category by tapping its row
- Expenses are grouped by day, each day in its own bordered card with a subtotal
- Only today's group starts expanded; tap a day header to collapse or expand it
- Each row shows the time an expense happened; the date comes from its day group
- Tap the "Happened" line to change when an expense happened with the native date and time picker
- Seven categories with emoji labels
- Delete an expense with the ✕ button
- Loads expenses from the REST API and saves every change
- Pull down to refresh, with an error card and retry when the API is unreachable
- Inline validation for empty names and invalid amounts
- Light theme, accessible labels, and a scrollable keyboard-friendly layout

## Requirements

- Node.js **22.13+** (Expo SDK 58 requirement)
- The [Expo Go](https://expo.dev/go) app on a phone for the quickest start
- For native builds: Android Studio with Android SDK Platform 37 and
  Platform-Tools (or Xcode on macOS for iOS)

This project pins Node 22 with `.nvmrc`:

```bash
nvm use
```

## Getting started

The app needs the API in [`../server`](../server). Follow that README to set up
Postgres and start the server on port 3000, then configure and start the client:

```bash
npm install
cp .env.example .env     # set EXPO_PUBLIC_API_URL and EXPO_PUBLIC_API_KEY
npm start
```

`EXPO_PUBLIC_API_URL` defaults to `http://10.0.2.2:3000` on Android, which is how
an emulator reaches the host machine. For a USB device, run
`adb reverse tcp:3000 tcp:3000` and use `http://localhost:3000` (the Makefile
already sets up the reverse in `make install`). For a Wi-Fi device, use your
computer's LAN IP. Release builds must use an HTTPS URL. Expo inlines these
variables at bundle time, so restart Metro with `npx expo start -c` after
changing `.env`.

Then scan the QR code with Expo Go, or press `a` for Android / `i` for iOS in the
dev server terminal. You can also run the web version:

```bash
npm run web
```

## Build and install on a device

The `Makefile` wraps the native build. It loads Node from `.nvmrc`, finds the
Android SDK in `ANDROID_HOME` or `~/Android/Sdk`, targets the first authorized
USB device, and launches the app.

Prerequisites:

- Android Studio with Android SDK Platform 37 and Platform-Tools
- USB debugging enabled on the phone, with the authorization prompt accepted

```bash
# Development build: loads JavaScript from Metro, so run the dev server too.
npm start               # in one terminal
make install            # in another: builds, installs, and launches

# Standalone build: JS bundle embedded, runs with no Metro.
make install-release
```

`make install-release` drops the cached release JS bundle before building, so
changes to `.env` (such as `EXPO_PUBLIC_API_KEY`) are re-inlined into the APK.
Debug builds inline `.env` when Metro builds the bundle, so restart Metro with
`npx expo start -c` after changing it — a plain reload can keep serving the
cached bundle with the old values.

`make install` wires up `adb reverse tcp:8081 tcp:8081` (Metro) and
`adb reverse tcp:3000 tcp:3000` (local API) for you. If the phone is not the
only connected device, pass its serial (shown by `adb devices`):

```bash
make install SERIAL=R58M123ABC
```

Run `make help` for the available targets.

## Useful commands

```bash
npm start           # start the Expo dev server
npm run android     # alias for expo run:android (native build + install)
npm run ios         # alias for expo run:ios (macOS only)
npm run web         # start the web build
npm run lint        # ESLint via expo lint
npm run typecheck   # tsc --noEmit

make install        # debug APK + install + launch (needs npm start)
make install-release # standalone APK + install + launch
```

## Troubleshooting

### "Unable to load script" on a device

A **debug** APK does not contain the JavaScript bundle. It fetches it from Metro
on your computer at runtime, so the phone must reach Metro through
`adb reverse tcp:8081 tcp:8081`.

Pick the workflow that matches what you need:

```bash
# Development (Metro runs and reloads on save)
npm start           # in one terminal
make install        # in another

# Just want the app to run on its own, no Metro
make install-release
```

`make install` already runs `adb reverse`. If you installed without it, forward
the port manually:

```bash
adb reverse tcp:8081 tcp:8081
adb reverse tcp:3000 tcp:3000
adb reverse --list   # should print both forwards
```

Other things to check:

- `adb devices` shows the phone as `device`, not `unauthorized`.
- Nothing else is using port 8081 (`curl http://127.0.0.1:8081/status`).
- `rm -rf android && make install` regenerates the native project from scratch.

## App icon

The icon set is generated, not hand-edited:

```bash
python3 scripts/generate-icons.py
```

It draws an original blue piggy-bank icon and writes `assets/icon.png`
(1024×1024), the Android adaptive layers
(`android-icon-foreground.png`, `-background.png`, `-monochrome.png`),
`assets/splash-icon.png`, and `assets/favicon.png`. After regenerating, rebuild
the app — `expo prebuild` copies the assets into the native projects.

The foreground is sized to stay inside the Android adaptive-icon safe zone, and
the monochrome layer is a transparent silhouette for themed icons.

## Project structure

```
App.tsx                          Screen: header, total card, list, actions
src/api.ts                       REST client for list, create, update, and delete
src/components/AddExpenseForm.tsx "Add an expense" trigger and its modal form
src/components/AnalyticsView.tsx  Month picker, totals, and category percentage chart
src/components/CategoryPicker.tsx Category chips shared by the add and edit forms
src/components/DateTimeField.tsx   Native date and time picker for when it happened
src/components/ExpenseDayGroup.tsx One day's expenses in a bordered card with a subtotal
src/components/ExpenseRow.tsx     One expense row with inline edit, date edit, and delete
src/expenses.ts                   Types, categories, day grouping, formatting, and input helpers
src/theme.ts                      Colors, spacing, and corner radii
scripts/generate-icons.py         Draws the app icon set in assets/
```

## Notes

- The list is grouped by the local calendar day from `occurredAt`, falling back
  to `createdAt` for records saved before the field existed. Days are newest
  first and each day's expenses are newest first. Only today starts expanded;
  tapping a day header toggles it, and adding or moving an expense opens its day.
- Analytics is computed on the client from the loaded expenses, which are
  requested with `limit=500` (the API maximum), so very long histories beyond
  that cap are not included.
- The donut chart is drawn with `react-native-svg`. Expo Go bundles it, but a
  development or release build needs `npx expo run:android` (or `ios`) after the
  dependency is installed.
- Expenses are stored by the API, so the list survives reloads and are shared
  across devices. Every add, edit, and delete is a REST call; pull down to
  refresh.
- The API is the source of truth. There is no offline cache yet — an
  `AsyncStorage` or SQLite cache plus optimistic writes is the next step.
- The app is a single screen, so it does not need Expo Router yet. Add it with
  `npx expo install expo-router` when a second screen is required.
- The Android package is `com.tkhoma.expensetracker` and the iOS bundle ID is the
  same. Change both in `app.json` and in the `PACKAGE` variable in the `Makefile`
  before publishing.
- Release builds are signed with the debug keystore so they can be installed
  locally. Configure a real keystore before distributing the app.
- `android/` and `ios/` folders are generated on demand by Expo. Configure
  native behavior in `app.json` instead of editing those folders.
