#!/usr/bin/env bash
# Installe un APK sur l'appareil ou l'émulateur connecté, le lance deux fois et échoue s'il plante.
set -euo pipefail
apk="${1:?Usage : smoke-android.sh <fichier.apk>}"
package=fr.mabibliotheque.app
adb="${ADB:-${ANDROID_HOME:-$HOME/android-sdk}/platform-tools/adb}"
"$adb" install -r "$apk"
for run in 1 2; do
  "$adb" shell am force-stop "$package"
  "$adb" logcat -c
  "$adb" shell am start -W -n "$package/.MainActivity" > /dev/null
  sleep 8
  errors=$("$adb" logcat -d | grep -E "E ReactNativeJS|FATAL EXCEPTION" | cut -c1-300 | head -5 || true)
  if [ -n "$errors" ] || ! "$adb" shell pidof "$package" > /dev/null; then
    printf 'ÉCHEC au lancement %s\n%s\n' "$run" "$errors" >&2
    exit 1
  fi
done
echo "Lancement et relance réussis."
