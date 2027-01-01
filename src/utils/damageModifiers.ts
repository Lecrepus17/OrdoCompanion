import { getRuntimeCompendiumEntityById } from '../data/compendiumRuntimeStore';
import {
  AgentDamageProfile,
  CharacterAttack,
  CharacterAttributes,
  CharacterSheet,
  CompendiumEntity,
  CustomWeapon,
  DynamicDamageComponent,
  ParanormalElement,
  ResolvedAttackDamage,
  ResolvedRitualDamage,
  SituationalDamageToggles,
  WeaponType,
} from '../types/compendium';
import { summarizeActiveConditions } from './conditionsEffects';
import { calculateInventoryMechanicsSummary } from './inventoryItems';
import {
  calculateCharacterVitals,
  detectVitalsModifiers,
  getPeRoundLimit,
} from './progression';
import { parseCritical } from './weapons';

// Entidades extras (armas, poderes, trilhas) são consultadas dinamicamente do runtime store.

function normalizeStr(s?: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .trim();
}

const AGILE_WEAPON_KEYWORDS = [
  'faca',
  'punhal',
  'cajado',
  'nunchaku',
  'florete',
  'katana',
  'adaga',
  'espada curta',
  'manopla',
  'soqueira',
  'baioneta',
  'shuriken',
  'bastao policial',
  'garra do harpia',
];

const LIGHT_MELEE_KEYWORDS = [
  'faca',
  'punhal',
  'nunchaku',
  'machadinha',
  'adaga',
  'soqueira',
  'manopla',
  'baioneta',
  'gancho de carne',
  'coronhada',
  'martelo',
  'desarmado',
  'soco',
];

const THROWN_WEAPON_KEYWORDS = [
  'arremesso',
  'azagaia',
  'shuriken',
  'faca tatica',
  'punhal x',
  'faca predadora',
  'primeira adaga',
];

const LONG_BULLET_FIREARM_KEYWORDS = [
  'fuzil',
  'metralhadora',
  'sniper',
  'balas longas',
];

/**
 * Calcula o bônus numérico de Ataque Especial do Combatente com base no PE gasto.
 */
export function getAtaqueEspecialBonus(peSpent: number): number {
  if (peSpent >= 5) return 20;
  if (peSpent === 4) return 15;
  if (peSpent === 3) return 10;
  if (peSpent === 2) return 5;
  return 0;
}

/**
 * Inspeciona a ficha do agente (classe, trilha, origem, poderes, habilidades, inventário e atributos)
 * e retorna o perfil consolidado de modificadores de dano.
 */
