export type EntityCategory =
  | 'ritual'
  | 'power'
  | 'origin'
  | 'class'
  | 'track'
  | 'weapon'
  | 'item'
  | 'creature'
  | 'skill'
  | 'condition'
  | 'rule';

export type ParanormalElement =
  | 'Sangue'
  | 'Morte'
  | 'Conhecimento'
  | 'Energia'
  | 'Medo'
  | 'Variável'
  | 'Nenhum';

export type WeaponType = 'Corpo a corpo' | 'Disparo' | 'Fogo';
export type WeaponProficiency = 'Simples' | 'Tática' | 'Pesada';
export type WeaponHandedness = 'Uma Mão' | 'Duas Mãos' | 'Leve';

export interface CompendiumEntity {
  id: string;
  category: EntityCategory;
  subCategory: string;
  name: string;
  bookId: string;
  bookTitle: string;
  pageNumber: number;
  element: string;
  summary: string;
  description: string;
  shortDescription?: string;
  tags: string[];
  diceFormulas?: string[];

  // Ritual fields
  circle?: number;
  execution?: string;
  range?: string;
  target?: string;
  duration?: string;
  resistance?: string;
  discente?: string;
  verdadeiro?: string;
  /** Data URI (JPEG/PNG/WebP Base64 <= 48KB) opcional com o símbolo do ritual para cartas e impressão A4 */
  symbolImageUri?: string;

  // Origin fields
  trainedSkills?: string;
  powerName?: string;
  powerDescription?: string;

  // Class & Track fields
  className?: string;
  initialPV?: string;
  pvPerNex?: string;
  initialPE?: string;
  pePerNex?: string;
  initialSAN?: string;
  sanPerNex?: string;
  proficiencies?: string;

  // Power fields
  prerequisite?: string;
  affinity?: string;

  // Weapon & Item fields
  itemCategory?: string;
  damage?: string;
  critical?: string;
  damageType?: string;
  spaces?: string;
  proficiency?: string;
  handedness?: string;
  allowedWeaponTypes?: WeaponType[];
  allowedAmmoTypes?: string[];
  appliesToDescription?: string;

  // Skill & Condition fields
  baseAttribute?: 'AGI' | 'FOR' | 'INT' | 'PRE' | 'VIG';
  trainedOnly?: boolean;
  armorPenalty?: boolean;
  requiresKit?: boolean;
  conditionType?: string;

  // Creature / Threat fields
  vd?: number;
  defense?: number;
  pv?: number;
  attributes?: Record<string, string>;
  disturbingPresence?: string;
  size?: 'Minúsculo' | 'Pequeno' | 'Médio' | 'Grande' | 'Enorme' | 'Colossal';
  creatureType?: 'Criatura' | 'Pessoa' | 'Animal' | 'Relíquia';
  secondaryElements?: string[];
  senses?: { perception: string; initiative: string; vision?: string };
  saves?: { fortitude: string; reflexos: string; vontade: string };
  resistancesText?: string;
  immunitiesText?: string;
  vulnerabilitiesText?: string;
  displacement?: string;
  skillsText?: string;
  structuredAttacks?: ThreatAttackAction[];
  structuredAbilities?: ThreatAbilityEntry[];
  fearEnigma?: string;

  // User customization & PDF origin tracking flags
  sourcePdf?: string;
  isCustom?: boolean;
  isEdited?: boolean;
  updatedAt?: string;
}

export interface TocEntry {
  level: number;
  title: string;
  page: number;
}

export type BookUnlockMethod = 'pdf_upload' | 'email_code' | 'master_code' | 'custom_py' | 'cloud_sync';

export type BookPackSource = 'curated_pack' | 'local_extractor' | 'core_only';

export interface PdfChunkHashes {
  headSha256: string;
  midSha256: string;
  tailSha256: string;
}

export interface PdfPossessionProof {
  bookId: string;
  fileSize: number;
  pdfHeaderMagicValid: boolean;
  sampleSha256: string;
  chunkHashes: PdfChunkHashes;
  fullSha256?: string;
  pageCount?: number;
}

export interface CuratedBookPack {
  schemaVersion: number;
  packVersion: string;
  generatedAt: string;
  bookId: string;
  book: BookInfo;
  entityCount?: number;
  pageCount?: number;
  categoryCounts?: Partial<Record<EntityCategory, number>>;
  entities: CompendiumEntity[];
  pages: BookPage[];
  contentSha256?: string;
}

export interface CuratedPackMeta {
  bookId: string;
  packVersion: string;
  packSource: BookPackSource;
  installedAt: string;
  entityCount: number;
  pageCount: number;
  contentSha256?: string;
}

export interface CuratedPackFetchResult {
  status: 'downloaded' | 'up_to_date' | 'proof_rejected' | 'offline_or_unavailable';
  bookId: string;
  packVersion?: string;
  pack?: CuratedBookPack;
  message: string;
}

export interface UnlockedBookRecord {
  bookId: string;
  unlockedAt: string;
  method: BookUnlockMethod;
  fileName?: string;
  sha256?: string;
  localPdfStored?: boolean;
  driveFileId?: string;
  packVersion?: string;
  packSource?: BookPackSource;
  packInstalledAt?: string;
  pendingCuratedSync?: boolean;
  proof?: PdfPossessionProof;
}

