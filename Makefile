# Expense Tracker — local Android build helpers
#
# The recipes load the Node version pinned in .nvmrc (Expo SDK 58 needs Node 22.13+).
# Run `make help` to see every command.
#
# Quick start:
#   make android        # build, install, and launch on a USB-connected device
#   make devices        # confirm the device is visible to adb

SHELL := /bin/bash
.DEFAULT_GOAL := help

# ---------------------------------------------------------------------------
# Configuration — override on the command line, e.g. `make android SERIAL=abc123`
# ---------------------------------------------------------------------------
NODE_VERSION ?= $(shell cat .nvmrc 2>/dev/null || echo 22)
NVM_SH       ?= $(HOME)/.nvm/nvm.sh

# Prefer Android Studio's default SDK location, then the environment.
ANDROID_HOME ?= $(firstword $(wildcard $(HOME)/Android/Sdk /usr/local/lib/android/sdk) $(ANDROID_SDK_ROOT))
ADB          ?= $(if $(wildcard $(ANDROID_HOME)/platform-tools/adb),$(ANDROID_HOME)/platform-tools/adb,$(shell command -v adb 2>/dev/null))
EMULATOR     ?= $(ANDROID_HOME)/emulator/emulator

# Keep this in sync with expo.android.package in app.json.
PACKAGE     ?= com.tkhoma.expensetracker
DEBUG_APK   ?= android/app/build/outputs/apk/debug/app-debug.apk
RELEASE_APK ?= android/app/build/outputs/apk/release/app-release.apk

# A stale Gradle daemon keeps the PATH from whenever it started, which can make
# Metro bundle with the wrong Node version. Run builds without one.
GRADLE_FLAGS ?= --no-daemon

# First connected Android device, or empty when nothing is attached.
SERIAL ?= $(shell $(ADB) devices 2>/dev/null | awk 'NR > 1 && $$2 == "device" { print $$1; exit }')

# Load nvm so Gradle and Expo use the pinned Node version.
NODE_PREFIX = if [ -s "$(NVM_SH)" ]; then . "$(NVM_SH)" && nvm use $(NODE_VERSION) >/dev/null; fi;

# Export the SDK location and tools for Gradle and adb.
ANDROID_ENV = if [ -n "$(ANDROID_HOME)" ]; then export ANDROID_HOME="$(ANDROID_HOME)" ANDROID_SDK_ROOT="$(ANDROID_HOME)" PATH="$(ANDROID_HOME)/platform-tools:$(ANDROID_HOME)/emulator:$$PATH"; fi;

.PHONY: help start check check-node check-android check-env devices emulator \
	prebuild android run build install release install-release launch ios \
	clean clean-native

help: ## Show this help
	@printf 'Expense Tracker\n\n'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z0-9_.-]+:.*?## / { printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)
	@printf '\nExamples:\n'
	@printf '  make android                Build, install, and launch on the connected device\n'
	@printf '  make android SERIAL=abc123  Target a specific device (see make devices)\n'
	@printf '  make release                Build a standalone APK with the JS bundle embedded\n'

# ---------------------------------------------------------------------------
# Development
# ---------------------------------------------------------------------------
start: check-node ## Start the Expo dev server (Metro)
	@$(NODE_PREFIX) npx expo start

check: check-node ## Typecheck and lint the project
	@$(NODE_PREFIX) npx tsc --noEmit
	@$(NODE_PREFIX) npm run lint --silent

devices: ## List connected Android devices
	@$(ADB) devices -l

emulator: check-env ## Boot an emulator (optional: AVD=<name>)
	@AVD="$(AVD)"; \
	if [ -z "$$AVD" ]; then AVD="$$($(EMULATOR) -list-avds 2>/dev/null | head -n 1)"; fi; \
	if [ -z "$$AVD" ]; then \
		echo "No AVD found. Create one in Android Studio > Device Manager."; \
		exit 1; \
	fi; \
	echo "Booting $$AVD (this can take a minute)..."; \
	$(EMULATOR) -avd "$$AVD" -netdelay none -netspeed full >/dev/null 2>&1 & \
	echo "Started. Check readiness with: make devices"

