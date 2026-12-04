Windows x64 setup

Install Git, Bun, and Microsoft Edge. In PowerShell, run:

    git clone https://github.com/chinxman/Pakillater.git
    cd Pakillater\app
    bun install --frozen-lockfile

Create app\ninjaone-url.txt with your NinjaOne sign-in address, such as https://your-tenant.rmmservice.com. Double-click Start.cmd in the repository folder. The first run needs internet access to download a driver matching Edge.

To update, close the app and run git pull --ff-only in the repository folder. If the update changes app\bun.lock, run bun install --frozen-lockfile in the app folder again.

Click Fuse to open Edge. Sign in to NinjaOne, open the Devices list, show the Organization column, and set your device filters. Leave the organization filter empty to include devices across organizations. Click Start in the console to begin. Select Preview only before opening Edge for a read-only run.

Leave the Devices tab alone while the three passes run. Pending patches are approved per device. Failed patches use Approve and apply now. Click Stop to end a run. You can reuse the dedicated Edge window for another run.

Click Dossier to see the JSON reports. Each patch entry includes the organization from its device row. Browser sign-in, reports and downloaded drivers are kept under %LOCALAPPDATA%\FriendPatchConsole on the PC running the tool.

If an Apply now dialog names a different patch, the app retries the current pass up to twice. On the third attempt, an unmatched confirmation is canceled, the patch and dialog text are recorded for review, and the pass continues with the remaining patches.