export interface BookInfo {
  id: string;
  title: string;
  fileName: string;
  pageCount: number;
  toc: TocEntry[];
  isUnlocked?: boolean;
  isCustomBook?: boolean;
  unlockedAt?: string;
  unlockMethod?: BookUnlockMethod;
  localPdfAvailable?: boolean;
  driveFileId?: string;
  driveSynced?: boolean;
  hasLocalPdf?: boolean;
  pdfUrl?: string;
  packVersion?: string;
  packInstalled?: boolean;
  packSource?: BookPackSource;
  pendingCuratedSync?: boolean;
  entityCount?: number;
  defaultUnlockedEntityCount?: number;
  categoryCounts?: Partial<Record<EntityCategory, number>>;
  packContentSha256?: string;
}

export interface CatalogBookInfo extends BookInfo {
  isUnlocked: boolean;
  entityCount: number;
  unlockedEntityCount?: number;
  hasDefaultUnlockedEntities?: boolean;
  categoryCounts?: Partial<Record<EntityCategory, number>>;
  localPdfAvailable: boolean;
  driveSynced?: boolean;
  packVersion?: string;
  packInstalled?: boolean;
  packSource?: BookPackSource;
  pendingCuratedSync?: boolean;
}

export interface KnownPdfSignature {
  id: string;
  title: string;
  fileName: string;
  pageCount: number;
  fileSize: number;
  sha256: string;
  knownFileSizes?: number[];
  knownSha256s?: string[];
  aliases: string[];
  sampleKeywords: string[];
}

export interface PdfUploadResult {
  ok: boolean;
  bookId?: string;
  bookTitle?: string;
  isKnownBook?: boolean;
  extractedByPython?: boolean;
  entitiesUnlockedCount?: number;
  pagesCount?: number;
  savedOffline?: boolean;
  savedToDrive?: boolean;
  message: string;
  error?: string;
}

export interface BookPage {
  pageNumber: number;
  section: string;
  text: string;
}

export interface BookWithPages extends BookInfo {
  pages: BookPage[];
}

export type EntityClassFilter = 'Combatente' | 'Especialista' | 'Ocultista' | 'none';

export type ExcludableType =
  | 'rules'
  | 'missionStories'
  | 'creatures'
  | 'items'
  | 'weapons'
  | 'origins'
  | 'conditions'
  | 'rituals'
  | 'powers';

export interface CompendiumFilters {
  query: string;
  category: EntityCategory | 'all';
  bookId: string | 'all';
  element: string | 'all';
  circle: number | 'all';
  itemCategory: string | 'all';
  powerType?: 'all' | 'class' | 'paranormal' | 'general';
  classes?: EntityClassFilter[];
  excludedTypes?: ExcludableType[];
  minVd?: number;
  maxVd?: number;
  onlyFavorites?: boolean;
  onlyCustomOrEdited?: boolean;
  agentId?: string | 'all';
  agentFilterMode?: 'owned' | 'compatible';
  sortBy?: 'default' | 'name_asc' | 'name_desc' | 'circle_asc' | 'vd_asc' | 'vd_desc';
  executionFilter?: string | 'all';
  onlyWithDice?: boolean;
  onlyWithPageRef?: boolean;
}

export interface CompendiumSearchOptions {
  agentEntityIds?: Set<string>;
  agentSheet?: CharacterSheet;
  agentClassName?: string;
}

export interface SavedList {
  id: string;
  name: string;
  description: string;
  entityIds: string[];
  createdAt: string;
  updatedAt?: string;
}

export type TrainingDegree = 0 | 5 | 10 | 15;

export interface CharacterAttributes {
  AGI: number;
  FOR: number;
  INT: number;
  PRE: number;
  VIG: number;
}

export type CriticalDamageMode = 'multiply_dice' | 'multiply_damage' | 'ask_user';

export interface WeaponAttackContext {
  weaponName: string;
  damage: string;
  critical: string;
  damageType?: string;
  attackId?: string;
  specialRules?: string;
  normalFormula?: string;
  criticalFormula?: string;
}

export interface CharacterAttack {
  id: string;
  name: string;
  test: string; // e.g., "Pontaria (3d20+10)", "Luta (2d20+5)"
  skillName?: string; // e.g. "Pontaria" or "Luta"
  attackBonus?: number; // e.g. +2 Certeira
  damage: string; // e.g., "2d10+4"
  critical: string; // e.g., "18/x3"
  range: string; // e.g., "Médio", "Curto", "Corpo a corpo"
  special: string; // e.g., "Balístico • Mira Laser • Perigosa"
  customWeaponId?: string;
  linkMode?: 'shared' | 'copied';
  sourceWeaponId?: string;
  proficiency?: WeaponProficiency;
  criticalDamageMode?: 'default' | CriticalDamageMode;
}

export interface CharacterAbility {
  id: string;
  name: string;
  cost: string; // e.g., "2 PE", "Passiva"
  originPage: string; // e.g., "Origem Policial", "NEX 10%", "Compêndio p. 45"
  description: string;
  type: 'habilidade' | 'ritual' | 'poder';
}

export type InventoryItemCategoryGroup =
  | 'acessorio'
  | 'cura'
  | 'explosivo'
  | 'operacional'
  | 'paranormal'
  | 'amaldicoado'
  | 'protecao'
  | 'municao'
  | 'outro';

export type ItemMechanicType =
  | 'none'
  | 'heal_pv'
  | 'heal_pe'
  | 'heal_san'
  | 'heal_all'
  | 'temp_pv'
  | 'temp_pe'
  | 'damage_roll'
  | 'utility_roll'
  | 'pe_activation'
  | 'load_bonus'
  | 'skill_bonus'
  | 'block_rd_bonus';

