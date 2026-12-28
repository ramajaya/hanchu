#!/bin/sh
# Opens the app on a started iPhone simulator and waits for the first screen: smoke-ios.sh <device id>
# Needs Tesseract to read the text on the screen: brew install tesseract
set -eu
cd "$(dirname "$0")/.."
echo "Installing"
xcrun simctl install "$1" ios/build/simulator/Build/Products/Release-iphonesimulator/App.app
echo "Opening"
xcrun simctl launch "$1" app.vercel.hanchu
for _ in $(seq 20); do
  sleep 3
  xcrun simctl io "$1" screenshot ios-screen.png
  tesseract ios-screen.png - > ios/build/screen.txt
  cat ios/build/screen.txt
  if grep -q "Share costs fairly" ios/build/screen.txt; then
    echo "The first screen is showing"
    exit 0
  fi
done
exit 1
