// All portfolio content lives here: every entry is a structure on the moon.
// To add a project, add an object to `projects`, then pick where it goes
// (`site`) and what it looks like (`kind`).

export type CategoryId = 'prod' | 'tools' | 'web' | 'hardware' | 'archive' | 'profile';

export const categories: { id: CategoryId; label: string; blurb: string }[] = [
  { id: 'prod', label: 'In production', blurb: 'Software that runs every day in a real shop' },
  { id: 'tools', label: 'AI & Tooling', blurb: 'Developer tools and LLM-powered automation' },
  { id: 'web', label: 'Web & Apps', blurb: 'Websites, mobile apps and full-stack work' },
  { id: 'hardware', label: 'Hardware & IoT', blurb: 'Microcontrollers, sensors and home automation' },
  { id: 'archive', label: 'Archive', blurb: 'Where I started' },
  { id: 'profile', label: 'Profile', blurb: '' },
];

/** Shape of the 3D structure that stands for the project on the moon. */
export type StructureKind =
  | 'flag'
  | 'kiosk'
  | 'card'
  | 'rocket'
  | 'dish'
  | 'observatory'
  | 'rover'
  | 'aquadome'
  | 'radar'
  | 'tank'
  | 'arcade'
  | 'lander';

export type ProjectLink = { label: string; url: string };

export type Project = {
  id: string;
  label: string;
  category: CategoryId;
  kind: StructureKind;
  /** one line, shown under the title and in the index */
  tagline: string;
  description: string;
  /** technical points for readers in a hurry */
  highlights: string[];
  tech: string[];
  status: string;
  color: string;
  links: ProjectLink[];
  /** position on the moon: `polar` = degrees from the starting point,
   *  `azimuth` = degrees clockwise (0 = straight ahead of the camera) */
  site: { polar: number; azimuth: number };
};

const gh = (repo: string): ProjectLink => ({
  label: 'Code on GitHub',
  url: `https://github.com/OLIX-boop/${repo}`,
});

