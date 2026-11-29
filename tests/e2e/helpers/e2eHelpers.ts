import {
  renderWithProviders,
  cleanup,
  fireClick,
  fireLongPress,
  changeInputText,
  setMobilePlatform,
  setSafeAreaInsets,
  mockRouter,
  mockAlertCalls,
  clearMockAlerts,
  RenderResult,
} from '../../frontendTestUtils';
import React from 'react';
import CharactersScreen from '../../../src/app/(tabs)/characters';
import { DiceToast } from '../../../src/components/DiceToast';
import { defaultRepository } from '../../../src/repositories/OfflineDataRepository';
import {
  BookInfo,
  CharacterAttack,
  CharacterInventoryItem,
  CharacterSheet,
  CharacterSkillEntry,
  CompendiumEntity,
  CustomCatalogItem,
  CustomWeapon,
  DEFAULT_USER_PROFILE,
  EntityCategory,
  UserProfile,
} from '../../../src/types/compendium';
import { OFFICIAL_SKILLS_LIST } from '../../../src/utils/progression';
import {
  generateSheetHtml,
  resolveSheetPrintSkillsAndStats,
  ResolvedSheetPrintData,
  SheetType,
} from '../../../src/utils/sheetPrinter';
import {
  encodeAgentShareCode,
  parseAgentShareCode,
} from '../../../src/utils/agentSharing';
import compendiumSeedRaw from '../../../src/data/seed/compendium_seed.json';
import dataCompendiumSeedRaw from '../../../data/compendium_seed.json';

export {
  renderWithProviders,
  cleanup,
  fireClick,
  fireLongPress,
  changeInputText,
  setMobilePlatform,
  setSafeAreaInsets,
  mockRouter,
  mockAlertCalls,
  clearMockAlerts,
};
export type { RenderResult };

export interface CompendiumSeedPayload {
  version?: string;
  generatedAt?: string;
  stats?: Record<string, unknown>;
  books: BookInfo[];
  entities: CompendiumEntity[];
}

export const SEED_DATA: CompendiumSeedPayload =
  compendiumSeedRaw as unknown as CompendiumSeedPayload;

export const DATA_SEED_DATA: CompendiumSeedPayload =
  dataCompendiumSeedRaw as unknown as CompendiumSeedPayload;

let cachedSeedEntityMap: Map<string, CompendiumEntity> | null = null;

export function getSeedEntityMap(): Map<string, CompendiumEntity> {
  if (!cachedSeedEntityMap) {
    cachedSeedEntityMap = new Map<string, CompendiumEntity>();
    for (const entity of SEED_DATA.entities) {
      cachedSeedEntityMap.set(entity.id, entity);
    }
  }
  return cachedSeedEntityMap;
}

export function getSeedEntity(id: string): CompendiumEntity | undefined {
  return getSeedEntityMap().get(id);
}

export function seedLookup(id: string): CompendiumEntity | undefined {
  return getSeedEntity(id);
}

export function getSeedEntitiesByCategory(category: EntityCategory): CompendiumEntity[] {
  return SEED_DATA.entities.filter((entity) => entity.category === category);
}

