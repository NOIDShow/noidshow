// Build: fetch the podcast feed, render the templates in /src into /dist.
// Usage: node scripts/build.mjs        (no dependencies; Node 18+)
import { readFile, writeFile, mkdir, cp, rm, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import site from '../site.config.js';
import { parseFeed, FEED_URL } from '../lib/feed.js';
import { esc, artUrl, playAttrs, episodeCard, latestEpisode, episodeRow } from '../src/assets/js/render.js';
import { icon } from './icons.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(root, 'src');
const OUT = join(root, 'dist');
const CACHE = join(root, 'data', 'feed-cache.json');

// ---------- feed ----------
async function loadFeed() {
  try {
    const res = await fetch(FEED_URL, { headers: { 'user-agent': 'noidshow.com site build' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = parseFeed(await res.text());
    if (!data.episodes.length) throw new Error('feed had no episodes');
    await writeFile(CACHE, JSON.stringify(data));
    console.log(`✓ feed: ${data.episodes.length} episodes, latest "${data.episodes[0].title}"`);
    return data;
  } catch (err) {
    if (existsSync(CACHE)) {
      console.warn(`! feed fetch failed (${err.message}), using data/feed-cache.json`);
      return JSON.parse(await readFile(CACHE, 'utf8'));
    }
    throw err;
  }
}

const { episodes } = await loadFeed();
const latest = episodes[0];
const siteCss = await readFile(join(SRC, 'assets/css/site.css'));
const siteCssPath = `assets/css/site-${createHash('sha256').update(siteCss).digest('hex').slice(0, 12)}.css`;
const ver = Date.now().toString(36); // cache-buster for css/js

// ---------- partials ----------
const ext = 'target="_blank" rel="noopener"';
const listen = site.listen.filter((l) => l.url);

function head({ title, description = site.description, path = '/', noindex, episodeImage }) {
  const url = site.url + (path === '/404' ? '/' : path);
  const ld = path === '/' ? `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'PodcastSeries',
    name: site.name,
    url: site.url,
    description: site.description,
    image: site.url + site.branding.logo,
    webFeed: site.feed,
    author: [{ '@type': 'Person', name: 'Paul Banducci' }, { '@type': 'Person', name: 'Scott Moskowitz' }],
    sameAs: [...listen.map((l) => l.url), ...site.socials.map((s) => s.url)],
  })}</script>` : '';
  return `<!doctype html>
<html lang="en" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta name="theme-color" content="#0e0d0b">
<meta property="og:type" content="website">
<meta property="og:site_name" content="NO ID">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
${path === "/acronyms/" ? `<meta property="og:image" content="${site.url}/assets/img/acronyms-og.png">
<meta property="og:image:width" content="1672"><meta property="og:image:height" content="941">
<meta property="og:image:type" content="image/png">
<meta name="twitter:image" content="${site.url}/assets/img/acronyms-og.png">
<meta name="twitter:image:alt" content="Vintage satirical Government Acronym Generator poster">` : `<meta property="og:image" content="${esc(episodeImage || site.url + site.branding.logo)}">
<meta name="twitter:image" content="${esc(episodeImage || site.url + site.branding.logo)}">
${episodeImage ? '' : `<meta property="og:image:width" content="${site.branding.size}"><meta property="og:image:height" content="${site.branding.size}"><meta property="og:image:type" content="${site.branding.mimeType}">`}`}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@thenoidshow">
<link rel="icon" href="${site.branding.favicon}" type="image/png">
<link rel="apple-touch-icon" href="${site.branding.touchIcon}">
<link rel="alternate" type="application/rss+xml" title="NO ID podcast feed" href="${site.feed}">
<link rel="alternate" type="application/json" title="NO ID MCP server manifest" href="/.well-known/mcp.json">
<link rel="preload" href="/assets/fonts/ultra-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/archivo-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preconnect" href="https://img.rss.com">
<link rel="stylesheet" href="/${siteCssPath}">
${path === "/live/" ? `<link rel="stylesheet" href="/assets/css/live-page.css?v=${ver}">` : ""}
<script>document.documentElement.classList.replace('no-js','js')</script>
<script type="module" src="/assets/js/site.js?v=${ver}"></script>
<script type="module" src="/assets/js/live.js?v=${ver}"></script>
${ld}
<style>
.btc.paypal-scan{display:none}
@media(min-width:1024px){
  .btc.paypal-scan{display:grid;text-align:left}
  .paypal-scan img{box-sizing:content-box;width:160px;height:160px;padding:18px;background:white}
  .live-page .paypal-scan{margin:16px 0}
}
</style>
</head>`;
}

function header(nav) {
  const cur = (n) => (nav === n ? ' aria-current="page"' : '');
  const p = nav === 'home' ? '' : '/';
  return `<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="/" aria-label="NO ID home">
      <span class="brand__badge"><img src="${site.branding.logo}" width="768" height="768" alt="NO ID"></span>
      <span>The NO ID Show<br>Live from North Idaho</span>
    </a>
    <nav class="nav" id="nav" aria-label="Main">
      <a href="/episodes/"${cur('episodes')}>Episodes</a>
      <a class="onair" href="/live/" data-live-nav${cur('live')}>Live<i hidden aria-hidden="true"></i></a>
      <a href="${p}#listen">Listen</a>
      <a href="${p}#about">About</a>
      <a href="${p}#newsletter">Newsletter</a>
      <a href="${p}#contact">Contact</a>
      <a href="/art/"${cur('art')}>Art Generator</a>
    </nav>
    <div class="header-cta">
      <a class="btn btn--red" href="${p}#support">${icon('heart')}<span>Donate</span></a>
      <button class="menu-btn" type="button" aria-controls="nav" aria-expanded="false" aria-label="Menu">${icon('menu')}</button>
    </div>
  </div>
</header>`;
}

const socialsHtml = `<div class="socials">${site.socials
  .map((s) => `<a href="${esc(s.url)}" ${ext} aria-label="NO ID on ${esc(s.label)}">${icon(s.id)}</a>`)
  .join('')}</div>`;

function footer(nav) {
  const p = nav === 'home' ? '' : '/';
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-top">
      <p class="footer-mark" aria-label="NO ID">N<i></i><span>ID</span></p>
      <div class="footer-cols">
        <div><h2>Show</h2><ul>
          <li><a href="/episodes/">Episodes</a></li><li><a href="/media-deconstruction/">Media deconstruction</a></li><li><a href="/live/">Live</a></li><li><a href="${p}#about">About</a></li><li><a href="${p}#support">Donate</a></li><li><a href="${p}#newsletter">Newsletter</a></li>
        </ul></div>
        <div><h2>Listen</h2><ul>${listen.map((l) => `<li><a href="${esc(l.url)}" ${ext}>${esc(l.label)}</a></li>`).join('')}</ul></div>
        <div><h2>Contact</h2><ul>
          <li><a href="mailto:${site.email}">Email us</a></li><li><a href="${site.voicemail}" ${ext}>Voicemail</a></li>
        </ul></div>
        <div><h2>Extras</h2><ul><li><a href="/headlines/">Narrative Machine</a></li><li><a href="/acronyms/">Government Acronym Generator</a></li></ul></div>
      </div>
    </div>
    <div class="footer-bottom">
      ${socialsHtml}
      <p>© ${new Date().getFullYear()} NO ID · Independent &amp; producer-supported · No ads, ever.</p>
    </div>
  </div>
</footer>`;
}

const player = `<div class="player" data-player aria-label="Audio player" role="region" hidden>
  <img class="player__art" src="data:," alt="" width="52" height="52" data-p-art>
  <div class="player__ctrls">
    <button class="pbtn" type="button" data-p-skip="-15" aria-label="Back 15 seconds">${icon('back')}<small>15</small></button>
    <button class="pbtn pbtn--main" type="button" data-p-toggle aria-label="Play or pause">${icon('play')}${icon('pause')}</button>
    <button class="pbtn" type="button" data-p-skip="30" aria-label="Forward 30 seconds">${icon('fwd')}<small>30</small></button>
  </div>
  <div class="player__info">
    <div class="player__title"><small data-p-num></small><span data-p-title></span></div>
    <div class="player__bar"><span data-p-cur>0:00</span><input type="range" min="0" max="100" step="1" value="0" aria-label="Seek" data-p-seek><span data-p-dur>0:00</span></div>
  </div>
  <div class="player__end">
    <button class="speed" type="button" data-p-speed aria-label="Playback speed">1×</button>
    <button class="pbtn" type="button" data-p-close aria-label="Close player">${icon('close')}</button>
  </div>
  <audio preload="none" data-p-audio></audio>
</div>`;

const listenChips = listen
  .filter((l) => l.id !== 'rsscom')
  .map((l) => `<a class="chip" href="${esc(l.url)}" ${ext}>${icon(l.id)}${esc(l.label)}</a>`)
  .join('');

const platforms =
  listen
    .map((l) =>
      l.id === 'rss'
        ? `<button class="platform" type="button" data-copy="${esc(l.url)}" data-copy-msg="RSS feed copied. Paste it into any podcast app.">${icon('rss')}<span>Copy RSS feed<small>Any podcast app</small></span></button>`
        : `<a class="platform" href="${esc(l.url)}" ${ext}>${icon(l.id)}<span>${esc(l.label)}<small>${l.id === 'youtube' ? 'Watch' : 'Listen'}</small></span></a>`
    )
    .join('');

const stack = `<div class="stack" aria-hidden="false">
  ${episodes.slice(1, 3).reverse().map((e) => `<div class="stack__card"><img src="${esc(artUrl(e.image, 600))}" width="600" height="600" alt="" decoding="async"></div>`).join('')}
  <div class="stack__card"><img src="${esc(artUrl(latest.image, 600))}" srcset="${esc(artUrl(latest.image, 600))} 600w, ${esc(artUrl(latest.image, 900))} 900w" sizes="(max-width: 860px) 360px, 520px" width="600" height="600" alt="Cover art for the latest NO ID episode: ${esc(latest.name)}" fetchpriority="high"></div>
  <a class="stack__badge" href="#latest"><span class="dot">${icon('play')}</span><span><small>New · Ep. ${latest.number ?? ''}</small><b>${esc(latest.name)}</b></span></a>
</div>`;

// Original PayPal QR for SXUENH2SMXNGC. Hide if the configured destination changes.
const paypalQR = site.donate.paypal === 'https://www.paypal.com/donate/?hosted_button_id=SXUENH2SMXNGC' ? `
  <div class="btc paypal-scan">
    <img src="data:image/png;base64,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" width="160" height="160" alt="PayPal donation QR code for NO ID" loading="lazy">
    <div><b>${icon('paypal')}Scan to give with PayPal</b>
    <p>Point your phone’s camera at the code to give once, weekly, or monthly.</p></div>
  </div>` : '';

const give = [
  ['paypal', 'PayPal', 'One-time or recurring', site.donate.paypal],
  ['patreon', 'Patreon', 'Monthly support', site.donate.patreon],
  ['venmo', 'Venmo', '@noidshow', site.donate.venmo],
]
  .filter((g) => g[3])
  .map(([id, label, sub, url]) => `<a class="give__btn" href="${esc(url)}" ${ext}>${icon(id)}<span><b>${label}</b><small>${sub}</small></span>${icon('arrowUp', 'arrow')}</a>`)
  .join('') +
  (site.donate.bitcoin
    ? `<div class="btc">
    <img src="/assets/img/bitcoin-qr.png" width="522" height="615" alt="Bitcoin QR code for NO ID donations" loading="lazy">
    <div><b>${icon('bitcoin')}Bitcoin</b><p>Scan the code or copy the address.</p>
    <div class="addr"><code>${esc(site.donate.bitcoin)}</code><button class="copy" type="button" data-copy="${esc(site.donate.bitcoin)}" data-copy-msg="Bitcoin address copied">Copy</button></div></div>
  </div>`
    : '');

const tiers = site.tiers
  .map((t) => `<div class="tier"><div class="amt"><sup>$</sup>${esc(t.amount)}</div><h4>${esc(t.name)}</h4><p>${esc(t.note)}</p></div>`)
  .join('');

// ---------- render ----------
function render(tpl, file) {
  const metaMatch = tpl.match(/^<!--page([^>]*)-->\s*/);
  const meta = {};
  if (metaMatch) for (const [, k, v] of metaMatch[1].matchAll(/(\w+)="([^"]*)"/g)) meta[k] = v;
  tpl = tpl.replace(/^<!--page[^>]*-->\s*/, '');
  const tokens = {
    HEAD: () => head({ title: meta.title || site.name, description: meta.description, path: meta.path, noindex: meta.noindex }),
    HEADER: () => header(meta.nav),
    FOOTER: () => footer(meta.nav),
    PLAYER: () => player,
    STACK: () => stack,
    LATEST: () => latestEpisode(latest),
    LATEST_PLAY_ATTRS: () => playAttrs(latest),
    RECENT: () => episodes.slice(1, 4).map((e, i) => episodeCard(e, { eager: i < 3 })).join('\n'),
    EPISODES_LIST: () => episodes.map(episodeRow).join('\n'),
    EP_COUNT: () => String(episodes.length),
    LISTEN_CHIPS: () => listenChips,
    PLATFORMS: () => platforms,
    GIVE: () => give,
    PAYPAL_QR: () => paypalQR,
    TIERS: () => tiers,
  };
  return tpl.replace(/\{\{([A-Za-z_]+)(?::([^}]+))?\}\}/g, (m, key, arg) => {
    if (key === 'icon') return icon(arg);
    if (key === 'cfg') return esc(arg.split('.').reduce((o, k) => o?.[k], site) ?? '');
    if (tokens[key]) return tokens[key]();
    throw new Error(`Unknown token ${m} in ${file}`);
  });
}

async function walk(dir) {
  const out = [];
  for (const ent of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
for (const file of await walk(SRC)) {
  const rel = relative(SRC, file);
  const dest = join(OUT, rel);
  await mkdir(dirname(dest), { recursive: true });
  if (file.endsWith('.html')) {
    await writeFile(dest, render(await readFile(file, 'utf8'), rel));
  } else if (rel === '.well-known/mcp.json') {
    const manifest = JSON.parse(await readFile(file, 'utf8'));
    manifest.icons = [{src: site.url + site.branding.logo, mimeType: site.branding.mimeType, sizes: [`${site.branding.size}x${site.branding.size}`]}];
    await writeFile(dest, JSON.stringify(manifest, null, 2) + '\n');
  } else {
    await cp(file, dest);
  }
}

 // Generate permanent episode landing pages and sitemap entries from the RSS feed.
const episodePaths = new Set();
const entries = [];
for (const ep of episodes) {
  const key = Number.isSafeInteger(ep.number) && ep.number > 0 ? String(ep.number) : 'id-' + createHash('sha256').update(ep.id || ep.audio).digest('hex').slice(0,20);
  const path = '/episodes/' + key + '/';
  if (episodePaths.has(path)) throw new Error('Duplicate episode URL: ' + path);
  episodePaths.add(path);
  const title = 'NO ID Episode ' + (ep.number ?? '') + ' — ' + ep.name;
  const summary = (ep.summary || site.description).replace(/\s+/g, ' ').trim();
  const chars = Array.from(summary);
  let description = summary;
  if (chars.length > 160) {
    const prefix = chars.slice(0, 159).join('');
    const boundary = prefix.lastIndexOf(' ');
    description = (boundary > 0 ? prefix.slice(0, boundary) : prefix).replace(/[,;:\s]+$/, '') + '…';
  }
  const schema = {'@context':'https://schema.org','@type':'PodcastEpisode',name:ep.name,description:ep.summary,url:site.url+path,datePublished:ep.date,episodeNumber:ep.number ?? undefined,image:ep.image,partOfSeries:{'@type':'PodcastSeries',name:site.name,url:site.url,webFeed:site.feed},associatedMedia:{'@type':'MediaObject',contentUrl:ep.audio}};
  const json = JSON.stringify(schema).replace(/</g, '\\u003c');
  const html = head({title,description,path,episodeImage:ep.image}) + '<body>' + header('episodes') + '<main id="main"><section class="section"><div class="wrap"><article style="max-width:850px;margin-inline:auto"><p><a href="/episodes/">← All episodes</a></p><p class="eyebrow">NO ID · Media deconstruction podcast</p><h1 class="h-display h-section">' + esc(title) + '</h1><p class="meta">' + esc(ep.date.slice(0,10)) + '</p>' + episodeRow(ep).replace('<details class="notes">','<details class="notes" open>') + '<p><a href="/#listen">Subscribe to NO ID</a> · <a href="/media-deconstruction/">What is media deconstruction?</a></p></article></div></section></main>' + footer('episodes') + player + '<script type="application/ld+json">' + json + '</script></body></html>';
  const dir = join(OUT,'episodes',key);
  await mkdir(dir,{recursive:true});
  await writeFile(join(dir,'index.html'),html);
  entries.push('<url><loc>'+esc(site.url+path)+'</loc></url>');
}
const sitemapPath = join(OUT,'sitemap.xml');
const sitemap = await readFile(sitemapPath,'utf8');
await writeFile(sitemapPath,sitemap.replace('</urlset>',entries.join('\n')+'\n</urlset>'));

await writeFile(join(OUT, siteCssPath), siteCss);
console.log(`✓ built ${OUT}`);
