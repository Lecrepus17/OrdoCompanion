import {
  CharacterSheet,
  CompendiumEntity,
  CustomCatalogItem,
  CustomWeapon,
  EntityCategory,
} from '../types/compendium';

export function normalizeCompendiumMatchKey(str?: string): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function addToNameIndex(
  index: Map<EntityCategory, Map<string, string[]>>,
  category: EntityCategory,
  name: string | undefined,
  entityId: string
): void {
  const key = normalizeCompendiumMatchKey(name);
  if (!key) return;
  let catMap = index.get(category);
  if (!catMap) {
    catMap = new Map<string, string[]>();
    index.set(category, catMap);
  }
  const existing = catMap.get(key);
  if (existing) {
    existing.push(entityId);
  } else {
    catMap.set(key, [entityId]);
  }
}

function lookupIdsByName(
  index: Map<EntityCategory, Map<string, string[]>>,
  categories: EntityCategory[],
  rawName: string | undefined,
  target: Set<string>,
  filterPredicate?: (entityId: string) => boolean
): boolean {
  const key = normalizeCompendiumMatchKey(rawName);
  if (!key) return false;
  let matched = false;
  for (const cat of categories) {
    const ids = index.get(cat)?.get(key);
    if (ids && ids.length > 0) {
      for (const id of ids) {
        if (!filterPredicate || filterPredicate(id)) {
          target.add(id);
          matched = true;
        }
      }
    }
  }
  return matched;
}

export function collectAgentCompendiumEntityIds(
  agent: CharacterSheet,
  allEntities: CompendiumEntity[],
  customWeapons: CustomWeapon[] = [],
  customItems: CustomCatalogItem[] = []
): Set<string> {
  const result = new Set<string>();
  if (!agent) return result;

  const entityById = new Map<string, CompendiumEntity>();
  const nameIndex = new Map<EntityCategory, Map<string, string[]>>();

  for (const ent of allEntities) {
    entityById.set(ent.id, ent);
    addToNameIndex(nameIndex, ent.category, ent.name, ent.id);
  }

  const customWeaponById = new Map<string, CustomWeapon>();
  for (const w of customWeapons) {
    customWeaponById.set(w.id, w);
  }

  const customItemById = new Map<string, CustomCatalogItem>();
  for (const it of customItems) {
    customItemById.set(it.id, it);
  }

  const addIfExists = (id?: string): boolean => {
    if (!id) return false;
    if (entityById.has(id)) {
      result.add(id);
      return true;
    }
    return false;
  };

  // 1. Identidade: classe, trilha e origem
  if (!addIfExists(agent.classId)) {
    lookupIdsByName(nameIndex, ['class'], agent.classId, result);
  }
  if (!addIfExists(agent.trackId)) {
    lookupIdsByName(nameIndex, ['track'], agent.trackId, result);
  }
  if (!addIfExists(agent.originId)) {
    lookupIdsByName(nameIndex, ['origin'], agent.originId, result);
  }

  // 2. Entidades diretamente vinculadas
  if (Array.isArray(agent.entityIds)) {
    for (const eid of agent.entityIds) {
      addIfExists(eid);
    }
  }

  // 3. Habilidades & Rituais
  if (Array.isArray(agent.abilities)) {
    for (const ab of agent.abilities) {
      if (!ab) continue;
      if (!addIfExists(ab.id)) {
        lookupIdsByName(nameIndex, ['ritual', 'power'], ab.name, result);
      }
    }
  }

  // 4. Ataques
  if (Array.isArray(agent.attacks)) {
    for (const atk of agent.attacks) {
      if (!atk) continue;
      if (atk.sourceWeaponId) {
        addIfExists(atk.sourceWeaponId);
      }
      if (atk.customWeaponId) {
        const cw = customWeaponById.get(atk.customWeaponId);
        if (cw) {
          if (!addIfExists(cw.baseWeaponId)) {
            lookupIdsByName(nameIndex, ['weapon'], cw.baseWeaponName, result);
          }
        }
      }
      lookupIdsByName(nameIndex, ['weapon'], atk.name, result);
      lookupIdsByName(nameIndex, ['item'], atk.name, result, (id) => {
        const ent = entityById.get(id);
        return Boolean(ent?.damage && ent.damage.trim().length > 0);
      });
    }
  }

  // 5. Inventário
  if (Array.isArray(agent.inventory)) {
    for (const inv of agent.inventory) {
      if (!inv) continue;
      if (inv.sourceEntityId) {
        addIfExists(inv.sourceEntityId);
      }
      if (inv.linkedParanormalPowerId) {
        addIfExists(inv.linkedParanormalPowerId);
      }
      if (inv.customItemId) {
        const ci = customItemById.get(inv.customItemId);
        if (ci) {
          if (!addIfExists(ci.baseItemId)) {
            lookupIdsByName(nameIndex, ['item'], ci.baseItemName, result);
          }
        }
      }
      if (inv.customWeaponId) {
        const cw = customWeaponById.get(inv.customWeaponId);
        if (cw) {
          if (!addIfExists(cw.baseWeaponId)) {
            lookupIdsByName(nameIndex, ['weapon'], cw.baseWeaponName, result);
          }
        }
      }
      lookupIdsByName(nameIndex, ['item', 'weapon'], inv.name, result);
    }
  }

  // 6. Proteção
  if (agent.protection && normalizeCompendiumMatchKey(agent.protection) !== 'nenhuma') {
    const parts = agent.protection
      .split(/[+,;/]/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0 && normalizeCompendiumMatchKey(p) !== 'nenhuma');
    for (const part of parts) {
      lookupIdsByName(nameIndex, ['item'], part, result);
    }
  }

  // 7. Condições ativas
  if (Array.isArray(agent.activeConditions)) {
    for (const cond of agent.activeConditions) {
      lookupIdsByName(nameIndex, ['condition'], cond, result);
    }
  }

  // 8. Perícias treinadas
  if (agent.skills && typeof agent.skills === 'object') {
    for (const [skillName, entry] of Object.entries(agent.skills)) {
      if ((entry?.degree || 0) > 0) {
        lookupIdsByName(nameIndex, ['skill'], skillName, result);
      }
    }
  }

  return result;
}

