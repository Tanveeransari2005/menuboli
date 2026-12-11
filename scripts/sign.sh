#!/bin/sh
# Align + sign the release APK (v1+v2+v3) with the MenuBoli keystore, then verify.
# Usage: MENUBOLI_KEYSTORE=/path/menuboli-release.jks MENUBOLI_KEYSTORE_PASSWORD_FILE=/path/keystore-password.txt sh scripts/sign.sh
set -e
BT=${ANDROID_HOME:-$HOME/opt/android}/build-tools/35.0.0
KS=${MENUBOLI_KEYSTORE:-../menuboli/keys/menuboli-release.jks}
PWF=${MENUBOLI_KEYSTORE_PASSWORD_FILE:-../menuboli/keys/keystore-password.txt}
IN=android/app/build/outputs/apk/release/app-release-unsigned.apk
OUT=dist-deliverables/MenuBoli-v2.0.0.apk
mkdir -p dist-deliverables
rm -f build-aligned.apk "$OUT" "$OUT.idsig"
$BT/zipalign -p -f 4 "$IN" build-aligned.apk
$BT/zipalign -c -p 4 build-aligned.apk && echo "zipalign check OK"
$BT/apksigner sign --ks "$KS" --ks-key-alias menuboli --ks-pass file:"$PWF" \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --min-sdk-version 24 \
  --out "$OUT" build-aligned.apk
rm -f build-aligned.apk "$OUT.idsig"
$BT/apksigner verify --verbose --print-certs --min-sdk-version 24 "$OUT"
sha256sum "$OUT"
