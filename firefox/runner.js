(() => {
  // chrome/runner.generated.ts
  if (!globalThis.__friendPatchRunner) {
    let isDevicesPage2 = function() {
      const host = location.hostname.toLowerCase();
      return location.protocol === "https:" && (host === "app.ninjarmm.com" || host.endsWith(".rmmservice.com")) && location.hash === "#/deviceSearch";
    }, patchTypeFinished2 = function(current, expected, kind) {
      if (!current)
        throw new DeviceRowMissing("Device left the current results.");
      if (current.id !== expected.id || current.name !== expected.name || current.company !== expected.company) {
        throw Error(`Device scope changed for ${expected.id}: expected ${expected.company} / ${expected.name}, found ${current.company} / ${current.name}; stopped.`);
      }
      return !current.pending[kind];
    }, menuMissedBeforeKeypress2 = function(error) {
      return /Missing control:/i.test(String(error));
    }, manualKinds2 = function(filters) {
      return ["OS", "Software"].filter((kind) => filters[kind].replace(/\s/g, "") === `${kind}Patches:Manual`);
    }, inspectPage2 = function() {
      const text = document.body.innerText;
      const range = text.match(/([\d,]+)\s*[-–]\s*([\d,]+)\s+of\s+([\d,]+)/i);
      const rows = [...document.querySelectorAll("tr[data-table-row-id]")].map((r) => ({
        id: r.id,
        name: r.querySelector('[data-test-column-id="name"]')?.textContent?.trim() ?? "",
        company: r.querySelector('[data-test-column-id="clientName"]')?.textContent?.trim() ?? "",
        pending: { OS: !!r.querySelector('button[aria-label="OS patches"]'), Software: !!r.querySelector('button[aria-label="Software patches"]') }
      }));
      return {
        url: location.href,
        filters: document.querySelector('[aria-label="Filters"]')?.textContent ?? "",
        patchFilters: {
          OS: document.getElementById("OS Patches-dropdown-button")?.textContent ?? "",
          Software: document.getElementById("Software Patches-dropdown-button")?.textContent ?? ""
        },
        total: text.match(/([\d,]+) Results?\b/)?.[1] ?? range?.[3],
        rangeStart: range ? Number(range[1].replaceAll(",", "")) : undefined,
        rangeEnd: range ? Number(range[2].replaceAll(",", "")) : undefined,
        rows
      };
    }, pageLoaded2 = function(page) {
      return page.rows.length > 0 || page.total === "0";
    }, validatePage2 = function(page) {
      if (!page.url.includes("#/deviceSearch"))
        throw Error("Open the Devices search page in Edge first.");
      if (!page.kinds.length)
        throw Error("Select OS Patches: Manual and/or Software Patches: Manual first.");
      if (!pageLoaded2(page)) {
        throw Error("Not all rows on the current page are loaded.");
      }
      if (page.rows.some((r) => !r.company))
        throw Error("Show the Organization column in the Devices table so every patch can be reported.");
      if (page.rows.some((r) => !/^device-search-table-\d+$/.test(r.id)))
        throw Error("Unexpected device row identifiers.");
    }, patchKinds2 = function(filters, unfiltered) {
      return unfiltered ? ["OS", "Software"] : manualKinds2(filters);
    }, inspectPopover2 = function(kind, phase = "Pending") {
      const listId = `${phase.toLowerCase()}-${kind.toLowerCase()}-patches-portal`;
      const dialog = [...document.querySelectorAll('[data-radix-popper-content-wrapper] [role="dialog"]')].find((e) => e.getClientRects().length > 0 && e.querySelector(`ul[id$="-${kind.toLowerCase()}-patches-portal"]`));
      if (!dialog)
        return null;
      const pending = dialog.querySelector(`#${listId}`);
      return {
        selector: `#${CSS.escape(dialog.id)} #${listId}`,
        titles: [...pending?.querySelectorAll("li p") ?? []].map((e) => e.textContent?.trim() ?? ""),
        count: pending ? Number(dialog.innerText.match(new RegExp(`${phase} (?:OS|software) patches \\((\\d+)\\)`))?.[1] ?? -1) : 0
      };
    }, matchesPatchDialog2 = function(title, dialog, kind) {
      const normalize = (text) => text.normalize("NFC").replace(/\s+/g, " ").trim();
      const expected = normalize(title);
      const text = normalize(dialog);
      const name = expected.replace(/\s+\d+(?:\.\d+)+$/, "");
      if (name && text.includes(name))
        return true;
      if (kind !== "OS" || !/\(\d+(?:\.\d+)+\)$/.test(expected))
        return false;
      const confirmed = text.match(/You are about to approve and apply patch (.+?) for policies\./)?.[1];
      return confirmed?.replace(/ \(KB\d+\)(?= \(\d+(?:\.\d+)+\)$)/, "") === expected;
    };
    isDevicesPage = isDevicesPage2, patchTypeFinished = patchTypeFinished2, menuMissedBeforeKeypress = menuMissedBeforeKeypress2, manualKinds = manualKinds2, inspectPage = inspectPage2, pageLoaded = pageLoaded2, validatePage = validatePage2, patchKinds = patchKinds2, inspectPopover = inspectPopover2, matchesPatchDialog = matchesPatchDialog2;
    globalThis.__friendPatchRunner = true;
    const extensionApi = globalThis.browser ?? chrome;

    class PatchDialogMismatch extends Error {
    }

    class DeviceRowMissing extends Error {
    }
    let stopping = false;
    let running = false;
    let outcome = "Ready";
    let pacingTimeMs = 0;
    let actionDelayMs = 0;
    let passAttempt = 1;
    const applyRequests = new Set;
    const report = [];
    let companies = [];
    const lines = [];
    const values = { apply: false, unfiltered: false, patches: "os", here: false, company: undefined, devices: undefined };
    async function persistReport() {
      await extensionApi.storage.local.set({ friendPatchReport: { createdAt: new Date().toISOString(), apply: values.apply, companies, report, log: lines } });
    }
    const console = { log: (...args) => {
      lines.push(args.map((value) => typeof value === "string" ? value : JSON.stringify(value)).join(" "));
      if (lines.length > 500)
        lines.shift();
    } };
    async function paceAction() {
      if (stopping)
        throw Error("Stopped by user.");
      const begin = performance.now();
      const end = begin + actionDelayMs;
      while (performance.now() < end) {
        await new Promise((resolve) => setTimeout(resolve, Math.min(100, end - performance.now())));
        if (stopping)
          throw Error("Stopped by user.");
      }
      pacingTimeMs += performance.now() - begin;
    }
    async function read(fn, ...args) {
      if (stopping)
        throw Error("Stopped by user.");
      if (!isDevicesPage2())
        throw Error("Devices page changed; stopped.");
      return fn(...args);
    }
    async function press(key, target) {
      if (stopping)
        throw Error("Stopped by user.");
      if (target) {
        if (!target.isConnected)
          throw Error("Missing control: detached menu");
        target.focus();
        if (document.activeElement !== target)
          throw Error("Missing control: menu focus");
      }
      const receiver = document.activeElement || document.body;
      receiver.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      receiver.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true, cancelable: true }));
    }
    async function browserClick(target) {
      if (stopping || !target.isConnected)
        throw Error("Missing control: detached target");
      const init = { bubbles: true, cancelable: true, button: 0, pointerId: 1, pointerType: "mouse", isPrimary: true };
      target.dispatchEvent(new PointerEvent("pointerdown", init));
      target.dispatchEvent(new MouseEvent("mousedown", init));
      target.dispatchEvent(new PointerEvent("pointerup", init));
      target.dispatchEvent(new MouseEvent("mouseup", init));
      target.click();
    }
    async function waitFor(fn, description) {
      const deadline = performance.now() - pacingTimeMs + 20000;
      while (performance.now() - pacingTimeMs < deadline) {
        if (stopping)
          throw Error("Stopped by user.");
        const result = await fn();
        if (result)
          return result;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      throw Error(`Timed out waiting for ${description}`);
    }
    async function uid(selector) {
      if (stopping)
        throw Error("Stopped by user.");
      const element = document.querySelector(selector);
      if (!element || !element.isConnected)
        throw Error(`Missing control: ${selector}`);
      return element;
    }
    async function settled(selector, allowMissing = false) {
      await read((selector) => {
        const e = document.querySelector(selector);
        if (e && !e.closest("[data-radix-popper-content-wrapper]"))
          e.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
        return true;
      }, selector);
      const result = await waitFor(() => read(async (selector) => {
        const e = document.querySelector(selector);
        if (!e)
          return "missing";
        if (e.getAttribute("aria-disabled") === "true" || e.matches(":disabled") || e.getAnimations({ subtree: true }).some((a) => a.playState === "running"))
          return "";
        const r = e.getBoundingClientRect();
        await new Promise((resolve) => {
          const timeout = setTimeout(resolve, 250);
          requestAnimationFrame(() => {
            clearTimeout(timeout);
            resolve();
          });
        });
        const next = e.getBoundingClientRect();
        if (r.x !== next.x || r.y !== next.y || r.width !== next.width || r.height !== next.height)
          return "";
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (!hit || !e.contains(hit))
          return "";
        return r.width && r.height ? "ready" : "";
      }, selector).then((result) => result === "missing" && !allowMissing ? "" : result), `control to become ready: ${selector}`);
      return result !== "missing";
    }
    async function click(selector, allowMissing = false) {
      await paceAction();
      if (!await settled(selector, allowMissing))
        return false;
      await read(() => {
        if (location.hash !== "#/deviceSearch")
          throw Error("Devices list changed; stopped before clicking.");
        return true;
      });
      const keyboard = await read((selector) => !!document.querySelector(selector)?.closest("[data-radix-popper-content-wrapper]"), selector);
      const target = await uid(selector);
      if (keyboard)
        await press("Enter", target);
      else {
        if (stopping)
          throw Error("Stopped by user.");
        await browserClick(target);
      }
      return true;
    }
    async function activate(selector, allowMissing = false) {
      return read((selector, allowMissing) => {
        const item = [...document.querySelectorAll(selector)].find((e) => e.getClientRects().length && e.getAttribute("aria-disabled") !== "true" && !e.matches(":disabled"));
        if (!item) {
          if (allowMissing)
            return false;
          throw Error(`Missing control: ${selector}`);
        }
        item.click();
        return true;
      }, selector, allowMissing);
    }
    async function dismiss() {
      if (!await read(() => [...document.querySelectorAll("[data-radix-popper-content-wrapper]")].some((e) => e.getClientRects().length > 0)))
        return;
      for (let i = 0;i < 3; i++) {
        await paceAction();
        await press("Escape");
      }
      await waitFor(() => read(() => ![...document.querySelectorAll("[data-radix-popper-content-wrapper]")].some((e) => e.getClientRects().length > 0)), "menus to close");
    }
    async function readPage() {
      const page = await read(inspectPage2);
      if (values.unfiltered && Object.values(page.patchFilters).some(Boolean))
        throw Error("Patch filters reappeared during the unfiltered check.");
      return { ...page, kinds: patchKinds2(page.patchFilters, values.unfiltered) };
    }
    async function popover(kind, phase = "Pending") {
      return read(inspectPopover2, kind, phase);
    }
    async function openPatches(row, kind, phase = "Pending") {
      await dismiss();
      await paceAction();
      await waitFor(() => read((id) => {
        const row = document.getElementById(id);
        if (!row)
          return true;
        row.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
        const health = row?.querySelector('[data-test-column-id="activities"]');
        return health && (health.innerText.trim() === "-" || !!health.querySelector(".status-icons"));
      }, row.id), `health details for ${row.name}`);
      const page = await readPage();
      validatePage2(page);
      if (!page.kinds.includes(kind))
        throw Error(`${kind} Patches: Manual filter changed; stopped.`);
      const current = page.rows.find((r) => r.id === row.id);
      if (patchTypeFinished2(current, row, kind))
        return null;
      try {
        if (!await click(`#${row.id} button[aria-label="${kind} patches"]`, true)) {
          const latest = await readPage();
          validatePage2(latest);
          const found = latest.rows.find((r) => r.id === row.id);
          if (patchTypeFinished2(found, row, kind))
            return null;
          throw Error(`Device row changed: ${row.name}`);
        }
      } catch (error) {
        const latest = await readPage();
        validatePage2(latest);
        const found = latest.rows.find((r) => r.id === row.id);
        if (patchTypeFinished2(found, row, kind))
          return null;
        throw error;
      }
      const result = await waitFor(async () => {
        const p = await popover(kind, phase);
        if (p && p.count >= 0 && p.count === p.titles.length)
          return { patches: p };
        const latest = await readPage();
        validatePage2(latest);
        if (patchTypeFinished2(latest.rows.find((r) => r.id === row.id), row, kind))
          return { patches: null };
        return null;
      }, `pending ${kind} patch list`);
      return result.patches;
    }
    async function prepareApproval(selector) {
      const action = '[role="menuitem"][data-test-action-name="Approve for this device"]';
      return waitFor(async () => {
        const state = await read((action) => {
          const item = document.querySelector(action);
          const parent = [...document.querySelectorAll('[role="menuitem"][aria-haspopup="menu"]')].find((e) => e.getClientRects().length && e.innerText.trim() === "Approve");
          return {
            ready: !!item && item.getAttribute("aria-disabled") !== "true" && item.getClientRects().length > 0,
            parent: parent ? "#" + CSS.escape(parent.id) : null
          };
        }, action);
        if (state.ready)
          return action;
        try {
          if (state.parent) {
            await paceAction();
            await press("ArrowRight", await uid(state.parent));
          } else {
            await click(`${selector} li:first-child button[aria-label="Actions"]`);
          }
        } catch (error) {
          if (!menuMissedBeforeKeypress2(error) && !/cannot receive keyboard focus|not attached|detached|stale\/invalid|Selector .*not found|Missing control/i.test(String(error)))
            throw error;
        }
        return null;
      }, "Approve for this device menu");
    }
    async function control(selector, text, optional = false) {
      const find = () => read((selector, text) => {
        let e = [...document.querySelectorAll(selector)].find((e) => e.getClientRects().length && (e.textContent?.trim() === text || e.getAttribute("aria-label") === text));
        if (!e)
          return null;
        const parts = [];
        while (e) {
          if (e.id) {
            parts.unshift("#" + CSS.escape(e.id));
            break;
          }
          const siblings = e.parentElement ? [...e.parentElement.children].filter((s) => s.tagName === e.tagName) : [e];
          parts.unshift(`${e.tagName.toLowerCase()}:nth-of-type(${siblings.indexOf(e) + 1})`);
          e = e.parentElement;
        }
        return parts.join(" > ");
      }, selector, text);
      return optional ? find() : waitFor(find, text);
    }
    async function fill(selector, value) {
      await paceAction();
      const input = await uid(selector);
      if (!input.getClientRects().length || input.disabled)
        throw Error("Input is not ready.");
      input.focus();
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
    async function applyFailed(row, kind) {
      const requested = new Set;
      while (true) {
        const patches = await openPatches(row, kind, "Failed");
        if (!patches || !patches.count)
          return;
        const index = patches.titles.findIndex((title) => !requested.has(title) && !applyRequests.has(JSON.stringify([row.company, row.id, kind, title])));
        if (index < 0)
          return;
        const title = patches.titles[index];
        const menuAction = '[role="menuitem"][data-test-action-name="Apply now"]';
        const menu = await waitFor(async () => {
          const ready = !actionDelayMs || await read((selector) => [...document.querySelectorAll(selector)].some((e) => e.getClientRects().length && e.getAttribute("aria-disabled") !== "true" && !e.matches(":disabled")), menuAction);
          if (ready) {
            await paceAction();
            if (await activate(menuAction, true))
              return "ready";
          }
          try {
            const latest = await openPatches(row, kind, "Failed");
            const position = latest?.titles.indexOf(title) ?? -1;
            if (!latest || position < 0)
              return "gone";
            await click(`${latest.selector} li:nth-child(${position + 1}) button[aria-label="Actions"]`);
          } catch (error) {
            if (!/Missing control:|stale element reference/i.test(String(error)))
              throw error;
          }
          return null;
        }, "failed patch Apply now menu");
        if (menu === "gone") {
          requested.add(title);
          continue;
        }
        const readDialog = () => read(() => document.querySelector("#dialog")?.innerText ?? "");
        const confirm = await waitFor(async () => {
          const dialog = await readDialog();
          if (!dialog.includes("Approve and apply patch?"))
            return null;
          if (!matchesPatchDialog2(title, dialog, kind)) {
            const cancel = await control("#dialog button", "Cancel");
            await click(cancel);
            await waitFor(() => read(() => !document.querySelector("#dialog")?.innerText.includes("Approve and apply patch?")), "mismatched dialog to close");
            const deferred = passAttempt === 3;
            report.push({
              organization: row.company,
              device: row.name,
              kind,
              patch: title,
              dialog,
              status: deferred ? "skipped: dialog mismatch" : "retry: dialog mismatch"
            });
            if (!deferred)
              throw new PatchDialogMismatch("Apply now dialog refers to a different patch.");
            console.log(`Skipped for review: ${row.name} | ${kind} | ${title}`);
            return "skipped";
          }
          if (values.apply && actionDelayMs) {
            await paceAction();
            if (await readDialog() !== dialog)
              return null;
          }
          return control("#dialog button", "Approve and apply now");
        }, "Approve and apply now confirmation");
        if (confirm === "skipped") {
          requested.add(title);
          continue;
        }
        if (!values.apply) {
          await click(await control("#dialog button", "Cancel"));
          report.push({ organization: row.company, device: row.name, kind, patch: title, status: "preview failed", confirmationVerified: true });
          console.log(`Verified Apply now: ${row.company} | ${row.name} | ${kind} | ${title}`);
          requested.add(title);
          continue;
        }
        const attempt = { organization: row.company, device: row.name, kind, patch: title, status: "apply now attempted; unverified", time: new Date().toISOString() };
        report.push(attempt);
        await persistReport();
        await activate(confirm);
        applyRequests.add(JSON.stringify([row.company, row.id, kind, title]));
        await waitFor(() => read(() => !document.querySelector("#dialog")?.innerText.includes("Approve and apply patch?")), "Apply now confirmation to close");
        attempt.status = "approve and apply now requested";
        requested.add(title);
        console.log(`Apply now requested: ${row.company} | ${row.name} (${kind}) | ${title}`);
      }
    }
    async function configureFilters() {
      const sameCompany = values.company && await read((company) => {
        const rows = [...document.querySelectorAll('tr[data-table-row-id] [data-test-column-id="clientName"]')];
        return rows.length > 0 && rows.every((e) => e.textContent?.trim() === company);
      }, values.company);
      if (values.company && !sameCompany) {
        const reset = await control('[aria-label="Filters"] button', "Reset filters", true);
        if (reset) {
          await click(reset);
          await waitFor(() => read(() => document.getElementById("Organization-dropdown-button")?.textContent?.trim() === "Organization"), "company filter to reset");
        }
        await click("#Organization-dropdown-button");
        const search = '[aria-label="Filters"] [role="combobox"] input';
        await fill(search, values.company);
        await waitFor(() => read((company) => {
          const options = [...document.querySelectorAll('[role="option"]')];
          return options.length === 1 && options[0].textContent?.trim() === company;
        }, values.company), "exact company search result");
        const company = await control('[role="option"]', values.company);
        await click(company);
        await waitFor(() => read(() => document.getElementById("Organization-dropdown-button")?.textContent?.includes("Organization:")), "company selection");
        if (await read(() => !!document.querySelector('[aria-label="Filters"] [role="combobox"] input')))
          await click("#Organization-dropdown-button");
      }
      for (const kind of ["OS", "Software"]) {
        const id = `${kind} Patches-dropdown-button`;
        if (values.unfiltered || values.patches !== "both" && values.patches !== kind.toLowerCase()) {
          const remove = `[id="${id}-remove-button"]`;
          if (await read((selector) => !!document.querySelector(selector), remove))
            await click(remove);
          continue;
        }
        if (await read((id) => document.getElementById(id)?.textContent?.replace(/\s/g, "") === id.replace("-dropdown-button", "").replace(/\s/g, "") + ":Manual", id))
          continue;
        const remove = `[id="${id}-remove-button"]`;
        if (await read((selector) => !!document.querySelector(selector), remove))
          await click(remove);
        const existing = await read((id) => !!document.getElementById(id), id);
        if (!existing) {
          await click("#fs-more-device-filters button");
          await fill('input[placeholder="Type to filter options..."]', `${kind} Patches`);
          await click(await control('[role="option"]', `${kind} Patches`));
        }
        if (existing)
          await click(`[id="${id}"]`);
        await waitFor(() => read((kind) => document.querySelector("#dialog h1")?.textContent?.trim() === `Filter by: ${kind} Patches`, kind), "patch filter dialog");
        await click('#dialog div[role="combobox"]');
        await click(await control('[role="option"]', "Manual"));
        await click(await control("#dialog button", "Apply"));
        await waitFor(() => read((id) => document.getElementById(id)?.textContent?.replace(/\s/g, "") === id.replace("-dropdown-button", "").replace(/\s/g, "") + ":Manual", id), `${kind} Manual filter`);
      }
      return waitFor(async () => {
        const page = await readPage();
        if (!pageLoaded2(page))
          return null;
        if (values.company && page.rows.some((r) => r.company !== values.company))
          return null;
        return page;
      }, "filtered devices to load");
    }
    async function runPass() {
      const cancel = await control("#dialog button", "Cancel", true);
      if (cancel) {
        await paceAction();
        await activate(cancel);
      }
      await dismiss();
      let page = await configureFilters();
      validatePage2(page);
      while (!values.here && (page.rangeStart ?? 1) > 1) {
        const previousStart = page.rangeStart;
        await click(await control("button", "Previous page"));
        page = await waitFor(async () => {
          const loaded = await readPage();
          return pageLoaded2(loaded) && (loaded.rangeStart ?? 1) < previousStart ? loaded : null;
        }, "first device page");
      }
      const names = values.devices?.split(",").map((name) => name.trim()).filter(Boolean);
      const processed = new Set;
      while (true) {
        const devices = names ? page.rows.filter((row) => names.includes(row.name)) : page.rows;
        const pageCompanies = [...new Set(devices.map((row) => row.company))];
        companies = [...new Set([...companies, ...pageCompanies])];
        console.log(`${values.apply ? "APPROVE" : "PREVIEW"}: ${devices.length} devices in scope (${pageCompanies.join(", ")}).`);
        for (const row of devices) {
          if (processed.has(row.id))
            continue;
          try {
            for (const kind of page.kinds) {
              let patches = await openPatches(row, kind);
              if (!patches)
                continue;
              console.log(`Checking ${row.name} (${kind})...`);
              if (!values.apply) {
                if (patches.count > 0)
                  await prepareApproval(patches.selector);
                console.log(`${row.name}: ${patches.count} pending patch(es)`, patches.titles);
                report.push({ organization: row.company, device: row.name, kind, status: "preview", patches: patches.titles });
                await applyFailed(row, kind);
                continue;
              }
              const pendingKey = JSON.stringify(["pending approval deferred", row.company, row.id, kind, row.name]);
              while (!applyRequests.has(pendingKey) && patches && patches.count > 0) {
                const before = patches;
                const title = before.titles[0];
                const attempt = { organization: row.company, device: row.name, kind, patch: title, status: "not submitted", time: new Date().toISOString() };
                report.push(attempt);
                await waitFor(async () => {
                  const action = await prepareApproval(before.selector);
                  await paceAction();
                  const currentPage = await readPage();
                  validatePage2(currentPage);
                  if (!currentPage.kinds.includes(kind))
                    throw Error(`${kind} Patches: Manual filter changed; stopped.`);
                  patchTypeFinished2(currentPage.rows.find((r) => r.id === row.id), row, kind);
                  try {
                    attempt.status = "attempted; unverified";
                    await persistReport();
                    await activate(action);
                    return true;
                  } catch (error) {
                    if (!menuMissedBeforeKeypress2(error))
                      throw error;
                    attempt.status = "not submitted; menu changed";
                    return false;
                  }
                }, `approval control for ${row.name}: ${title}`);
                const targetCount = before.titles.filter((t) => t === title).length;
                const timeoutLabel = `approval verification for ${row.name}: ${title}`;
                try {
                  const verified = await waitFor(async () => {
                    const menuOpen = await read(() => [...document.querySelectorAll('[role="menuitem"]')].some((e) => e.getClientRects().length && e.innerText.trim() === "Approve for this device"));
                    if (menuOpen)
                      return null;
                    const p = await openPatches(row, kind);
                    if (!p || p.titles.filter((t) => t === title).length < targetCount)
                      return { patches: p };
                    return null;
                  }, timeoutLabel);
                  patches = verified.patches;
                } catch (error) {
                  if (stopping || !(error instanceof Error) || error.message !== `Timed out waiting for ${timeoutLabel}`)
                    throw error;
                  applyRequests.add(pendingKey);
                  console.log(`Skipped for review: ${row.name} | ${kind} | approval unverified for ${title}; remaining pending approvals for this device and type deferred`);
                  attempt.status = "attempted; unverified; remaining pending approvals for device and type deferred";
                  break;
                }
                attempt.status = "approved";
                console.log(`Approved: ${row.company} | ${row.name} | ${kind} | ${title}`);
              }
              await applyFailed(row, kind);
            }
          } catch (error) {
            if (!(error instanceof DeviceRowMissing))
              throw error;
            report.push({ organization: row.company, device: row.name, status: "device left results; remaining checks deferred" });
            console.log(`Device left results: ${row.company} | ${row.name}; remaining checks deferred.`);
          }
          processed.add(row.id);
        }
        await dismiss();
        const next = await control("button", "Next page", true);
        if (!next || !await read((selector) => {
          const e = document.querySelector(selector);
          return e && !e.matches(":disabled") && e.getAttribute("aria-disabled") !== "true";
        }, next))
          break;
        const previousIds = page.rows.map((row) => row.id).join(",");
        await click(next);
        page = await waitFor(async () => {
          const loaded = await readPage();
          return pageLoaded2(loaded) && loaded.rows.map((row) => row.id).join(",") !== previousIds ? loaded : null;
        }, "next device page");
        validatePage2(page);
      }
    }
    async function startRun(preview, multiplier) {
      running = true;
      outcome = "Running...";
      stopping = false;
      pacingTimeMs = 0;
      actionDelayMs = multiplier * 100;
      values.apply = !preview;
      report.length = 0;
      lines.length = 0;
      companies = [];
      applyRequests.clear();
      try {
        await persistReport();
        for (const pass of ["os", "software", "unfiltered"]) {
          if (stopping)
            throw Error("Stopped by user.");
          values.unfiltered = pass === "unfiltered";
          values.patches = pass;
          console.log(`Pass: ${pass}`);
          for (passAttempt = 1;passAttempt <= 3; passAttempt++) {
            try {
              await runPass();
              break;
            } catch (error) {
              if (!(error instanceof PatchDialogMismatch) || passAttempt === 3 || stopping)
                throw error;
              console.log(`Patch dialog mismatch. Retrying ${pass}, attempt ${passAttempt + 1} of 3.`);
            }
          }
        }
        console.log("All three passes finished.");
        outcome = "Sequence complete";
      } catch (error) {
        report.push({ status: "stopped", error: String(error) });
        console.log(String(error));
        outcome = stopping ? "Stopped" : "Sequence stopped - see log";
      } finally {
        running = false;
        await persistReport().catch(() => {});
      }
    }
    extensionApi.runtime.onMessage.addListener((message, sender, reply) => {
      if (sender.id !== extensionApi.runtime.id || message?.source !== "friend-patch")
        return;
      if (message.type === "status")
        reply({ running, stopping, outcome, apply: values.apply, lines, report, companies });
      else if (message.type === "stop") {
        stopping = true;
        reply({ ok: true });
      } else if (message.type === "start") {
        if (running) {
          reply({ error: "A run is already in progress." });
          return;
        }
        if (!isDevicesPage2()) {
          reply({ error: "Open the NinjaOne Devices page first." });
          return;
        }
        const multiplier = Number(message.multiplier);
        if (!Number.isInteger(multiplier) || multiplier < 0 || multiplier > 100) {
          reply({ error: "Delay must be between 0 and 100." });
          return;
        }
        startRun(message.preview !== false, multiplier);
        reply({ ok: true });
      }
    });
  }
  var isDevicesPage;
  var patchTypeFinished;
  var menuMissedBeforeKeypress;
  var manualKinds;
  var inspectPage;
  var pageLoaded;
  var validatePage;
  var patchKinds;
  var inspectPopover;
  var matchesPatchDialog;
})();
