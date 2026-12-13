import './setup';
import React, { act } from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderWithProviders, cleanup, fireClick, changeInputText } from './frontendTestUtils';
import { resetMockStorage } from './setup';
import {
  LEGAL_DOCS_UPDATED_AT,
  LEGAL_URLS,
  PRIVACY_POLICY_SECTIONS,
  TERMS_OF_SERVICE_SECTIONS,
} from '../src/data/legalDocs';
import { GoogleDriveService } from '../src/services/sync/GoogleDriveService';
import { cloudSyncManager } from '../src/services/sync/CloudSyncManager';
import { defaultRepository } from '../src/repositories/OfflineDataRepository';
import { UserProfileModal } from '../src/components/UserProfileModal';
import SupportScreen from '../src/app/(tabs)/support';
import { AiConfigModal } from '../src/components/AiConfigModal';
import { ThemeSelectorModal } from '../src/components/ThemeSelectorModal';
import { DEFAULT_AI_CONFIG } from '../src/types/ai';
import { DEFAULT_USER_PROFILE } from '../src/types/compendium';
import {
  SUPPORT_PRIVACY_CONSENT_KEY,
  supportService,
} from '../src/services/support/SupportService';

describe('Lote 1 — Adequação LGPD (SOL-ERR-001) & Acessibilidade WCAG (SOL-ERR-003)', () => {
  const rootDir = process.cwd();
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    await cleanup();
    resetMockStorage();
    supportService.resetRateLimit();
  });

  afterEach(async () => {
    globalThis.fetch = (async () => ({ ok: true, status: 200, json: async () => ({}) })) as any;
    try {
      await GoogleDriveService.getInstance().signOut();
    } catch {}
    globalThis.fetch = originalFetch;
    await cleanup();
    resetMockStorage();
  });

  it('docs/PRIVACY.md, docs/TERMS.md, páginas HTML estáticas e legalDocs.ts devem conter cláusulas obrigatórias da LGPD', () => {
    const privacyMd = fs.readFileSync(path.join(rootDir, 'docs', 'PRIVACY.md'), 'utf8');
    const termsMd = fs.readFileSync(path.join(rootDir, 'docs', 'TERMS.md'), 'utf8');
    const privacyHtml = fs.readFileSync(path.join(rootDir, 'public', 'privacy', 'index.html'), 'utf8');
    const termsHtml = fs.readFileSync(path.join(rootDir, 'public', 'terms', 'index.html'), 'utf8');

    for (const content of [privacyMd, privacyHtml]) {
      assert.match(content, /13\.709\/2018/);
      assert.match(content, /Art\. 7º|Bases Legais/i);
      assert.match(content, /Art\. 18|Direitos do Titular/i);
      assert.match(content, /Art\. 33|Transferência Internacional/i);
      assert.match(content, /Art\. 41|Encarregado|DPO/i);
      assert.match(content, /Art\. 14|Crianças|menores de 18/i);
      assert.match(content, /RECORD_AUDIO|Microfone/i);
      assert.match(content, /endereço IP|IP/i);
      assert.match(content, /15.*dias/i);
    }

    assert.match(termsMd, /13\.709\/2018/);
    assert.match(termsMd, /privacy/i);
    assert.match(termsHtml, /\/privacy/);
    assert.match(termsHtml, /13\.709\/2018/);

    assert.ok(LEGAL_DOCS_UPDATED_AT.includes('2026'));
    assert.equal(LEGAL_URLS.privacy, 'https://ordo-companion.expo.app/privacy');
    assert.equal(LEGAL_URLS.terms, 'https://ordo-companion.expo.app/terms');
    assert.ok(PRIVACY_POLICY_SECTIONS.length >= 8);
    assert.ok(TERMS_OF_SERVICE_SECTIONS.length >= 6);
  });

  it('src/app/+html.tsx e public/index.html não devem bloquear zoom (WCAG 1.4.4) e devem declarar :focus-visible', () => {
    const htmlTsx = fs.readFileSync(path.join(rootDir, 'src', 'app', '+html.tsx'), 'utf8');
    const indexHtml = fs.readFileSync(path.join(rootDir, 'public', 'index.html'), 'utf8');

    for (const fileContent of [htmlTsx, indexHtml]) {
      assert.equal(/user-scalable\s*=\s*no/i.test(fileContent), false, 'Não deve bloquear user-scalable');
      assert.equal(/maximum-scale\s*=\s*1/i.test(fileContent), false, 'Não deve limitar maximum-scale=1');
      assert.match(fileContent, /:focus-visible/);
    }
  });

  it('GoogleDriveService.deleteAllAppDataFiles e CloudSyncManager.deleteCloudBackup devem apagar backup/PDFs no Drive e pausar auto-sync', async () => {
    const drive = GoogleDriveService.getInstance();
    const deleteCalls: string[] = [];

    await AsyncStorage.setItem(
      '@ordem_paranormal:gdrive_auth_session_v2',
      JSON.stringify({
        isAuthenticated: true,
        accessToken: 'fake_access_token',
        expiresAt: Date.now() + 3600_000,
        userEmail: 'agente@ordem.org',
        userName: 'Agente Teste',
      })
    );
    await AsyncStorage.setItem('@ordem_paranormal:gdrive_remote_file_id_v1', 'file_backup_id');
    await drive.initialize();
    await cloudSyncManager.setAutoSyncEnabled(true);

    globalThis.fetch = (async (url: any, opts?: any) => {
      const urlStr = String(url);
      if (opts?.method === 'DELETE') {
        deleteCalls.push(urlStr);
        return { ok: true, status: 204 } as any;
      }
      if (urlStr.includes('drive/v3/files') && urlStr.includes('ordem_paranormal_backup_v1.json')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ files: [{ id: 'file_backup_id', name: 'ordem_paranormal_backup_v1.json' }] }),
        } as any;
      }
      if (urlStr.includes('drive/v3/files') && urlStr.includes('ordo_pdf__')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ files: [{ id: 'file_pdf_1', name: 'ordo_pdf__livro_base.pdf' }] }),
        } as any;
      }
      return { ok: true, status: 200, json: async () => ({}) } as any;
    }) as any;

    const result = await cloudSyncManager.deleteCloudBackup();
    assert.equal(result.success, true);
    assert.equal(result.deletedCount, 2);
    assert.ok(deleteCalls.some((u) => u.endsWith('/file_backup_id')));
    assert.ok(deleteCalls.some((u) => u.endsWith('/file_pdf_1')));
    assert.equal(cloudSyncManager.isAutoSyncActive(), false);
    assert.equal(await AsyncStorage.getItem('@ordem_paranormal:gdrive_remote_file_id_v1'), null);
  });

  it('OfflineDataRepository.clearAllLocalData deve apagar dados do usuário mantendo base estática funcional', async () => {
    await defaultRepository.initialize();
    await defaultRepository.saveUserProfile({
      ...DEFAULT_USER_PROFILE,
      id: 'user_local_1',
      playerName: 'Arthur Cervero',
      nickname: 'Arthur',
      email: 'arthur@ordem.org',
      updatedAt: new Date().toISOString(),
    });
    await AsyncStorage.setItem('@ordo_ai_chat_history_v1', JSON.stringify([{ id: '1', content: 'Oi' }]));
    await AsyncStorage.setItem('@ordo_support_tickets_history', JSON.stringify([{ id: 't1' }]));
    await supportService.setPrivacyConsent(true);

    await defaultRepository.clearAllLocalData();

    const profileAfter = await defaultRepository.getUserProfile();
    assert.equal(profileAfter.playerName, '');
    assert.equal(await AsyncStorage.getItem('@ordo_ai_chat_history_v1'), null);
    assert.equal(await AsyncStorage.getItem('@ordo_support_tickets_history'), null);
    assert.equal(await AsyncStorage.getItem(SUPPORT_PRIVACY_CONSENT_KEY), null);
    assert.ok(defaultRepository.getAllEntities().length > 0, 'Compêndio base continua funcional após limpeza');
  });

  it('UserProfileModal deve exibir seção LGPD, abrir documentos legais e exigir confirmação dupla para apagar dados locais', async () => {
    const { getByTestId, queryByTestId, getByText } = await renderWithProviders(
      <UserProfileModal visible={true} onClose={() => {}} initialTab="nuvem" />
    );

    assert.ok(getByTestId('profile-lgpd-section'));
    assert.ok(getByTestId('profile-open-privacy-btn'));
    assert.ok(getByTestId('profile-open-terms-btn'));
    assert.ok(getByTestId('profile-delete-local-data-btn'));

    // Abre Política de Privacidade
    await fireClick(getByTestId('profile-open-privacy-btn'));
    assert.ok(getByTestId('legal-document-modal'));
    assert.ok(getByTestId('legal-doc-view-privacy'));

    // Alterna para Termos de Serviço
    await fireClick(getByTestId('legal-switch-terms-btn'));
    assert.ok(getByTestId('legal-doc-view-terms'));

    // Fecha modal legal
    await fireClick(getByTestId('legal-modal-close-btn'));
    assert.equal(Boolean(queryByTestId('legal-document-modal')), false);

    // Inicia fluxo de exclusão com confirmação dupla
    await fireClick(getByTestId('profile-delete-local-data-btn'));
    assert.ok(getByTestId('lgpd-deletion-modal'));
    assert.ok(getByTestId('lgpd-delete-step1-btn'));
    assert.equal(Boolean(queryByTestId('lgpd-delete-confirm-btn')), false);

    // Passo 1 -> Passo 2
    await fireClick(getByTestId('lgpd-delete-step1-btn'));
    assert.ok(getByTestId('lgpd-delete-confirm-btn'));
    assert.ok(getByText(/Confirmação final/i));

    // Confirma exclusão
    await fireClick(getByTestId('lgpd-delete-confirm-btn'));
    assert.equal(Boolean(queryByTestId('lgpd-deletion-modal')), false);
  });

  it('SupportCenterView não deve pré-preencher e-mail automaticamente e deve exigir consentimento LGPD antes de enviar', async () => {
    await defaultRepository.initialize();
    await defaultRepository.saveUserProfile({
      ...DEFAULT_USER_PROFILE,
      id: 'user_local_1',
      playerName: 'Agente Kaiser',
      email: 'kaiser@ordem.org',
      updatedAt: new Date().toISOString(),
    });

    let fetchCalled = false;
    supportService.updateConfig({
      supabaseProxyUrl: 'https://avkzalgedowqyjejmtql.supabase.co/functions/v1/support-webhook',
      supabaseAnonKey: 'anon_test',
      rateLimitCooldownMs: 0,
    });
    globalThis.fetch = (async () => {
      fetchCalled = true;
      return { ok: true, status: 200, json: async () => ({ ok: true }) } as any;
    }) as any;

    const { getByTestId, queryByTestId, unmount } = await renderWithProviders(<SupportScreen />);

    // Contato de retorno não deve ser pré-preenchido automaticamente
    const contactInput = getByTestId('support-contact-return-input') as HTMLInputElement;
    assert.equal(contactInput.value, '');

    // Botão opcional de preencher com e-mail deve aparecer e funcionar só ao clicar
    const fillEmailBtn = getByTestId('support-fill-account-email-btn');
    assert.ok(fillEmailBtn);

    // Tenta enviar sem aceitar consentimento LGPD -> não pode disparar fetch
    await changeInputText(getByTestId('support-title-input') as HTMLInputElement, 'Teste sem consentimento');
    await changeInputText(getByTestId('support-description-input') as HTMLTextAreaElement, 'Descrição teste');
    await fireClick(getByTestId('support-submit-direct-btn'));
    assert.equal(fetchCalled, false);
    assert.equal(Boolean(queryByTestId('support-protocol-banner')), false);

    // Abre Política de Privacidade pelo link do box de consentimento
    await fireClick(getByTestId('support-open-privacy-btn'));
    assert.ok(getByTestId('legal-document-modal'));
    await fireClick(getByTestId('legal-modal-close-btn'));

    // Ativa consentimento e envia com sucesso
    const consentSwitch = getByTestId('support-privacy-consent-switch');
    const consentCheckbox = (
      consentSwitch.tagName === 'INPUT'
        ? consentSwitch
        : consentSwitch.querySelector('input[type="checkbox"]')
    ) as HTMLInputElement;
    await act(async () => {
      consentCheckbox.click();
    });
    await fireClick(getByTestId('support-submit-direct-btn'));
    assert.equal(fetchCalled, true);
    assert.ok(getByTestId('support-protocol-banner'));

    // SOL-MEL-003: ao remontar, o aceite segue lembrado e revogável
    await act(async () => {
      unmount();
      await new Promise((r) => setTimeout(r, 15));
    });
    fetchCalled = false;
    const remounted = await renderWithProviders(<SupportScreen />);
    const remountedSwitch = remounted.getByTestId('support-privacy-consent-switch');
    const remountedCheckbox = (
      remountedSwitch.tagName === 'INPUT'
        ? remountedSwitch
        : remountedSwitch.querySelector('input[type="checkbox"]')
    ) as HTMLInputElement;
    assert.equal(remountedCheckbox.checked, true);
    assert.ok(remounted.getByTestId('support-privacy-consent-saved-note'));

    // Desmarca para revogar e garante bloqueio de envio
    await act(async () => {
      remountedCheckbox.click();
      await new Promise((r) => setTimeout(r, 15));
    });
    await changeInputText(remounted.getByTestId('support-title-input') as HTMLInputElement, 'Após revogação');
    await changeInputText(remounted.getByTestId('support-description-input') as HTMLTextAreaElement, 'Deve bloquear');
    await fireClick(remounted.getByTestId('support-submit-direct-btn'));
    assert.equal(fetchCalled, false);
  });

  it('AiConfigModal deve exibir aviso de transferência externa LGPD apenas em provedores remotos e ocultá-lo no modo offline', async () => {
    const { getByTestId, queryByTestId } = await renderWithProviders(
      <AiConfigModal
        visible={true}
        config={{ ...DEFAULT_AI_CONFIG, provider: 'gemini' }}
        onSave={() => {}}
        onClose={() => {}}
      />
    );

    assert.ok(getByTestId('ai-external-privacy-notice'));
    await fireClick(getByTestId('ai-provider-offline'));
    assert.equal(Boolean(queryByTestId('ai-external-privacy-notice')), false);
    await fireClick(getByTestId('ai-provider-groq'));
    assert.ok(getByTestId('ai-external-privacy-notice'));
  });

  it('ThemeSelectorModal deve renderizar tema energia com acessibilidade WCAG', async () => {
    const { getByTestId } = await renderWithProviders(
      <ThemeSelectorModal visible={true} onClose={() => {}} />
    );

    const energiaCard = getByTestId('theme-option-energia');
    assert.ok(energiaCard);
    assert.ok(energiaCard.getAttribute('aria-label')?.includes('Energia'));
  });
});
