# Expense Tracker — install helpers
#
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

.PHONY: help install-release prebuild release-bundle-clean check-api-key check-env check-node check-android

help: ## Show this help
	@printf 'Expense Tracker\n\n'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z0-9_.-]+:.*?## / { printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)
	@printf '\nExamples:\n'
	@printf '  make install-release        Build and install a standalone app\n'
	@printf '  make install-release SERIAL=abc123  Target a specific device\n'

# ---------------------------------------------------------------------------
# Install
# ---------------------------------------------------------------------------
install-release: check-api-key prebuild release-bundle-clean ## Build + install the standalone release APK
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
# A standalone build inlines EXPO_PUBLIC_API_KEY when it builds the JS bundle.
# Against a deployed HTTPS API, a missing key means every request returns 401.
check-api-key:
	@key="$${EXPO_PUBLIC_API_KEY:-$$(sed -n 's/^EXPO_PUBLIC_API_KEY=//p' .env 2>/dev/null | tail -n 1)}"; \
	url="$${EXPO_PUBLIC_API_URL:-$$(sed -n 's/^EXPO_PUBLIC_API_URL=//p' .env 2>/dev/null | tail -n 1)}"; \
	if [ -z "$$key" ] && printf '%s' "$$url" | grep -qiE '^https://'; then \
		echo "error: EXPO_PUBLIC_API_KEY is empty but EXPO_PUBLIC_API_URL is $$url."; \
		echo "The API rejects requests without a valid x-api-key (401)."; \
		echo "Set EXPO_PUBLIC_API_KEY in .env, then rerun make install-release."; \
		exit 1; \
	fi

# Expo inlines EXPO_PUBLIC_* values when it builds the JS bundle, but Gradle
# does not track .env as an input to that task. Drop the cached bundle so
# `make install-release` always picks up env changes such as the API key.
release-bundle-clean:
	@rm -rf android/app/build/generated/assets/react/release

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
