const childProcess = require('node:child_process');

function driverSpawnOptions(args, options = {}) {
  return { ...options, windowsHide: true, detached: true };
}

// Keep the driver hidden and isolated from terminal Ctrl+C signals.
const spawn = childProcess.spawn;
childProcess.spawn = (file, args, options) => spawn(file, args,
  /(?:msedgedriver|selenium-manager)(?:\.exe)?$/i.test(file) ? driverSpawnOptions(args, options) : options);

// Pinned Selenium internals: disconnect without sending browser QUIT.
async function killDriverService() {
  const command = this.command_;
  this.command_ = null;
  this.address_ = null;
  if (command) (await command).kill('SIGKILL');
}

module.exports = { killDriverService, driverSpawnOptions };
