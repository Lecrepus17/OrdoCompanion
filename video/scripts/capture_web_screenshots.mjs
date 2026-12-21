import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const VIDEO_DIR = path.resolve(__dirname, '..');
const ROOT_DIR = path.resolve(VIDEO_DIR, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PACKS_DIR = path.join(ROOT_DIR, 'data', 'packs');
const SCREENSHOTS_OUT = path.join(VIDEO_DIR, 'public', 'screenshots');
const DOCS_SCREENSHOTS = path.join(ROOT_DIR, 'docs', 'screenshots');

const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const HTTP_PORT = 4179;
const CDP_PORT = 9229;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];

      // Rota temporária local para hidratar os 11 packs curados no IndexedDB durante a captura
      if (urlPath.startsWith('/__demo_packs/')) {
        const relName = path.basename(decodeURIComponent(urlPath.slice('/__demo_packs/'.length)));
        const packPath = path.join(PACKS_DIR, relName);
        if (
          packPath.startsWith(PACKS_DIR) &&
          relName.endsWith('.json') &&
          fs.existsSync(packPath) &&
          fs.statSync(packPath).isFile()
        ) {
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          fs.createReadStream(packPath).pipe(res);
          return;
        }
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);

      if (!filePath.startsWith(DIST_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        const htmlPath = `${filePath}.html`;
        if (fs.existsSync(htmlPath) && fs.statSync(htmlPath).isFile()) {
          filePath = htmlPath;
        } else {
          filePath = path.join(DIST_DIR, 'index.html');
        }
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(HTTP_PORT, '127.0.0.1', () => resolve(server));
  });
}

