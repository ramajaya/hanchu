#!/bin/sh
# Opens the app on a started iPhone simulator and waits for the first screen: smoke-ios.sh <device id>
set -eu
cd "$(dirname "$0")/.."
swiftc -O scripts/read-screen.swift -o ios/build/read-screen
echo "Installing"
xcrun simctl install "$1" ios/build/simulator/Build/Products/Release-iphonesimulator/App.app
echo "Opening"
xcrun simctl launch "$1" app.vercel.hanchu
for _ in $(seq 20); do
  sleep 3
  xcrun simctl io "$1" screenshot ios-screen.png
  ios/build/read-screen ios-screen.png > ios/build/screen.txt
  cat ios/build/screen.txt
  if grep -q "Share costs fairly" ios/build/screen.txt; then
    echo "The first screen is showing"
    exit 0
  fi
done
exit 1
