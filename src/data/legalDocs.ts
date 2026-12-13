export type LegalDocType = 'privacy' | 'terms';

export interface LegalSection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export const LEGAL_DOCS_UPDATED_AT = '13 de dezembro de 2026';

export const LEGAL_URLS = {
  privacy: 'https://ordo-companion.expo.app/privacy',
  terms: 'https://ordo-companion.expo.app/terms',
  dpoEmail: 'pedro.eduardo1777@gmail.com',
  googlePermissions: 'https://myaccount.google.com/permissions',
  googleLimitedUse: 'https://developers.google.com/terms/api-services-user-data-policy',
};

export const PRIVACY_POLICY_SECTIONS: LegalSection[] = [
  {
    title: '1. Controlador, Encarregado (DPO) e Canal de Atendimento (Art. 41 da LGPD)',
    paragraphs: [
      'Esta Política de Privacidade descreve, em conformidade com a Lei Geral de Proteção de Dados Pessoais (LGPD — Lei nº 13.709/2018), como o Ordo Companion trata seus dados no aplicativo Android, Web e Desktop PWA.',
      'Controlador e Encarregado pelo Tratamento de Dados (DPO): Desenvolvedor independente responsável pelo projeto de código aberto Ordo Companion (sem fins lucrativos).',
    ],
    bullets: [
      `Canal oficial de atendimento e privacidade (DPO): ${LEGAL_URLS.dpoEmail}`,
      'Prazo de resposta às solicitações de titulares: até 15 (quinze) dias.',
    ],
  },
  {
    title: '2. Arquitetura Offline-First (Armazenamento Local)',
    paragraphs: [
      'O Ordo Companion opera prioritariamente de forma offline. Por padrão, suas fichas de agentes, campanhas, ameaças, armas, itens, favoritos, conversas do G.L.I.T.C.H. e preferências ficam gravados exclusivamente no seu dispositivo (AsyncStorage e sistema de arquivos no Android; localStorage e IndexedDB no navegador Web/PC).',
      'Você não precisa criar conta nem conectar serviços externos para usar os recursos principais do aplicativo.',
    ],
  },
  {
    title: '3. Bases Legais do Tratamento (Art. 7º da LGPD)',
    paragraphs: [
      'Os recursos opcionais online tratam apenas os dados estritamente necessários à sua finalidade, apoiados nas seguintes bases legais da LGPD:',
    ],
    bullets: [
      'Google Drive Sync (OAuth 2.0): Consentimento (Art. 7º, I) — nome, e-mail, foto de perfil e arquivos de backup na pasta oculta appDataFolder.',
      'IA G.L.I.T.C.H. externa (Gemini, Groq, OpenRouter): Consentimento (Art. 7º, I) — pergunta enviada, histórico recente e resumo opcional da ficha vinculada.',
      'Microfone / Reconhecimento de Voz (RECORD_AUDIO): Consentimento (Art. 7º, I) — captação pontual de áudio apenas quando você aciona o ditado.',
      'Central de Suporte & Proxy (support-webhook): Consentimento explícito (Art. 7º, I) para envio do relato ao Discord e Legítimo Interesse (Art. 7º, IX) para controle transitório de spam por IP em memória.',
      'Verificação de Posse de PDF (curated-book-pack): Execução de funcionalidade solicitada (Art. 7º, V) e Legítimo Interesse (Art. 7º, IX) — transmite apenas hashes SHA-256 de 3 amostras locais de bytes e tamanho do arquivo (nunca o arquivo PDF) para validar posse legítima e baixar o pack estruturado para cache offline.',
      'Mesa Virtual (VTT via Supabase Realtime): Execução de funcionalidade solicitada / Consentimento (Art. 7º, I e V) — transmissão em tempo real dos dados da sala ativa.',
    ],
  },
  {
    title: '4. Google Drive OAuth 2.0 e Política Limited Use',
    paragraphs: [
      'Ao conectar sua conta Google em Perfil ➔ Nuvem, solicitamos apenas os escopos mínimos: drive.appdata (acesso exclusivo à pasta oculta dedicada do app, sem acesso a outros arquivos pessoais do seu Drive), userinfo.profile e userinfo.email.',
      'Em estrita conformidade com a Política de Dados de Usuário dos Serviços de API do Google (Limited Use), seus tokens OAuth permanecem salvos localmente no dispositivo, não mantemos servidor próprio com suas credenciais e seus dados jamais são vendidos ou usados para publicidade.',
    ],
  },
  {
    title: '5. Microfone (RECORD_AUDIO), IA, Mesa Virtual e Proxy de Suporte',
    paragraphs: [
      'Cada integração opcional funciona com total transparência e pode ser desativada ou evitada a qualquer momento:',
    ],
    bullets: [
      'Microfone (RECORD_AUDIO): Opcional e ativado somente ao tocar no botão de microfone do G.L.I.T.C.H. A transcrição utiliza o serviço nativo do sistema operacional (ex.: Google Speech Services no Android); o Ordo Companion não grava nem armazena arquivos de áudio.',
      'IA G.L.I.T.C.H.: Oferece Modo 100% Offline local e suporte a Ollama local. Ao escolher provedor externo (Gemini/Groq/OpenRouter), a pergunta e o resumo contextual da ficha ativa são enviados ao provedor selecionado.',
      'Mesa Virtual (VTT): Transmite apelido, snapshot do agente, rolagens e cenas apenas para os participantes conectados à mesma sala (ORD-XXXX) via Supabase Realtime, sem gravação permanente pelo app.',
      'Central de Suporte (Discord): Exige confirmação explícita antes do envio, memorizada localmente por versão da Política e revogável a qualquer momento no próprio formulário (ou via exclusão de dados locais). O campo "Contato para Retorno" é opcional (nunca preenchido automaticamente sem sua ação). Evite incluir dados pessoais sensíveis nos campos livres, pois canais de suporte podem ser visíveis à moderação/comunidade. O proxy support-webhook mantém o IP apenas em memória transitória por 10 minutos para evitar spam (rate limit de 5 envios/10 min), sem gravá-lo em banco de dados.',
    ],
  },
  {
    title: '6. Transferência Internacional de Dados (Art. 33 da LGPD)',
    paragraphs: [
      'O uso voluntário dos recursos online envolve transferência internacional de dados para servidores localizados fora do Brasil (principalmente nos EUA) operados por Google LLC (Drive/OAuth/Gemini), Supabase Inc. (VTT/Proxy), Discord Inc. (Suporte) e Groq/OpenRouter (quando selecionados).',
      'Para manter 100% dos dados apenas no seu dispositivo, utilize o backup manual .json e o G.L.I.T.C.H. no Modo Offline Local.',
    ],
  },
  {
    title: '7. Crianças e Adolescentes (Art. 14 da LGPD)',
    paragraphs: [
      'O uso do aplicativo por menores de 18 anos deve ocorrer com ciência e supervisão dos pais ou responsáveis legais. Menores de 13 anos não devem conectar contas Google, utilizar provedores externos de IA nem enviar dados na Central de Suporte sem consentimento expresso de um responsável.',
    ],
  },
  {
    title: '8. Retenção, Direitos do Titular (Art. 18) e Exclusão de Dados',
    paragraphs: [
      'Você pode exercer diretamente no aplicativo — ou por e-mail ao DPO — os direitos previstos no Art. 18 da LGPD (confirmação, acesso, correção, portabilidade, revogação do consentimento e eliminação):',
    ],
    bullets: [
      'Portabilidade (.json): Exporte todos os seus dados locais em Perfil ➔ Nuvem ➔ Backup e Transferência sem Nuvem.',
      'Apagar Todos os Dados Locais: Em Perfil ➔ Nuvem ➔ Privacidade, Termos & Seus Dados (LGPD), exclui fichas, campanhas, armas, históricos, PDFs em cache/IndexedDB e credenciais do dispositivo.',
      'Excluir Backup no Google Drive: Remove permanentemente o backup JSON e PDFs salvos em appDataFolder diretamente pelo botão no app (ou pelas permissões da Conta Google).',
      'Prazos de Retenção: Dados locais e backups no Drive permanecem até exclusão pelo usuário; dados da Mesa Virtual são efêmeros durante a sessão; IPs de rate limit no proxy expiram em 10 minutos na memória; relatos no Discord permanecem até resolução ou solicitação de remoção via e-mail informando o protocolo (#ORD-...).',
    ],
  },
];

