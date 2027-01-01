export interface ImageMotionConfig {
  zoomFrom?: number;
  zoomTo?: number;
  panYFrom?: number;
  panYTo?: number;
  objectPosition?: string;
  fit?: 'cover' | 'contain';
}

export interface SceneCopy {
  id: string;
  chapter?: string;
  tag: string;
  title: string;
  subtitle: string;
  clip?: string;
  image?: string;
  secondaryImage?: string;
  secondaryLabel?: string;
  highlights?: readonly string[];
  imageMotion?: ImageMotionConfig;
  durationInFrames: number; // 30fps
  accentColor: string;
  showFloatingCta?: boolean;
  screenType?: 'home' | 'compendio' | 'agentes' | 'dados' | 'armaria' | 'oraculo';
  device?: 'phone' | 'desktop';
  deviceBadge?: string;
}

export const COPY = {
  appName: 'ORDO COMPANION',
  appTagline: 'O grimório tático de Ordem Paranormal',
  webAppUrl: 'ordo-companion.expo.app',
  webAppFullUrl: 'https://ordo-companion.expo.app/',
  repoReleasesUrl: 'github.com/Lecrepus17/OrdoCompanion/releases/latest',
  repoFullUrl: 'https://github.com/Lecrepus17/OrdoCompanion/releases/latest',

  // Créditos da trilha sonora
  musicCredit: '🎵 Música: Sub_Clair',
  musicAuthorBio:
    'Sub_Clair — A Kazakh music producer with over 200 million streams on music platforms. Worked with Sony, Pepsi, Lexus and other big companies.',

  // Frases oficiais definidas no plano
  highlightPhrase:
    'Feito por um fã, para a comunidade de Ordem Paranormal. Gratuito e open source.',
  ctaPhrase: 'Acesse na Web/PC ou baixe o APK Android grátis',
  ctaShort: 'Web/PC: ordo-companion.expo.app • APK no GitHub',

  // Cenas do Storyboard (1455 frames - 7*15 transições = 1350 frames = 45.0s a 30fps)
  // Sincronizado com os drops da trilha em 4.0s (frame 120) e 23.5s (frame 705)
  scenes: {
    intro: {
      id: 'intro',
      tag: ' TRANSMISSÃO INTERCEPTADA // ORDO REALITAS ',
      title: 'O Outro Lado está mais perto do que você imagina.',
      subtitle: 'SINAL PARANORMAL DETECTADO • PROTOCOLO VERÍSSIMO',
      durationInFrames: 128,
      accentColor: '#DC2626',
    },
    home: {
      id: 'home',
      chapter: '01/06',
      tag: '01 // COMPÊNDIO UNIFICADO',
      title: 'ORDO COMPANION',
      subtitle: 'O grimório tático de Ordem Paranormal no celular e no PC.',
      image: 'screenshots/mobile-compendio.png',
      imageMotion: { zoomFrom: 1.0, zoomTo: 1.045, panYFrom: 0, panYTo: -10, objectPosition: 'center top' },
      highlights: ['1.766 Entidades', '11 Livros Oficiais', 'Busca Fonética Offline'],
      durationInFrames: 165,
      accentColor: '#DC2626',
      screenType: 'home' as const,
      device: 'phone' as const,
      deviceBadge: '📱 ANDROID APK',
    },
    compendio: {
      id: 'compendio',
      chapter: '02/06',
      tag: '02 // ACERVO DE LIVROS (11 PDFs)',
      title: '11 livros oficiais indexados e offline.',
      subtitle:
        'Livro Base v1.3, Sobrevivendo ao Horror e Arquivos Secretos com leitor PDF integrado no celular e no PC.',
      image: 'screenshots/desktop-livros.png',
      imageMotion: { zoomFrom: 1.0, zoomTo: 1.04, panYFrom: 0, panYTo: -6, objectPosition: 'center top' },
      highlights: ['1.389 Páginas Indexadas', 'Leitor PDF.js + IndexedDB', 'Sumário & Anotações'],
      durationInFrames: 225,
      accentColor: '#38BDF8',
      screenType: 'compendio' as const,
      device: 'desktop' as const,
      deviceBadge: '💻 PC WEB / DESKTOP PWA',
    },
    agentes: {
      id: 'agentes',
      chapter: '03/06',
      tag: '03 // FICHAS & PDF OFICIAL',
      title: 'Fichas automáticas que viram PDF oficial',
      subtitle:
        'PV, PE, Sanidade, Pontos de Determinação (PD) e DT de rituais calculados em tempo real.',
      image: 'screenshots/mobile-agentes.png',
      imageMotion: { zoomFrom: 1.0, zoomTo: 1.045, panYFrom: 0, panYTo: -10, objectPosition: 'center top' },
      secondaryImage: 'screenshots/desktop-ficha-pdf.png',
      secondaryLabel: '📄 EXPORTAÇÃO PDF OFICIAL',
      highlights: ['Modo PD + Sanidade', 'Progressão de NEX', 'Exporta PDF Oficial'],
      durationInFrames: 232, // Transição cravada no segundo drop em 23.5s (frame 705)
      accentColor: '#E11D48',
      screenType: 'agentes' as const,
      device: 'phone' as const,
      deviceBadge: '📱 ANDROID APK',
    },
    dados: {
      id: 'dados',
      chapter: '04/06',
      tag: '04 // ROLADOR ORDEM PARANORMAL',
      title: 'Rolagens oficiais, na hora',
      subtitle:
        'Testes de perícia com maior/menor dado, margem de ameaça, crítico automático e fórmulas livres.',
      image: 'screenshots/mobile-dados.png',
      imageMotion: { zoomFrom: 1.0, zoomTo: 1.04, panYFrom: 0, panYTo: -8, objectPosition: 'center top' },
      highlights: ['Vantagem / Desvantagem', 'Margem de Ameaça', 'Fórmulas (6d8+4)'],
      durationInFrames: 165,
      accentColor: '#F59E0B',
      showFloatingCta: true,
      screenType: 'dados' as const,
      device: 'phone' as const,
      deviceBadge: '📱 ANDROID APK',
    },
    armaria: {
      id: 'armaria',
      chapter: '05/06',
      tag: '05 // ARMARIA, 10 TEMAS & 14 ESTILOS',
      title: 'Forje armas modificadas e personalize seu tema',
      subtitle:
        'Calcule passos de dano, modificações, maldições e munições — com 10 temas e 14 estilos visuais (280 combinações).',
      image: 'screenshots/desktop-armaria.png',
      imageMotion: { zoomFrom: 1.0, zoomTo: 1.03, panYFrom: 0, panYTo: 0, objectPosition: 'center center', fit: 'contain' },
      secondaryImage: 'screenshots/mobile-temas.png',
      secondaryLabel: '🎨 10 TEMAS × 14 ESTILOS',
      highlights: ['Arma & Munição Separadas', 'Maldições & Categorias', '280 Combinações Visuais'],
      durationInFrames: 195,
      accentColor: '#EF4444',
      screenType: 'armaria' as const,
      device: 'desktop' as const,
      deviceBadge: '💻 PC WEB / DESKTOP PWA',
    },
    oraculo: {
      id: 'oraculo',
      chapter: '06/06',
      tag: '06 // G.L.I.T.C.H. PARANORMAL',
      title: 'Uma IA paranormal ao seu lado',
      subtitle:
        'Consultor tático com personas das Relíquias, RAG nos 11 livros e motor 100% offline.',
      image: 'screenshots/desktop-glitch.png',
      imageMotion: { zoomFrom: 1.0, zoomTo: 1.04, panYFrom: 0, panYTo: -6, objectPosition: 'left top' },
      highlights: ['5 Personas das Relíquias', 'Cita Página do Livro', 'Motor 100% Offline'],
      durationInFrames: 165,
      accentColor: '#10B981',
      showFloatingCta: true,
      screenType: 'oraculo' as const,
      device: 'desktop' as const,
      deviceBadge: '💻 PC WEB / DESKTOP PWA',
    },
    end: {
      id: 'end',
      tag: ' PROJETO ABERTO PARA A COMUNIDADE ',
      title: 'Feito por um fã, para a comunidade de Ordem Paranormal. Gratuito e open source.',
      subtitle: 'Acesse na Web/PC ou baixe o APK Android grátis',
      durationInFrames: 180,
      accentColor: '#DC2626',
    },
  },
} as const;