export function getAgentMaxRitualCircle(nex: number, isOccultist: boolean): number {
  const safeNex = Number.isFinite(nex) ? nex : 0;
  if (isOccultist) {
    if (safeNex >= 85) return 4;
    if (safeNex >= 55) return 3;
    if (safeNex >= 25) return 2;
    return 1;
  }
  if (safeNex >= 75) return 3;
  if (safeNex >= 45) return 2;
  return 1;
}

function getEntityClassHints(ent: CompendiumEntity): string[] {
  const hints: string[] = [];
  const raw = `${ent.className || ''} ${ent.subCategory || ''} ${(ent.tags || []).join(' ')}`.toLowerCase();
  if (raw.includes('combatente')) hints.push('combatente');
  if (raw.includes('especialista')) hints.push('especialista');
  if (raw.includes('ocultista')) hints.push('ocultista');
  return hints;
}

export function isEntityCompatibleWithAgent(
  ent: CompendiumEntity,
  agent: CharacterSheet,
  agentClassName?: string
): boolean {
  const normalizedClass = normalizeCompendiumMatchKey(agentClassName || agent.classId);
  const agentClassKey = normalizedClass.includes('combatente')
    ? 'combatente'
    : normalizedClass.includes('especialista')
    ? 'especialista'
    : normalizedClass.includes('ocultista')
    ? 'ocultista'
    : '';
  const isOccultist = agentClassKey === 'ocultista';

  if (ent.category === 'creature' || ent.category === 'rule') {
    return false;
  }

  if (ent.category === 'class') {
    if (ent.id === agent.classId) return true;
    const entName = normalizeCompendiumMatchKey(ent.name);
    if (agentClassKey && entName.includes(agentClassKey)) return true;
    return false;
  }

  if (ent.category === 'track') {
    if (!agentClassKey) return true;
    const hints = getEntityClassHints(ent);
    if (hints.length === 0) return true;
    return hints.includes(agentClassKey);
  }

  if (ent.category === 'power') {
    const hints = getEntityClassHints(ent);
    const sub = normalizeCompendiumMatchKey(ent.subCategory);
    const isParanormal =
      sub.includes('paranormal') || (hints.length === 0 && Boolean(ent.element && ent.element !== 'Nenhum'));
    if (isParanormal) return true;
    if (hints.length === 0) return true;
    if (!agentClassKey) return true;
    return hints.includes(agentClassKey);
  }

  if (ent.category === 'ritual') {
    const maxCircle = getAgentMaxRitualCircle(agent.nex, isOccultist);
    if (typeof ent.circle === 'number') {
      return ent.circle <= maxCircle;
    }
    return true;
  }

  // weapon, item, origin, skill, condition
  return true;
}
