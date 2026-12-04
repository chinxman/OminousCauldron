Windows x64 setup

Install Git and Microsoft Edge. In PowerShell, run:

    git clone https://github.com/chinxman/OminousCauldron.git
    cd OminousCauldron

Double-click Start.cmd in the repository folder. It sets up the required Bun version and dependencies automatically. The first launch, dependency changes, and new Edge driver downloads need internet access.

Click Update in the app to install available updates from Git and restart automatically. The button is available when the patch sequence is idle.

Click Open Edge to open or reuse the dedicated Edge window. Navigate to your NinjaOne `*.rmmservice.com` address, sign in, and open Devices. The app waits for that page before enabling Start. Show the Organization column and set your device filters, then click Start. An empty organization filter includes devices across organizations.

Before clicking Open Edge, select Preview only for a read-only run or adjust Delay (ms) to slow the automation. A delay of 0 adds no pause. To open directly to a specific NinjaOne address or use a custom hostname, put the HTTPS address in app\ninjaone-url.txt.

Leave the Devices tab alone while the three passes run. Pending patches are approved per device. Failed patches use Approve and apply now. Click Stop to end a run. You can reuse the dedicated Edge window for another run.

Click Dossier to see the JSON reports. Each patch entry includes the organization from its device row. Browser sign-in, reports and downloaded drivers are kept under %LOCALAPPDATA%\FriendPatchConsole on the PC running the tool.

If an Apply now dialog names a different patch, the app retries the current pass up to twice. On the third attempt, an unmatched confirmation is canceled, the patch and dialog text are recorded for review, and the pass continues with the remaining patches.
