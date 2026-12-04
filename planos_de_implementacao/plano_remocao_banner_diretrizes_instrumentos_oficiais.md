# Plano de Implementação: Remoção do Banner Informativo "Diretrizes e Instrumentos Oficiais da Rede Municipal" na Aba de Matrizes de Referência (`#screenRefDocs`)

> **Status:** Planejado (Etapa 1 — O Arquiteto)  
> **Versão Alvo:** 1.87 (`v8.2.53`) *(ou próxima versão sequencial disponível no momento da execução)*  
> **Tela Alvo:** `#screenRefDocs` (*Matrizes de Referência Oficiais*)  
> **Padrão Visual Obrigatório:** Hallmark Design Standard (limpeza visual, redução de ruído textual, sem alterações em tokens/JS de negócio)

---

## 0. Diretriz de Execução (Leitura Obrigatória na Etapa 2)

Antes de aplicar qualquer alteração em código, o agente executor (**Etapa 2 — Operário**) **DEVE obrigatoriamente** ler integralmente:
1. `GEMINI.md`
2. `WORKFLOW_MACOS.md` (e `WORKFLOW.md`)
3. `.agents/skills/execucao-operario/SKILL.md`

### Travas Críticas da Etapa 2
- **Sincronização Inicial:** Executar `git -C "." pull origin main` (ou `git pull origin main` na pasta do projeto) antes de editar.
- **Fidelidade ao Plano:** Executar estritamente os passos da Seção 3, sem refatorações fora de escopo.
- **Proibição de Chrome Interativo:** Nunca abrir o Google Chrome gráfico ou `/browser`; utilizar exclusivamente `python3 audit_platform.py --silent-on-success` após o push.
- **Dupla Checagem:** Reler as porções alteradas de `index.html` e `js/audit/audit_engine.js` após salvar para confirmar integridade.
- **Blindagem Sintática Pré-Voo Obrigatória:** Executar `python3 audit_platform.py --check-syntax` antes de qualquer commit/deploy.
- **Backup Intermediário:** Salvar snapshot em `intermediárias/aplicativo_v1.87_remocao_banner_diretrizes_instrumentos.html`.
- **Changelog Duplo:** Atualizar sequencialmente em `CHANGELOG.md` e no modal `#modalChangelog` em `index.html`.
- **Espelhamento Firebase:** Sincronizar simultaneamente os arquivos alterados para `firebase_deploy/public/` (`firebase_deploy/public/index.html` e `firebase_deploy/public/js/audit/audit_engine.js`).
- **Concorrência Pré-Push:** Executar `git fetch origin main` e `git log HEAD..origin/main --oneline` (aplicar `git pull --rebase origin main` se houver commits remotos), depois commit semântico e `git push origin main`.
- **Auditoria Pós-Deploy:** Executar `python3 audit_platform.py --silent-on-success` imediatamente após o push e reportar apenas em caso de falha.

---

## 1. Diagnóstico e Contexto

### Cenário Atual
- Na tela **Matrizes de Referência Oficiais** (`<section id="screenRefDocs" class="app-screen">`, em `index.html`), logo abaixo do cabeçalho `.page-title-row` e acima do grid `.ref-docs-grid`, existe um card informativo estático (`<!-- Banner Informativo da Rede -->`, linhas `1589–1598`):
  - Título: `"Diretrizes e Instrumentos Oficiais da Rede Municipal"`
  - Corpo: `"Consulte, visualize diretamente no painel ou faça download dos instrumentos oficiais de referência (PDF) utilizados no acompanhamento e na supervisão pedagógica da Educação Infantil do município de Patos. As atualizações enviadas ficam salvas localmente no navegador e passam a ser os documentos oficiais acessados pela rede."`
- Esse texto ocupa espaço vertical no topo da tela e repete informações já comunicadas pelo subtítulo da página (`.page-subtitle`) e pelos próprios cards das matrizes (`Matriz de Observação da Prática Docente (Seção III)` e `Matriz de Acompanhamento da Coordenação Pedagógica`).
- Não há `id` nem manipulação via JavaScript associada a esse card informativo; ele é puramente marcação HTML estática.

### Resultado Esperado
- Remoção completa do bloco `<!-- Banner Informativo da Rede -->` (`<div class="card" ...>...</div>`) dentro de `#screenRefDocs`.
- O grid `.ref-docs-grid` passa a iniciar imediatamente após `.page-title-row`, reduzindo ruído visual e alinhando a tela ao princípio de concisão do padrão Hallmark, sem alterar nenhuma funcionalidade de visualização, download ou upload de PDFs.

---

## 2. Arquitetura e Pontos de Impacto