async function waitForCdpTarget() {
  for (let i = 0; i < 40; i++) {
    try {
      const resp = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      if (resp.ok) {
        const targets = await resp.json();
        const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Chrome CDP target did not become ready in time.');
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) {
          reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        } else {
          resolve(msg.result);
        }
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evalExpr(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'Runtime evaluation error'
      );
    }
    return res.result?.value;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

function buildDemoState() {
  const now = new Date().toISOString();
  const bookIds = [
    'livro_base',
    'sobrevivendo_ao_horror',
    'arquivos_secretos_01',
    'arquivos_secretos_02',
    'arquivos_secretos_03',
    'arquivos_secretos_04',
    'arquivos_secretos_05',
    'arquivos_secretos_06',
    'arquivos_secretos_07',
    'arquivos_secretos_09',
    'arquivos_secretos_11',
  ];

  const unlockedBooks = Object.fromEntries(
    bookIds.map((bookId) => [
      bookId,
      {
        bookId,
        unlockedAt: now,
        method: 'pdf_upload',
        localPdfStored: false,
      },
    ])
  );

  const arthur = {
    id: 'demo-arthur-cervero',
    name: 'Arthur Cervero',
    player: 'Guaxi',
    nex: 35,
    rank: 'Operador',
    originId: 'origin__livro_base__artista',
    classId: 'class__livro_base__ocultista',
    trackId: 'track__livro_base__ocultista_conduite',
    affinity: 'Sangue',
    attributes: { AGI: 2, FOR: 1, INT: 4, PRE: 4, VIG: 2 },
    pvCurrent: 36,
    pvMax: 36,
    peCurrent: 56,
    peMax: 56,
    sanCurrent: 55,
    sanMax: 55,
    useDeterminationPoints: false,
    defenseBonus: 0,
    defenseEquip: 2,
    defenseOther: 0,
    protection: 'Jaqueta Reforçada (+2)',
    resistances: 'Sangue 5',
    displacement: '9m',
    peRound: 7,
    dtRituals: 21,
    prestige: 55,
    creditLimit: 'Médio',
    skills: {
      Ocultismo: { degree: 10, bonus: 2 },
      Vontade: { degree: 10, bonus: 0 },
      Investigação: { degree: 5, bonus: 0 },
      Iniciativa: { degree: 5, bonus: 0 },
      Percepção: { degree: 5, bonus: 0 },
      Reflexos: { degree: 5, bonus: 0 },
      Intuição: { degree: 5, bonus: 0 },
      Artes: { degree: 5, bonus: 0 },
    },
    attacks: [
      {
        id: 'atk-adaga-arthur',
        name: 'Adaga Cerimonial',
        test: 'Luta (1d20+5)',
        skillName: 'Luta',
        attackBonus: 0,
        damage: '1d4+1',
        critical: '19/x2',
        range: 'Corpo a corpo',
        special: 'Corte • Ritualística',
      },
      {
        id: 'atk-pistola-arthur',
        name: 'Pistola Tática — Rubra',
        test: 'Pontaria (2d20+5)',
        skillName: 'Pontaria',
        attackBonus: 2,
        damage: '2d12',
        critical: '16/x3',
        range: 'Curto',
        special: 'Balístico • Mira Laser • Calibre Grosso • Dum Dum',
      },
    ],
    abilities: [
      {
        id: 'ab-ampliar',
        name: 'Ampliar Ritual',
        cost: '+2 PE',
        originPage: 'Conduíte NEX 10% • p. 33',
        description: 'Aumenta o alcance de um ritual em um passo ou dobra sua área de efeito.',
        type: 'habilidade',
      },
      {
        id: 'ab-descarnar',
        name: 'Descarnar',
        cost: '3 PE',
        originPage: 'Livro Base v1.3 • p. 131',
        description: 'Causa 6d8 de dano de Sangue e hemorragia severa no alvo.',
        type: 'ritual',
      },
      {
        id: 'ab-cicatrizacao',
        name: 'Cicatrização',
        cost: '1 PE',
        originPage: 'Livro Base v1.3 • p. 129',
        description: 'Acelera a regeneração celular curando 3d8+3 PV no alvo tocado.',
        type: 'ritual',
      },
      {
        id: 'ab-eletrocussao',
        name: 'Eletrocussão',
        cost: '1 PE',
        originPage: 'Livro Base v1.3 • p. 133',
        description: 'Descarrega energia causando 3d6 de dano de Energia e deixando vulnerável.',
        type: 'ritual',
      },
    ],
    inventory: [
      {
        id: 'inv-1',
        name: 'Componentes Ritualísticos (Sangue)',
        category: '0',
        spaces: 1,
        equipped: true,
      },
      {
        id: 'inv-2',
        name: 'Vestimenta de Ocultismo (+2)',
        category: 'I',
        spaces: 1,
        equipped: true,
        itemType: 'vestimenta',
        skillBonus: 2,
        targetSkill: 'Ocultismo',
      },
      {
        id: 'inv-3',
        name: 'Bandoleira Tática',
        category: 'I',
        spaces: 1,
        equipped: true,
      },
    ],
    entityIds: [],
    notes: 'Agente da Ordo Realitas • Equipe E',
    updatedAt: now,
  };

  const veronica = {
    id: 'demo-veronica-dias',
    name: 'Agente Verônica Dias',
    player: 'Visitante',
    nex: 15,
    rank: 'Operador',
    originId: '',
    classId: 'class__livro_base__combatente',
    trackId: '',
    affinity: 'Nenhum',
    attributes: { AGI: 2, FOR: 2, INT: 1, PRE: 2, VIG: 2 },
    pvCurrent: 32,
    pvMax: 32,
    peCurrent: 12,
    peMax: 12,
    sanCurrent: 18,
    sanMax: 18,
    useDeterminationPoints: false,
    defenseBonus: 0,
    defenseEquip: 5,
    defenseOther: 0,
    protection: 'Proteção Leve (+5)',
    resistances: '',
    displacement: '9m',
    peRound: 3,
    dtRituals: 15,
    prestige: 20,
    creditLimit: 'Médio',
    skills: {
      Luta: { degree: 5, bonus: 0 },
      Pontaria: { degree: 5, bonus: 0 },
      Fortitude: { degree: 5, bonus: 0 },
      Reflexos: { degree: 5, bonus: 0 },
      Investigação: { degree: 5, bonus: 0 },
      Percepção: { degree: 5, bonus: 0 },
    },
    attacks: [
      {
        id: 'atk-pistola-veronica',
        name: 'Pistola Tática',
        test: 'Pontaria (2d20+5)',
        skillName: 'Pontaria',
        damage: '1d12',
        critical: '18/x2',
        range: 'Curto',
        special: 'Balístico',
      },
    ],
    abilities: [],
    inventory: [
      { id: 'inv-v-1', name: 'Proteção Leve', category: 'I', spaces: 2, equipped: true },
      { id: 'inv-v-2', name: 'Pistola Tática', category: 'I', spaces: 1, equipped: true },
    ],
    entityIds: [],
    notes: 'Operadora de campo — Equipe E',
    updatedAt: now,
  };

  const customWeapons = [
    {
      id: 'wpn-demo-pistola',
      name: 'Pistola Tática — Rubra',
      baseWeaponName: 'Pistola',
      weaponType: 'Arma de Fogo',
      proficiency: 'Tática',
      handedness: 'Leve',
      baseDamage: '1d12',
      baseCritical: '18/x2',
      baseRange: 'Curto',
      baseDamageType: 'Balístico',
      baseSpaces: 1,
      baseCategory: 'I',
      ammoType: 'Balas curtas',
      baseAmmoCategory: '0',
      ammoCategory: 'I',
      ammoName: 'Balas curtas (Dum Dum)',
      modifications: ['mira_laser', 'calibre_grosso', 'dum_dum'],
      finalDamage: '2d12',
      finalCritical: '16/x3',
      finalRange: 'Curto',
      finalCategory: 'III',
      weaponCategory: 'III',
      finalSpaces: 1,
      attackBonus: 2,
      damageBonus: 0,
      element: 'Sangue',
      specialRules: 'Mira Laser (+2 margem) • Calibre Grosso (+1 dado) • Dum Dum (+1 mult.)',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'wpn-demo-katana',
      name: 'Katana Sanguinária',
      baseWeaponName: 'Katana',
      weaponType: 'Corpo a Corpo',
      proficiency: 'Tática',
      handedness: 'Duas Mãos',
      baseDamage: '1d10',
      baseCritical: '19/x2',
      baseRange: 'Corpo a corpo',
      baseDamageType: 'Corte',
      baseSpaces: 2,
      baseCategory: 'I',
      ammoType: 'Nenhuma',
      modifications: ['cruel', 'sanguinaria'],
      finalDamage: '1d10+2',
      finalCritical: '19/x2',
      finalRange: 'Corpo a corpo',
      finalCategory: 'IV',
      weaponCategory: 'IV',
      finalSpaces: 2,
      attackBonus: 0,
      damageBonus: 2,
      element: 'Sangue',
      specialRules: 'Cruel (+2 dano) • Sanguinária (sangramento cumulativo em acertos)',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'wpn-demo-fuzil',
      name: 'Fuzil de Assalto Tático',
      baseWeaponName: 'Fuzil de assalto',
      weaponType: 'Arma de Fogo',
      proficiency: 'Tática',
      handedness: 'Duas Mãos',
      baseDamage: '2d10',
      baseCritical: '19/x3',
      baseRange: 'Médio',
      baseDamageType: 'Balístico',
      baseSpaces: 2,
      baseCategory: 'II',
      ammoType: 'Balas longas',
      baseAmmoCategory: 'I',
      ammoCategory: 'I',
      ammoName: 'Balas longas',
      modifications: ['alongada', 'compensador'],
      finalDamage: '2d10',
      finalCritical: '19/x3',
      finalRange: 'Médio',
      finalCategory: 'IV',
      weaponCategory: 'IV',
      finalSpaces: 2,
      attackBonus: 2,
      damageBonus: 0,
      element: 'Nenhum',
      specialRules: 'Alongada (+2 ataque) • Compensador (anula penalidade de rajada)',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const campaigns = [
    {
      id: 'camp-demo-sinal-vermelho',
      title: 'Operação: Sinal Vermelho',
      subtitle: 'Investigação em estação ferroviária abandonada',
      description: 'Relatos de desaparecimentos e distorções de áudio na antiga Estação Central.',
      masterNotes: 'Manter a tensão crescente; revelar o Existido somente após o blecaute.',
      threatLevel: 'Veterano',
      recommendedRank: 'Operador',
      stories: [
        {
          id: 'scene-1',
          title: 'Plataforma Subterrânea B',
          summary: 'Os alto-falantes emitem chiados rítmicos enquanto a temperatura cai drasticamente.',
          details: 'Símbolos recentes de Sangue foram riscados nas paredes de concreto atrás dos painéis.',
          clues: [
            { id: 'c1', text: 'Bilhete rasgado com data de 1998 e assinatura da Ordo.', isFound: true },
            { id: 'c2', text: 'Fita cassete contendo gravação de um ritual de Medo.', isFound: false },
          ],
          isCompleted: false,
          order: 1,
        },
        {
          id: 'scene-2',
          title: 'Cabine de Controle',
          summary: 'Alavancas travadas e um monitor CRT ainda piscando com coordenadas.',
          details: 'Permite restaurar a energia da ala oeste mediante teste de Tecnologia DT 20.',
          clues: [
            { id: 'c3', text: 'Registro de manutenção assinado pelo agente desaparecido.', isFound: true },
          ],
          isCompleted: false,
          order: 2,
        },
      ],
      monsters: [
        {
          id: 'mon-demo-zumbi',
          name: 'Zumbi de Sangue Bestial',
          vd: 100,
          pvCurrent: 138,
          pvMax: 160,
          defense: 23,
          element: 'Sangue',
          disturbingPresence: 'DT 20 • 4d6 mental',
          displacement: '12m',
          attacks: 'Garras (2x) 2d10+10 corte • Mordida 2d8+10 perfuração',
          abilities: 'Instinto Predatório • Afinidade com Sangue',
        },
        {
          id: 'mon-demo-existido',
          name: 'Existido',
          vd: 20,
          pvCurrent: 36,
          pvMax: 36,
          defense: 13,
          element: 'Conhecimento',
          disturbingPresence: 'DT 15 • 2d6 mental',
          displacement: '9m',
          attacks: 'Pancada 1d4+1 impacto',
          abilities: 'Brilho Enlouquecedor • Inscrições pelo corpo',
        },
      ],
      agents: [
        {
          id: 'agl-arthur',
          sourceType: 'local_char',
          characterSheet: arthur,
          originalPlayerName: 'Guaxi',
          linkedAt: now,
          lastSyncedAt: now,
        },
        {
          id: 'agl-veronica',
          sourceType: 'local_char',
          characterSheet: veronica,
          originalPlayerName: 'Visitante',
          linkedAt: now,
          lastSyncedAt: now,
        },
      ],
      initiatives: [
        { id: 'init-1', name: 'Arthur Cervero', type: 'agent', refId: 'agl-arthur', initiative: 21 },
        { id: 'init-2', name: 'Zumbi de Sangue Bestial', type: 'monster', refId: 'mon-demo-zumbi', initiative: 18 },
        { id: 'init-3', name: 'Agente Verônica Dias', type: 'agent', refId: 'agl-veronica', initiative: 14 },
        { id: 'init-4', name: 'Existido', type: 'monster', refId: 'mon-demo-existido', initiative: 9 },
      ],
      currentTurnIndex: 0,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const profile = {
    playerName: 'Guaxi',
    rolePreference: 'Jogador',
    defaultTheme: 'dark',
  };

  const aiConfig = {
    provider: 'offline',
    apiKey: '',
    model: 'offline-rag',
    temperature: 0.4,
    offlineFallback: true,
    relicPersona: 'diabo',
    roleplayMode: false,
  };

  const aiHistory = [
    {
      id: 'msg-user-1',
      role: 'user',
      content: 'Qual o cálculo da DT de rituais e como potencializar o ritual Descarnar no NEX 35%?',
      timestamp: '01:15',
    },
    {
      id: 'msg-ai-1',
      role: 'assistant',
      relicPersona: 'diabo',
      content:
        'O sangue ferve, mortal! Aqui estão as regras canônicas exatas do **Livro Base v1.3**:\n\n' +
        '• **DT de Rituais**: `10 + Limite de PE/turno + PRE`. Em **NEX 35%**, seu limite é **7 PE/turno**. Com **PRE 4**, sua DT é **21** *(Livro Base, pág. 121)*.\n' +
        '• **Descarnar (Sangue • 2º Círculo)**: causa **6d8 de dano** (metade corte, metade Sangue) e hemorragia severa *(pág. 131)*.\n' +
        '• **Discente (+3 PE)**: eleva o dano brutal para **10d8** e aplica **2d8 de sangramento contínuo**.',
      timestamp: '01:15',
      citations: [
        { bookId: 'livro_base', bookTitle: 'Livro Base', pageNumber: 121, section: 'Conjurando Rituais' },
        { bookId: 'livro_base', bookTitle: 'Livro Base', pageNumber: 131, section: 'Descarnar' },
      ],
      suggestedActions: [
        {
          type: 'open_book',
          label: 'Abrir Livro Base p. 131',
          payload: { bookId: 'livro_base', pageNumber: 131 },
        },
        {
          type: 'roll_dice',
          label: 'Rolar 6d8 (Descarnar)',
          payload: { formula: '6d8' },
        },
      ],
    },
  ];

  const aiConversationsStore = {
    activeConversationId: 'conv-demo-1',
    conversations: [
      {
        id: 'conv-demo-1',
        title: 'DT e Descarnar (NEX 35%)',
        messages: aiHistory,
        createdAt: now,
        updatedAt: now,
        relicPersona: 'diabo',
        agentId: 'demo-arthur-cervero',
      },
    ],
  };

  const onboarding = {
    completed: true,
    skipped: false,
    completedAt: now,
  };

  return {
    unlockedBooks,
    characters: [arthur, veronica],
    customWeapons,
    campaigns,
    profile,
    aiConfig,
    aiHistory,
    aiConversationsStore,
    onboarding,
  };
}

const CLICK_BY_TEXT_FN = `
function clickByText(needle, exact = false) {
  const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim();
  const target = norm(needle).toLowerCase();
  const els = Array.from(document.querySelectorAll('button, [role="button"], a, div, span'));
  const matches = els.filter((el) => {
    const txt = norm(el.innerText || el.textContent);
    if (!txt) return false;
    return exact ? txt.toLowerCase() === target : txt.toLowerCase().includes(target);
  });
  matches.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);
  for (const el of matches) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      el.click();
      return norm(el.innerText || el.textContent);
    }
  }
  return null;
}
`;

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error(`dist/ not found at ${DIST_DIR}`);
  }
  if (!fs.existsSync(CHROME_PATH)) {
    throw new Error(`Chrome not found at ${CHROME_PATH}`);
  }

  fs.mkdirSync(SCREENSHOTS_OUT, { recursive: true });
  fs.mkdirSync(DOCS_SCREENSHOTS, { recursive: true });
  const tempUserDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ordo-cdp-'));
  const server = await startStaticServer();
  let chrome = null;
  let client = null;

  try {
    chrome = spawn(
      CHROME_PATH,
      [
        '--headless=new',
        `--remote-debugging-port=${CDP_PORT}`,
        `--user-data-dir=${tempUserDir}`,
        '--disable-gpu',
        '--no-sandbox',
        '--hide-scrollbars',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        `http://127.0.0.1:${HTTP_PORT}/`,
      ],
      { stdio: 'ignore' }
    );

    const target = await waitForCdpTarget();
    client = new CdpClient(target.webSocketDebuggerUrl);
    await client.send('Page.enable');
    await client.send('Runtime.enable');

    await sleep(2000);
    const demo = buildDemoState();
    const hasLocalPacks = fs.existsSync(path.join(PACKS_DIR, 'manifest.json'));

    if (hasLocalPacks) {
      console.log('Hydrating all 11 curated packs into IndexedDB...');
      const hydrateRes = await client.evalExpr(`
        (async () => {
          const manifestRes = await fetch('/__demo_packs/manifest.json');
          const manifest = await manifestRes.json();
          const packsObj = manifest.packs || {};
          const bookIds = Object.keys(packsObj);
          const db = await new Promise((resolve, reject) => {
            const req = indexedDB.open('ordo_companion_curated_packs_db_v1', 1);
            req.onupgradeneeded = () => {
              const d = req.result;
              if (!d.objectStoreNames.contains('curated_packs')) {
                d.createObjectStore('curated_packs', { keyPath: 'bookId' });
              }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
          });
          const now = new Date().toISOString();
          const metaMap = {};
          let totalEntities = 0;
          let totalPages = 0;
          for (const bookId of bookIds) {
            const meta = packsObj[bookId];
            const packRes = await fetch('/__demo_packs/' + encodeURIComponent(meta.packFile));
            const pack = await packRes.json();
            await new Promise((resolve, reject) => {
              const tx = db.transaction('curated_packs', 'readwrite');
              tx.objectStore('curated_packs').put({ bookId, pack, installedAt: now });
              tx.oncomplete = () => resolve();
              tx.onerror = () => reject(tx.error);
            });
            metaMap[bookId] = {
              bookId,
              packVersion: pack.packVersion || meta.packVersion || '1',
              packSource: 'curated_server',
              installedAt: now,
              entityCount: (pack.entities || []).length,
              pageCount: (pack.pages || []).length,
              contentSha256: pack.contentSha256 || meta.contentSha256,
            };
            totalEntities += metaMap[bookId].entityCount;
            totalPages += metaMap[bookId].pageCount;
          }
          localStorage.setItem('@ordem_paranormal:curated_packs_meta_v1', JSON.stringify(metaMap));
          db.close();
          return { count: bookIds.length, totalEntities, totalPages };
        })()
      `);
      console.log('IndexedDB hydrated:', hydrateRes);
    } else {
      console.warn('data/packs/manifest.json not found — running with core seed only.');
    }

    async function setViewportAndStorage(width, height, scale, themeId, routePath) {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: scale,
        mobile: width < 600,
      });

      await client.evalExpr(`
        (() => {
          localStorage.setItem('@ordem_paranormal:onboarding_completed_v1', ${JSON.stringify(
            JSON.stringify(demo.onboarding)
          )});
          localStorage.setItem('@ordem_paranormal:unlocked_books_v1', ${JSON.stringify(
            JSON.stringify(demo.unlockedBooks)
          )});
          localStorage.setItem('@ordem_paranormal:characters_v1', ${JSON.stringify(
            JSON.stringify(demo.characters)
          )});
          localStorage.setItem('@ordem_paranormal:custom_weapons_v1', ${JSON.stringify(
            JSON.stringify(demo.customWeapons)
          )});
          localStorage.setItem('@ordem_paranormal:campaigns_v1', ${JSON.stringify(
            JSON.stringify(demo.campaigns)
          )});
          localStorage.setItem('@ordem_paranormal:user_profile_v1', ${JSON.stringify(
            JSON.stringify({ ...demo.profile, defaultTheme: themeId })
          )});
          localStorage.setItem('@ordem_paranormal:ai_config_v1', ${JSON.stringify(
            JSON.stringify(demo.aiConfig)
          )});
          localStorage.setItem('@ordem_paranormal:ai_chat_history_v1', ${JSON.stringify(
            JSON.stringify(demo.aiHistory)
          )});
          localStorage.setItem('@ordem_paranormal:ai_conversations_v2', ${JSON.stringify(
            JSON.stringify(demo.aiConversationsStore)
          )});
          localStorage.setItem('@guia_ordem_theme_id', ${JSON.stringify(themeId)});
        })()
      `);

      await client.send('Page.navigate', {
        url: `http://127.0.0.1:${HTTP_PORT}${routePath}`,
      });
      await sleep(2400);
    }

    async function saveScreenshot(dir, fileName) {
      const { data } = await client.send('Page.captureScreenshot', {
        format: 'png',
      });
      const outPath = path.join(dir, fileName);
      fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
      const rel = path.relative(ROOT_DIR, outPath).replace(/\\/g, '/');
      console.log(`Saved ${rel} (${Math.round(fs.statSync(outPath).size / 1024)} KB)`);
    }

    async function openThemeModal() {
      const clicked = await client.evalExpr(`
        (() => {
          const btn = document.querySelector('[aria-label="Trocar Tema"]');
          if (btn) { btn.click(); return 'aria-label'; }
          return null;
        })()
      `);
      console.log('Opened theme modal:', clicked);
      await sleep(700);
    }

    async function performDiceRoll() {
      await client.evalExpr(`
        (() => {
          ${CLICK_BY_TEXT_FN}
          clickByText('4d20', true);
          clickByText('Veterano (+10)');
        })()
      `);
      await sleep(350);
      await client.evalExpr(`
        (() => {
          ${CLICK_BY_TEXT_FN}
          return clickByText('Rolar Teste');
        })()
      `);
      await sleep(900);
    }

    async function openPrintPreview() {
      await client.evalExpr(`
        (() => {
          ${CLICK_BY_TEXT_FN}
          return clickByText('Arthur Cervero');
        })()
      `);
      await sleep(1000);
      const clickedPrint = await client.evalExpr(`
        (() => {
          ${CLICK_BY_TEXT_FN}
          return clickByText('Imprimir Ficha');
        })()
      `);
      console.log('Clicked print:', clickedPrint);
      await sleep(2200);
      return await client.evalExpr(`
        (() => {
          const iframe = document.querySelector('iframe');
          if (!iframe) return false;
          const rect = iframe.getBoundingClientRect();
          return rect.width > 200 && rect.height > 200;
        })()
      `);
    }

    const onlyBooks = process.argv.includes('--only=books');

    if (onlyBooks) {
      console.log('\n--- Recapturing only books screenshots (2 images) ---');
      await setViewportAndStorage(1280, 800, 2, 'medo', '/books');
      await saveScreenshot(SCREENSHOTS_OUT, 'desktop-livros.png');

      await setViewportAndStorage(1280, 720, 1, 'medo', '/books');
      await sleep(500);
      await saveScreenshot(DOCS_SCREENSHOTS, '08-acervo-livros.png');
      console.log('\nBooks screenshots recaptured successfully!');
      return;
    }

    // ====================================================
    // PARTE A: VIDEO PROMOCIONAL (9 imagens 2x Retina)
    // ====================================================
    console.log('\n--- Capturing video/public/screenshots/ (9 images) ---');

    await setViewportAndStorage(390, 844, 2, 'dark', '/');
    await saveScreenshot(SCREENSHOTS_OUT, 'mobile-compendio.png');

    await setViewportAndStorage(390, 844, 2, 'dark', '/characters');
    await client.evalExpr(`(() => { ${CLICK_BY_TEXT_FN}; return clickByText('Arthur Cervero'); })()`);
    await sleep(1200);
    await saveScreenshot(SCREENSHOTS_OUT, 'mobile-agentes.png');

    await setViewportAndStorage(390, 844, 2, 'conhecimento', '/dice');
    await performDiceRoll();
    await saveScreenshot(SCREENSHOTS_OUT, 'mobile-dados.png');

    await setViewportAndStorage(390, 844, 2, 'dark', '/');
    await openThemeModal();
    await saveScreenshot(SCREENSHOTS_OUT, 'mobile-temas.png');

    await setViewportAndStorage(1280, 800, 2, 'dark', '/');
    await client.evalExpr(`(() => { ${CLICK_BY_TEXT_FN}; return clickByText('1 coluna'); })()`);
    await sleep(600);
    await saveScreenshot(SCREENSHOTS_OUT, 'desktop-compendio.png');

    await setViewportAndStorage(1280, 800, 2, 'medo', '/books');
    await saveScreenshot(SCREENSHOTS_OUT, 'desktop-livros.png');

    await setViewportAndStorage(1280, 800, 2, 'dark', '/weapons');
    await sleep(500);
    await saveScreenshot(SCREENSHOTS_OUT, 'desktop-armaria.png');

    await setViewportAndStorage(1280, 800, 2, 'dark', '/oracle');
    await sleep(600);
    await saveScreenshot(SCREENSHOTS_OUT, 'desktop-glitch.png');

    await setViewportAndStorage(1100, 880, 2, 'dark', '/characters');
    const pdfOkVideo = await openPrintPreview();
    console.log('Video PDF preview iframe visible:', pdfOkVideo);
    await saveScreenshot(SCREENSHOTS_OUT, 'desktop-ficha-pdf.png');

    // ====================================================
    // PARTE B: GALERIA README (10 imagens em docs/screenshots/)
    // ====================================================
    console.log('\n--- Capturing docs/screenshots/ (10 images) ---');

    // 01 - Compêndio (1280x720 @1x, 2 colunas)
    await setViewportAndStorage(1280, 720, 1, 'dark', '/');
    await client.evalExpr(`(() => { ${CLICK_BY_TEXT_FN}; return clickByText('1 coluna'); })()`);
    await sleep(600);
    await saveScreenshot(DOCS_SCREENSHOTS, '01-compendio.png');

    // 02 - Ficha do Agente (Arthur Cervero)
    await setViewportAndStorage(1280, 720, 1, 'dark', '/characters');
    await client.evalExpr(`(() => { ${CLICK_BY_TEXT_FN}; return clickByText('Arthur Cervero'); })()`);
    await sleep(1200);
    await saveScreenshot(DOCS_SCREENSHOTS, '02-ficha-agente.png');

    // 03 - Central do Mestre & Combate
    await setViewportAndStorage(1280, 720, 1, 'dark', '/master');
    await sleep(600);
    const clickedCamp = await client.evalExpr(`(() => { ${CLICK_BY_TEXT_FN}; return clickByText('Operação: Sinal Vermelho'); })()`);
    await sleep(700);
    const clickedCombat = await client.evalExpr(`(() => { ${CLICK_BY_TEXT_FN}; return clickByText('Combate'); })()`);
    console.log('Master screen actions:', { clickedCamp, clickedCombat });
    await sleep(700);
    await saveScreenshot(DOCS_SCREENSHOTS, '03-central-mestre.png');

    // 04 - Armaria
    await setViewportAndStorage(1280, 720, 1, 'dark', '/weapons');
    await sleep(500);
    await saveScreenshot(DOCS_SCREENSHOTS, '04-armaria.png');

    // 05 - Mesa Virtual VTT
    await setViewportAndStorage(1280, 720, 1, 'dark', '/table');
    await sleep(600);
    const startedDemoVtt = await client.evalExpr(`(() => { ${CLICK_BY_TEXT_FN}; return clickByText('Iniciar Mesa de Demonstração'); })()`);
    console.log('VTT demo room:', startedDemoVtt);
    await sleep(1400);
    await client.evalExpr(`(() => { ${CLICK_BY_TEXT_FN}; return clickByText('Combate'); })()`);
    await sleep(600);
    await client.evalExpr(`(() => { ${CLICK_BY_TEXT_FN}; return clickByText('Rolar Minha Iniciativa'); })()`);
    await sleep(700);
    await saveScreenshot(DOCS_SCREENSHOTS, '05-mesa-virtual.png');

    // 06 - G.L.I.T.C.H. IA Paranormal (1280x800 para exibir pergunta + resposta completas)
    await setViewportAndStorage(1280, 800, 1, 'dark', '/oracle');
    await sleep(600);
    await saveScreenshot(DOCS_SCREENSHOTS, '06-glitch-ia.png');

    // 07 - Rolador de Dados
    await setViewportAndStorage(1280, 720, 1, 'conhecimento', '/dice');
    await performDiceRoll();
    await saveScreenshot(DOCS_SCREENSHOTS, '07-rolador-dados.png');

    // 08 - Acervo de Livros
    await setViewportAndStorage(1280, 720, 1, 'medo', '/books');
    await sleep(500);
    await saveScreenshot(DOCS_SCREENSHOTS, '08-acervo-livros.png');

    // 09 - Temas Paranormais (vertical 480x820 @1x)
    await setViewportAndStorage(480, 820, 1, 'dark', '/');
    await openThemeModal();
    await saveScreenshot(DOCS_SCREENSHOTS, '09-temas-paranormais.png');

    // 10 - Exportação PDF Oficial (1040x880 @1x)
    await setViewportAndStorage(1040, 880, 1, 'dark', '/characters');
    const pdfOkDocs = await openPrintPreview();
    console.log('Docs PDF preview iframe visible:', pdfOkDocs);
    await saveScreenshot(DOCS_SCREENSHOTS, '10-exportacao-pdf.png');

    console.log('\nAll 19 screenshots captured successfully!');
  } finally {
    if (client) client.close();
    if (chrome && !chrome.killed) {
      try {
        chrome.kill('SIGKILL');
      } catch {
        // ignore
      }
    }
    server.close();
    try {
      fs.rmSync(tempUserDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

main().catch((err) => {
  console.error('Screenshot capture failed:', err);
  process.exit(1);
});