export interface ItemMechanic {
  id: string;
  type: ItemMechanicType;
  label: string;
  formula?: string;
  flatValue?: number;
  peCost?: number;
  actionCost?: string;
  dtFormula?: 'AGI' | 'INT' | 'PRE' | 'VIG' | string;
  damageType?: string;
  targetSkill?: string;
  isSituationalSkillBonus?: boolean;
  resistanceText?: string;
  removesCondition?: string;
  notes?: string;
}

export interface AccessoryModificationDef {
  id: string;
  name: string;
  categoryIncrease: number;
  spacesChange?: number;
  description: string;
  source: 'Livro Base' | 'Sobrevivendo ao Horror' | 'Homebrew';
  isCurse?: boolean;
  element?: ParanormalElement;
  appliesTo?: ('vestimenta' | 'utensilio' | 'protecao' | 'escudo' | 'geral')[];
  defenseBonus?: number;
  rdText?: string;
}

export interface CharacterMaskConfig {
  enabled: boolean;
  maskName: string; // Ex: "Máscara do Mutilador Noturno", "Elmo do Colosso"
  isActive: boolean; // Forma Suprema (Ultimate) ativa na cena
  activeRounds: number;
  grantBonusDiceDamage: boolean; // +2 dados do mesmo tipo nos ataques (AS#02 p. 97)
  grantBonusTests: boolean; // +5 em testes de qualquer tipo (AS#02 p. 97)
  grantBonusDt: boolean; // +5 na DT de habilidades/rituais (AS#02 p. 97)
  freeAdvancedRituals: boolean; // Conjurar rituais avançados sem PE extra (AS#02 p. 97)
  customUltimateAbility?: string;
}

export interface CustomItemModEntry {
  id: string;
  name: string;
  effect: string;
  categoryIncrease: number;
  spacesChange?: number;
}

export interface CustomCatalogItem {
  id: string;
  name: string;
  baseItemId?: string;
  baseItemName: string;
  itemType: 'geral' | 'vestimenta' | 'utensilio' | 'protecao' | 'escudo';
  subCategoryGroup: InventoryItemCategoryGroup;
  baseCategory: '0' | 'I' | 'II' | 'III' | 'IV';
  baseSpaces: number;
  finalCategory: '0' | 'I' | 'II' | 'III' | 'IV';
  finalSpaces: number;
  details: string;
  element: ParanormalElement;
  modifications: string[];
  customModifications?: CustomItemModEntry[];
  skillBonus?: number;
  targetSkill?: string;
  secondarySkill?: string;
  secondaryBonus?: number;
  instrumentalSkill?: string;
  justification?: string;
  consumable?: boolean;
  maxCharges?: number;
  loadBonus?: number;
  blockRdBonus?: number;
  mechanics?: ItemMechanic[];
  createdAt: string;
  updatedAt: string;
}

export type InventoryCategoryReductionTag =
  | 'engenheiro'
  | 'mochila_utilidades'
  | 'aniquilador_favorita'
  | 'criminoso_isento';

export interface CharacterInventoryItem {
  id: string;
  name: string;
  category: '0' | 'I' | 'II' | 'III' | 'IV';
  spaces: number;
  details?: string;
  equipped?: boolean;
  itemType?: 'geral' | 'vestimenta' | 'utensilio' | 'protecao' | 'escudo';
  isVestimenta?: boolean;
  isUtensilio?: boolean;
  skillBonus?: number;
  targetSkill?: string;
  secondarySkill?: string;
  secondaryBonus?: number;
  instrumentalSkill?: string;
  justification?: string;
  quantity?: number;
  charges?: number;
  maxCharges?: number;
  consumable?: boolean;
  subCategoryGroup?: InventoryItemCategoryGroup;
  element?: ParanormalElement;
  sourceEntityId?: string;
  customItemId?: string;
  linkMode?: 'shared' | 'copied';
  modifications?: string[];
  customModifications?: CustomItemModEntry[];
  loadBonus?: number;
  blockRdBonus?: number;
  mechanics?: ItemMechanic[];
  customWeaponId?: string;
  linkedAttackId?: string;
  isAmmoForWeaponId?: string;
  linkedParanormalPowerId?: string;
  linkedParanormalPowerName?: string;
  categoryReductionTag?: InventoryCategoryReductionTag;
  isPatentExempt?: boolean;
}

export interface CharacterProficiencies {
  simpleWeapons: boolean;
  tacticalWeapons: boolean;
  heavyWeapons: boolean;
  tacticalFirearms: boolean;
  tacticalMelee: boolean;
  longBulletsFirearms: boolean;
  operarioWeaponName?: string;
  lightProtection: boolean;
  heavyProtection: boolean;
}

export interface CharacterSkillEntry {
  degree: TrainingDegree;
  bonus: number;
  customName?: string;
}

export type CharacterRank =
  | 'Civil'
  | 'Recruta'
  | 'Operador'
  | 'Agente Especial'
  | 'Oficial de Operações'
  | 'Agente de Elite';

export interface SceneAmmoTracker {
  packsRemaining: number;
  sceneLoaded: boolean;
  shotsUsed?: number;
}