export const projects: Project[] = [
  {
    id: 'github',
    label: 'GitHub',
    category: 'profile',
    kind: 'flag',
    tagline: 'All my open source code',
    description:
      'The starting point: my GitHub profile, with the public repositories behind everything you find on this moon.',
    highlights: [],
    tech: ['TypeScript', 'Python', 'C++', 'Lua'],
    status: 'Open source',
    color: '#a78bfa',
    links: [{ label: 'Open profile', url: 'https://github.com/OLIX-boop' }],
    site: { polar: 19, azimuth: 205 },
  },

  // ── In production ────────────────────────────────────────────────────
  {
    id: 'golosone-kiosk',
    label: 'Golosone Kiosk',
    category: 'prod',
    kind: 'kiosk',
    tagline: 'Self-checkout on top of a closed POS system with no API',
    description:
      'A bakery’s touch checkout ran management software designed for staff: customers couldn’t work out how to pay. Golosone Kiosk is a full-screen overlay that reads and drives that software in real time and shows the customer just three steps: scan, check, pay by card. The original software stays the real fiscal system, completely unmodified.',
    highlights: [
      'Reads cart and total through Windows UI Automation, with no API',
      'Handles POS popups on its own: declined card, wrong PIN, failed scan',
      'Issuing a receipt without payment is blocked in code, so it can’t happen by mistake',
      'Watchdog and logs pinpoint exactly where a hang occurred',
    ],
    tech: ['Python', 'pywebview', 'UI Automation', 'HTML/CSS/JS'],
    status: 'Used in store',
    color: '#f59e0b',
    links: [gh('golosone-kiosk')],
    site: { polar: 37, azimuth: 18 },
  },
  {
    id: 'golosone-tessere',
    label: 'Golosone Loyalty Cards',
    category: 'prod',
    kind: 'card',
    tagline: 'Loyalty cards for Google Wallet and Apple Wallet',
    description:
      'A loyalty card system for the same bakery: customers get a card with a QR code, add it to their phone’s wallet, and the points balance updates by itself after every purchase. It runs entirely on a single Cloudflare Worker, with no servers to manage and no fixed costs.',
    highlights: [
      'Apple Wallet passes generated inside a Worker: hand-written ZIP writer and PKCS#7 signature, verified against OpenSSL',
      'Live pass updates through the Google Wallet API and APNs over HTTP/2',
      'The counter responds in ~44 ms even when Google or Apple is down',
      'Append-only transaction log, progressive lockout, owner dashboard',
    ],
    tech: ['TypeScript', 'Cloudflare Workers', 'Hono', 'D1', 'Wallet API'],
    status: 'Used by customers',
    color: '#ec4899',
    links: [gh('golosone-tessere')],
    site: { polar: 41, azimuth: 78 },
  },

  // ── AI & Tooling ─────────────────────────────────────────────────────
  {
    id: 'astpack',
    label: 'astpack',
    category: 'tools',
    kind: 'rocket',
    tagline: 'A whole codebase in one prompt, at a fraction of the tokens',
    description:
      'A CLI published on npm that reads code with Tree-sitter and keeps only what an LLM needs to understand it (imports, types, signatures, classes, docs), replacing function bodies with a placeholder. The files you are working on stay complete.',
    highlights: [
      '49% to 88% fewer tokens on real repositories (zod, ripgrep, express…)',
      'Claude Code plugin: it uses skeletons on its own when they pay off',
      '--focus, --query and --changed bring only what matters into the prompt',
      'CI on GitHub Actions and reproducible benchmarks in the repo',
    ],
    tech: ['TypeScript', 'Tree-sitter', 'Node.js', 'npm'],
    status: 'Published on npm',
    color: '#22d3ee',
    links: [
      gh('skeleton-cli'),
      { label: 'npm package', url: 'https://www.npmjs.com/package/astpack' },
    ],
    site: { polar: 38, azimuth: 148 },
  },
  {
    id: 'unichat',
    label: 'UniChat',
    category: 'tools',
    kind: 'dish',
    tagline: 'An AI digest instead of 500 messages in university group chats',
    description:
      'Filters the noisiest university WhatsApp groups into a periodic digest with only the useful information: deadlines, course material, official announcements. The digest arrives on WhatsApp and the history stays searchable from a web dashboard.',
    highlights: [
      'Gemini Flash classifies messages in batches with schema-constrained JSON output',
      'FastAPI bridge on my home server (LXC on Proxmox), logic and data on Cloudflare',
      'Push and pull modes from the same code, with no exposed ports',
      'Worker + D1 + Pages: everything runs on the free tier',
    ],
    tech: ['Gemini API', 'Cloudflare Workers', 'D1', 'FastAPI', 'Docker'],
    status: 'In daily use',
    color: '#34d399',
    links: [gh('unichat')],
    site: { polar: 42, azimuth: 262 },
  },

  // ── Web & Apps ───────────────────────────────────────────────────────
  {
    id: 'appunti',
    label: 'PoliMi Notes',
    category: 'web',
    kind: 'observatory',
    tagline: 'Interactive notes for Computer Engineering',
    description:
      'My first-year notes at Politecnico di Milano collected in one site: Calculus 1, Geometry and Linear Algebra, Fundamentals of Computer Science. Material meant to be used, not just read.',
    highlights: [
      'Proofs with hidden steps: try to recall the next step, then reveal it',
      'Exercises with progressive hints',
      'Static site on GitHub Pages, updated lecture by lecture',
    ],
    tech: ['HTML', 'CSS', 'JavaScript', 'Python'],
    status: 'Online',
    color: '#60a5fa',
    links: [
      { label: 'Open the site', url: 'https://olix-boop.github.io/appunti/' },
      gh('appunti'),
    ],
    site: { polar: 40, azimuth: 318 },
  },
  {
    id: 'ytplayer',
    label: 'YTPlayer',
    category: 'web',
    kind: 'rover',
    tagline: 'A personal music player for iPhone, with a backend at home',
    description:
      'A React Native app that plays audio extracted by yt-dlp through a Node backend on my home server. Built for real use in the car: background audio, lock screen controls and Bluetooth commands.',
    highlights: [
      'Streaming with HTTP Range through an Express proxy',
      'Background audio, lock screen and AVRCP on iOS',
      'App + backend monorepo, all in TypeScript',
    ],
    tech: ['React Native', 'Expo', 'TypeScript', 'Node.js', 'yt-dlp'],
    status: 'Personal use',
    color: '#f472b6',
    links: [gh('ytplayer')],
    site: { polar: 72, azimuth: 300 },
  },
  {
    id: 'olix-reef',
    label: 'OLIX Reef',
    category: 'web',
    kind: 'aquadome',
    tagline: 'Full-stack e-commerce hosted on my home server',
    description:
      'An e-commerce site built with Next.js for frontend and API and PocketBase as the database. More than the code, it was the project that taught me to set up real hosting from scratch.',
    highlights: [
      'Ubuntu VM on Proxmox, Nginx as reverse proxy, ZeroSSL certificates',
      'ufw firewall, DNS, and services managed with systemd',
      'Next.js + PocketBase, all in TypeScript',
    ],
    tech: ['Next.js', 'TypeScript', 'PocketBase', 'Nginx', 'Proxmox'],
    status: 'Work in progress',
    color: '#38bdf8',
    links: [gh('OLIX-REEF')],
    site: { polar: 74, azimuth: 48 },
  },

  // ── Hardware & IoT ───────────────────────────────────────────────────
  {
    id: 'esp32-presence',
    label: 'Presence sensor',
    category: 'hardware',
    kind: 'radar',
    tagline: 'mmWave radar + ESP32: the light turns on when you walk in',
    description:
      'An LD2410B radar read over UART by an ESP32 that, through SinricPro and Alexa, drives a Sonoff Mini R4: the light turns on when you enter and off about a minute after the last detected movement. All the logic lives on the ESP32.',
    highlights: [
      'Radar UART protocol at 256000 baud, without the OUT pin',
      'Alexa only runs two routines: the logic stays on the microcontroller',
      'README with wiring and the mistakes to avoid',
    ],
    tech: ['C++', 'ESP32', 'LD2410B', 'SinricPro', 'Alexa'],
    status: 'Installed at home',
    color: '#facc15',
    links: [gh('esp32-proximity-sensor')],
    site: { polar: 73, azimuth: 168 },
  },
  {
    id: 'water-level',
    label: 'Water level sensor',
    category: 'hardware',
    kind: 'tank',
    tagline: 'An ESP32 that tells Alexa when the water is running low',
    description:
      'A level sensor wired to an ESP32: when the water drops below the threshold, the board calls an API over Wi-Fi that triggers an Alexa routine. Two status LEDs report connection and errors.',
    highlights: [],
    tech: ['C++', 'ESP32', 'Wi-Fi', 'Alexa'],
    status: 'Working prototype',
    color: '#2dd4bf',
    links: [gh('water-level-sensor')],
    site: { polar: 86, azimuth: 208 },
  },
  {
    id: 'pinball',
    label: 'FRDM-KL25Z Pinball',
    category: 'hardware',
    kind: 'arcade',
    tagline: 'An NXP board becomes a pinball controller',
    description:
      'Physical pinball buttons wired to an FRDM-KL25Z board: C++ firmware on Mbed OS, and a Python script on the PC that turns the inputs into a virtual joystick with vJoy. The repo also includes the 3D-printable case.',
    highlights: [],
    tech: ['C++', 'Mbed OS', 'Python', 'vJoy', '3D printing'],
    status: 'Completed',
    color: '#fb7185',
    links: [gh('frdm-kl25z-pinball-project')],
    site: { polar: 100, azimuth: 140 },
  },

  // ── Archive ──────────────────────────────────────────────────────────
  {
    id: 'fivem',
    label: 'FiveM scripts',
    category: 'archive',
    kind: 'lander',
    tagline: 'My first projects: Lua scripts for GTA servers',
    description:
      'I started programming by writing Lua scripts for FiveM servers: a main menu, a GPS command, an elevator system, passenger seating in vehicles. They are small, but other people used them, and they taught me to read other people’s code.',
    highlights: [],
    tech: ['Lua', 'ESX', 'ox_lib'],
    status: '2024',
    color: '#94a3b8',
    links: [
      { label: 'OL-MAIN-MENU', url: 'https://github.com/OLIX-boop/OL-MAIN-MENU' },
      { label: 'ol-gps', url: 'https://github.com/OLIX-boop/ol-gps' },
      { label: 'ol-elevators', url: 'https://github.com/OLIX-boop/ol-elevators' },
      { label: 'ol-sitcar', url: 'https://github.com/OLIX-boop/ol-sitcar' },
    ],
    site: { polar: 140, azimuth: 20 },
  },
];

export const projectById = (id: string | null) =>
  id ? projects.find((p) => p.id === id) ?? null : null;