export function detectAgentDamageModifiers(
  character: CharacterSheet,
  getEntityById?: (id: string) => CompendiumEntity | undefined,
  effectiveAttributesOverride?: Partial<CharacterAttributes>
): AgentDamageProfile {
  const resolveEntity = (id: string): CompendiumEntity | undefined =>
    getEntityById ? getEntityById(id) : getRuntimeCompendiumEntityById(id);

  const invSummary = calculateInventoryMechanicsSummary(character.inventory || []);
  const baseAttrs = character.attributes || { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 };
  const attrs = {
    AGI:
      effectiveAttributesOverride?.AGI ??
      (baseAttrs.AGI ?? 1) + invSummary.attributeBonusesFromItems.AGI,
    FOR:
      effectiveAttributesOverride?.FOR ??
      (baseAttrs.FOR ?? 1) + invSummary.attributeBonusesFromItems.FOR,
    INT:
      effectiveAttributesOverride?.INT ??
      (baseAttrs.INT ?? 1) + invSummary.attributeBonusesFromItems.INT,
    PRE:
      effectiveAttributesOverride?.PRE ??
      (baseAttrs.PRE ?? 1) + invSummary.attributeBonusesFromItems.PRE,
    VIG:
      effectiveAttributesOverride?.VIG ??
      (baseAttrs.VIG ?? 1) + invSummary.attributeBonusesFromItems.VIG,
  };
  const nex = character.nex ?? 5;

  const classEnt = character.classId ? resolveEntity(character.classId) : undefined;
  const originEnt = character.originId ? resolveEntity(character.originId) : undefined;
  const trackEnt = character.trackId ? resolveEntity(character.trackId) : undefined;

  const classStr = `${normalizeStr(character.classId)} ${normalizeStr(classEnt?.name)}`;
  const originStr = `${normalizeStr(character.originId)} ${normalizeStr(originEnt?.name)}`;
  const trackStr = `${normalizeStr(character.trackId)} ${normalizeStr(trackEnt?.name)}`;

  let hasGolpePesado = false;
  let hasTiroCerteiro = false;
  let hasArtistaMarcial = false;
  let hasMilitarParaBellum = originStr.includes('militar') || originStr.includes('para bellum');
  let hasLutadorMaoPesada = originStr.includes('lutador') || originStr.includes('mao pesada');
  let operarioWeaponName: string | undefined = (
    character as unknown as { operarioWeaponName?: string }
  ).operarioWeaponName;
  let hasNinjaUrbano = false;
  let hasBalisticaAvancada = false;
  let hasMiraDeElite =
    trackStr.includes('atirador de elite') && nex >= 10;
  let hasAtiradorDisparoLetal =
    trackStr.includes('atirador de elite') && nex >= 40;
  let hasAtiradorAtirarParaMatar =
    trackStr.includes('atirador de elite') && nex >= 99;
  let hasExDuraoDiscount = false;
  let hasAssassinatoFurtivo = false;
  let hasChuvaDeBalas = false;
  let hasAniquiladorMaquinaDeMatar =
    trackStr.includes('aniquilador') && nex >= 99;
  let hasAniquiladorDestruidor =
    trackStr.includes('aniquilador') && nex >= 40;
  let hasGuerreiroTecnicaLetal =
    trackStr.includes('guerreiro') && nex >= 10;
  let hasGuerreiroPotenciaMaxima =
    trackStr.includes('guerreiro') && nex >= 99;
  let hasIncursorCqb =
    trackStr.includes('incursor') && nex >= 10;
  let hasPunhosEnraivecidos = false;
  let hasInfiltrador = trackStr.includes('infiltrador') && nex >= 10;
  let hasInfiltradorAssassinar = trackStr.includes('infiltrador') && nex >= 65;
  let hasRitualPotente = false;
  let hasRitualIntenso = false;
  let hasGraduadoRituaisEficientes =
    trackStr.includes('graduado') && nex >= 65;
  let hasIntuitivoPresencaPoderosa =
    trackStr.includes('intuitivo') && nex >= 40;
  let hasCriptologistaSeloSupremo =
    trackStr.includes('criptologista') && nex >= 99;
  let hasBibliotecarioForcaDoSaber =
    trackStr.includes('bibliotecario') && nex >= 99;
  let hasCajadoCruzSangue = false;
  let hasCajadoCruzSangueFull = false;
  let hasAntena = false;
  let hasPrimeiraAdaga = false;
  let hasSoqueira = false;
  let hasGolpeDeSorte = false;
  let hasGolpeDeSorteAffinity = false;
  let hasInstrumentoEletrico = false;
  let hasTatuagemRitualistica = false;
  let hasSangueFervente = false;
  let hasSangueFerventeAffinity = false;
  const especialistaElementoList: string[] = [];
  const mestreElementoList: string[] = [];
  const ritualPrediletoNames: string[] = [];
  let hasCatalisadorPotencializador = false;
  let hasCatalisadorPerturbador = false;
  let hasParareligiosidade = trackStr.includes('exorcista') && nex >= 65;
  let hasAllyDalmo = false;
  let hasAllyLabirinto = false;
  let hasAllyTorvo = false;

  let hasAtaqueEspecial = classStr.includes('combatente');

  const PARANORMAL_ELEMENTS_NORM = ['sangue', 'morte', 'conhecimento', 'energia', 'medo'];
  const extractChosenElements = (n: string, d: string): string[] => {
    const found: string[] = [];
    const parenMatch = n.match(/\(([^)]+)\)/);
    if (parenMatch) {
      for (const el of PARANORMAL_ELEMENTS_NORM) {
        if (parenMatch[1].includes(el)) found.push(el);
      }
    }
    for (const el of PARANORMAL_ELEMENTS_NORM) {
      if (
        new RegExp(`(?:rituais\\s+de|escolhido\\s*[:\\-]|elemento\\s*[:\\-])\\s*${el}`).test(
          `${n} ${d}`
        ) &&
        !found.includes(el)
      ) {
        found.push(el);
      }
    }
    return found;
  };

  const scanText = (rawName: string, rawDesc: string = '', sourceEntityId?: string) => {
    const n = normalizeStr(rawName);
    const d = normalizeStr(rawDesc);

    if (n.includes('golpe pesado')) hasGolpePesado = true;
    if (n.includes('tiro certeiro')) hasTiroCerteiro = true;
    if (n.includes('artista marcial')) hasArtistaMarcial = true;
    if (n.includes('para bellum') || n.includes('militar')) hasMilitarParaBellum = true;
    if (n.includes('mao pesada')) hasLutadorMaoPesada = true;
    if (n.includes('ninja urbano')) hasNinjaUrbano = true;
    if (n.includes('balistica avancada')) hasBalisticaAvancada = true;
    if (n.includes('mira de elite')) hasMiraDeElite = true;
    if (n.includes('disparo letal')) hasAtiradorDisparoLetal = true;
    if (n.includes('atirar para matar')) hasAtiradorAtirarParaMatar = true;
    const dDash = d.replace(/[–—−]/g, '-');
    if (
      sourceEntityId === 'power__sobrevivendo_ao_horror__treinamento_especial_durao' ||
      n.includes('pancada forte') ||
      (n.includes('treinamento especial') && n.includes('durao')) ||
      /reduz(?:\s+em)?\s*-?1\s*pe\s+o\s+custo.*ataque especial|reduz\s+o\s+custo\s+de\s+ativacao\s+de\s+ataque\s+especial\s+em\s*-?1\s*pe/i.test(
        dDash
      )
    ) {
      hasExDuraoDiscount = true;
    }
    if (
      sourceEntityId === 'power__arquivos_secretos_02__assassinato_furtivo' ||
      n.includes('assassinato furtivo')
    ) {
      hasAssassinatoFurtivo = true;
    }
    if (
      sourceEntityId === 'power__arquivos_secretos_04__chuva_de_balas' ||
      n.includes('chuva de balas')
    ) {
      hasChuvaDeBalas = true;
    }
    if (n.includes('maquina de matar')) hasAniquiladorMaquinaDeMatar = true;
    if (n.includes('destruidor') && (n.includes('aniquilador') || d.includes('multiplicador'))) {
      hasAniquiladorDestruidor = true;
    }
    if (n.includes('potencia maxima')) hasGuerreiroPotenciaMaxima = true;
    if (n.includes('tecnica letal')) hasGuerreiroTecnicaLetal = true;
    if (n.includes('close quarters battle')) hasIncursorCqb = true;
    if (n.includes('punhos enraivecidos')) hasPunhosEnraivecidos = true;
    if (n.includes('ataque especial')) hasAtaqueEspecial = true;
    if (n.includes('ataque furtivo')) hasInfiltrador = true;
    if (n.includes('assassinar')) hasInfiltradorAssassinar = true;
    if (n.includes('ritual potente')) hasRitualPotente = true;
    if (n.includes('ritual intenso')) hasRitualIntenso = true;
    if (n.includes('rituais eficientes')) hasGraduadoRituaisEficientes = true;
    if (n.includes('presenca poderosa')) hasIntuitivoPresencaPoderosa = true;
    if (n.includes('selo supremo')) hasCriptologistaSeloSupremo = true;
    if (n.includes('a forca do saber')) hasBibliotecarioForcaDoSaber = true;
    if (
      n.includes('cajado da cruz de sangue') ||
      sourceEntityId === 'item__arquivos_secretos_07__cajado_da_cruz_de_sangue'
    ) {
      hasCajadoCruzSangue = true;
      if (
        sourceEntityId === 'item__arquivos_secretos_07__cajado_da_cruz_de_sangue' ||
        d.includes('-1 pe') ||
        d.includes('–1 pe') ||
        !d.includes('+1 dado de sangue')
      ) {
        hasCajadoCruzSangueFull = true;
      }
    }
    if (
      n === 'a antena' ||
      n.startsWith('a antena ') ||
      sourceEntityId === 'item__arquivos_secretos_02__a_antena'
    ) {
      hasAntena = true;
    }
    if (
      n.includes('primeira adaga') ||
      sourceEntityId === 'item__sobrevivendo_ao_horror__a_primeira_adaga'
    ) {
      hasPrimeiraAdaga = true;
    }
    if (n.includes('soqueira') || sourceEntityId === 'item__livro_base__soqueira') {
      hasSoqueira = true;
    }
    if (n.includes('golpe de sorte')) {
      hasGolpeDeSorte = true;
      if (n.includes('afinidade') || (character.affinity === 'Energia' && nex >= 50)) {
        hasGolpeDeSorteAffinity = true;
      }
    }
    if (n.includes('instrumento eletrico de combate')) {
      hasInstrumentoEletrico = true;
    }
    if (n.includes('tatuagem ritualistica')) {
      hasTatuagemRitualistica = true;
    }
    if (n.includes('sangue fervente')) {
      hasSangueFervente = true;
      if (n.includes('afinidade') || (character.affinity === 'Sangue' && nex >= 50)) {
        hasSangueFerventeAffinity = true;
      }
    }
    if (n.includes('especialista em elemento')) {
      for (const el of extractChosenElements(n, d)) {
        if (!especialistaElementoList.includes(el)) especialistaElementoList.push(el);
      }
    }
    if (n.includes('mestre em elemento')) {
      for (const el of extractChosenElements(n, d)) {
        if (!mestreElementoList.includes(el)) mestreElementoList.push(el);
      }
    }
    if (n.includes('ritual predileto')) {
      const parenMatch = n.match(/\(([^)]+)\)/);
      if (parenMatch && parenMatch[1].trim()) {
        ritualPrediletoNames.push(parenMatch[1].trim());
      }
      const colonMatch = n.match(/ritual\s+predileto\s*[:\-]\s*([^(\n.;,]+)/);
      if (colonMatch && colonMatch[1].trim()) {
        ritualPrediletoNames.push(colonMatch[1].trim());
      }
      const descMatch = d.match(
        /(?:ritual\s+escolhido\s*[:\-]|ritual\s+predileto\s*[:\-]|reduz\s+o\s+custo\s+do\s+ritual)\s+([^.\n,;]+?)(?:\s+em\s*-?\d+|\s*$)/
      );
      if (descMatch && descMatch[1].trim()) {
        ritualPrediletoNames.push(descMatch[1].trim());
      }
    }
    if (n.includes('catalisador potencializador')) hasCatalisadorPotencializador = true;
    if (n.includes('catalisador perturbador')) hasCatalisadorPerturbador = true;
    if (n.includes('parareligiosidade')) hasParareligiosidade = true;

    if (!operarioWeaponName && (n.includes('ferramenta de trabalho') || n.includes('operario'))) {
      const match =
        rawName.match(/(?:ferramenta de trabalho|arma escolhida)\s*[:\-]\s*([^(\n.;,]+)/i) ||
        rawDesc.match(/(?:ferramenta de trabalho|arma escolhida)\s*[:\-]\s*([^(\n.;,]+)/i);
      if (match && match[1]) {
        operarioWeaponName = match[1].trim();
      }
    }
  };

  if (Array.isArray(character.abilities)) {
    for (const ab of character.abilities) {
      scanText(ab.name || '', ab.description || '');
    }
  }

  if (Array.isArray(character.entityIds)) {
    for (const eid of character.entityIds) {
      const ent = resolveEntity(eid);
      scanText(ent?.name || eid, ent?.description || ent?.powerDescription || '', eid);
    }
  }

  if (Array.isArray(character.inventory)) {
    for (const item of character.inventory) {
      if (item.equipped === false || (item.quantity ?? 1) <= 0) continue;
      scanText(item.name || '', item.details || '', item.sourceEntityId);
      const itemNorm = normalizeStr(item.name);
      if (
        item.sourceEntityId === 'item__arquivos_secretos_02__dalmo_magno_como_aliado' ||
        itemNorm.includes('dalmo')
      ) {
        hasAllyDalmo = true;
      }
      if (
        item.sourceEntityId === 'item__arquivos_secretos_02__labirinto_como_aliado' ||
        itemNorm.includes('labirinto')
      ) {
        hasAllyLabirinto = true;
      }
      if (
        item.sourceEntityId === 'item__arquivos_secretos_03__torvo' ||
        itemNorm === 'torvo'
      ) {
        hasAllyTorvo = true;
      }
    }
  }

  if (character.notes && !operarioWeaponName) {
    const noteMatch = character.notes.match(/ferramenta de trabalho\s*[:\-]\s*([^\n.,;]+)/i);
    if (noteMatch && noteMatch[1]) {
      operarioWeaponName = noteMatch[1].trim();
    }
  }

  // Escala de Artista Marcial por NEX
  let artistaMarcialDice = '1d6';
  if (nex >= 70) artistaMarcialDice = '1d10';
  else if (nex >= 35) artistaMarcialDice = '1d8';

  // Escala de Ataque Especial por NEX
  let ataqueEspecialMaxPe = 0;
  if (hasAtaqueEspecial) {
    if (nex >= 85) ataqueEspecialMaxPe = 5;
    else if (nex >= 55) ataqueEspecialMaxPe = 4;
    else if (nex >= 25) ataqueEspecialMaxPe = 3;
    else if (nex >= 5) ataqueEspecialMaxPe = 2;
  }

  // Escala de Ataque Furtivo por NEX (Infiltrador) + Assassinato Furtivo (+1d6)
  let ataqueFurtivoDice: string | undefined = undefined;
  if (hasInfiltrador || hasAssassinatoFurtivo) {
    const baseFurtivoCount = nex >= 99 ? 4 : nex >= 65 ? 3 : nex >= 40 ? 2 : 1;
    const totalFurtivoCount = baseFurtivoCount + (hasAssassinatoFurtivo ? 1 : 0);
    ataqueFurtivoDice = `${totalFurtivoCount}d6`;
  }

  if (!effectiveAttributesOverride?.INT && hasBibliotecarioForcaDoSaber) {
    attrs.INT += 1;
  }
  const refPvMax = character.pvMax ?? 0;
  const isMachucado =
    refPvMax > 0 && (character.pvCurrent ?? refPvMax) <= Math.floor(refPvMax / 2);
  if (!effectiveAttributesOverride?.FOR && hasSangueFervente && isMachucado) {
    attrs.FOR += hasSangueFerventeAffinity ? 2 : 1;
  }

  const taticaEntry = character.skills?.['Tática'];
  const incursorTaticaBonus = (taticaEntry?.degree || 0) + (taticaEntry?.bonus || 0);

  const maskCfg = character.maskConfig;
  const hasActiveSupremeMask = Boolean(maskCfg?.enabled && maskCfg?.isActive);
  const maskBonusTests =
    hasActiveSupremeMask && maskCfg?.grantBonusTests !== false ? 5 : 0;
  const maskBonusDt =
    hasActiveSupremeMask && maskCfg?.grantBonusDt !== false ? 5 : 0;
  const maskExtraDamageDice =
    hasActiveSupremeMask && maskCfg?.grantBonusDiceDamage !== false ? 2 : 0;

  return {
    forValue: attrs.FOR ?? 1,
    agiValue: attrs.AGI ?? 1,
    intValue: attrs.INT ?? 1,
    preValue: attrs.PRE ?? 1,
    vigValue: attrs.VIG ?? 1,

    hasGolpePesado,
    hasTiroCerteiro,
    hasArtistaMarcial,
    artistaMarcialDice,
    hasMilitarParaBellum,
    hasLutadorMaoPesada,
    operarioWeaponName,
    hasNinjaUrbano,
    hasBalisticaAvancada,
    hasMiraDeElite,
    hasAniquiladorMaquinaDeMatar,
    hasGuerreiroTecnicaLetal,
    hasGuerreiroPotenciaMaxima,
    hasIncursorCqb,
    incursorTaticaBonus,
    hasPunhosEnraivecidos,
    hasGolpeDeSorte,
    hasGolpeDeSorteAffinity,
    hasInstrumentoEletrico,
    hasSoqueira,

    ataqueEspecialMaxPe,
    hasExDuraoDiscount,
    ataqueFurtivoDice,
    hasInfiltradorAssassinar,
    hasAssassinatoFurtivo,
    hasChuvaDeBalas,
    hasAtiradorDisparoLetal,
    hasAtiradorAtirarParaMatar,
    hasAniquiladorDestruidor,

    hasRitualPotente,
    hasRitualIntenso,
    hasGraduadoRituaisEficientes,
    hasIntuitivoPresencaPoderosa,
    hasCriptologistaSeloSupremo,
    hasCajadoCruzSangue,
    hasCajadoCruzSangueFull,
    hasAntena,
    hasPrimeiraAdaga,
    especialistaElementoList,
    mestreElementoList,
    ritualPrediletoNames,
    hasTatuagemRitualistica,
    hasCatalisadorPotencializador,
    hasCatalisadorPerturbador,
    hasParareligiosidade,

    hasActiveSupremeMask,
    maskBonusTests,
    maskBonusDt,
    maskExtraDamageDice,

    hasAllyDalmo,
    hasAllyLabirinto,
    hasAllyTorvo,
  };
}

interface ParsedDiceParts {
  primaryCount: number;
  primaryFaces: number;
  hasPrimaryDice: boolean;
  extraDice: Array<{ count: number; faces: number; tag?: string; element?: ParanormalElement }>;
  flatBonus: number;
}

function parseDamageParts(expr: string): ParsedDiceParts {
  const result: ParsedDiceParts = {
    primaryCount: 0,
    primaryFaces: 0,
    hasPrimaryDice: false,
    extraDice: [],
    flatBonus: 0,
  };
  if (!expr) return result;

  // Considerar apenas a fórmula primária caso haja alternativa com "/" (ex: "1d8/1d10")
  const primarySegment = expr.split('/')[0].trim();

  // Regex linear seguro para Hermes (sem lookbehinds)
  const diceRegex = /([+\-]?)\s*(\d*)d(\d+)(?:\s+(Sangue|Morte|Conhecimento|Energia|Medo|Fogo|Impacto|Corte|Perfuração|Perfuracao))?/gi;
  const consumedRanges: Array<{ start: number; end: number }> = [];
  let match: RegExpExecArray | null;
  let isFirst = true;

  while ((match = diceRegex.exec(primarySegment)) !== null) {
    consumedRanges.push({ start: match.index, end: match.index + match[0].length });
    const sign = match[1] === '-' ? -1 : 1;
    const count = (match[2] ? parseInt(match[2], 10) : 1) * sign;
    const faces = parseInt(match[3], 10);
    const elementTag = match[4] as ParanormalElement | undefined;

    if (isFirst) {
      result.primaryCount = Math.max(1, count);
      result.primaryFaces = Math.max(2, faces);
      result.hasPrimaryDice = true;
      isFirst = false;
    } else {
      result.extraDice.push({
        count,
        faces,
        tag: elementTag || undefined,
        element: elementTag,
      });
    }
  }

  // Extrair constantes numéricas fora das expressões de dados (sem lookahead negativo complexo no Hermes)
  let remaining = '';
  let cursor = 0;
  for (const range of consumedRanges) {
    remaining += primarySegment.slice(cursor, range.start) + ' ';
    cursor = range.end;
  }
  remaining += primarySegment.slice(cursor);

  const flatRegex = /([+\-]?)\s*(\d+)/g;
  while ((match = flatRegex.exec(remaining)) !== null) {
    const sign = match[1] === '-' ? -1 : 1;
    const val = parseInt(match[2], 10) || 0;
    result.flatBonus += sign * val;
  }

  return result;
}

interface WeaponClassification {
  weaponType: WeaponType;
  isUnarmed: boolean;
  isThrown: boolean;
  isAgile: boolean;
  isLightMelee: boolean;
  isArcoComposto: boolean;
  isEstilingue: boolean;
  usesLongBullets: boolean;
}

function classifyAttackWeapon(
  attack: CharacterAttack,
  customWeapon?: CustomWeapon
): WeaponClassification {
  const nameNorm = normalizeStr(attack.name);
  const baseNameNorm = normalizeStr(customWeapon?.baseWeaponName);
  const combinedName = `${nameNorm} ${baseNameNorm}`;
  const specialNorm = normalizeStr(attack.special);
  const rangeNorm = normalizeStr(customWeapon?.finalRange || attack.range);
  const ammoNorm = normalizeStr(customWeapon?.ammoType);

  const isUnarmed =
    combinedName.includes('desarmad') ||
    combinedName.includes('soco') ||
    combinedName.includes('chute') ||
    combinedName.includes('manopla');

  const isThrown =
    THROWN_WEAPON_KEYWORDS.some((kw) => combinedName.includes(kw)) ||
    specialNorm.includes('arremesso') ||
    ((combinedName.includes('lanca') || combinedName.includes('faca') || combinedName.includes('machadinha') || combinedName.includes('punhal') || combinedName.includes('adaga')) &&
      rangeNorm.includes('curto') &&
      !combinedName.includes('fuzil') &&
      !combinedName.includes('pistola') &&
      !combinedName.includes('revolver'));

  let weaponType: WeaponType = 'Corpo a corpo';
  if (customWeapon?.weaponType) {
    weaponType = customWeapon.weaponType;
  } else if (
    combinedName.includes('pistola') ||
    combinedName.includes('revolver') ||
    combinedName.includes('fuzil') ||
    combinedName.includes('espingarda') ||
    combinedName.includes('submetralhadora') ||
    combinedName.includes('metralhadora') ||
    combinedName.includes('bazuca') ||
    combinedName.includes('chamas') ||
    combinedName.includes('sniper') ||
    combinedName.includes('arcabuz') ||
    specialNorm.includes('balistico') ||
    specialNorm.includes('arma de fogo') ||
    specialNorm.includes('balas curtas') ||
    specialNorm.includes('balas longas') ||
    specialNorm.includes('cartuchos')
  ) {
    weaponType = 'Fogo';
  } else if (
    combinedName.includes('arco') ||
    combinedName.includes('besta') ||
    combinedName.includes('balestra') ||
    combinedName.includes('estilingue') ||
    combinedName.includes('pregador') ||
    specialNorm.includes('disparo') ||
    specialNorm.includes('flechas')
  ) {
    weaponType = 'Disparo';
  } else if (
    rangeNorm &&
    !rangeNorm.includes('corpo') &&
    rangeNorm !== '—' &&
    rangeNorm !== '-' &&
    !isThrown &&
    attack.skillName === 'Pontaria'
  ) {
    weaponType = 'Fogo';
  }

  const isArcoComposto = combinedName.includes('arco composto');
  const isEstilingue = combinedName.includes('estilingue');

  const isAgile =
    weaponType === 'Corpo a corpo' &&
    (AGILE_WEAPON_KEYWORDS.some((kw) => combinedName.includes(kw)) ||
      specialNorm.includes('arma agil') ||
      specialNorm.includes('agil'));

  const isLightMelee =
    weaponType === 'Corpo a corpo' &&
    (customWeapon?.handedness === 'Leve' ||
      LIGHT_MELEE_KEYWORDS.some((kw) => combinedName.includes(kw)) ||
      specialNorm.includes('leve'));

  const usesLongBullets =
    weaponType === 'Fogo' &&
    (ammoNorm.includes('balas longas') ||
      specialNorm.includes('balas longas') ||
      LONG_BULLET_FIREARM_KEYWORDS.some((kw) => combinedName.includes(kw)));

  return {
    weaponType,
    isUnarmed,
    isThrown,
    isAgile,
    isLightMelee,
    isArcoComposto,
    isEstilingue,
    usesLongBullets,
  };
}

/**
 * Formata uma lista de componentes atômicos em uma descrição textual legível.
 */
export function formatDamageBreakdown(breakdown: DynamicDamageComponent[]): string {
  if (!breakdown || breakdown.length === 0) return '';
  return breakdown.map((c) => `${c.source}: ${c.expression}`).join(' • ');
}

/**
 * Resolve dinamicamente todas as fórmulas, componentes, bônus de atributos, poderes,
 * buffs situacionais, custos de PE e acerto crítico de um ataque para um agente específico,
 * sem alterar a CustomWeapon compartilhada na Armaria.
 */
export function resolveAgentAttackDamage(options: {
  attack: CharacterAttack;
  character: CharacterSheet;
  customWeapon?: CustomWeapon;
  toggles?: SituationalDamageToggles;
  profile?: AgentDamageProfile;
  getEntityById?: (id: string) => CompendiumEntity | undefined;
}): ResolvedAttackDamage {
  const { attack, character, customWeapon, toggles = {}, getEntityById } = options;
  const profile = options.profile || detectAgentDamageModifiers(character, getEntityById);
  const cls = classifyAttackWeapon(attack, customWeapon);

  const breakdown: DynamicDamageComponent[] = [];
  const rawWeaponExprFull = customWeapon
    ? customWeapon.baseDamage || attack.damage || '1d6'
    : attack.damage || '1d6';
  const rawWeaponParts = rawWeaponExprFull.includes('/')
    ? rawWeaponExprFull
        .split('/')
        .map((p) => p.trim())
        .filter(Boolean)
    : [rawWeaponExprFull];
  const rawWeaponExpr =
    toggles.versatileMode === 1 && rawWeaponParts[1]
      ? rawWeaponParts[1]
      : rawWeaponParts[0] || rawWeaponExprFull;
  const parsed = parseDamageParts(rawWeaponExpr);

  // Passo 1: Base da Arma
  let baseCount = parsed.primaryCount || 1;
  let baseFaces = parsed.primaryFaces || 6;

  if (cls.isUnarmed && profile.hasArtistaMarcial) {
    const amMatch = profile.artistaMarcialDice.match(/(\d+)d(\d+)/i);
    if (amMatch) {
      const amCount = parseInt(amMatch[1], 10);
      const amFaces = parseInt(amMatch[2], 10);
      if (amCount * amFaces > baseCount * baseFaces || !parsed.hasPrimaryDice) {
        baseCount = amCount;
        baseFaces = amFaces;
      }
    }
  }

  const baseDiceStr = parsed.hasPrimaryDice || cls.isUnarmed
    ? `${baseCount}d${baseFaces}`
    : rawWeaponExpr;

  if (parsed.hasPrimaryDice || cls.isUnarmed) {
    breakdown.push({
      source: cls.isUnarmed && profile.hasArtistaMarcial ? 'Artista Marcial (Base)' : 'Base da Arma',
      type: 'base_dice',
      expression: baseDiceStr,
      multipliesOnCrit: true,
    });
  }

  // Passo 2: Passos e dados adicionais que integram a base da arma (multiplicam no crítico)
  let totalMultiplicativeBaseCount = baseCount;
  const modsList = (customWeapon?.modifications || []).map((m) => normalizeStr(m));
  const specialNorm = normalizeStr(attack.special);

  const hasCalibreGrosso = modsList.some((m) => m.includes('calibre grosso'));
  if (hasCalibreGrosso && cls.weaponType === 'Fogo') {
    totalMultiplicativeBaseCount += 1;
    breakdown.push({
      source: 'Calibre Grosso',
      type: 'base_dice',
      expression: `+1d${baseFaces}`,
      multipliesOnCrit: true,
    });
  }

  const isInstrumentoEletricoAttack =
    Boolean(profile.hasInstrumentoEletrico) &&
    (normalizeStr(attack.name).includes('instrumento eletrico') ||
      normalizeStr(customWeapon?.baseWeaponName).includes('instrumento eletrico') ||
      normalizeStr(attack.skillName) === 'artes');

  const isMeleeAttack = cls.weaponType === 'Corpo a corpo' && !cls.isUnarmed && !isInstrumentoEletricoAttack;
  if (isMeleeAttack && profile.hasGolpePesado) {
    totalMultiplicativeBaseCount += 1;
    breakdown.push({
      source: 'Golpe Pesado',
      type: 'base_dice',
      expression: `+1d${baseFaces}`,
      multipliesOnCrit: true,
    });
  }

  const favoriteInvItems = (character.inventory || []).filter(
    (it) => it.categoryReductionTag === 'aniquilador_favorita'
  );
  const customWpnReductionTag = (customWeapon as { categoryReductionTag?: string } | undefined)
    ?.categoryReductionTag;
  const hasAnyMarkedFavoriteWeapon =
    customWpnReductionTag === 'aniquilador_favorita' ||
    favoriteInvItems.length > 0;
  const attackNameNorm = normalizeStr(attack.name);
  const customWpnNameNorm = normalizeStr(customWeapon?.name);
  const isThisWeaponFavorite =
    customWpnReductionTag === 'aniquilador_favorita' ||
    favoriteInvItems.some((it) => {
      if (attack.customWeaponId && it.customWeaponId === attack.customWeaponId) return true;
      if (customWeapon?.id && it.customWeaponId === customWeapon.id) return true;
      const itNameNorm = normalizeStr(it.name);
      return Boolean(itNameNorm && (itNameNorm === attackNameNorm || (customWpnNameNorm && itNameNorm === customWpnNameNorm)));
    });
  const appliesMaquinaDeMatar =
    profile.hasAniquiladorMaquinaDeMatar &&
    !cls.isUnarmed &&
    (!hasAnyMarkedFavoriteWeapon || isThisWeaponFavorite);

  if (appliesMaquinaDeMatar) {
    totalMultiplicativeBaseCount += 1;
    breakdown.push({
      source: 'Máquina de Matar',
      type: 'base_dice',
      expression: `+1d${baseFaces}`,
      multipliesOnCrit: true,
    });
  }

  if (toggles.rajadaActive) {
    totalMultiplicativeBaseCount += 1;
    breakdown.push({
      source: 'Rajada',
      type: 'base_dice',
      expression: `+1d${baseFaces}`,
      multipliesOnCrit: true,
    });
    if (profile.hasChuvaDeBalas) {
      totalMultiplicativeBaseCount += 2;
      breakdown.push({
        source: 'Chuva de Balas',
        type: 'base_dice',
        expression: `+2d${baseFaces}`,
        multipliesOnCrit: true,
      });
    }
  }

  if (toggles.empuxoActive) {
    totalMultiplicativeBaseCount += 1;
    breakdown.push({
      source: 'Empuxo (Arremesso)',
      type: 'base_dice',
      expression: `+1d${baseFaces}`,
      multipliesOnCrit: true,
    });
  }

  // Passo 3: Maldições e munições presentes na própria arma
  const extraDiceGroups: Array<{
    count: number;
    faces: number;
    tag?: string;
    multipliesOnCrit: boolean;
  }> = [];

  const hasLancinanteMod =
    modsList.some((m) => m.includes('lancinante')) ||
    (!customWeapon && specialNorm.includes('lancinante'));

  // Dados secundários já presentes em baseDamage (ex: "1d8 + 1d8 Sangue" do Machado do Mutilador)
  // ou em attack.damage quando sem customWeapon
  let lancinanteHandled = false;
  for (const ex of parsed.extraDice) {
    if (
      !customWeapon &&
      hasLancinanteMod &&
      !lancinanteHandled &&
      ex.count === 1 &&
      ex.faces === 8
    ) {
      lancinanteHandled = true;
      extraDiceGroups.push({
        count: 1,
        faces: 8,
        tag: 'Sangue',
        multipliesOnCrit: true,
      });
      breakdown.push({
        source: 'Lancinante',
        type: 'base_dice',
        expression: '+1d8 Sangue',
        multipliesOnCrit: true,
        element: 'Sangue',
      });
    } else {
      extraDiceGroups.push({
        count: ex.count,
        faces: ex.faces,
        tag: ex.tag,
        multipliesOnCrit: false,
      });
      breakdown.push({
        source: ex.tag ? `Dano Extra (${ex.tag})` : 'Dano Extra da Arma',
        type: 'extra_dice',
        expression: `+${ex.count}d${ex.faces}${ex.tag ? ` ${ex.tag}` : ''}`,
        multipliesOnCrit: false,
        element: ex.element,
      });
    }
  }

  if (hasLancinanteMod && !lancinanteHandled) {
    lancinanteHandled = true;
    extraDiceGroups.push({
      count: 1,
      faces: 8,
      tag: 'Sangue',
      multipliesOnCrit: true,
    });
    breakdown.push({
      source: 'Lancinante',
      type: 'base_dice',
      expression: '+1d8 Sangue',
      multipliesOnCrit: true,
      element: 'Sangue',
    });
  }

  if (customWeapon) {
    if (modsList.some((m) => m.includes('hemofagica'))) {
      extraDiceGroups.push({ count: 1, faces: 6, tag: 'Sangue', multipliesOnCrit: false });
      breakdown.push({
        source: 'Hemofágica',
        type: 'extra_dice',
        expression: '+1d6 Sangue',
        multipliesOnCrit: false,
        element: 'Sangue',
      });
    }
    if (modsList.some((m) => m.includes('erosiva'))) {
      extraDiceGroups.push({ count: 1, faces: 8, tag: 'Morte', multipliesOnCrit: false });
      breakdown.push({
        source: 'Erosiva',
        type: 'extra_dice',
        expression: '+1d8 Morte',
        multipliesOnCrit: false,
        element: 'Morte',
      });
    }
    if (modsList.some((m) => m.includes('faisca'))) {
      extraDiceGroups.push({ count: 1, faces: 6, tag: 'Energia', multipliesOnCrit: false });
      breakdown.push({
        source: 'Faísca',
        type: 'extra_dice',
        expression: '+1d6 Energia',
        multipliesOnCrit: false,
        element: 'Energia',
      });
    }
    if (modsList.some((m) => m.includes('explosiva'))) {
      extraDiceGroups.push({ count: 2, faces: 6, multipliesOnCrit: false });
      breakdown.push({
        source: 'Munição Explosiva',
        type: 'extra_dice',
        expression: '+2d6',
        multipliesOnCrit: false,
      });
    }
  }

  // Acessório Punhos Enraivecidos em ataque desarmado
  if (cls.isUnarmed && profile.hasPunhosEnraivecidos && !normalizeStr(attack.name).includes('punhos enraivecidos')) {
    extraDiceGroups.push({ count: 1, faces: 8, tag: 'Sangue', multipliesOnCrit: false });
    breakdown.push({
      source: 'Punhos Enraivecidos',
      type: 'extra_dice',
      expression: '+1d8 Sangue',
      multipliesOnCrit: false,
      element: 'Sangue',
    });
  }

  // Aliado Dalmo Magno: +1d10 pontos de dano de Energia em ataques
  if (profile.hasAllyDalmo) {
    extraDiceGroups.push({ count: 1, faces: 10, tag: 'Energia', multipliesOnCrit: false });
    breakdown.push({
      source: 'Dalmo Magno (Aliado)',
      type: 'extra_dice',
      expression: '+1d10 Energia',
      multipliesOnCrit: false,
      element: 'Energia',
    });
  }

  // Passo 4: Bônus Numéricos Fixos da Arma
  let totalFlatBonus = 0;

  if (parsed.flatBonus !== 0) {
    totalFlatBonus += parsed.flatBonus;
    breakdown.push({
      source: 'Bônus Base da Arma',
      type: 'flat_bonus',
      expression: parsed.flatBonus >= 0 ? `+${parsed.flatBonus}` : `${parsed.flatBonus}`,
      numericValue: parsed.flatBonus,
      multipliesOnCrit: false,
    });
  }

  if (customWeapon) {
    const hasCruelMod = modsList.some((m) => m.includes('cruel'));
    if (hasCruelMod) {
      totalFlatBonus += 2;
      breakdown.push({
        source: 'Modificação Cruel',
        type: 'flat_bonus',
        expression: '+2',
        numericValue: 2,
        multipliesOnCrit: false,
      });
    } else if (customWeapon.damageBonus && customWeapon.damageBonus !== parsed.flatBonus) {
      totalFlatBonus += customWeapon.damageBonus;
      breakdown.push({
        source: 'Modificações da Arma',
        type: 'flat_bonus',
        expression: `+${customWeapon.damageBonus}`,
        numericValue: customWeapon.damageBonus,
        multipliesOnCrit: false,
      });
    }
  }

  // Soqueira equipada soma +1 em ataques desarmados
  if (cls.isUnarmed && profile.hasSoqueira && !normalizeStr(attack.name).includes('soqueira')) {
    totalFlatBonus += 1;
    breakdown.push({
      source: 'Soqueira',
      type: 'flat_bonus',
      expression: '+1',
      numericValue: 1,
      multipliesOnCrit: false,
    });
  }

  // Passo 5: Resolução de Atributo do Agente (NUNCA multiplica no crítico)
  let attributeApplied: 'FOR' | 'AGI' | 'INT' | 'PRE' | undefined = undefined;
  const effectiveAgile = cls.isAgile || (cls.isUnarmed && profile.hasArtistaMarcial);

  if (isInstrumentoEletricoAttack) {
    attributeApplied = 'PRE';
    if (profile.preValue !== 0) {
      totalFlatBonus += profile.preValue;
      breakdown.push({
        source: 'Presença (Instrumento Elétrico)',
        type: 'flat_bonus',
        expression: profile.preValue >= 0 ? `+${profile.preValue}` : `${profile.preValue}`,
        numericValue: profile.preValue,
        multipliesOnCrit: false,
      });
    }
  } else if (cls.weaponType === 'Corpo a corpo' || cls.isThrown || cls.isUnarmed) {
    if (effectiveAgile && profile.agiValue > profile.forValue) {
      attributeApplied = 'AGI';
      if (profile.agiValue !== 0) {
        totalFlatBonus += profile.agiValue;
        breakdown.push({
          source: 'Agilidade',
          type: 'flat_bonus',
          expression: `+${profile.agiValue}`,
          numericValue: profile.agiValue,
          multipliesOnCrit: false,
        });
      }
    } else {
      attributeApplied = 'FOR';
      if (profile.forValue !== 0) {
        totalFlatBonus += profile.forValue;
        breakdown.push({
          source: 'Força',
          type: 'flat_bonus',
          expression: profile.forValue >= 0 ? `+${profile.forValue}` : `${profile.forValue}`,
          numericValue: profile.forValue,
          multipliesOnCrit: false,
        });
      }
    }
  } else if (cls.weaponType === 'Disparo') {
    if ((cls.isArcoComposto || cls.isEstilingue) && profile.forValue !== 0) {
      attributeApplied = 'FOR';
      totalFlatBonus += profile.forValue;
      breakdown.push({
        source: cls.isEstilingue ? 'Força (Estilingue)' : 'Força (Arco Composto)',
        type: 'flat_bonus',
        expression: profile.forValue >= 0 ? `+${profile.forValue}` : `${profile.forValue}`,
        numericValue: profile.forValue,
        multipliesOnCrit: false,
      });
    }
    if (profile.hasTiroCerteiro && profile.agiValue !== 0) {
      if (!attributeApplied) attributeApplied = 'AGI';
      totalFlatBonus += profile.agiValue;
      breakdown.push({
        source: 'Tiro Certeiro (AGI)',
        type: 'flat_bonus',
        expression: `+${profile.agiValue}`,
        numericValue: profile.agiValue,
        multipliesOnCrit: false,
      });
    }
  } else if (cls.weaponType === 'Fogo') {
    if (cls.usesLongBullets && profile.hasMiraDeElite && profile.intValue !== 0) {
      attributeApplied = 'INT';
      totalFlatBonus += profile.intValue;
      breakdown.push({
        source: 'Mira de Elite (INT)',
        type: 'flat_bonus',
        expression: `+${profile.intValue}`,
        numericValue: profile.intValue,
        multipliesOnCrit: false,
      });
    }
  }

  // Passo 6: Poderes Fixos e Origens (NUNCA multiplicam no crítico)
  if (profile.hasLutadorMaoPesada && (cls.weaponType === 'Corpo a corpo' || cls.isUnarmed)) {
    totalFlatBonus += 2;
    breakdown.push({
      source: 'Mão Pesada (Lutador)',
      type: 'flat_bonus',
      expression: '+2',
      numericValue: 2,
      multipliesOnCrit: false,
    });
  }

  if (profile.hasMilitarParaBellum && cls.weaponType === 'Fogo') {
    totalFlatBonus += 2;
    breakdown.push({
      source: 'Para Bellum (Militar)',
      type: 'flat_bonus',
      expression: '+2',
      numericValue: 2,
      multipliesOnCrit: false,
    });
  }

  if (profile.hasBalisticaAvancada && cls.weaponType === 'Fogo') {
    totalFlatBonus += 2;
    breakdown.push({
      source: 'Balística Avançada',
      type: 'flat_bonus',
      expression: '+2',
      numericValue: 2,
      multipliesOnCrit: false,
    });
  }

  if (profile.hasIncursorCqb && cls.weaponType === 'Fogo' && (profile.incursorTaticaBonus || 0) !== 0) {
    const taticaBonus = profile.incursorTaticaBonus || 0;
    totalFlatBonus += taticaBonus;
    breakdown.push({
      source: 'Incursor (Tática)',
      type: 'flat_bonus',
      expression: taticaBonus >= 0 ? `+${taticaBonus}` : `${taticaBonus}`,
      numericValue: taticaBonus,
      multipliesOnCrit: false,
    });
  }

  if (
    profile.hasNinjaUrbano &&
    ((cls.weaponType === 'Corpo a corpo' && !cls.isUnarmed) || cls.weaponType === 'Disparo')
  ) {
    totalFlatBonus += 2;
    breakdown.push({
      source: 'Ninja Urbano',
      type: 'flat_bonus',
      expression: '+2',
      numericValue: 2,
      multipliesOnCrit: false,
    });
  }

  let isOperarioToolMatch = false;
  if (profile.operarioWeaponName) {
    const toolNorm = normalizeStr(profile.operarioWeaponName);
    const atkNameNorm = normalizeStr(attack.name);
    const baseWeaponNorm = normalizeStr(customWeapon?.baseWeaponName);
    if (
      toolNorm &&
      (atkNameNorm.includes(toolNorm) || (baseWeaponNorm && baseWeaponNorm.includes(toolNorm)))
    ) {
      isOperarioToolMatch = true;
      totalFlatBonus += 1;
      breakdown.push({
        source: 'Ferramenta de Trabalho',
        type: 'flat_bonus',
        expression: '+1',
        numericValue: 1,
        multipliesOnCrit: false,
      });
    }
  }

  // Passo 7: Modificadores Situacionais (PE / Buffs)
  let totalPeCost = 0;
  let attackBonusFromToggles = 0;

  if (toggles.energeticaActive) {
    totalPeCost += 2;
    attackBonusFromToggles += 5;
  }

  if (toggles.ataqueEspecialPeSpent && toggles.ataqueEspecialPeSpent >= 2) {
    const effectiveSpecialPeCost = profile.hasExDuraoDiscount
      ? Math.max(1, toggles.ataqueEspecialPeSpent - 1)
      : toggles.ataqueEspecialPeSpent;
    totalPeCost += effectiveSpecialPeCost;
    let specialBonus = getAtaqueEspecialBonus(toggles.ataqueEspecialPeSpent);
    if (profile.hasGuerreiroPotenciaMaxima && (cls.weaponType === 'Corpo a corpo' || cls.isUnarmed)) {
      specialBonus *= 2;
    }
    const alloc = toggles.ataqueEspecialAllocation || 'damage';
    if (alloc === 'damage') {
      totalFlatBonus += specialBonus;
      breakdown.push({
        source: 'Ataque Especial',
        type: 'flat_bonus',
        expression: `+${specialBonus}`,
        numericValue: specialBonus,
        multipliesOnCrit: false,
      });
    } else if (alloc === 'split') {
      const dmgPart = Math.floor(specialBonus / 10) * 5;
      const atkPart = specialBonus - dmgPart;
      if (dmgPart > 0) {
        totalFlatBonus += dmgPart;
        breakdown.push({
          source: 'Ataque Especial (Dividido)',
          type: 'flat_bonus',
          expression: `+${dmgPart}`,
          numericValue: dmgPart,
          multipliesOnCrit: false,
        });
      }
      attackBonusFromToggles += atkPart;
    } else if (alloc === 'attack') {
      attackBonusFromToggles += specialBonus;
    }
  }

  if (toggles.odioIncontrolavelBuff) {
    const odioBonus = toggles.odioIncontrolavelBuff.tier === 'verdadeiro' ? 5 : 2;
    totalFlatBonus += odioBonus;
    breakdown.push({
      source: 'Ódio Incontrolável',
      type: 'flat_bonus',
      expression: `+${odioBonus}`,
      numericValue: odioBonus,
      multipliesOnCrit: false,
    });
  }

  if (toggles.ataqueFurtivoActive) {
    totalPeCost += 1;
    const sneakFormula = profile.ataqueFurtivoDice || '1d6';
    const sneakMatch = sneakFormula.match(/(\d+)d(\d+)/i);
    if (sneakMatch) {
      let sneakCount = parseInt(sneakMatch[1], 10);
      let sneakFaces = parseInt(sneakMatch[2], 10);
      if (toggles.assassinatoFurtivoD8Active && profile.hasAssassinatoFurtivo) {
        totalPeCost += 2;
        sneakFaces = 8;
      }
      if (toggles.assassinarActive && profile.hasInfiltradorAssassinar) {
        totalPeCost += 3;
        sneakCount *= 2;
      }
      extraDiceGroups.push({
        count: sneakCount,
        faces: sneakFaces,
        tag: 'Furtivo',
        multipliesOnCrit: false,
      });
      const sneakSourceParts = ['Ataque Furtivo'];
      if (toggles.assassinatoFurtivoD8Active && profile.hasAssassinatoFurtivo) {
        sneakSourceParts.push('d8');
      }
      if (toggles.assassinarActive && profile.hasInfiltradorAssassinar) {
        sneakSourceParts.push('Assassinar');
      }
      breakdown.push({
        source: sneakSourceParts.join(' + '),
        type: 'extra_dice',
        expression: `+${sneakCount}d${sneakFaces}`,
        multipliesOnCrit: false,
      });
    }
  }

  if (toggles.antielementoActive) {
    totalPeCost += 2;
    extraDiceGroups.push({
      count: 4,
      faces: 8,
      multipliesOnCrit: false,
    });
    breakdown.push({
      source: 'Antielemento',
      type: 'extra_dice',
      expression: '+4d8',
      multipliesOnCrit: false,
    });
  }

  if (toggles.erosivaActive) {
    totalPeCost += 2;
    extraDiceGroups.push({
      count: 2,
      faces: 4,
      tag: 'Morte',
      multipliesOnCrit: false,
    });
    breakdown.push({
      source: 'Erosiva (2 PE)',
      type: 'extra_dice',
      expression: '+2d4 Morte',
      multipliesOnCrit: false,
      element: 'Morte',
    });
  }

  if (toggles.amaldicoarArmaBuff) {
    const { element, tier } = toggles.amaldicoarArmaBuff;
    const diceCount = tier === 'verdadeiro' ? 4 : tier === 'discente' ? 2 : 1;
    extraDiceGroups.push({
      count: diceCount,
      faces: 6,
      tag: element,
      multipliesOnCrit: false,
    });
    breakdown.push({
      source: `Amaldiçoar Arma (${element})`,
      type: 'extra_dice',
      expression: `+${diceCount}d6 ${element}`,
      multipliesOnCrit: false,
      element,
    });
  }

  if (toggles.chamasDoCaosBuff) {
    extraDiceGroups.push({
      count: 1,
      faces: 6,
      tag: 'Fogo',
      multipliesOnCrit: false,
    });
    breakdown.push({
      source: 'Chamas do Caos (Chamejar)',
      type: 'extra_dice',
      expression: '+1d6 Fogo',
      multipliesOnCrit: false,
      element: 'fogo',
    });
  }

  if (profile.hasActiveSupremeMask && (profile.maskExtraDamageDice ?? 0) > 0) {
    const maskDice = profile.maskExtraDamageDice || 2;
    extraDiceGroups.push({
      count: maskDice,
      faces: baseFaces,
      multipliesOnCrit: false,
    });
    breakdown.push({
      source: 'Forma Suprema: Máscara',
      type: 'extra_dice',
      expression: `+${maskDice}d${baseFaces}`,
      multipliesOnCrit: false,
    });
  }

  // Passo 8: Crítico e Montagem das Fórmulas
  const critRaw = customWeapon?.finalCritical || attack.critical || '20/x2';
  const parsedCrit = parseCritical(critRaw);
  let criticalThreat = parsedCrit.threat;
  let criticalMultiplier = parsedCrit.mult;

  if (profile.hasGuerreiroTecnicaLetal && cls.weaponType === 'Corpo a corpo' && !cls.isThrown) {
    criticalThreat = Math.max(1, criticalThreat - 2);
  }
  if (appliesMaquinaDeMatar) {
    criticalThreat = Math.max(1, criticalThreat - 2);
  }
  if (profile.hasGolpeDeSorte) {
    criticalThreat = Math.max(1, criticalThreat - 1);
    if (profile.hasGolpeDeSorteAffinity) {
      criticalMultiplier += 1;
    }
  }
  if (isOperarioToolMatch) {
    criticalThreat = Math.max(1, criticalThreat - 1);
  }

  if (toggles.destruidorActive && profile.hasAniquiladorDestruidor) {
    totalPeCost += 2;
    criticalMultiplier += 1;
  }

  if (toggles.disparoLetalActive && profile.hasAtiradorDisparoLetal) {
    totalPeCost += 2;
    criticalThreat = Math.max(1, criticalThreat - 2);
  }

  const trackEntForEnsaio = character.trackId
    ? (getEntityById ? getEntityById(character.trackId) : undefined) ||
      getRuntimeCompendiumEntityById(character.trackId)
    : undefined;
  const isPerformaticoForEnsaio =
    normalizeStr(character.trackId).includes('performatico') ||
    normalizeStr(trackEntForEnsaio?.name).includes('performatico');
  if (character.performaticoEnsaioActive && isPerformaticoForEnsaio && (character.nex ?? 5) >= 10) {
    const nexVal = character.nex ?? 5;
    const ensaioMargin = nexVal >= 99 ? 4 : nexVal >= 65 ? 3 : nexVal >= 40 ? 2 : 1;
    criticalThreat = Math.max(1, criticalThreat - ensaioMargin);
  }

  const isMaxCritDamage = Boolean(toggles.atirarParaMatarActive && profile.hasAtiradorAtirarParaMatar);

  const formattedCritical =
    criticalThreat >= 20 && criticalMultiplier <= 2
      ? '20/x2'
      : criticalThreat >= 20
      ? `x${criticalMultiplier}`
      : `${criticalThreat}/x${criticalMultiplier}`;

  const flatSuffix =
    totalFlatBonus > 0 ? `+${totalFlatBonus}` : totalFlatBonus < 0 ? `${totalFlatBonus}` : '';

  let normalFormula = '';
  let criticalFormula = '';
  let displayDamage = '';

  if (!parsed.hasPrimaryDice && !cls.isUnarmed) {
    // Dano não-numérico ou estático sem dados (ex: "Variável")
    normalFormula = flatSuffix ? `${rawWeaponExpr}${flatSuffix}` : rawWeaponExpr;
    criticalFormula = normalFormula;
    displayDamage = normalFormula;
  } else {
    const baseNormalTerm = `${totalMultiplicativeBaseCount}d${baseFaces}`;
    const baseCritTerm = `${totalMultiplicativeBaseCount * criticalMultiplier}d${baseFaces}`;

    const normalExtraTerms = extraDiceGroups.map((g) => `${g.count}d${g.faces}`);
    const critExtraTerms = extraDiceGroups.map((g) =>
      g.multipliesOnCrit ? `${g.count * criticalMultiplier}d${g.faces}` : `${g.count}d${g.faces}`
    );

    const normalDicePart = [baseNormalTerm, ...normalExtraTerms].join('+');
    const critDicePart = [baseCritTerm, ...critExtraTerms].join('+');

    normalFormula = `${normalDicePart}${flatSuffix}`;
    criticalFormula = `${critDicePart}${flatSuffix}`;

    const displayExtraParts = extraDiceGroups.map(
      (g) => ` + ${g.count}d${g.faces}${g.tag ? ` ${g.tag}` : ''}`
    );
    displayDamage = `${baseNormalTerm}${flatSuffix}${displayExtraParts.join('')}`;
  }

  if (toggles.energeticaActive) {
    displayDamage = `${displayDamage} (Energia • ignora RD)`;
  }

  const condSummaryForAttack = summarizeActiveConditions(character.activeConditions);
  if (totalPeCost > 0 && condSummaryForAttack.peCostDelta > 0) {
    totalPeCost += condSummaryForAttack.peCostDelta;
    breakdown.push({
      source: 'Alquebrado',
      type: 'flat_bonus',
      expression: `+${condSummaryForAttack.peCostDelta} PE/PD`,
      multipliesOnCrit: false,
    });
  }

  const vitalsForLimit = calculateCharacterVitals(character, getEntityById);
  const peRound = Math.max(character.peRound || 0, vitalsForLimit.peRound);
  const currentEffort = character.useDeterminationPoints
    ? (character.pdCurrent ?? 0) + (character.pdTemp ?? 0)
    : (character.peCurrent ?? 0) + (character.peTemp ?? 0);
  const peCostExceedsLimit = totalPeCost > peRound;
  const peCostExceedsCurrent = totalPeCost > currentEffort;

  return {
    displayDamage,
    normalFormula,
    criticalFormula,
    criticalThreat,
    criticalMultiplier,
    formattedCritical,
    breakdown,
    totalPeCost,
    peCostExceedsLimit,
    peCostExceedsCurrent,
    attributeApplied,
    attackBonusFromToggles,
    isMaxCritDamage,
  };
}

function getBaseCirclePeCost(circle?: number, fallbackCost?: string): number {
  if (circle === 1) return 1;
  if (circle === 2) return 3;
  if (circle === 3) return 6;
  if (circle === 4) return 10;
  if (fallbackCost) {
    const m = fallbackCost.match(/(\d+)\s*PE/i);
    if (m) return parseInt(m[1], 10) || 1;
  }
  return 1;
}

function extractFirstDiceFromText(text?: string): string {
  if (!text) return '';
  // Priorizar dados de dano típicos (d4, d6, d8, d10, d12)
  const damageMatch = text.match(/(\d+d(?:4|6|8|10|12|100)(?:\s*[+\-]\s*\d+)?)/i);
  if (damageMatch && damageMatch[1]) {
    return damageMatch[1].replace(/\s+/g, '');
  }
  const anyMatch = text.match(/(\d+d\d+(?:\s*[+\-]\s*\d+)?)/i);
  if (anyMatch && anyMatch[1]) {
    return anyMatch[1].replace(/\s+/g, '');
  }
  return '';
}

function extractUpgradePe(upgradeText?: string): number {
  if (!upgradeText) return 0;
  const m = upgradeText.match(/\+\s*(\d+)\s*PE/i);
  return m ? parseInt(m[1], 10) || 0 : 0;
}

/**
 * Extrai a fórmula de dados e o custo em PE de um ritual para o círculo selecionado.
 */
export function extractRitualDiceFormula(
  ritual: Partial<CompendiumEntity> & { name: string; description?: string; cost?: string },
  tier: 'padrao' | 'discente' | 'verdadeiro' = 'padrao'
): { formula: string; peCost: number } {
  const basePe = getBaseCirclePeCost(ritual.circle, ritual.cost);
  const padraoFormula =
    (ritual.diceFormulas && ritual.diceFormulas.length > 0 ? ritual.diceFormulas[0] : '') ||
    extractFirstDiceFromText(ritual.description);

  if (tier === 'discente') {
    const discenteFormula = extractFirstDiceFromText(ritual.discente) || padraoFormula;
    const upgradePe = extractUpgradePe(ritual.discente) || 2;
    return { formula: discenteFormula, peCost: basePe + upgradePe };
  }

  if (tier === 'verdadeiro') {
    const verdFormula =
      extractFirstDiceFromText(ritual.verdadeiro) ||
      extractFirstDiceFromText(ritual.discente) ||
      padraoFormula;
    const upgradePe = extractUpgradePe(ritual.verdadeiro) || 5;
    return { formula: verdFormula, peCost: basePe + upgradePe };
  }

  return { formula: padraoFormula, peCost: basePe };
}

/**
 * Resolve o dano dinâmico e a DT de resistência de um ritual conjurado por um agente,
 * aplicando Ritual Potente (+INT), Ritual Intenso (+PRE) e catalisadores.
 */
export function resolveAgentRitualDamage(options: {
  ritual: Partial<CompendiumEntity> & { name: string; description?: string; cost?: string };
  character: CharacterSheet;
  tier?: 'padrao' | 'discente' | 'verdadeiro';
  toggles?: SituationalDamageToggles;
  profile?: AgentDamageProfile;
  getEntityById?: (id: string) => CompendiumEntity | undefined;
}): ResolvedRitualDamage {
  const { ritual, character, toggles = {}, getEntityById } = options;
  const tier = options.tier || toggles.ritualTier || 'padrao';
  const profile = options.profile || detectAgentDamageModifiers(character, getEntityById);

  const vitalsMods = detectVitalsModifiers(character, getEntityById);
  const vitalsForLimit = calculateCharacterVitals(character, getEntityById);
  const basePeRound = vitalsMods.className?.toLowerCase().includes('sobrevivente')
    ? 1
    : getPeRoundLimit(character.nex ?? 5);
  const peRound = Math.max(character.peRound || 0, vitalsForLimit.peRound);
  const ritualNameNorm = normalizeStr(ritual.name);
  const hasEquippedSeloForRitual =
    Boolean(profile.hasCriptologistaSeloSupremo) &&
    (character.inventory || []).some((item) => {
      if (item.equipped === false || (item.quantity ?? 1) <= 0) return false;
      const itemNorm = normalizeStr(item.name);
      if (!itemNorm.includes('selo')) return false;
      if (ritualNameNorm && itemNorm.includes(ritualNameNorm)) return true;
      if (itemNorm.includes('selo paranormal') && !/\([^)]+\)/.test(itemNorm)) return true;
      return false;
    });

  const ritualElemNorm = normalizeStr(ritual.element);
  const dtCatalystBonus =
    toggles.catalisadorPerturbadorActive || profile.hasCatalisadorPerturbador ? 2 : 0;
  const maskDtBonus = profile.maskBonusDt || 0;
  const invDtBonus = calculateInventoryMechanicsSummary(character.inventory || []).totalDtBonusFromItems;
  const graduadoDtBonus = profile.hasGraduadoRituaisEficientes ? 5 : 0;
  const seloSupremoDtBonus = hasEquippedSeloForRitual ? 5 : 0;
  const especialistaDtBonus =
    ritualElemNorm && (profile.especialistaElementoList || []).includes(ritualElemNorm) ? 2 : 0;
  const cajadoDtBonus = profile.hasCajadoCruzSangueFull && ritualElemNorm === 'sangue' ? 1 : 0;
  const dtAttrKey =
    vitalsMods.hasMonstruosoDtSwap && vitalsMods.monstruosoPeAttrKey
      ? vitalsMods.monstruosoPeAttrKey
      : 'PRE';
  const dtAttrValue =
    dtAttrKey === 'FOR'
      ? profile.forValue
      : dtAttrKey === 'AGI'
      ? profile.agiValue
      : dtAttrKey === 'INT'
      ? profile.intValue
      : dtAttrKey === 'VIG'
      ? profile.vigValue
      : profile.preValue;
  const dtResistance =
    10 +
    basePeRound +
    dtAttrValue +
    dtCatalystBonus +
    invDtBonus +
    maskDtBonus +
    graduadoDtBonus +
    seloSupremoDtBonus +
    especialistaDtBonus +
    cajadoDtBonus;

  const { formula: baseFormula, peCost: extractedPeCost } = extractRitualDiceFormula(ritual, tier);
  const useFreeAdvanced = Boolean(
    (character.maskConfig?.enabled &&
      character.maskConfig?.isActive &&
      character.maskConfig?.freeAdvancedRituals &&
      tier !== 'padrao') ||
      (hasEquippedSeloForRitual && tier !== 'padrao')
  );
  let peCostReduction = 0;
  if (ritualElemNorm && (profile.mestreElementoList || []).includes(ritualElemNorm)) {
    peCostReduction += 1;
  }
  if (
    ritualNameNorm &&
    (profile.ritualPrediletoNames || []).some(
      (pred) => ritualNameNorm.includes(pred) || pred.includes(ritualNameNorm)
    )
  ) {
    peCostReduction += 1;
  }
  if (profile.hasTatuagemRitualistica && normalizeStr(ritual.range).includes('pessoal')) {
    peCostReduction += 1;
  }
  if (profile.hasCajadoCruzSangueFull && ritualElemNorm === 'sangue') {
    peCostReduction += 1;
  }
  if (profile.hasAllyTorvo && ritualElemNorm === 'sangue') {
    peCostReduction += 1;
  }
  const rawPeCost = useFreeAdvanced
    ? extractRitualDiceFormula(ritual, 'padrao').peCost
    : extractedPeCost;
  const peCost = Math.max(1, rawPeCost - peCostReduction);
  const condSummaryForRitual = summarizeActiveConditions(character.activeConditions);
  const totalPeCost =
    peCost +
    (toggles.parareligiosidadeActive ? 2 : 0) +
    condSummaryForRitual.peCostDelta;
  const currentEffort = character.useDeterminationPoints
    ? (character.pdCurrent ?? 0) + (character.pdTemp ?? 0)
    : (character.peCurrent ?? 0) + (character.peTemp ?? 0);
  const ritualPeLimit =
    peRound + (profile.hasIntuitivoPresencaPoderosa ? Math.max(0, profile.preValue) : 0);
  const peCostExceedsLimit = totalPeCost > ritualPeLimit;
  const peCostExceedsCurrent = totalPeCost > currentEffort;

  if (!baseFormula) {
    return {
      ritualName: ritual.name,
      tier,
      peCost,
      dtResistance,
      displayDamage: 'Sem rolagem de dano',
      rollFormula: '',
      breakdown: [],
      totalPeCost,
      peCostExceedsLimit,
      peCostExceedsCurrent,
      hasDamageFormula: false,
    };
  }

  const parsed = parseDamageParts(baseFormula);
  const breakdown: DynamicDamageComponent[] = [];
  let totalCount = parsed.primaryCount || 1;
  const faces = parsed.primaryFaces || 6;
  let totalFlatBonus = parsed.flatBonus;

  breakdown.push({
    source: `Ritual (${tier === 'padrao' ? 'Padrão' : tier === 'discente' ? 'Discente' : 'Verdadeiro'})`,
    type: 'base_dice',
    expression: `${totalCount}d${faces}`,
    multipliesOnCrit: false,
  });

  if (parsed.flatBonus !== 0) {
    breakdown.push({
      source: 'Bônus Base do Ritual',
      type: 'flat_bonus',
      expression: parsed.flatBonus > 0 ? `+${parsed.flatBonus}` : `${parsed.flatBonus}`,
      numericValue: parsed.flatBonus,
      multipliesOnCrit: false,
    });
  }

  if (toggles.catalisadorPotencializadorActive || profile.hasCatalisadorPotencializador) {
    totalCount += 1;
    breakdown.push({
      source: 'Catalisador Potencializador',
      type: 'extra_dice',
      expression: `+1d${faces}`,
      multipliesOnCrit: false,
    });
  }

  if (profile.hasCajadoCruzSangue && ritualElemNorm === 'sangue') {
    totalCount += 1;
    breakdown.push({
      source: 'Cajado da Cruz de Sangue',
      type: 'extra_dice',
      expression: `+1d${faces}`,
      multipliesOnCrit: false,
      element: 'Sangue',
    });
  }

  if (profile.hasPrimeiraAdaga) {
    totalCount += 1;
    breakdown.push({
      source: 'A Primeira Adaga',
      type: 'extra_dice',
      expression: `+1d${faces}`,
      multipliesOnCrit: false,
    });
  }

  if (profile.hasActiveSupremeMask && (profile.maskExtraDamageDice ?? 0) > 0) {
    const maskDice = profile.maskExtraDamageDice || 2;
    totalCount += maskDice;
    breakdown.push({
      source: 'Forma Suprema: Máscara',
      type: 'extra_dice',
      expression: `+${maskDice}d${faces}`,
      multipliesOnCrit: false,
    });
  }

  if (hasEquippedSeloForRitual) {
    totalCount += 3;
    breakdown.push({
      source: 'Selo Supremo',
      type: 'extra_dice',
      expression: `+3d${faces}`,
      multipliesOnCrit: false,
    });
  }

  if (profile.hasRitualPotente && profile.intValue !== 0) {
    totalFlatBonus += profile.intValue;
    breakdown.push({
      source: 'Ritual Potente (INT)',
      type: 'flat_bonus',
      expression: `+${profile.intValue}`,
      numericValue: profile.intValue,
      multipliesOnCrit: false,
    });
  }

  if (profile.hasRitualIntenso && profile.preValue !== 0) {
    totalFlatBonus += profile.preValue;
    breakdown.push({
      source: 'Ritual Intenso (PRE)',
      type: 'flat_bonus',
      expression: `+${profile.preValue}`,
      numericValue: profile.preValue,
      multipliesOnCrit: false,
    });
  }

  const extraDiceStr = parsed.extraDice.map((g) => `+${g.count}d${g.faces}`).join('');
  const flatStr = totalFlatBonus > 0 ? `+${totalFlatBonus}` : totalFlatBonus < 0 ? `${totalFlatBonus}` : '';
  const rollFormula = `${totalCount}d${faces}${extraDiceStr}${flatStr}`;

  return {
    ritualName: ritual.name,
    tier,
    peCost,
    dtResistance,
    displayDamage: rollFormula,
    rollFormula,
    breakdown,
    totalPeCost,
    peCostExceedsLimit,
    peCostExceedsCurrent,
    hasDamageFormula: true,
  };
}
