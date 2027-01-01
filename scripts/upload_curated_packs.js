#!/usr/bin/env node

/**
 * Script CLI para publicar os packs curados (`data/packs/*.pack.json`) no bucket
 * privado `curated-book-packs` do Supabase Storage e opcionalmente sincronizar
 * as assinaturas de posse em `public.curated_book_proofs`.
 *
 * Uso:
 *   npm run packs:upload
 *   node scripts/upload_curated_packs.js --dry-run
 *   node scripts/upload_curated_packs.js --sync-proofs
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_PACKS_DIR = path.join(ROOT_DIR, 'data', 'packs');
const BUCKET_NAME = 'curated-book-packs';

function extractProjectRefFromSupabaseUrl(supabaseUrl) {
  if (!supabaseUrl || typeof supabaseUrl !== 'string') return null;
  const match = supabaseUrl.trim().match(/^https?:\/\/([a-z0-9-]+)\.supabase\.co(?:\/|$)/i);
  return match ? match[1] : null;
}

function parseServiceRoleKeyFromCliOutput(rawOutput) {
  if (!rawOutput || typeof rawOutput !== 'string') return '';
  const arrStart = rawOutput.indexOf('[');
  const objStart = rawOutput.indexOf('{');
  if (arrStart < 0 && objStart < 0) return '';
  const jsonStart = arrStart >= 0 && (objStart < 0 || arrStart < objStart) ? arrStart : objStart;
  try {
    const parsed = JSON.parse(rawOutput.slice(jsonStart));
    const list = Array.isArray(parsed) ? parsed : parsed?.api_keys || parsed?.keys || [];
    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue;
      const isServiceRole =
        entry.name === 'service_role' || entry.id === 'service_role' || entry.type === 'secret';
      const key = typeof entry.api_key === 'string' ? entry.api_key.trim() : '';
      if (isServiceRole && key && !key.includes('...') && !key.includes('·')) {
        return key;
      }
    }
  } catch {}
  return '';
}

function resolveServiceRoleKeyFromSupabaseCli(projectRef) {
  if (!projectRef) return '';
  const res = spawnSync(
    'npx',
    ['supabase', 'projects', 'api-keys', '--project-ref', projectRef, '-o', 'json'],
    {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      shell: process.platform === 'win32',
    }
  );
  if (res.status !== 0) return '';
  return parseServiceRoleKeyFromCliOutput(res.stdout || '');
}

function readEnvFile(envPath) {
  const vars = {};
  if (!fs.existsSync(envPath)) return vars;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (val) vars[key] = val;
  }
  return vars;
}

function loadAndValidatePacksDir(packsDir = DEFAULT_PACKS_DIR) {
  const manifestPath = path.join(packsDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`manifest.json não encontrado em ${packsDir}. Execute \`npm run packs:build\` primeiro.`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const packs = manifest.packs || {};
  const entries = Object.values(packs);
  if (entries.length === 0) {
    throw new Error('manifest.json não contém nenhum pack registrado.');
  }

  const filesToUpload = [
    {
      objectPath: 'packs/manifest.json',
      localPath: manifestPath,
      sizeBytes: fs.statSync(manifestPath).size,
      bookId: 'manifest',
    },
  ];

  for (const entry of entries) {
    const packFile = entry.packFile || `${entry.bookId}.pack.json`;
    const fullPath = path.join(packsDir, packFile);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Arquivo de pack ausente: ${fullPath}`);
    }
    const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    if (parsed.schemaVersion !== 1 || parsed.bookId !== entry.bookId) {
      throw new Error(`Pack inválido ou corrompido: ${fullPath}`);
    }
    filesToUpload.push({
      objectPath: `packs/${packFile}`,
      localPath: fullPath,
      sizeBytes: fs.statSync(fullPath).size,
      bookId: entry.bookId,
      packVersion: entry.packVersion,
    });
  }

  const proofsPath = path.join(packsDir, 'proofs_registry.json');
  const proofsRegistry = fs.existsSync(proofsPath)
    ? JSON.parse(fs.readFileSync(proofsPath, 'utf8'))
    : null;

  return {
    manifest,
    filesToUpload,
    proofsRegistry,
  };
}

function buildProofRowsFromRegistry(proofsRegistry) {
  const rows = [];
  const books = proofsRegistry?.books || {};
  for (const [bookId, editions] of Object.entries(books)) {
    if (!Array.isArray(editions)) continue;
    for (const ed of editions) {
      if (!ed || !ed.fileSize) continue;
      rows.push({
        book_id: bookId,
        edition_label: ed.editionLabel || ed.fileName || bookId,
        file_size: Number(ed.fileSize),
        full_sha256: ed.fullSha256 || null,
        sample_sha256: ed.sampleSha256 || null,
        head_sha256: ed.chunkHashes?.headSha256 || null,
        mid_sha256: ed.chunkHashes?.midSha256 || null,
        tail_sha256: ed.chunkHashes?.tailSha256 || null,
        page_count: ed.pageCount ? Number(ed.pageCount) : null,
        active: true,
      });
    }
  }
  return rows;
}

async function uploadToSupabaseStorage({
  supabaseUrl,
  serviceRoleKey,
  objectPath,
  contentBuffer,
  fetchImpl = fetch,
}) {
  const cleanBase = supabaseUrl.replace(/\/+$/, '');
  const endpoint = `${cleanBase}/storage/v1/object/${BUCKET_NAME}/${objectPath}`;
  const res = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      'x-upsert': 'true',
    },
    body: contentBuffer,
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw new Error(`Falha ao subir ${objectPath} (${res.status}): ${bodyText}`);
  }
  return { ok: true, objectPath };
}

async function runCli() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const syncProofs = args.includes('--sync-proofs');

  const dotEnv = readEnvFile(path.join(ROOT_DIR, '.env'));
  let easSupabaseUrl = '';
  try {
    const easJsonPath = path.join(ROOT_DIR, 'eas.json');
    if (fs.existsSync(easJsonPath)) {
      const eas = JSON.parse(fs.readFileSync(easJsonPath, 'utf8'));
      easSupabaseUrl = (eas?.build?.production?.env?.EXPO_PUBLIC_SUPABASE_URL || '').trim();
    }
  } catch {}
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    dotEnv.SUPABASE_URL ||
    process.env.EXPO_PUBLIC_SUPABASE_URL ||
    dotEnv.EXPO_PUBLIC_SUPABASE_URL ||
    easSupabaseUrl ||
    ''
  ).trim();
  let serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || dotEnv.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!dryRun && supabaseUrl && !serviceRoleKey) {
    const projectRef = extractProjectRefFromSupabaseUrl(supabaseUrl);
    const cliKey = resolveServiceRoleKeyFromSupabaseCli(projectRef);
    if (cliKey) {
      serviceRoleKey = cliKey;
      console.log('🔑 [Packs Upload] Chave service_role resolvida em memória via Supabase CLI autenticada.');
    }
  }

  const { manifest, filesToUpload, proofsRegistry } = loadAndValidatePacksDir(DEFAULT_PACKS_DIR);
  const proofRows = buildProofRowsFromRegistry(proofsRegistry);

  console.log(`\n📦 [Packs Upload] Pack Version: ${manifest.packVersion}`);
  console.log(`   Arquivos validados: ${filesToUpload.length} | Provas registradas: ${proofRows.length}`);

  if (dryRun) {
    for (const file of filesToUpload) {
      console.log(`   [DRY-RUN] ${file.objectPath} (${(file.sizeBytes / 1024).toFixed(1)} KB)`);
    }
    console.log('✔ [DRY-RUN] Validação concluída sem envio remoto.\n');
    return;
  }

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      '❌ [Packs Upload] Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente ou .env (ou use --dry-run para validar localmente).'
    );
    process.exit(1);
  }

  for (const file of filesToUpload) {
    const buf = fs.readFileSync(file.localPath);
    await uploadToSupabaseStorage({
      supabaseUrl,
      serviceRoleKey,
      objectPath: file.objectPath,
      contentBuffer: buf,
    });
    console.log(`   ✔ Enviado: ${file.objectPath} (${(file.sizeBytes / 1024).toFixed(1)} KB)`);
  }

  if (syncProofs && proofRows.length === 0) {
    throw new Error(
      'Flag --sync-proofs informada, mas proofs_registry.json está ausente ou vazio em data/packs/.'
    );
  }

  if (syncProofs && proofRows.length > 0) {
    const cleanBase = supabaseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanBase}/rest/v1/curated_book_proofs?on_conflict=book_id,file_size`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(proofRows),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Falha ao sincronizar curated_book_proofs (${res.status}): ${errText}`);
    }
    console.log(`   ✔ Sincronizadas ${proofRows.length} assinaturas em public.curated_book_proofs`);
  }

  console.log('✅ [Packs Upload] Upload para o bucket privado concluído com sucesso!\n');
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error('❌ [Packs Upload]', err?.message || err);
    process.exit(1);
  });
}

module.exports = {
  BUCKET_NAME,
  loadAndValidatePacksDir,
  buildProofRowsFromRegistry,
  uploadToSupabaseStorage,
  extractProjectRefFromSupabaseUrl,
  parseServiceRoleKeyFromCliOutput,
  resolveServiceRoleKeyFromSupabaseCli,
};