export interface CharacterSheet {
  id: string;
  name: string;
  player: string;
  nex: number; // e.g., 5 to 99
  /** Estágio atual do Sobrevivente (1 a 5) conforme Sobrevivendo ao Horror p. 31–33 */
  survivorStage?: number;
  rank: CharacterRank;
  originId: string;
  classId: string;
  trackId: string;
  affinity: ParanormalElement;
  attributes: CharacterAttributes;
  
  // Status vitais
  pvCurrent: number;
  pvMax: number;
  pvTemp?: number;
  peCurrent: number;
  peMax: number;
  peTemp?: number;
  sanCurrent: number;
  sanMax: number;
  /** Regra opcional de Sobrevivendo ao Horror (p. 105): unifica PE e SAN em Pontos de Determinação (PD) */
  useDeterminationPoints?: boolean;
  pdCurrent?: number;
  pdMax?: number;
  pdTemp?: number;
  
  // Defesa, Proteção e Resistências
  defenseBonus: number;
  defenseEquip?: number;
  defenseEquipManualOffset?: number;
  defenseOther?: number;
  protection?: string;
  resistances?: string;
  
  // Movimentação e Limites da Ficha Oficial
  displacement?: string; // DESL (ex: 9m)
  peRound?: number; // PE / Rodada
  dtRituals?: number; // DT de Rituais
  prestige?: number; // Pontos de Prestígio
  creditLimit?: 'Baixo' | 'Médio' | 'Alto' | 'Ilimitado';
  maxLoadBonus?: number;
  itemLimits?: {
    cat1: number;
    cat2: number;
    cat3: number;
    cat4: number;
  };
  
  // Perícias
  skills: Record<string, CharacterSkillEntry>;
  
  // Tabela ATAQUES
  attacks?: CharacterAttack[];
  
  // HABILIDADES & RITUAIS
  abilities?: CharacterAbility[];
  
  // INVENTÁRIO
  inventory?: CharacterInventoryItem[];
  
  // DESCRIÇÃO & ROLEPLAY
  appearance?: string;
  personality?: string;
  history?: string;
  objective?: string;
  
  entityIds: string[]; // Linked rituals, powers, weapons, items from compendium
  operarioWeaponName?: string; // Arma escolhida pela origem Operário (Ferramenta de Trabalho)
  transcendEvery5Nex?: boolean; // Permite escolher poder paranormal a cada subida de NEX (a cada 5)
  ppCurrent?: number; // Pontos de Possessão atuais (Trilha Possuído - Sobrevivendo ao Horror)
  transcendedCount?: number; // Contagem opcional de vezes em que o agente transcendeu
  criticalDamageMode?: 'default' | CriticalDamageMode;
  maskConfig?: CharacterMaskConfig;
  repulsoraBlockActive?: boolean;
  performaticoEnsaioActive?: boolean;
  performaticoRitmoContagianteActive?: boolean;
  activeConditions?: string[];
  dyingTurns?: number; // 0 a 3 (turnos iniciados Morrendo na cena atual)
  insaneTurns?: number; // 0 a 3 (turnos iniciados Enlouquecendo na cena atual)
  dyingStabilizeCount?: number; // Quantas vezes estabilizado na cena (DT Medicina = 20 + 5*N)
  insaneCalmCount?: number; // Quantas vezes acalmado na cena (DT Diplomacia = 20 + 5*N)
  sceneAmmoByAttackId?: Record<string, SceneAmmoTracker>;
  interludeExerciseBonusCount?: number; // Bônus +1d6/+1d8 de Exercitar-se acumulados (máx. VIG)
  interludeReadBonusCount?: number; // Bônus +1d6 de Ler acumulados (máx. INT)
  avatarUri?: string; // Data URI (JPEG/PNG/WebP) estritamente <= 96KB
  sessionLogs?: SessionLogEntry[];
  notes: string;
  updatedAt: string;
}

export interface SessionLogEntry {
  id: string;
  sessionNumber?: number;
  date: string; // YYYY-MM-DD
  title: string;
  summary: string;
  highlights?: string[];
  createdAt: string;
  updatedAt: string;
}

export type ModificationTargetType = 'weapon' | 'ammo';

export interface WeaponModificationDef {
  id: string;
  canonicalEntityId?: string;
  shortId?: string;
  name: string;
  categoryIncrease: number;
  description: string;
  appliesTo: 'all' | 'melee' | 'firearm' | 'ranged';
  allowedWeaponTypes?: WeaponType[];
  allowedAmmoTypes?: string[];
  requiresAutomatic?: boolean;
  requiresNonAutomatic?: boolean;
  requiresRanged?: boolean;
  requiresAmmo?: boolean;
  specialRequirementText?: string;
  targetType?: ModificationTargetType;
  attackBonus?: number;
  damageBonus?: number;
  damageStepIncrease?: number;
  criticalRangeReduction?: number;
  criticalMultiplierIncrease?: number;
  rangeStepIncrease?: number;
  spacesChange?: number;
  element?: ParanormalElement;
  source: 'Livro Base' | 'Sobrevivendo ao Horror' | 'Homebrew';
}

export interface CustomWeapon {
  id: string;
  name: string;
  baseWeaponId?: string;
  baseWeaponName: string;
  weaponType: WeaponType;
  proficiency: WeaponProficiency;
  handedness: WeaponHandedness;
  
  // Base stats
  baseDamage: string;
  baseCritical: string;
  baseRange: string;
  baseDamageType: string;
  baseSpaces: number;
  baseCategory: string; // '0' | 'I' | 'II' | 'III' | 'IV'
  
