AmiT Product Experience Zone - macOS (draft build v0.4.0, simulated demo data only)
=================================================================================

Which zip?
  - Apple silicon Mac (M1, M2, M3, M4 ...):  ...-mac-arm64.zip
  - Intel Mac:                               ...-mac-x64.zip
  (Apple menu > About This Mac > "Chip" or "Processor" tells you which.)

First time on a Mac (about 2 minutes)
  1. Double-click the zip. "AmiT Product Experience Zone" appears next to it.
  2. Drag "AmiT Product Experience Zone" into the Applications folder.
  3. Open Terminal (Cmd+Space, type Terminal, Enter) and paste these two lines, then press Enter:

     xattr -cr "/Applications/AmiT Product Experience Zone.app"
     codesign --force --deep --sign - "/Applications/AmiT Product Experience Zone.app"

     (The app is not signed by Apple yet. These lines tell macOS that this copy is trusted on this Mac.
      If a message says "replacing existing signature", that is expected.)
  4. Open the app from Applications or Launchpad. From now on it opens normally.

  Alternative to step 3: run "First-time-open.command" from the unzipped folder
  (if macOS blocks it: System Settings > Privacy & Security > Open Anyway).

Using it
  - Opens fullscreen on the welcome screen; the tour starts by itself after 30 s and loops forever.
  - Staff menu: press and hold the AmiT logo for 3 s  ->  Minimise / Exit app.
  - Keys: Cmd+Shift+M minimise, Cmd+Shift+Q exit, T tour, D theme, Space pause, P speed meter, Q quality.
  - Works fully offline. Log file:
      ~/Library/Application Support/AmiT Product Experience Zone/kiosk.log

If it does not open, send the project team: the macOS version, the chip type, a photo of the message,
and the kiosk.log file (if it exists).