| Arquivo Principal | Espelho Firebase (`firebase_deploy/public/`) | Natureza da Alteração |
| :--- | :--- | :--- |
| `index.html` | `firebase_deploy/public/index.html` | Remover o bloco `<!-- Banner Informativo da Rede -->` (linhas `1589–1598`) dentro de `#screenRefDocs` e registrar a nova versão no `#modalChangelog`. |
| `js/audit/audit_engine.js` | `firebase_deploy/public/js/audit/audit_engine.js` | Adicionar asserção de regressão no Módulo 12 (`navegacao_layout`) garantindo que `#screenRefDocs` não contenha o texto removido. |
| `CHANGELOG.md` | — | Registrar a remoção do banner informativo na tabela executiva e seção detalhada da versão. |

*(Observação: o arquivo auxiliar `teste_anti_generic_ui/index.html` também possui cópia desse bloco na linha `1461–1470`; não faz parte do deploy de produção, podendo ser mantido ou limpo separadamente se desejado.)*

---

## 3. Especificação de Implementação Passo a Passo

### Passo 3.1 — Remoção do Banner Informativo em `index.html` (linhas `1587–1601`)

**Localizar** em `index.html`:
```html
      </div>

      <!-- Banner Informativo da Rede -->
      <div class="card" style="background:#F8FAFC; border:1px solid #E2E8F0; margin-bottom:20px; border-left:4px solid var(--primary);">
        <div style="display:flex; align-items:center; gap:10px; margin-bottom:6px;">
          <svg class="btn-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--primary);"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
          <div style="font-size:14px; font-weight:800; color:var(--primary-dark);">Diretrizes e Instrumentos Oficiais da Rede Municipal</div>
        </div>
        <p style="font-size:12px; color:#475569; margin:0; line-height:1.5;">
          Consulte, visualize diretamente no painel ou faça download dos instrumentos oficiais de referência (PDF) utilizados no acompanhamento e na supervisão pedagógica da Educação Infantil do município de Patos. As atualizações enviadas ficam salvas localmente no navegador e passam a ser os documentos oficiais acessados pela rede.
        </p>
      </div>

      <!-- Grid Responsiva com os Cards das Matrizes -->
```

**Substituir por:**
```html
      </div>

      <!-- Grid Responsiva com os Cards das Matrizes -->
```

### Passo 3.2 — Atualização Dupla do Changelog
1. **`index.html` (`#modalChangelog`, topo da lista, antes da entrada `Versão 1.86 · v8.2.52` na linha `2088`):**
   Inserir o bloco da nova versão documentando a remoção do banner informativo `"Diretrizes e Instrumentos Oficiais da Rede Municipal"` na tela `#screenRefDocs`.
2. **`CHANGELOG.md`:**
   Adicionar linha na tabela do *Sumário Executivo de Versões* e seção detalhada listando a exclusão do bloco estático em `#screenRefDocs`.

### Passo 3.3 — Espelhamento e Backup
1. Copiar `index.html` para `firebase_deploy/public/index.html`.
2. Copiar `js/audit/audit_engine.js` para `firebase_deploy/public/js/audit/audit_engine.js`.
3. Salvar backup em `intermediárias/aplicativo_v1.87_remocao_banner_diretrizes_instrumentos.html`.

---

## 4. Critérios de Aceite e Roteiro de Teste / Validação

- [ ] A tela `#screenRefDocs` (*Matrizes de Referência Oficiais*) não exibe o card `"Diretrizes e Instrumentos Oficiais da Rede Municipal"` nem o parágrafo `"Consulte, visualize diretamente no painel ou faça download..."`.
- [ ] Os botões superiores (`Matriz Docente`, `Matriz Coordenadores`), o grid `.ref-docs-grid` e todas as ações de visualização no painel (`previewPDFInTab`) e download (`openOrDownloadPDF`) permanecem intactos e funcionais.
- [ ] `python3 audit_platform.py --check-syntax` retorna 100% válido sem erros léxicos/sintáticos.
- [ ] `index.html` e `firebase_deploy/public/index.html` estão idênticos.
- [ ] `python3 audit_platform.py --silent-on-success` conclui com 100% de aprovação após o push.

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py` e `js/audit/audit_engine.js`)

### Exclusões
- Nenhuma asserção existente precisa ser removida, pois a validação atual do Módulo 12 (`navegacao_layout`, bloco 19 em `js/audit/audit_engine.js`, linhas `4125–4146`) verifica apenas ausência de emojis e presença de SVGs nos botões de `#screenRefDocs`.

### Adições
- **Módulo 12 (`navegacao_layout`) em `js/audit/audit_engine.js` (logo após a linha `4145`):**
  Adicionar verificação de regressão garantindo que o texto removido não retorne a `#screenRefDocs`:
  ```javascript
              const refDocsText = screenRefDocsEl.textContent || '';
              if (
                refDocsText.includes('Diretrizes e Instrumentos Oficiais da Rede Municipal') ||
                refDocsText.includes('As atualizações enviadas ficam salvas localmente no navegador')
              ) {
                throw new Error('Banner informativo removido ainda está presente em #screenRefDocs');
              }
  ```

### Alterações
- Nenhuma alteração necessária em `audit_platform.py`.
