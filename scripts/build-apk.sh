#!/usr/bin/env bash
# Produit un APK autonome (sans serveur de développement) pour téléphone arm64.
set -euo pipefail
cd "$(dirname "$0")/.."
export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
[ -d "$ANDROID_HOME/platform-tools" ] || { echo "SDK Android introuvable : $ANDROID_HOME" >&2; exit 1; }
export NODE_ENV=production
npx expo prebuild --platform android --no-install
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a --build-cache --console=plain "$@"
cd ..
mkdir -p dist
version=$(node -p "require('./app.json').expo.version")
cp android/app/build/outputs/apk/release/app-release.apk "dist/ma-bibliotheque-$version.apk"
ls -lh "dist/ma-bibliotheque-$version.apk"
