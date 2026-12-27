#!/bin/sh
# Makes ios/build/Hanchu.xcarchive. Apple signs it later, when the archive is exported, so this
# step needs no Apple account. Run on a Mac after `npm run sync`.
set -eu
cd "$(dirname "$0")"
xcodebuild archive -quiet \
  -project App/App.xcodeproj -scheme App -configuration Release \
  -destination "generic/platform=iOS" -archivePath build/Hanchu.xcarchive \
  CODE_SIGNING_ALLOWED=NO \
  MARKETING_VERSION="$(node -p "require('../package.json').version")" \
  CURRENT_PROJECT_VERSION="${BUILD_NUMBER:-1}"
# The export keeps the permissions it finds in the app, so attach them with a placeholder signature.
codesign --force --sign - --entitlements App/App/App.entitlements build/Hanchu.xcarchive/Products/Applications/App.app
codesign --display --entitlements - build/Hanchu.xcarchive/Products/Applications/App.app | grep -q "applinks:hanchu.vercel.app"