export const TERMS_OF_SERVICE_SECTIONS: LegalSection[] = [
  {
    title: '1. Natureza do Aplicativo (Projeto Não Oficial de Fã)',
    paragraphs: [
      'O Ordo Companion é uma ferramenta digital gratuita e de código aberto criada por fã para auxiliar jogadores e mestres em sessões de RPG de mesa do sistema Ordem Paranormal. A licença GPL-3.0 aplica-se exclusivamente ao código-fonte autoral do aplicativo.',
      'Este aplicativo não possui vínculo oficial, patrocínio ou afiliação com a Jambô Editora, Cellbit ou detentores dos direitos comerciais de Ordem Paranormal RPG. Todas as marcas registradas e propriedades intelectuais pertencem aos seus respectivos titulares.',
    ],
  },
  {
    title: '2. Licença de Uso e Faixa Etária',
    paragraphs: [
      'É concedido a você o direito pessoal, não exclusivo e não comercial de utilizar o Ordo Companion em seus dispositivos (Android, Web e Desktop PWA) para entretenimento e organização de partidas.',
      'Se você for menor de 18 anos, utilize os recursos online (Google Drive, IA externa, Mesa Virtual e Suporte) apenas com ciência e autorização dos pais ou responsáveis legais.',
    ],
    bullets: [
      'É proibido utilizar o aplicativo, a Mesa Virtual ou a Central de Suporte para spam, assédio, ataques automatizados, publicação de dados pessoais de terceiros sem autorização ou violação de acesso.',
    ],
  },
  {
    title: '3. Conteúdo do Usuário, Backups e PDFs',
    paragraphs: [
      'Você é o único responsável pelas fichas, campanhas, textos e homebrews que criar ou compartilhar nas sessões.',
      'O repositório e o pacote público do app contêm apenas o núcleo estrutural essencial (3 classes, 28 perícias e 37 condições). Ao validar um PDF pessoal localmente, o app calcula apenas hashes SHA-256 de amostras de bytes (nunca enviando o PDF) para baixar o pack estruturado correspondente (curated-book-pack) ou realizar extração local offline. Você declara possuir direito legítimo de acesso aos PDFs carregados; o desenvolvedor não hospeda nem distribui livros protegidos publicamente.',
      'Recomenda-se exportar periodicamente uma cópia de backup .json em Perfil ➔ Nuvem. Você pode excluir todos os seus dados locais ou remotos no Drive a qualquer momento pelo aplicativo.',
    ],
  },
  {
    title: '4. Serviços de Terceiros e Privacidade (LGPD)',
    paragraphs: [
      'Recursos opcionais dependem de serviços externos (Google Drive OAuth 2.0, Supabase Realtime, Discord e provedores de IA selecionados pelo usuário), sujeitos também aos termos desses provedores e regidos pela nossa Política de Privacidade (LGPD — Lei nº 13.709/2018).',
    ],
  },
  {
    title: '5. Isenção de Garantias e Limitação de Responsabilidade',
    paragraphs: [
      'O Ordo Companion é fornecido "no estado em que se encontra" (as is), sem garantias de disponibilidade contínua ou ausência total de falhas.',
      'Na extensão máxima permitida pela lei aplicável, o desenvolvedor não se responsabiliza por perdas de dados decorrentes de falhas de hardware, exclusão acidental pelo usuário ou indisponibilidade de terceiros.',
    ],
  },
  {
    title: '6. Alterações nos Termos e Contato',
    paragraphs: [
      'Estes Termos podem ser atualizados periodicamente para refletir evoluções do aplicativo. O uso continuado após atualizações representa concordância com a versão vigente.',
      `Dúvidas, solicitações de privacidade (LGPD) ou suporte técnico: ${LEGAL_URLS.dpoEmail}`,
    ],
  },
];
