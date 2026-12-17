# OminousCauldron extension

In Edge, open `edge://extensions`, enable Developer mode, choose **Load unpacked**, and select this `extension` folder. Chrome users can use `chrome://extensions` in the same way. After pulling changes, reload the extension on that page.

Open a NinjaOne Devices page on `*.rmmservice.com` or `app.ninjarmm.com`, set the desired device and organization filters, and show the Organization column. Click the extension icon. Start runs the OS, software, and unfiltered passes, approving pending patches and requesting Apply now for failed patches. Keep the Devices tab open; the popup can be closed and reopened. Stop requests cancellation. Report downloads the latest report as JSON.

The extension reads and interacts with NinjaOne only on `*.rmmservice.com` and `app.ninjarmm.com`; other custom NinjaOne domains are not currently supported. Reports are stored in the browser until replaced by the next run. If a tab is closed during a run, an attempted action may already have taken effect; check the report and NinjaOne before retrying.

The workflow has been tested against a simulated Devices page in Edge. It has not yet been validated on a live NinjaOne account. Keep the desktop app available until it has been verified in your environment.

For development, run `python extension/build_runner.py`, then `bun build extension/runner.generated.ts --target=browser --format=iife --outfile=extension/runner.js`. The browser workflow is generated from the desktop app's shared logic and the adapter files in this folder. Install Playwright separately and run `node extension/test.cjs` to test in an isolated Edge profile.

The popup eye's source is in `eye/`. Run `npm ci --prefix extension` and `npm run --prefix extension build:eye` after editing it. The checked-in bundle lets the unpacked extension run without a build or external requests.
