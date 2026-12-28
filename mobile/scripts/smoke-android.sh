#!/bin/sh
# Installs the release build on the running emulator and waits for the first screen.
set -eu
adb install "$1"
adb shell am start -W -n app.vercel.hanchu/.MainActivity
for _ in $(seq 20); do
  sleep 3
  adb shell uiautomator dump /sdcard/screen.xml || continue
  adb shell cat /sdcard/screen.xml > screen.xml
  if grep -q "Share costs fairly" screen.xml; then
    adb exec-out screencap -p > android-screen.png
    echo "The first screen is showing"
    exit 0
  fi
done
adb exec-out screencap -p > android-screen.png
echo "What the phone says is on screen:"
grep -oE '(text|package|class)="[^"]+"' screen.xml | sort | uniq -c || true
adb shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp" || true
echo "IMG:$(base64 -w0 android-screen.png)"
exit 1
