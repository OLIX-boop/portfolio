export type PortfolioLink = {
  id: string;
  label: string;
  url: string;
  description: string;
  longDescription: string;
  tech: string[];
  color: string;
};

export const links: PortfolioLink[] = [
  {
    id: 'github',
    label: 'GITHUB',
    url: 'https://github.com/OLIX-boop',
    description: 'Tutti i miei progetti open source',
    longDescription:
      'Il mio profilo GitHub: 12 repository pubblici, mix di script FiveM, frontend e tool. Linguaggio dominante Lua, seguito da JavaScript e PHP. Achievement YOLO, Pull Shark, Quickdraw.',
    tech: ['Open Source', 'Lua', 'JavaScript', 'PHP'],
    color: '#a78bfa',
  },
  {
    id: 'main-menu',
    label: 'OL-MAIN-MENU',
    url: 'https://github.com/OLIX-boop/OL-MAIN-MENU',
    description: 'Menu stile FiveM in Lua',
    longDescription:
      'Menu UI in stile FiveM, scritto interamente in Lua. Layout pulito, navigazione fluida, integrazione standard con i framework ESX/QBCore. Il mio repo più starrato (⭐4).',
    tech: ['Lua', 'FiveM', 'UI/UX'],
    color: '#ec4899',
  },
  {
    id: 'gps',
    label: 'OL-GPS',
    url: 'https://github.com/OLIX-boop/ol-gps',
    description: 'Comando GPS per ESX',
    longDescription:
      'Comando GPS server-side per il framework ESX su FiveM: calcola percorsi, mostra waypoint sulla mappa client e supporta marker custom. Lua puro, ⭐2.',
    tech: ['Lua', 'ESX', 'FiveM'],
    color: '#22d3ee',
  },
  {
    id: 'elevators',
    label: 'OL-ELEVATORS',
    url: 'https://github.com/OLIX-boop/ol-elevators',
    description: 'Script ascensori con ox_lib',
    longDescription:
      'Sistema di ascensori per server FiveM basato su ox_lib (lo standard moderno per scripting Lua). Configurazione per pianterreno/piani multipli, animazioni e dialog interattivi.',
    tech: ['Lua', 'ox_lib', 'FiveM'],
    color: '#f59e0b',
  },
  {
    id: 'sitcar',
    label: 'OL-SITCAR',
    url: 'https://github.com/OLIX-boop/ol-sitcar',
    description: 'Script Lua per FiveM',
    longDescription:
      'Permette ai giocatori di sedersi nei posti passeggero dei veicoli senza guidare. Integrazione con ESX, animazioni e check anti-abuse. Piccolo ma usato.',
    tech: ['Lua', 'FiveM', 'ESX'],
    color: '#34d399',
  },
  {
    id: 'livechat',
    label: 'LIVE-CHAT',
    url: 'https://github.com/OLIX-boop/live-chat-deploy',
    description: 'Live chat in JavaScript',
    longDescription:
      'Live chat client-side in JavaScript vanilla, pronta per il deploy. Niente framework, niente build step — solo HTML/CSS/JS. Utile come widget di supporto leggero.',
    tech: ['JavaScript', 'HTML', 'CSS'],
    color: '#f472b6',
  },
  {
    id: 'reef',
    label: 'OLIX REEF',
    url: 'https://olixtests.online',
    description: 'E-commerce website',
    longDescription:
      'OLIX REEF è il mio e-commerce in produzione su olixtests.online. Frontend custom, backend PHP su MariaDB, hosting Apache. Design realizzato in Figma prima della build.',
    tech: ['PHP', 'MariaDB', 'Apache', 'Figma'],
    color: '#60a5fa',
  },
  {
    id: 'paypal',
    label: 'PAYPAL',
    url: 'https://paypal.me/olixyt',
    description: 'Supportami con un caffè',
    longDescription:
      "Se uno dei miei script ti è stato utile e vuoi offrirmi un caffè, qui c'è il mio PayPal personale. Ogni contributo aiuta a tenere vivi i side project open source.",
    tech: ['Coffee', 'Thanks', 'Support'],
    color: '#fbbf24',
  },
];
