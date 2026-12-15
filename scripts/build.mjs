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
      <p>© ${new Date().getFullYear()} NO ID · Independent &amp; listener-supported · No ads, ever.</p>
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
