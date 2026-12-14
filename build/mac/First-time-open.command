#!/bin/bash
# AmiT Product Experience Zone - first-time setup on this Mac (copies the app to Applications and trusts it locally)
cd "$(dirname "$0")" || exit 1
APP="AmiT Product Experience Zone.app"
if [ ! -d "$APP" ]; then echo "Put this file next to \"$APP\" and run it again."; read -r -p "Press Enter to close"; exit 1; fi
echo "Copying to /Applications ..."
rm -rf "/Applications/$APP" && ditto "$APP" "/Applications/$APP" || { echo "Copy failed"; read -r -p "Press Enter to close"; exit 1; }
xattr -cr "/Applications/$APP"
codesign --force --deep --sign - "/Applications/$APP"
echo "Done. Starting the app ..."
open "/Applications/$APP"