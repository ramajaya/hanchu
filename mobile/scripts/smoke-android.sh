#!/bin/sh
# Installs the release build on the running emulator and waits for the first screen.
set -eu
adb install "$1"
adb shell am start -W -n app.vercel.hanchu/.MainActivity
for _ in $(seq 20); do
  sleep 3
  adb shell uiautomator dump /sdcard/screen.xml >/dev/null 2>&1 || continue
  if adb shell cat /sdcard/screen.xml | grep -q "Share costs fairly"; then
    adb exec-out screencap -p > android-screen.png
    echo "The first screen is showing"
    exit 0
  fi
done
adb exec-out screencap -p > android-screen.png
adb logcat -d | grep -iE "capacitor|chromium|AndroidRuntime" | tail -40
exit 1
