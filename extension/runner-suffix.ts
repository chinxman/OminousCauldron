async function startRun(preview: boolean, multiplier: number) {
  running = true;
  outcome = 'Running...';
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
    for (const pass of ['os', 'software', 'unfiltered']) {
      if (stopping) throw Error('Stopped by user.');
      values.unfiltered = pass === 'unfiltered';
      values.patches = pass;
      console.log(`Pass: ${pass}`);
      for (passAttempt = 1; passAttempt <= 3; passAttempt++) {
        try { await runPass(); break; }
        catch (error) {
          if (!(error instanceof PatchDialogMismatch) || passAttempt === 3 || stopping) throw error;
          console.log(`Patch dialog mismatch. Retrying ${pass}, attempt ${passAttempt + 1} of 3.`);
        }
      }
    }
    console.log('All three passes finished.');
    outcome = 'Sequence complete';
  } catch (error) {
    report.push({ status: 'stopped', error: String(error) });
    console.log(String(error));
    outcome = stopping ? 'Stopped' : 'Sequence stopped - see log';
  } finally {
    running = false;
    await persistReport().catch(() => {});
  }
}
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || message?.source !== 'friend-patch') return;
  if (message.type === 'status') reply({ running, stopping, outcome, apply: values.apply, lines, report, companies });
  else if (message.type === 'stop') { stopping = true; reply({ ok: true }); }
  else if (message.type === 'start') {
    if (running) { reply({ error: 'A run is already in progress.' }); return; }
    if (location.protocol !== 'https:' || !location.hostname.toLowerCase().endsWith('.rmmservice.com') || location.hash !== '#/deviceSearch') {
      reply({ error: 'Open the NinjaOne Devices page first.' }); return;
    }
    const multiplier = Number(message.multiplier);
    if (!Number.isInteger(multiplier) || multiplier < 0 || multiplier > 100) { reply({ error: 'Delay must be between 0 and 100.' }); return; }
    void startRun(message.preview !== false, multiplier);
    reply({ ok: true });
  }
});
}
