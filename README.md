# Expense Tracker

A small React Native "hello world" app built with Expo and TypeScript. It shows
a running total, lets you add an expense with a name, amount, and category, and
remove expenses from the list.

## Features

- Running total of every expense
- Add an expense with a name, amount, and category
- Five categories with emoji labels
- Delete an expense with the ✕ button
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

```bash
npm install
npm start
```

Then scan the QR code with Expo Go, or press `a` for Android / `i` for iOS in the
dev server terminal. You can also run the web version:

```bash
npm run web
```

## Build and install on a device

The `Makefile` wraps the native build. It loads Node from `.nvmrc`, finds the
Android SDK in `ANDROID_HOME` or `~/Android/Sdk`, and targets the first
authorized USB device.

Prerequisites:

- Android Studio with Android SDK Platform 37 and Platform-Tools
- USB debugging enabled on the phone, with the authorization prompt accepted

```bash
make devices            # confirm the phone is visible
make android            # build, install, and launch with Metro
```

`make android` is the normal development flow. To install without starting Metro,
run `make install` and keep `make start` running in another terminal.

For a standalone APK that runs without Metro (JS bundle embedded, signed with the
debug keystore for local testing):

```bash
make release
make install-release
# APK: android/app/build/outputs/apk/release/app-release.apk
```

Pick a specific phone or emulator with `SERIAL`:

```bash
make devices
make android SERIAL=R58M123ABC
```

Run `make help` for every target.

## Useful commands

```bash
npm start           # start the Expo dev server
npm run android     # alias for expo run:android (native build + install)
npm run ios         # alias for expo run:ios (macOS only)
npm run web         # start the web build
npm run lint        # ESLint via expo lint
npm run typecheck   # tsc --noEmit

make check          # typecheck + lint
make build          # debug APK (requires Metro)
make release        # standalone release APK
make clean          # Gradle clean
make clean-native   # delete generated android/
```

## Project structure

```
App.tsx                          Screen: header, total card, list, actions
src/components/AddExpenseForm.tsx Expense form with validation and categories
src/components/ExpenseRow.tsx     One expense row with a delete action
src/expenses.ts                   Types, categories, seed data, formatting
src/theme.ts                      Colors, spacing, and corner radii
```

## Notes

- This is a demo: expenses are stored in React state, so the list resets when
  the app reloads. Swapping in `AsyncStorage` or SQLite is the next step.
- The app is a single screen, so it does not need Expo Router yet. Add it with
  `npx expo install expo-router` when a second screen is required.
- The Android package is `com.tkhoma.expensetracker` and the iOS bundle ID is the
  same. Change both in `app.json` and in the `PACKAGE` variable in the `Makefile`
  before publishing.
- Release builds are signed with the debug keystore so they can be installed
  locally. Configure a real keystore before distributing the app.
- `android/` and `ios/` folders are generated on demand by Expo. Configure
  native behavior in `app.json` instead of editing those folders.
