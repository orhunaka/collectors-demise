# Collector's Demise desktop app (Steam)

An Electron window onto the live game at https://collectorsdemise.com. Updates to the site reach desktop
players straight away, so a new build is only needed when this folder changes.

Build (from this folder):

    npm i -D electron@45.8.2 @electron/packager resedit
    node pack.js                 # Linux x64, Windows x64, macOS x64 and arm64 into out/
    node winres.js               # Windows icon and file details
    python3 mkuniversal.py "out/Collector's Demise-darwin-x64/Collector's Demise.app" \
      "out/Collector's Demise-darwin-arm64/Collector's Demise.app" "out/universal/Collector's Demise.app"
    rcodesign sign "out/universal/Collector's Demise.app"   # ad-hoc signature (cargo install apple-codesign)

On a Mac you can sign with a Developer ID instead and notarize:

    codesign --force --deep --options runtime --sign "Developer ID Application: …" "Collector's Demise.app"
    xcrun notarytool submit "Collector's Demise.zip" --keychain-profile … --wait
    xcrun stapler staple "Collector's Demise.app"