  // Ammunition / Balas
  ammoType?: string; // 'Balas curtas' | 'Balas longas' | 'Cartuchos' | 'Flechas' | 'Foguete' | 'Combustível' | 'Nenhuma'
  baseAmmoCategory?: string; // '0' | 'I' | 'II' | 'III' | 'IV'
  ammoCategory?: string; // Categoria calculada das balas/munição (ex: '0', 'I', 'II', '—')
  ammoName?: string; // Nome com modificações (ex: "Balas curtas (Dum Dum)")

  // Modificações aplicadas
  modifications: string[]; // IDs de modificações
  customModifications?: Array<{
    id: string;
    name: string;
    effect: string;
    categoryIncrease: number;
    targetType?: ModificationTargetType;
  }>;
  
  // Estatísticas finais calculadas
  finalDamage: string;
  finalCritical: string;
  finalRange: string;
  finalCategory: string; // Categoria final da ARMA (apenas mods de arma)
  weaponCategory?: string; // Alias explícito para categoria da arma
  finalSpaces: number;
  attackBonus: number;
  damageBonus: number;
  element: ParanormalElement;
  specialRules: string;
  notes?: string;
  
  createdAt: string;
  updatedAt: string;
}

export interface DiceRollResult {
  id: string;
  label: string;
  mode: 'skill' | 'formula';
  formulaText: string;
  diceResults: number[];
  chosenDie?: number;
  bonus: number;
  total: number;
  isCritical?: boolean;
  isFumble?: boolean;
  isMaxDamage?: boolean;
  appliedPenalties?: string[];
  attackContext?: WeaponAttackContext;
  timestamp: string;
}

export interface TabNavigationConfig {
  pinnedTabs: string[]; // Chaves das rotas fixadas diretamente na barra inferior, na ordem exata
  hiddenTabs: string[]; // Chaves das rotas completamente ocultas (não aparecem nem na barra nem no modal)
}

export interface TabMetadata {
  id: string;
  label: string;
  headerTitle: string;
  icon: string;
  description: string;
}

export const KNOWN_TAB_DEFINITIONS: Record<string, TabMetadata> = {
  index: {
    id: 'index',
    label: 'Compêndio',
    headerTitle: 'Guia Ordem Paranormal',
    icon: 'search',
    description: '1.768 entidades canônicas, rituais, itens, armas e ameaças',
  },
  characters: {
    id: 'characters',
    label: 'Agentes',
    headerTitle: 'Fichas de Agentes',
    icon: 'people',
    description: 'Criação assistida e fichas automatizadas de agentes',
  },
  weapons: {
    id: 'weapons',
    label: 'Armaria',
    headerTitle: 'Armaria & Modificações',
    icon: 'construct',
    description: 'Oficina de armas táticas, calibres, acessórios e maldições',
  },
  dice: {
    id: 'dice',
    label: 'Dados',
    headerTitle: 'Rolador Ordem Paranormal',
    icon: 'dice',
    description: 'Rolagens oficiais com atributos, vantagens e fórmulas livres',
  },
  books: {
    id: 'books',
    label: 'Livros',
    headerTitle: 'Acervo de Livros (11 PDFs)',
    icon: 'library',
    description: 'Leitor integrado com 1.389 páginas de 11 livros canônicos',
  },
  favorites: {
    id: 'favorites',
    label: 'Salvos',
    headerTitle: 'Salvos, Listas & Homebrew',
    icon: 'bookmarks',
    description: 'Entidades favoritadas, listas temáticas e homebrews',
  },
  master: {
    id: 'master',
    label: 'Mestre',
    headerTitle: 'Central do Mestre & Campanhas',
    icon: 'skull',
    description: 'Gestão de campanhas, cenas de investigação, combate e fichas',
  },
  table: {
    id: 'table',
    label: 'Mesa',
    headerTitle: 'Mesa Virtual da Ordem',
    icon: 'radio-outline',
    description: 'VTT em tempo real com iniciativa, dados compartilhados e visão geral',
  },
  oracle: {
    id: 'oracle',
    label: 'G.L.I.T.C.H.',
    headerTitle: 'G.L.I.T.C.H. - Guia Lógico de Interferências Transcendentais do Caos Humano',
    icon: 'sparkles',
    description: 'Guia Lógico de Interferências Transcendentais do Caos Humano e Modo Anfitrião',
  },
  support: {
    id: 'support',
    label: 'Suporte',
    headerTitle: 'Suporte, Feedback & Relato de Erros',
    icon: 'bug-outline',
    description: 'Relate bugs diretamente pelo app, envie sugestões ou fale com o desenvolvedor',
  },
};

export const DEFAULT_PINNED_TABS: string[] = ['index', 'characters', 'books', 'favorites', 'dice'];
export const DEFAULT_HIDDEN_TABS: string[] = ['master', 'oracle', 'table', 'support'];
export const LEGACY_DEFAULT_PINNED_TABS: string[] = ['index', 'characters', 'master', 'weapons', 'dice'];

export function getTabMetadata(routeKey: string, customOptions?: { title?: string }): TabMetadata {
  if (KNOWN_TAB_DEFINITIONS[routeKey]) {
    return KNOWN_TAB_DEFINITIONS[routeKey];
  }
  const cleanName = routeKey.replace(/^[(_)]+|[(_)]+$/g, '');
  const capitalized = cleanName ? cleanName.charAt(0).toUpperCase() + cleanName.slice(1) : routeKey;
  return {
    id: routeKey,
    label: customOptions?.title || capitalized,
    headerTitle: customOptions?.title || capitalized,
    icon: 'apps-outline',
    description: `Aba ${capitalized}`,
  };
}

