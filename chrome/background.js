// Keep an extension service worker available for browser lifecycle events.
(globalThis.browser ?? globalThis.chrome).runtime.onInstalled.addListener(() => {});
