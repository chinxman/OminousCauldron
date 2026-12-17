"""Generate the browser workflow from the desktop workflow's shared logic."""
from pathlib import Path

root = Path(__file__).resolve().parent
source = (root.parent / 'app' / 'approve-patches.ts').read_text(encoding='utf8')
core = source[source.index('async function waitFor<T>'):source.index('const report: object[]')]
core = core.replace('    if (result) return result as NonNullable<T>;\n', '    if (result) return result as NonNullable<T>;\n    await new Promise(resolve => setTimeout(resolve, 100));\n', 1)
begin = core.index('async function uid(')
end = core.index('async function settled(', begin)
core = core[:begin] + '''async function uid(selector: string): Promise<HTMLElement> {
  if (stopping) throw Error('Stopped by user.');
  const element = document.querySelector<HTMLElement>(selector);
  if (!element || !element.isConnected) throw Error(`Missing control: ${selector}`);
  return element;
}
''' + core[end:]
core = core.replace('await target.click();', 'await browserClick(target);')
begin = core.index('async function fill(')
end = core.index('function matchesPatchDialog(', begin)
core = core[:begin] + '''async function fill(selector: string, value: string) {
  await paceAction();
  const input = await uid(selector) as HTMLInputElement;
  if (!input.getClientRects().length || input.disabled) throw Error('Input is not ready.');
  input.focus();
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}
''' + core[end:]
core = core.replace("process.env.FRIEND_PASS_ATTEMPT === '3'", 'passAttempt === 3')
core = core.replace("    if (process.env.PATCH_RETRY_LEDGER) await Bun.write(process.env.PATCH_RETRY_LEDGER, JSON.stringify([...applyRequests]));\n", '')

start = source.index("  const cancel = await control('#dialog button', 'Cancel', true);", source.index('let connected = false;'))
end = source.index('\n} catch (error) {\n  report.push({ status: "stopped"', start)
workflow = source[start:end]
workflow = workflow.replace("            if (process.env.PATCH_RETRY_LEDGER) await Bun.write(process.env.PATCH_RETRY_LEDGER, JSON.stringify([...applyRequests]));\n", '')
workflow = workflow.replace("              attempt.status = 'attempted; unverified';\n              await activate(action);", "              attempt.status = 'attempted; unverified';\n              await persistReport();\n              await activate(action);")
core = core.replace('    report.push(attempt);', '    report.push(attempt);\n    await persistReport();')
prefix = (root / 'runner-prefix.ts').read_text(encoding='utf8')
suffix = (root / 'runner-suffix.ts').read_text(encoding='utf8')
output = prefix + '\n' + core + '\nasync function runPass() {\n' + workflow + '\n}\n' + suffix
if 'process.env' in output or 'Bun.' in output or 'driver!' in output:
    raise RuntimeError('Desktop-only dependency remains in browser workflow')
(root / 'runner.generated.ts').write_text(output, encoding='utf8')
