globalThis.fetch = () => Promise.reject(new TypeError('fetch failed'));
