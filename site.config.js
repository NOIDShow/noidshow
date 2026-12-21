// ─────────────────────────────────────────────────────────────
//  NO ID — site settings. Edit links here; they flow into every page.
//  Leave a url as '' to hide that button.
// ─────────────────────────────────────────────────────────────
export default {
  url: 'https://noidshow.com',
  name: 'NO ID',
  // Permanent show identity; episode and tool artwork are separate.
  branding: {
    logo: '/assets/img/no-id-circle-final.webp',
    mimeType: 'image/webp',
    size: 768,
    favicon: '/assets/img/no-id-favicon-final.png',
    touchIcon: '/assets/img/no-id-touch-final.png',
  },
  tagline: "Idaho's mainstream media, deconstructed.",
  description:
    "NO ID is an independent, value-for-value media deconstruction podcast with Paul Banducci and Scott Moskowitz. Local news to national media, deconstructed.",
  hosts: 'Paul Banducci & Scott Moskowitz',
  email: 'noidpod@gmail.com',
  voicemail: 'https://speakpipe.com/noidshow',
  feed: 'https://media.rss.com/noid/feed.xml',

  // Where to listen. Order = display order.
  listen: [
    { id: 'apple', label: 'Apple Podcasts', url: 'https://podcasts.apple.com/us/podcast/no-id/id1845879197' },
    { id: 'spotify', label: 'Spotify', url: '' }, // ← add your Spotify show URL
    { id: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/@noidshow' },
    { id: 'rsscom', label: 'RSS.com', url: 'https://rss.com/podcasts/noid/' },
    { id: 'rss', label: 'RSS Feed', url: 'https://media.rss.com/noid/feed.xml' },
  ],

  socials: [
    { id: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/@noidshow' },
    { id: 'x', label: 'X', url: 'https://x.com/thenoidshow' },
    { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/thenoidshow/' },
    { id: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/@thenoidshow' },
    { id: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/noidshow/' },
  ],

  donate: {
    paypal: 'https://www.paypal.com/donate/?hosted_button_id=SXUENH2SMXNGC',
    patreon: 'https://patreon.com/NOIDSHOW',
    venmo: 'https://venmo.com/noidshow?txn=pay',
    bitcoin: 'bc1qjepexp6ht0xm2rup9t9hy6lcwnrsq4qaw0qaqy',
  },

  // "Donation inspiration for producers"
  tiers: [
    { name: 'Shiny Schmeckle', amount: '9.99', note: 'A proper knob-polishing.' },
    { name: 'A Row of Ducks', amount: '22.22', note: 'Quack quack quack, Mr. Ducksworth.' },
    { name: 'No Agenda', amount: '33.33', note: 'Paying homage to the mothership.' },
    { name: 'A Fistfull of Shekels', amount: '36.36', note: 'Shabbat Shalom, Motherf**kers!' },
    { name: 'The Sixty-Nine', amount: '69.69', note: "We'll explain when you're older." },
    { name: 'A Row of Schmeckles', amount: '111.11', note: "Line 'em up, smallest to biggest." },
    { name: 'Turbo No Agenda', amount: '333.33', note: 'Standby. 33, 33, 33. Rubbleizer Out.' },
  ],

  foundingDonors: [
    'Cyrus W', 'Sir Spook of Spokane', 'Dame Gen with a G', 'Jack Cramer', 'Kevin Killian',
    'Sir Donald of the Firebottles', 'Kris with a K', 'Lloyd the Brewer', 'Christopher Witzel',
    'Sir Dan the Quiet Man', 'E-Man', 'Reb the Cowgirl', 'Dave McPherson', 'Brian Molony',
    'Ainsley J', 'Mark Ellison', 'Cryptslapper of CDA', 'Tony Alvarez',
  ],
};
