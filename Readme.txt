Browser extensions

For Chrome or Edge, open chrome://extensions or edge://extensions, enable Developer mode, choose Load unpacked, and select the chrome folder.

For Firefox, open about:debugging#/runtime/this-firefox, choose Load Temporary Add-on, and select firefox\manifest.json. The temporary add-on lasts until Firefox restarts.

Windows x64 desktop app setup

Install Git and Microsoft Edge. In PowerShell, run:

    git clone https://github.com/chinxman/OminousCauldron.git
    cd OminousCauldron

To update this folder, close the app and run Install-Windows.ps1 from the folder containing Start.cmd. It updates the current copy and opens it. For a downloaded ZIP, it replaces app files with the latest repository version while keeping reports and optional settings. For a Git checkout, it requires a clean main branch and uses a fast-forward update.

Double-click Start.cmd in the repository folder. A startup window shows progress while it sets up the required Bun version and dependencies automatically. The first launch, dependency changes, and new Edge driver downloads need internet access. If setup fails, the window displays the error; close it and retry after addressing the problem.

The window appears as Friend Patch Console in Task Manager. During a run, additional PowerShell, Bun, Edge, and Edge driver processes are expected. Stop the run and close the console normally; the dedicated Edge window stays open until you close it yourself. In Task Manager's Details view, enable Command line to identify processes by their app paths.

The checkout can be moved to another Windows x64 PC, but it is not fully self-contained: Git and Edge must be installed there, and setup may need internet access. Reports and optional settings are in the app folder; the Bun runtime, browser sign-in, and driver cache are stored separately under %LOCALAPPDATA%\FriendPatchConsole on each PC.

Click Update in the app to install available updates from Git and restart automatically. The button is available when the patch sequence is idle.

Click Open Edge to open or reuse the dedicated Edge window. Navigate to your NinjaOne `*.rmmservice.com` address, sign in, and open Devices. The app waits for that page before enabling Start. Show the Organization column and set your device filters, then click Start. An empty organization filter includes devices across organizations.

Before clicking Open Edge, select Preview only for a read-only run or adjust Delay multiplier to slow the automation. The pause before each browser action is the base delay times the multiplier. With the default base of 100 ms, 0 adds no pause, 1 adds 100 ms, and 3 adds 300 ms. To set a different base, put a whole number of milliseconds in app\action-delay-ms.txt.

To open directly to a specific NinjaOne address or use a custom hostname, put the HTTPS address in app\ninjaone-url.txt.

Leave the Devices tab alone while the three passes run. Pending patches are approved per device. Failed patches use Approve and apply now. Click Stop to end a run. You can reuse the dedicated Edge window for another run.

If the Devices page reloads or the Edge session disconnects during a run, wait for the page to finish loading and check the latest report before starting again. Approvals completed before the interruption may already have taken effect. If driver setup fails, check the internet connection and retry.

Click Dossier to open the app\reports folder. Setup creates it when needed, and Git ignores it. Each JSON report includes the organization from the device row. Reports from earlier versions are under %LOCALAPPDATA%\FriendPatchConsole\reports. Browser sign-in and downloaded drivers are kept under %LOCALAPPDATA%\FriendPatchConsole.

If an Apply now dialog names a different patch, the app retries the current pass up to twice. On the third attempt, an unmatched confirmation is canceled, the patch and dialog text are recorded for review, and the pass continues with the remaining patches.