export interface UserProfile {
  id: string;
  playerName: string;
  nickname?: string;
  email?: string;
  preferredClass?: string;
  defaultCampaign?: string;
  masterName?: string;
  notes?: string;
  avatarIcon?: string;
  cloudSyncEnabled: boolean;
  cloudSyncUrl?: string;
  lastSyncAt?: string;
  updatedAt: string;
  listingColumns?: 1 | 2;
  transcendEvery5Nex?: boolean;
  criticalDamageMode?: CriticalDamageMode;
  navigationConfig?: TabNavigationConfig;
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  id: 'user_local_1',
  playerName: '',
  nickname: '',
  email: '',
  preferredClass: 'Combatente',
  defaultCampaign: '',
  masterName: '',
  notes: '',
  avatarIcon: 'person',
  cloudSyncEnabled: false,
  updatedAt: new Date().toISOString(),
  listingColumns: 1,
  transcendEvery5Nex: false,
  criticalDamageMode: 'multiply_dice',
  navigationConfig: {
    pinnedTabs: DEFAULT_PINNED_TABS,
    hiddenTabs: DEFAULT_HIDDEN_TABS,
  },
};

// ==========================================
// ABA DE MESTRE & GERENCIAMENTO DE CAMPANHAS
// ==========================================

export interface CampaignClue {
  id: string;
  text: string;
  isFound: boolean;
}

export interface CampaignStoryScene {
  id: string;
  title: string;
  summary: string;
  details: string;
  clues: CampaignClue[];
  isCompleted?: boolean;
  order?: number;
}

export interface ThreatAttackAction {
  id: string;
  name: string;
  actionType: 'Padrão' | 'Movimento' | 'Livre' | 'Reação' | 'Completa';
  testFormula: string;
  damageFormula: string;
  damageType?: string;
  critical?: string;
  description?: string;
}

export interface ThreatAbilityEntry {
  id: string;
  name: string;
  actionType?: string;
  description: string;
}

export interface CampaignMonster {
  id: string;
  name: string;
  compendiumEntityId?: string; // ID da criatura original do compêndio, caso importada
  vd: number;
  pvCurrent: number;
  pvMax: number;
  defense: number;
  disturbingPresence?: string;
  element?: string;
  attacks?: string;
  abilities?: string;
  notes?: string;
  isSavedToCompendium?: boolean;
  size?: 'Minúsculo' | 'Pequeno' | 'Médio' | 'Grande' | 'Enorme' | 'Colossal';
  creatureType?: 'Criatura' | 'Pessoa' | 'Animal' | 'Relíquia';
  secondaryElements?: string[];
  attributes?: Record<string, string>;
  senses?: { perception: string; initiative: string; vision?: string };
  saves?: { fortitude: string; reflexos: string; vontade: string };
  resistancesText?: string;
  immunitiesText?: string;
  vulnerabilitiesText?: string;
  displacement?: string;
  skillsText?: string;
  structuredAttacks?: ThreatAttackAction[];
  structuredAbilities?: ThreatAbilityEntry[];
  fearEnigma?: string;
}

export interface CampaignAgentLink {
  id: string;
  sourceType: 'manual_sheet' | 'local_char' | 'shared_code' | 'cloud_sync';
  characterSheet: CharacterSheet;
  originalPlayerName?: string;
  shareCode?: string;
  linkedAt: string;
  lastSyncedAt?: string;
  notes?: string;
}

export interface CampaignInitiativeEntry {
  id: string;
  name: string;
  type: 'agent' | 'monster' | 'custom';
  refId?: string; // id do CampaignAgentLink ou CampaignMonster
  initiative: number;
  manualOverride?: boolean; // indica se foi digitado manualmente na vida real
  notes?: string;
}

export type HorrorSceneMode = 'chase' | 'stealth';
export type ChaseRole = 'prey' | 'hunter';
export type ChaseParticipantStatus = 'active' | 'won' | 'lost';

export interface ChaseParticipant {
  id: string;
  name: string;
  role: ChaseRole;
  successes: number;
  failures: number;
  extraEffortCount: number;
  status: ChaseParticipantStatus;
  notes?: string;
}

export interface ChaseEventEntry {
  roll: number;
  type: 'none' | 'obstacle' | 'shortcut';
  title: string;
  test?: string;
  effect: string;
}

export interface ChaseSceneState {
  id: string;
  title: string;
  mode: 'chase';
  role: ChaseRole;
  targetSuccesses: number;
  maxFailures: number;
  baseDt: number;
  round: number;
  obstacleCreatedThisRound: boolean;
  skillMode: 'foot' | 'vehicle' | 'mount';
  participants: ChaseParticipant[];
  lastEvent?: ChaseEventEntry;
  updatedAt: string;
}

export interface StealthParticipant {
  id: string;
  name: string;
  visibility: number;
  isExposed: boolean;
  notes?: string;
}

export interface StealthEventEntry {
  roll: number;
  title: string;
  effect: string;
  deltaAll?: number;
  deltaTarget?: number;
  mentalDamageNote?: string;
  targetParticipantId?: string;
  targetParticipantName?: string;
}

