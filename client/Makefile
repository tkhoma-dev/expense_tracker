# Expense Tracker — install helpers
#
#   make install          Debug build. Loads JavaScript from Metro, so run
#                         `npm start` in another terminal too.
#   make install-release  Standalone build. The JS bundle is embedded and the
#                         app runs without Metro.

SHELL := /bin/bash
.DEFAULT_GOAL := help

# ---------------------------------------------------------------------------
# Configuration — override on the command line, e.g. `make install SERIAL=abc`
# ---------------------------------------------------------------------------
NODE_VERSION ?= $(shell cat .nvmrc 2>/dev/null || echo 22)
NVM_SH       ?= $(HOME)/.nvm/nvm.sh

# Prefer Android Studio's default SDK location, then the environment.
ANDROID_HOME ?= $(firstword $(wildcard $(HOME)/Android/Sdk /usr/local/lib/android/sdk) $(ANDROID_SDK_ROOT))
ADB          ?= $(if $(wildcard $(ANDROID_HOME)/platform-tools/adb),$(ANDROID_HOME)/platform-tools/adb,$(shell command -v adb 2>/dev/null))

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
ANDROID_ENV = if [ -n "$(ANDROID_HOME)" ]; then export ANDROID_HOME="$(ANDROID_HOME)" ANDROID_SDK_ROOT="$(ANDROID_HOME)" PATH="$(ANDROID_HOME)/platform-tools:$$PATH"; fi;

.PHONY: help install install-release prebuild check-env check-node check-android

help: ## Show this help
	@printf 'Expense Tracker\n\n'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z0-9_.-]+:.*?## / { printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)
	@printf '\nExamples:\n'
	@printf '  make install                Build and install the debug app (needs npm start)\n'
	@printf '  make install-release        Build and install a standalone app\n'
	@printf '  make install SERIAL=abc123  Target a specific device\n'

# ---------------------------------------------------------------------------
# Install
# ---------------------------------------------------------------------------
install: prebuild ## Build + install the debug APK (Metro required)
	@SERIAL="$(SERIAL)"; \
	if [ -z "$$SERIAL" ]; then \
		echo "No Android device detected. Connect a device with USB debugging enabled."; \
		exit 1; \
	fi; \
	$(NODE_PREFIX) $(ANDROID_ENV) (cd android && ./gradlew $(GRADLE_FLAGS) assembleDebug) || exit 1; \
	echo "Installing $(DEBUG_APK) on $$SERIAL"; \
	$(ADB) -s "$$SERIAL" install -r "$(DEBUG_APK)" || exit 1; \
	$(ADB) -s "$$SERIAL" reverse tcp:8081 tcp:8081 >/dev/null 2>&1 || true; \
	$(ADB) -s "$$SERIAL" reverse tcp:3000 tcp:3000 >/dev/null 2>&1 || true; \
	$(ADB) -s "$$SERIAL" shell am start -n "$(PACKAGE)/.MainActivity"; \
	echo ""; \
	echo "Debug builds load JavaScript from Metro."; \
	echo "If the app shows 'Unable to load script', run 'npm start' in another terminal."; \
	echo "For a standalone install, use 'make install-release'."

install-release: prebuild ## Build + install the standalone release APK
	@SERIAL="$(SERIAL)"; \
	if [ -z "$$SERIAL" ]; then \
		echo "No Android device detected. Connect a device with USB debugging enabled."; \
		exit 1; \
	fi; \
	$(NODE_PREFIX) $(ANDROID_ENV) (cd android && ./gradlew $(GRADLE_FLAGS) assembleRelease) || exit 1; \
	echo "Installing $(RELEASE_APK) on $$SERIAL"; \
	$(ADB) -s "$$SERIAL" install -r "$(RELEASE_APK)" || exit 1; \
	$(ADB) -s "$$SERIAL" shell am start -n "$(PACKAGE)/.MainActivity"

# ---------------------------------------------------------------------------
# Internal prerequisites
# ---------------------------------------------------------------------------
prebuild: check-env
	@$(NODE_PREFIX) $(ANDROID_ENV) npx expo prebuild --platform android --no-install --no-clean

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