# ---------------------------------------------------------------------------
# Android build + install
# ---------------------------------------------------------------------------
prebuild: check-env ## Generate/sync the native android/ directory
	@$(NODE_PREFIX) $(ANDROID_ENV) npx expo prebuild --platform android --no-install --no-clean

android: check-env ## Build, install, and launch the debug app with Metro
	@$(NODE_PREFIX) $(ANDROID_ENV) npx expo run:android $(if $(SERIAL),--device "$(SERIAL)")

run: android

build: check-env prebuild ## Build the debug APK (Metro required at runtime)
	@$(NODE_PREFIX) $(ANDROID_ENV) cd android && ./gradlew $(GRADLE_FLAGS) assembleDebug

install: build ## Build and install the debug APK on the connected device
	@SERIAL="$(SERIAL)"; \
	if [ -z "$$SERIAL" ]; then \
		echo "No Android device detected. Connect a device with USB debugging enabled."; \
		echo "Run 'make devices' to check, and start Metro with 'make start'."; \
		exit 1; \
	fi; \
	echo "Installing $(DEBUG_APK) on $$SERIAL"; \
	$(ADB) -s "$$SERIAL" install -r "$(DEBUG_APK)" && \
	$(ADB) -s "$$SERIAL" shell am start -n "$(PACKAGE)/.MainActivity"

release: check-env prebuild ## Build a standalone release APK (debug-signed, for local testing)
	@$(NODE_PREFIX) $(ANDROID_ENV) cd android && ./gradlew $(GRADLE_FLAGS) assembleRelease

install-release: release ## Build and install the standalone release APK
	@SERIAL="$(SERIAL)"; \
	if [ -z "$$SERIAL" ]; then \
		echo "No Android device detected. Connect a device with USB debugging enabled."; \
		echo "Run 'make devices' to check."; \
		exit 1; \
	fi; \
	echo "Installing $(RELEASE_APK) on $$SERIAL"; \
	$(ADB) -s "$$SERIAL" install -r "$(RELEASE_APK)" && \
	$(ADB) -s "$$SERIAL" shell am start -n "$(PACKAGE)/.MainActivity"

launch: ## Launch the installed app on the connected device
	@SERIAL="$(SERIAL)"; \
	if [ -z "$$SERIAL" ]; then \
		echo "No Android device detected. Run 'make devices' to check."; \
		exit 1; \
	fi; \
	$(ADB) -s "$$SERIAL" shell am start -n "$(PACKAGE)/.MainActivity"

ios: check-node ## Build and run on iOS (macOS with Xcode only)
	@if [ "$$(uname -s)" != "Darwin" ]; then \
		echo "iOS builds require macOS with Xcode."; \
		exit 1; \
	fi; \
	$(NODE_PREFIX) npx expo run:ios $(if $(IOS_DEVICE),--device "$(IOS_DEVICE)")

# ---------------------------------------------------------------------------
# Maintenance
# ---------------------------------------------------------------------------
clean: ## Run Gradle clean (keeps the generated android/ directory)
	@if [ -d android ]; then \
		$(NODE_PREFIX) $(ANDROID_ENV) cd android && ./gradlew $(GRADLE_FLAGS) clean; \
	else \
		echo "android/ has not been generated yet."; \
	fi

clean-native: ## Delete the generated android/ directory
	@rm -rf android
	@echo "Removed android/. Run 'make prebuild' or 'make android' to regenerate it."

# ---------------------------------------------------------------------------
# Checks
# ---------------------------------------------------------------------------
check-node:
	@$(NODE_PREFIX) node -e 'const [major, minor] = process.versions.node.split(".").map(Number); if (major < 22 || (major === 22 && minor < 13)) { console.error("Node 22.13+ is required by Expo SDK 58 (found " + process.versions.node + "). Run: nvm use"); process.exit(1); }'

check-android:
	@if [ -z "$(ANDROID_HOME)" ] || [ ! -d "$(ANDROID_HOME)" ]; then \
		echo "Android SDK not found. Set ANDROID_HOME or install Android Studio."; \
		exit 1; \
	fi
	@if [ ! -x "$(ADB)" ]; then \
		echo "adb not found at '$(ADB)'. Install Android platform-tools."; \
		exit 1; \
	fi

check-env: check-node check-android