export interface StealthSceneState {
  id: string;
  title: string;
  mode: 'stealth';
  algozName: string;
  useGroupVisibility: boolean;
  groupThreshold: number;
  individualThreshold: number;
  round: number;
  distractUsesInScene: number;
  distractUsedThisRound: boolean;
  participants: StealthParticipant[];
  lastEvent?: StealthEventEntry;
  updatedAt: string;
}

export type HorrorSceneState = ChaseSceneState | StealthSceneState;

export type InvestigationNodeType = 'clue' | 'suspect' | 'location' | 'event' | 'entity';
export type InvestigationNodeStatus = 'open' | 'confirmed' | 'debunked';

export interface InvestigationNode {
  id: string;
  type: InvestigationNodeType;
  title: string;
  notes?: string;
  status?: InvestigationNodeStatus;
  x: number; // 0..100 (%)
  y: number; // 0..100 (%)
  isHiddenFromPlayers?: boolean;
  createdAt: string;
}

export interface InvestigationEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  label?: string;
  style?: 'solid' | 'dashed';
}

export interface InvestigationBoardState {
  nodes: InvestigationNode[];
  edges: InvestigationEdge[];
  updatedAt: string;
}

export interface Campaign {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  masterNotes?: string;
  threatLevel?: 'Iniciante' | 'Veterano' | 'Especialista' | 'Elite' | 'Extremo';
  recommendedRank?: string;
  stories: CampaignStoryScene[];
  monsters: CampaignMonster[];
  agents: CampaignAgentLink[];
  initiatives: CampaignInitiativeEntry[];
  currentTurnIndex?: number;
  sessionLogs?: SessionLogEntry[];
  horrorScene?: HorrorSceneState;
  investigationBoard?: InvestigationBoardState;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// MODIFICADORES DINÂMICOS DE DANO POR AGENTE
// ==========================================

/**
 * Perfil consolidado de modificadores passivos e situacionais do agente.
 * Computado por detectAgentDamageModifiers a partir da ficha e compêndio.
 */
export interface AgentDamageProfile {
  forValue: number;
  agiValue: number;
  intValue: number;
  preValue: number;
  vigValue: number;

  // Modificadores Automáticos de Armas e Dano Físico
  hasGolpePesado: boolean;
  hasTiroCerteiro: boolean;
  hasArtistaMarcial: boolean;
  artistaMarcialDice: string; // "1d6", "1d8", "1d10"
  hasMilitarParaBellum: boolean; // +2 em armas de fogo
  hasLutadorMaoPesada: boolean; // +2 em armas corpo a corpo / desarmado
  operarioWeaponName?: string; // +1 na arma de trabalho
  hasNinjaUrbano: boolean; // +2 em CC leve e disparo
  hasBalisticaAvancada: boolean; // +2 em armas de fogo
  hasMiraDeElite: boolean; // +INT em armas de fogo de balas longas
  hasAniquiladorMaquinaDeMatar: boolean; // +1 dado da arma favorita e +2 margem de ameaça
  hasGuerreiroTecnicaLetal?: boolean; // +2 margem de ameaça em ataques corpo a corpo (Guerreiro 10%)
  hasGuerreiroPotenciaMaxima: boolean; // dobra bônus numéricos do Ataque Especial em CC
  hasIncursorCqb?: boolean; // +Tática no dano de armas de fogo (Incursor 10%)
  incursorTaticaBonus?: number;
  hasPunhosEnraivecidos: boolean; // +1d8 Sangue em ataques desarmados
  hasGolpeDeSorte?: boolean; // +1 margem de ameaça
  hasGolpeDeSorteAffinity?: boolean; // +1 multiplicador crítico
  hasInstrumentoEletrico?: boolean; // Instrumento Elétrico de Combate (+PRE no dano)
  hasSoqueira?: boolean; // Soqueira equipada (+1 dano desarmado)

  // Modificadores Situacionais Disponíveis
  ataqueEspecialMaxPe: number; // 0, 2, 3, 4 ou 5 conforme NEX
  hasExDuraoDiscount?: boolean; // Combatente ex-Durão: -1 PE no custo do Ataque Especial (mín. 1 PE)
  ataqueFurtivoDice?: string; // "1d6", "2d6", "3d6", "4d6" (ou +1 dado com Assassinato Furtivo)
  hasInfiltradorAssassinar: boolean; // dobra dados do Ataque Furtivo
  hasAssassinatoFurtivo?: boolean; // +1d6 no Ataque Furtivo e opção de d8 (+2 PE)
  hasChuvaDeBalas?: boolean; // +2 dados extras adicionais na Rajada
  hasAtiradorDisparoLetal?: boolean; // Atirador de Elite NEX 40%: +2 margem de ameaça (2 PE)
  hasAtiradorAtirarParaMatar?: boolean; // Atirador de Elite NEX 99%: dano máximo no crítico
  hasAniquiladorDestruidor: boolean; // +1 multiplicador crítico por 2 PE

