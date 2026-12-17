# OminousCauldron for Firefox

1. Open `about:debugging#/runtime/this-firefox` in Firefox 142 or later.
2. Choose **Load Temporary Add-on** and select `firefox/manifest.json`.
3. Open your NinjaOne Devices page and use the OminousCauldron toolbar button. The same workflow and controls are documented in the [Chrome and Edge guide](../chrome/README.md).

Firefox removes the temporary add-on when it restarts. To apply an update while Firefox is open, replace the files and click **Reload** on the add-on's card.

The browser files in this folder are generated from `chrome/`. Edit the shared files there, then run `python chrome/build_firefox.py` from the repository root.
