#!/usr/bin/env bash
# Produit un APK autonome, signé avec la clé privée.
# Usage : build-apk.sh [arm64-v8a|x86_64]   (x86_64 : émulateur)
set -euo pipefail
cd "$(dirname "$0")/.."
abi="${1:-arm64-v8a}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}" NODE_ENV=production
keys="${BIBLIO_KEYS:-/workspaces/ma-bibliotheque-cles}"
tools="$ANDROID_HOME/build-tools/37.0.0"
[ -x "$tools/apksigner" ] || { echo "SDK Android introuvable : $ANDROID_HOME" >&2; exit 1; }
[ -f "$keys/ma-bibliotheque.p12" ] || { echo "Clé de signature introuvable : $keys" >&2; exit 1; }

npx expo prebuild --platform android --no-install
(cd android && ./gradlew assembleRelease "-PreactNativeArchitectures=$abi" --build-cache --console=plain)

mkdir -p dist
version=$(node -p "require('./app.json').expo.version")
suffix=$([ "$abi" = arm64-v8a ] || echo "-$abi")
apk="dist/ma-bibliotheque-$version$suffix.apk"
# Le mot de passe est lu dans un fichier : il n'apparaît ni dans les commandes ni dans les journaux.
"$tools/apksigner" sign --ks "$keys/ma-bibliotheque.p12" --ks-pass "file:$keys/mot-de-passe.txt" \
  --out "$apk" android/app/build/outputs/apk/release/app-release.apk
rm -f "$apk.idsig"
"$tools/apksigner" verify --print-certs "$apk" | head -2
ls -lh "$apk"