  // Modificadores de Rituais
  hasRitualPotente: boolean; // +INT no dano/cura de rituais
  hasRitualIntenso: boolean; // +PRE no dano/cura de rituais
  hasGraduadoRituaisEficientes?: boolean; // +5 na DT de todos os rituais (Graduado 65%)
  hasIntuitivoPresencaPoderosa?: boolean; // +PRE no limite de PE/turno para rituais (Intuitivo 40%)
  hasCriptologistaSeloSupremo?: boolean; // +5 DT, +3 dados e forma avançada grátis com selo equipado (Criptologista 99%)
  hasCajadoCruzSangue: boolean; // +1 dado em rituais de Sangue
  hasCajadoCruzSangueFull?: boolean; // -1 PE e +1 DT em rituais de Sangue (item completo do compêndio)
  hasAntena?: boolean; // A Antena (+3 DT em rituais)
  hasPrimeiraAdaga?: boolean; // A Primeira Adaga (+2 DT e +1 dado em rituais)
  especialistaElementoList?: string[]; // +2 DT em rituais do(s) elemento(s)
  mestreElementoList?: string[]; // -1 PE em rituais do(s) elemento(s)
  ritualPrediletoNames?: string[]; // -1 PE no(s) ritual(is) escolhido(s)
  hasTatuagemRitualistica?: boolean; // -1 PE em rituais de alcance Pessoal
  hasCatalisadorPotencializador: boolean; // +1 dado do mesmo tipo em rituais
  hasCatalisadorPerturbador: boolean; // +2 na DT de rituais
  hasParareligiosidade: boolean; // +2 PE para emular catalisador

  // Mascarados / Forma Suprema (Arquivos Secretos #02 p. 97)
  hasActiveSupremeMask?: boolean;
  maskBonusTests?: number;
  maskBonusDt?: number;
  maskExtraDamageDice?: number;

  // Aliados vinculados no inventário
  hasAllyDalmo?: boolean; // Dalmo Magno como Aliado (+1d10 Energia no dano)
  hasAllyLabirinto?: boolean; // Labirinto como Aliado (+3 DT)
  hasAllyTorvo?: boolean; // Torvo (-1 PE em rituais de Sangue, mín. 1)
}

/**
 * Toggles e seletores situacionais passados no momento do golpe ou da conjuração.
 */
export interface SituationalDamageToggles {
  versatileMode?: 0 | 1; // 0 = primário (ex: 1 mão / 1 cano), 1 = secundário (ex: 2 mãos / ambos os canos)

  ataqueEspecialPeSpent?: number; // 0, 2, 3, 4 ou 5 PE
  ataqueEspecialAllocation?: 'damage' | 'attack' | 'split';

  ataqueFurtivoActive?: boolean;
  assassinatoFurtivoD8Active?: boolean; // +2 PE -> converte dados furtivos de d6 para d8
  assassinarActive?: boolean;

  destruidorActive?: boolean; // +1 mult crítico (2 PE)
  rajadaActive?: boolean; // -1d20 no teste, +1 dado de dano (+3 com Chuva de Balas)
  energeticaActive?: boolean; // Maldição Energética: 2 PE -> +5 ataque, dano Energia e ignora RD
  empuxoActive?: boolean; // Maldição Empuxo: +1 dado de dano ao arremessar
  antielementoActive?: boolean; // Maldição Antielemento: 2 PE -> +4d8 de dano
  erosivaActive?: boolean; // Maldição Erosiva: 2 PE -> +2d4 Morte adicional

  disparoLetalActive?: boolean; // Atirador de Elite NEX 40%: 2 PE -> +2 margem de ameaça
  atirarParaMatarActive?: boolean; // Atirador de Elite NEX 99%: dano máximo no crítico

  amaldicoarArmaBuff?: {
    element: ParanormalElement;
    tier: 'padrao' | 'discente' | 'verdadeiro';
  };
  odioIncontrolavelBuff?: {
    tier: 'padrao' | 'discente' | 'verdadeiro';
  };
  chamasDoCaosBuff?: boolean;

  ritualTier?: 'padrao' | 'discente' | 'verdadeiro';
  catalisadorPotencializadorActive?: boolean;
  catalisadorPerturbadorActive?: boolean;
  parareligiosidadeActive?: boolean;
}

/**
 * Componente atômico discriminado do dano para composição de breakdown na interface.
 */
export interface DynamicDamageComponent {
  source: string;
  type: 'base_dice' | 'extra_dice' | 'flat_bonus';
  expression: string;
  numericValue?: number;
  multipliesOnCrit: boolean;
  element?: ParanormalElement | 'fogo' | 'balistico' | 'corte' | 'impacto' | 'perfuracao';
}

/**
 * Objeto completo resultante da resolução de um ataque de arma no contexto do agente.
 */
export interface ResolvedAttackDamage {
  displayDamage: string;
  normalFormula: string;
  criticalFormula: string;
  criticalThreat: number;
  criticalMultiplier: number;
  formattedCritical: string;
  breakdown: DynamicDamageComponent[];
  totalPeCost: number;
  peCostExceedsLimit: boolean;
  peCostExceedsCurrent: boolean;
  attributeApplied?: 'FOR' | 'AGI' | 'INT' | 'PRE';
  attackBonusFromToggles?: number;
  isMaxCritDamage?: boolean;
}

/**
 * Objeto resultante da resolução do dano de um ritual no contexto do agente.
 */
export interface ResolvedRitualDamage {
  ritualName: string;
  tier: 'padrao' | 'discente' | 'verdadeiro';
  peCost: number;
  dtResistance: number;
  displayDamage: string;
  rollFormula: string;
  breakdown: DynamicDamageComponent[];
  totalPeCost: number;
  peCostExceedsLimit: boolean;
  peCostExceedsCurrent: boolean;
  hasDamageFormula?: boolean;
}
