#!/bin/sh
# Builds for the iPhone simulator, opens the app and waits for the first screen.
set -eu
cd "$(dirname "$0")/.."
xcodebuild -quiet -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination "generic/platform=iOS Simulator" -derivedDataPath ios/build/simulator CODE_SIGNING_ALLOWED=NO build
phone=$(xcrun simctl list devices available -j | node -e '
  const { devices } = JSON.parse(require("fs").readFileSync(0));
  console.log(Object.values(devices).flat().find((d) => d.name.startsWith("iPhone")).udid);')
xcrun simctl bootstatus "$phone" -b
xcrun simctl install "$phone" ios/build/simulator/Build/Products/Release-iphonesimulator/App.app
xcrun simctl launch "$phone" app.vercel.hanchu
for _ in $(seq 20); do
  sleep 3
  xcrun simctl io "$phone" screenshot ios-screen.png
  if swift scripts/read-screen.swift ios-screen.png | tee /dev/stderr | grep -q "Share costs fairly"; then
    echo "The first screen is showing"
    exit 0
  fi
done
exit 1
