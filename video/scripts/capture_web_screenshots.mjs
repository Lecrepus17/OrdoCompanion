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
      let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);

      if (!filePath.startsWith(DIST_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        // Check .html variant or SPA fallback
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
        method: 'master_code',
        localPdfStored: true,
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
        id: 'atk-descarnar',
        name: 'Ritual Descarnar',
        test: 'Ocultismo (4d20+12)',
        skillName: 'Ocultismo',
        damage: '6d8',
        critical: '20/x2',
        range: 'Toque',
        special: 'Sangue • 2º Círculo • DT 21',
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
      timestamp: now,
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
      timestamp: now,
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

  return { unlockedBooks, characters: [arthur], profile, aiConfig, aiHistory };
}

const CLICK_BY_TEXT_FN = `
function clickByText(needle, exact = false) {
  const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim();
  const target = norm(needle).toLowerCase();
  const els = Array.from(document.querySelectorAll('button, [role="button"], a, div, span'));
  // Prefer smallest clickable / matching leaf first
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

    // Wait initial app mount and seed localStorage
    await sleep(2200);
    const demo = buildDemoState();

    async function setViewportAndStorage(width, height, themeId, routePath) {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 2,
        mobile: width < 600,
      });

      await client.evalExpr(`
        (() => {
          localStorage.setItem('@ordem_paranormal:unlocked_books_v1', ${JSON.stringify(
            JSON.stringify(demo.unlockedBooks)
          )});
          localStorage.setItem('@ordem_paranormal:characters_v1', ${JSON.stringify(
            JSON.stringify(demo.characters)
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
          localStorage.setItem('@guia_ordem_theme_id', ${JSON.stringify(themeId)});
        })()
      `);

      await client.send('Page.navigate', {
        url: `http://127.0.0.1:${HTTP_PORT}${routePath}`,
      });
      await sleep(2200);
    }

    async function saveScreenshot(fileName) {
      const { data } = await client.send('Page.captureScreenshot', {
        format: 'png',
      });
      const outPath = path.join(SCREENSHOTS_OUT, fileName);
      fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
      console.log(`Saved ${fileName} (${Math.round(fs.statSync(outPath).size / 1024)} KB)`);
    }

    // 1. Mobile Compendio (390x844 @2x, dark)
    await setViewportAndStorage(390, 844, 'dark', '/');
    await saveScreenshot('mobile-compendio.png');

    // 2. Mobile Agentes - Arthur Cervero (390x844 @2x, dark)
    await setViewportAndStorage(390, 844, 'dark', '/characters');
    const clickedChar = await client.evalExpr(`
      (() => {
        ${CLICK_BY_TEXT_FN}
        return clickByText('Arthur Cervero');
      })()
    `);
    console.log('Clicked character:', clickedChar);
    await sleep(1200);
    await saveScreenshot('mobile-agentes.png');

    // 3. Mobile Dados (390x844 @2x, conhecimento)
    await setViewportAndStorage(390, 844, 'conhecimento', '/dice');
    const diceStatus = await client.evalExpr(`
      (() => {
        ${CLICK_BY_TEXT_FN}
        const a = clickByText('4d20', true);
        const b = clickByText('Veterano (+10)');
        return { a, b };
      })()
    `);
    await sleep(350);
    const rolled = await client.evalExpr(`
      (() => {
        ${CLICK_BY_TEXT_FN}
        return clickByText('Rolar Teste');
      })()
    `);
    console.log('Dice actions:', diceStatus, 'rolled:', rolled);
    await sleep(900);
    await saveScreenshot('mobile-dados.png');

    // 4. Desktop Compendio (1280x800 @2x, dark, 2 colunas)
    await setViewportAndStorage(1280, 800, 'dark', '/');
    await client.evalExpr(`
      (() => {
        ${CLICK_BY_TEXT_FN}
        return clickByText('1 coluna');
      })()
    `);
    await sleep(600);
    await saveScreenshot('desktop-compendio.png');

    // 5. Desktop Livros (1280x800 @2x, medo)
    await setViewportAndStorage(1280, 800, 'medo', '/books');
    await saveScreenshot('desktop-livros.png');

    // 6. Desktop G.L.I.T.C.H. Paranormal (1280x800 @2x, dark)
    await setViewportAndStorage(1280, 800, 'dark', '/oracle');
    await sleep(600);
    await saveScreenshot('desktop-glitch.png');

    // 7. Desktop Ficha PDF (1100x880 @2x, dark)
    await setViewportAndStorage(1100, 880, 'dark', '/characters');
    await client.evalExpr(`
      (() => {
        ${CLICK_BY_TEXT_FN}
        return clickByText('Arthur Cervero');
      })()
    `);
    await sleep(900);
    const clickedPrint = await client.evalExpr(`
      (() => {
        ${CLICK_BY_TEXT_FN}
        return clickByText('Imprimir Ficha');
      })()
    `);
    console.log('Clicked print:', clickedPrint);
    await sleep(1600);
    const hasIframeContent = await client.evalExpr(`
      (() => {
        const iframe = document.querySelector('iframe');
        if (!iframe) return false;
        const rect = iframe.getBoundingClientRect();
        return rect.width > 200 && rect.height > 200;
      })()
    `);
    console.log('PDF print preview iframe visible:', hasIframeContent);
    if (hasIframeContent) {
      await saveScreenshot('desktop-ficha-pdf.png');
    } else {
      fs.copyFileSync(
        path.join(DOCS_SCREENSHOTS, '10-exportacao-pdf.png'),
        path.join(SCREENSHOTS_OUT, 'desktop-ficha-pdf.png')
      );
      console.log('Copied fallback 10-exportacao-pdf.png -> desktop-ficha-pdf.png');
    }

    // 8. Copy curated screenshots from docs/screenshots/
    const curatedCopies = [
      ['04-armaria.png', 'desktop-armaria.png'],
      ['09-temas-paranormais.png', 'mobile-temas.png'],
    ];
    for (const [srcName, dstName] of curatedCopies) {
      const srcPath = path.join(DOCS_SCREENSHOTS, srcName);
      const dstPath = path.join(SCREENSHOTS_OUT, dstName);
      fs.copyFileSync(srcPath, dstPath);
      console.log(`Copied ${srcName} -> ${dstName}`);
    }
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