let idCounter = 0;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${idCounter}`;
}

export function makeAllSkills(
  overrides?: Partial<Record<string, Partial<CharacterSkillEntry>>>
): Record<string, CharacterSkillEntry> {
  const skills: Record<string, CharacterSkillEntry> = {};

  for (const skill of OFFICIAL_SKILLS_LIST) {
    const ov = overrides?.[skill.name];
    skills[skill.name] = {
      degree: ov?.degree ?? 0,
      bonus: ov?.bonus ?? 0,
      ...(ov?.customName !== undefined ? { customName: ov.customName } : {}),
    };
  }

  if (overrides) {
    for (const [key, ov] of Object.entries(overrides)) {
      if (ov && !Object.prototype.hasOwnProperty.call(skills, key)) {
        skills[key] = {
          degree: ov.degree ?? 0,
          bonus: ov.bonus ?? 0,
          ...(ov.customName !== undefined ? { customName: ov.customName } : {}),
        };
      }
    }
  }

  return skills;
}

export function makeCharacterSheet(overrides?: Partial<CharacterSheet>): CharacterSheet {
  return {
    id: nextId('e2e_char'),
    name: 'Agente E2E',
    player: 'Tester E2E',
    nex: 5,
    rank: 'Recruta',
    originId: '',
    classId: 'class__livro_base__combatente',
    trackId: '',
    affinity: 'Nenhum',
    attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
    pvCurrent: 21,
    pvMax: 21,
    peCurrent: 3,
    peMax: 3,
    sanCurrent: 12,
    sanMax: 12,
    defenseBonus: 0,
    defenseEquip: 0,
    defenseOther: 0,
    protection: '',
    resistances: '',
    displacement: '9m',
    creditLimit: 'Baixo',
    skills: makeAllSkills(),
    attacks: [],
    abilities: [],
    inventory: [],
    entityIds: [],
    notes: '',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeInventoryItem(
  overrides?: Partial<CharacterInventoryItem>
): CharacterInventoryItem {
  return {
    id: nextId('e2e_inv'),
    name: 'Item Teste',
    category: '0',
    spaces: 1,
    details: '',
    equipped: true,
    itemType: 'geral',
    quantity: 1,
    ...overrides,
  };
}

export function makeAttack(overrides?: Partial<CharacterAttack>): CharacterAttack {
  return {
    id: nextId('e2e_atk'),
    name: 'Ataque Teste',
    test: 'Luta (1d20+0)',
    skillName: 'Luta',
    attackBonus: 0,
    damage: '1d8',
    critical: '20/x2',
    range: 'Corpo a corpo',
    special: '',
    ...overrides,
  };
}

export function makeCustomWeapon(overrides?: Partial<CustomWeapon>): CustomWeapon {
  return {
    id: nextId('e2e_cw'),
    name: 'Arma Customizada Teste',
    baseWeaponName: 'Pistola',
    weaponType: 'Fogo',
    proficiency: 'Simples',
    handedness: 'Uma Mão',
    baseDamage: '1d12',
    baseCritical: '18/x2',
    baseRange: 'Curto',
    baseDamageType: 'Balístico',
    baseSpaces: 1,
    baseCategory: 'I',
    modifications: [],
    finalDamage: '1d12',
    finalCritical: '18/x2',
    finalRange: 'Curto',
    finalCategory: 'I',
    finalSpaces: 1,
    attackBonus: 0,
    damageBonus: 0,
    element: 'Nenhum',
    specialRules: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export interface SeedUiOptions {
  customWeapons?: CustomWeapon[];
  customItems?: CustomCatalogItem[];
  userProfile?: UserProfile;
}

export async function resetE2eUiState(): Promise<void> {
  await cleanup();
  await defaultRepository.saveUserProfile({
    ...DEFAULT_USER_PROFILE,
    updatedAt: new Date().toISOString(),
  });
  await defaultRepository.initialize();
}

export async function seedCharactersForUi(
  chars: CharacterSheet[],
  options?: SeedUiOptions
): Promise<void> {
  const profile: UserProfile = options?.userProfile ?? {
    ...DEFAULT_USER_PROFILE,
    updatedAt: new Date().toISOString(),
  };

  await defaultRepository.saveUserProfile(profile);
  await defaultRepository.saveCharacters(chars);
  await defaultRepository.saveCustomWeapons(options?.customWeapons ?? []);
  await defaultRepository.saveCustomItems(options?.customItems ?? []);

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('@ordem_paranormal:user_profile_v1', JSON.stringify(profile));
    localStorage.setItem('@ordem_paranormal:characters_v1', JSON.stringify(chars));
    localStorage.setItem(
      '@ordem_paranormal:custom_weapons_v1',
      JSON.stringify(options?.customWeapons ?? [])
    );
    localStorage.setItem(
      '@ordem_paranormal:custom_items_v1',
      JSON.stringify(options?.customItems ?? [])
    );
  }

  await defaultRepository.initialize();
}

export type SheetTabName =
  | 'Geral & Status'
  | 'Ataques'
  | 'Perícias'
  | 'Habilidades & Rituais'
  | 'Inventário'
  | 'Histórico & Roleplay';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function renderSheetWithDiceToast(options?: {
  mobile?: boolean | 'android' | 'ios';
}): Promise<RenderResult> {
  return renderWithProviders(
    React.createElement(
      React.Fragment,
      null,
      React.createElement(CharactersScreen),
      React.createElement(DiceToast)
    ),
    { mobile: options?.mobile }
  );
}

export async function clickSheetTab(
  screen: RenderResult,
  tabName: SheetTabName
): Promise<void> {
  const pattern = new RegExp(`^${escapeRegExp(tabName)}(?:\\s*\\(|$)`);
  const tabEl = getTextSafe(screen, pattern);
  await fireClick(tabEl);
}

export async function openSheetInUi(
  char: CharacterSheet,
  options?: SeedUiOptions & {
    mobile?: boolean | 'android' | 'ios';
    initialTab?: SheetTabName;
    skipSeed?: boolean;
  }
): Promise<RenderResult> {
  if (!options?.skipSeed) {
    await seedCharactersForUi([char], {
      customWeapons: options?.customWeapons,
      customItems: options?.customItems,
      userProfile: options?.userProfile,
    });
  }

  const screen = await renderSheetWithDiceToast({ mobile: options?.mobile });
  const card = screen.getByTestId(`char-card-${char.id}`);
  await fireClick(card);

  if (options?.initialTab && options.initialTab !== 'Geral & Status') {
    await clickSheetTab(screen, options.initialTab);
  }

  return screen;
}

export function findTextSafe(
  screenOrRoot: Pick<RenderResult, 'container'> | HTMLElement,
  matcher: string | RegExp
): HTMLElement | null {
  const root =
    'container' in screenOrRoot ? screenOrRoot.container : screenOrRoot;
  const searchTargets: HTMLElement[] = [root];
  if (typeof document !== 'undefined' && document.body && document.body !== root) {
    searchTargets.push(document.body);
  }

  const matches = (text: string): boolean =>
    typeof matcher === 'string' ? text.includes(matcher) : matcher.test(text);

  // Pass 1: connected leaf nodes
  for (const target of searchTargets) {
    const all = target.querySelectorAll('*');
    for (let i = 0; i < all.length; i++) {
      const node = all[i] as HTMLElement;
      if (node.isConnected === false) continue;
      if (node.children.length === 0 && matches(node.textContent ?? '')) {
        return node;
      }
    }
  }

  // Pass 2: deepest connected non-root container whose textContent matches
  let bestNode: HTMLElement | null = null;
  let bestLen = Infinity;
  for (const target of searchTargets) {
    const all = target.querySelectorAll('*');
    for (let i = 0; i < all.length; i++) {
      const node = all[i] as HTMLElement;
      if (node.isConnected === false) continue;
      const tag = node.tagName?.toUpperCase();
      if (tag === 'HTML' || tag === 'BODY') continue;
      const content = node.textContent ?? '';
      if (matches(content) && content.length <= bestLen) {
        bestLen = content.length;
        bestNode = node;
      }
    }
    if (bestNode) return bestNode;
  }

  return null;
}

export function getTextSafe(
  screenOrRoot: Pick<RenderResult, 'container'> | HTMLElement,
  matcher: string | RegExp
): HTMLElement {
  const el = findTextSafe(screenOrRoot, matcher);
  if (!el) {
    const root =
      'container' in screenOrRoot ? screenOrRoot.container : screenOrRoot;
    throw new Error(
      `Element matching "${String(matcher)}" not found. Available text:\n${(
        root.textContent ?? ''
      ).slice(0, 600)}`
    );
  }
  return el;
}

export function hasVisibleText(
  screenOrRoot: Pick<RenderResult, 'container'> | HTMLElement,
  matcher: string | RegExp
): boolean {
  return findTextSafe(screenOrRoot, matcher) !== null;
}

export function serializeAndRoundTripAgent(
  sheet: CharacterSheet,
  extraFields?: Record<string, unknown>
): {
  encoded: string;
  parsed: CharacterSheet | null;
  parsedRaw: Record<string, unknown> | null;
} {
  const payload = extraFields
    ? (JSON.parse(JSON.stringify({ ...sheet, ...extraFields })) as CharacterSheet)
    : sheet;
  const encoded = encodeAgentShareCode(payload);
  const parsed = parseAgentShareCode(encoded);
  const parsedRaw = parsed
    ? (JSON.parse(JSON.stringify(parsed)) as Record<string, unknown>)
    : null;

  return { encoded, parsed, parsedRaw };
}

export function resolveSheetEntities(sheet: CharacterSheet): {
  originEntity: CompendiumEntity | null;
  classEntity: CompendiumEntity | null;
  trackEntity: CompendiumEntity | null;
} {
  return {
    originEntity: sheet.originId ? (getSeedEntity(sheet.originId) ?? null) : null,
    classEntity: sheet.classId ? (getSeedEntity(sheet.classId) ?? null) : null,
    trackEntity: sheet.trackId ? (getSeedEntity(sheet.trackId) ?? null) : null,
  };
}

export function renderSheetHtmlForCharacter(
  sheet: CharacterSheet,
  sheetType: SheetType = 'livro_base'
): string {
  const { originEntity, classEntity, trackEntity } = resolveSheetEntities(sheet);
  return generateSheetHtml({
    character: sheet,
    sheetType,
    originEntity,
    classEntity,
    trackEntity,
  });
}

export function resolvePrintDataForCharacter(
  sheet: CharacterSheet
): ResolvedSheetPrintData {
  const { originEntity, classEntity, trackEntity } = resolveSheetEntities(sheet);
  return resolveSheetPrintSkillsAndStats(sheet, {
    originEntity,
    classEntity,
    trackEntity,
  });
}
