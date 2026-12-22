// Run with node tests/startup.mjs. Uses fixture holdings and a mock browser.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const appSource = read('app.js');
const workerSource = read('sw.js');
const manifest = JSON.parse(read('manifest.json'));
function check(value, message) {
  if (!value) throw new Error(message);
}

function startup(withChart, search = '') {
  const holdings = [
    {id:'1', type:'stock', name:'A', symbol:'A', quantity:3, buyPrice:2, currentPrice:5},
    {id:'2', type:'stock', name:'B', symbol:'B', quantity:2, buyPrice:2, currentPrice:4},
    {id:'3', type:'currency', name:'C', symbol:'C', quantity:1, buyPrice:2, currentPrice:6}
  ];
  const elements = {};
  let boot, data, opened, replaced, formats = 0;
  const element = id => elements[id] ??= {
    addEventListener() {}, getContext() {}, reset() {},
    classList: { add(name) { if (id === 'modalOverlay') opened = name; } }
  };
  const browser = {
    document: {
      getElementById: element, createElement: () => ({}), querySelector: element,
      addEventListener(name, fn) { if (name === 'DOMContentLoaded') boot = fn; },
      body: { style: {} }
    },
    location: { search, href: 'https://example.org/portfolio-tracker/' + search },
    history: { replaceState(state, title, url) { replaced = url.search; } },
    URL, URLSearchParams,
    window: { addEventListener() {} },
    Intl: { NumberFormat: function(...args) { formats++; return new Intl.NumberFormat(...args); } },
    localStorage: { getItem: () => JSON.stringify(holdings) },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    Chart: withChart ? class {
      constructor(ctx, options) { this.data = options.data; }
      update() { data = this.data.datasets[0].data; }
    } : undefined
  };
  runInNewContext(appSource, browser);
  boot();
  return { data, elements, opened, replaced, formats };
}

const saved = startup(true);
check(saved.data?.join(',') === '23,6', 'Saved holdings missing from initial chart');
check(saved.formats === 2, 'Reuse number formatters across rows');
const offline = startup(false, '?action=add&keep=1');
check(offline.elements.totalValue.textContent.includes('29'), 'Totals missing without Chart.js');
check(offline.opened === 'open' && offline.replaced === '?keep=1', 'Add shortcut was not consumed');
check(manifest.start_url === './' && manifest.scope === './' &&
  manifest.shortcuts[0].url === './?action=add', 'Manifest escapes project directory');

const events = {}, removed = [];
let assets;
const cache = {
  async addAll(requests) { assets = requests.map(r => r.url); },
  async add() { throw new Error('CDN offline'); },
  async match(key) { return key === './index.html' ? 'app' : undefined; }
};
const scope = 'https://example.org/portfolio-tracker/';
runInNewContext(workerSource, {
  self: {
    registration: { scope }, skipWaiting() {}, clients: { claim() {} },
    addEventListener(name, handler) { events[name] = handler; }
  },
  caches: {
    open: async () => cache,
    keys: async () => ['portfolio-tracker-v1', 'portfolio-tracker-v2', 'bist-picker-shell-v27'],
    delete: key => removed.push(key)
  },
  Request: class { constructor(path) { this.url = new URL(path, scope).href; } },
  fetch: async () => { throw new Error('offline'); }
});
await new Promise(waitUntil => events.install({ waitUntil }));
check(assets.length > 0 && assets.every(url => url.startsWith(scope)), 'Wrong precache scope');
await new Promise(waitUntil => events.activate({ waitUntil }));
check(removed.join(',') === 'portfolio-tracker-v1', 'Unexpected cache deletion');
const request = { method:'GET', url:scope + '?action=add', mode:'navigate' };
const result = await new Promise(respondWith => events.fetch({ request, respondWith }));
check(result === 'app', 'Offline shortcut must open the local shell');
console.log('Portfolio startup and offline checks passed.');
