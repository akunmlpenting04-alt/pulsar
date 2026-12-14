set -e
# Build Pulsar. Kata sandi keystore TIDAK disimpan di file ini: berikan lewat variabel lingkungan XLKS saat menjalankan.
cd /home/claude/proj/sol
[ -n "$XLKS" ] || { echo "XLKS (kata sandi keystore) belum diberikan"; exit 1; }
AJ=/usr/lib/android-sdk/platforms/android-23/android.jar
rm -rf build && mkdir -p build/gen build/classes
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I $AJ
javac -encoding UTF-8 --release 8 -nowarn -classpath $AJ -d build/classes $(find src build/gen -name '*.java') 2>/tmp/soljavac.err || { grep -v '^Picked up' /tmp/soljavac.err; exit 1; }
dalvik-exchange --dex --min-sdk-version=24 --output=build/classes.dex build/classes 2>/tmp/soldx.err || { cat /tmp/soldx.err; exit 1; }
aapt package -f -M AndroidManifest.xml -S res -A assets -I $AJ -F build/unsigned.apk
(cd build && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f -p 4 build/unsigned.apk build/aligned.apk
apksigner sign --ks "${KS:-../xauliquid.jks}" --ks-pass env:XLKS --key-pass env:XLKS --ks-key-alias "${KSA:-xl}" --min-sdk-version 24 --out build/Pulsar.apk build/aligned.apk 2>&1 | grep -v Picked || true
aapt dump badging build/Pulsar.apk | head -1
ls -la build/Pulsar.apk
