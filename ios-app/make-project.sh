#!/bin/bash
# Makes the ADROS Xcode project in ios-app/ios (runs on GitHub's Mac; you don't need to run it).
set -euo pipefail
cd "$(dirname "$0")"
rm -rf ios
npm ci --no-audit --no-fund
test -f GoogleService-Info.plist || { echo "::error::ios-app/GoogleService-Info.plist is missing (Firebase → Project settings → iOS app com.adros.app)"; exit 1; }

# 🔑 Google sign-in on iPhone: the Firebase sign-in plugin leaves Google's SDK out when it's built with Swift Package
# Manager, so add it (GoogleSignIn 8 fits Firebase 11) and switch its Google code on (RGCFA_INCLUDE_GOOGLE).
node -e '
const fs = require("fs"), f = "node_modules/@capacitor-firebase/authentication/Package.swift";
let s = fs.readFileSync(f, "utf8");
const swap = (re, to) => { if (!re.test(s)) { console.error("Package.swift changed, cannot add Google: " + re); process.exit(1); } s = s.replace(re, to); };
swap(/(\.package\(url: "https:\/\/github\.com\/firebase\/firebase-ios-sdk\.git"[^\n]*\))/,
  "$1,\n        .package(url: \"https://github.com/google/GoogleSignIn-iOS.git\", .upToNextMajor(from: \"8.0.0\"))");
swap(/(\.product\(name: "FirebaseCore", package: "firebase-ios-sdk"\))/,
  "$1,\n                .product(name: \"GoogleSignIn\", package: \"GoogleSignIn-iOS\")");
swap(/(path: "ios\/Plugin")\)/, "$1,\n            swiftSettings: [.define(\"RGCFA_INCLUDE_GOOGLE\")])");
fs.writeFileSync(f, s);
console.log("Google sign-in added to the Firebase plugin");'
# Swift Package Manager (no CocoaPods needed)
# "cap add" makes the project but then wrongly tries CocoaPods (it decides before the
# SPM folder exists), so its last step may fail. "cap sync" right after sees SPM and finishes it.
npx cap add ios --packagemanager SPM || echo "cap add finished with a CocoaPods error; cap sync fixes it"
npx cap sync ios
test -f ios/App/CapApp-SPM/Package.swift

# The app icon (1024 x 1024 PNG, no see-through parts)
cp icon-1024.png ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png

PL=ios/App/App/Info.plist
pb() { /usr/libexec/PlistBuddy -c "$1" "$PL"; }
# Words iPhone shows when ADROS asks for the camera / photos (school photos, answer photos)
pb "Add :NSCameraUsageDescription string ADROS uses the camera so you can take photos of school work and worksheet answers."
pb "Add :NSPhotoLibraryUsageDescription string ADROS opens your photos so you can add pictures of school work and worksheet answers."
pb "Add :NSPhotoLibraryAddUsageDescription string ADROS can save pictures and printouts to your photos."
# 🔑 Google / Apple sign-in (v344): Firebase's iPhone settings file, Google's return address, Apple's permission
cp GoogleService-Info.plist ios/App/App/GoogleService-Info.plist
REV=$(/usr/libexec/PlistBuddy -c "Print :REVERSED_CLIENT_ID" GoogleService-Info.plist)
pb "Add :CFBundleURLTypes array"
pb "Add :CFBundleURLTypes:0 dict"
pb "Add :CFBundleURLTypes:0:CFBundleURLSchemes array"
pb "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string $REV"
cat > ios/App/App/App.entitlements <<'ENT'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>com.apple.developer.applesignin</key><array><string>Default</string></array>
</dict></plist>
ENT
# Put the settings file inside the app + use the entitlements (xcodeproj = the Ruby tool CocoaPods uses)
ruby -e 'require "xcodeproj"' 2>/dev/null || gem install xcodeproj --no-document --user-install
ruby -e '
require "xcodeproj"
proj = Xcodeproj::Project.open("ios/App/App.xcodeproj")
target = proj.targets.find { |t| t.name == "App" } or abort("no App target")
group = proj.main_group["App"] or abort("no App group")
ref = group.files.find { |f| f.path == "GoogleService-Info.plist" } || group.new_reference("GoogleService-Info.plist")
target.resources_build_phase.add_file_reference(ref, true)
target.build_configurations.each { |c| c.build_settings["CODE_SIGN_ENTITLEMENTS"] = "App/App.entitlements" }
proj.save
puts "GoogleService-Info.plist + App.entitlements added to the Xcode project"'
# No special encryption (only normal HTTPS) -> no export question on every upload
pb "Add :ITSAppUsesNonExemptEncryption bool false"
# Modern iPhones only
pb "Delete :UIRequiredDeviceCapabilities"
pb "Add :UIRequiredDeviceCapabilities array"
pb "Add :UIRequiredDeviceCapabilities:0 string arm64"
echo "Xcode project ready in ios-app/ios"
