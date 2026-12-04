#!/bin/bash
# Rock's Phone — owner APK (manual build, no Gradle daemon / no network).
# Builds a WebView app that loads the local shop page (index.html) from
# assets, so the owner can manage the shop on his phone: repairs, inventory
# (barcode scan + product photos), sales, customers, Flash, Rocks assistant.
# Prerequisites: JDK 17 (~/opt/jdk-17), Android SDK platform 34 +
# build-tools 34.0.0 (~/android-sdk). On a normal machine you can instead use
# the Capacitor wrapper: npx cap sync android && build in Android Studio.
set -e
cd "$(dirname "$0")"
JAVA_HOME="${JAVA_HOME:-$HOME/opt/jdk-17}"
ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
export PATH="$JAVA_HOME/bin:$PATH"
AAPT2="$ANDROID_HOME/build-tools/34.0.0/aapt2"
D8="$ANDROID_HOME/build-tools/34.0.0/d8"
ZIPALIGN="$ANDROID_HOME/build-tools/34.0.0/zipalign"
APKSIGNER="$ANDROID_HOME/build-tools/34.0.0/apksigner"
KEYTOOL="$JAVA_HOME/bin/keytool"
ANDROID_JAR="$ANDROID_HOME/platforms/android-34/android.jar"
OUT="app/build/outputs/apk/debug/app-debug.apk"
MANUAL="build/manual"
mkdir -p "$MANUAL/compiled-res" "$MANUAL/gen" "$MANUAL/classes" "$MANUAL/dex" "$(dirname "$OUT")"

# Assets: copy the current PWA shop files into the APK.
mkdir -p app/src/main/assets
cp ../index.html ../app.js ../sync.js ../styles.css ../manifest.json ../icon.svg ../icon.png ../version.json ../rocks-plush.webp app/src/main/assets/

# Debug keystore (local only, never commit a release keystore).
if [ ! -f debug.keystore ]; then
  "$KEYTOOL" -genkeypair -keystore debug.keystore -alias rocksphone -keyalg RSA -keysize 2048 \
    -validity 10000 -storepass android -keypass android \
    -dname "CN=Rock's Phone, O=Rock's Phone" -noprompt
fi

echo "== aapt2 compile =="
"$AAPT2" compile --dir app/src/main/res -o "$MANUAL/compiled-res.zip"
echo "== aapt2 link =="
"$AAPT2" link -o "$MANUAL/app-unaligned.apk" -I "$ANDROID_JAR" \
  --manifest AndroidManifest.xml --java "$MANUAL/gen" \
  --min-sdk-version 29 --target-sdk-version 34 \
  --version-code 5 --version-name 3.1.4 "$MANUAL/compiled-res.zip"
echo "== javac =="
"$JAVA_HOME/bin/javac" -encoding UTF-8 -cp "$ANDROID_JAR" -d "$MANUAL/classes" \
  "$MANUAL/gen/com/rocksphone/shop/R.java" \
  app/src/main/java/com/rocksphone/shop/MainActivity.java
echo "== d8 dex =="
(cd "$MANUAL/classes" && "$JAVA_HOME/bin/jar" cf ../app-classes.jar .)
"$D8" --release --output "$MANUAL/dex" --min-api 29 --lib "$ANDROID_JAR" "$MANUAL/app-classes.jar"
echo "== assemble APK (dex + assets, assets stored uncompressed) =="
cp "$MANUAL/app-unaligned.apk" "$MANUAL/app.apk"
python3 - "$MANUAL/app.apk" "$MANUAL/dex" app/src/main/assets << 'PYEOF'
import sys, zipfile, glob, os
apk, dexdir, assets = sys.argv[1], sys.argv[2], sys.argv[3]
with zipfile.ZipFile(apk, "a", zipfile.ZIP_DEFLATED) as z:
    for dex in sorted(glob.glob(os.path.join(dexdir, "classes*.dex"))):
        z.write(dex, os.path.basename(dex))
with zipfile.ZipFile(apk, "a", zipfile.ZIP_STORED) as z:
    for f in sorted(glob.glob(os.path.join(assets, "*"))):
        z.write(f, "assets/" + os.path.basename(f))
print("added dex + assets")
PYEOF
"$ZIPALIGN" -f 4 "$MANUAL/app.apk" "$OUT"
"$APKSIGNER" sign --ks debug.keystore --ks-pass pass:android --key-pass pass:android --out "$OUT.signed" "$OUT"
mv "$OUT.signed" "$OUT"
"$APKSIGNER" verify "$OUT"
echo "== built: $OUT =="
ls -lh "$OUT"
"$AAPT2" dump badging "$OUT" | head -20
