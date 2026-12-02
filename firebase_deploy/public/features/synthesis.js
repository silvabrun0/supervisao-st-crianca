    // --- 7. SYNTHESIS FINAL SCREEN ---
    function renderSynthesisScreen(preserveScroll = false) {
      const obs = appState.currentObs;
      if (!obs) return;

      document.body.classList.remove('obs-active-mode');
      document.querySelectorAll('.app-screen').forEach(s => s.classList.remove('active'));
      document.getElementById('screenSynthesis').classList.add('active');
      
      // Oculta a barra de dimensões e o FAB ao entrar na tela de síntese
      const dimBottomBar = document.getElementById('dimBottomBar');
      if (dimBottomBar) dimBottomBar.style.display = 'none';
      const fabContainer = document.getElementById('fabActiveObsContainer');
      if (fabContainer) fabContainer.style.display = 'none';
      if (typeof toggleFabMenu === 'function') toggleFabMenu(false);

      // Exibe a tarja de modo somente leitura exclusivamente em observações finalizadas
      const isFinalized = !!(obs && (obs.status === 'finalized' || obs.status === 'concluida'));
      const roWarning = document.getElementById('readOnlyWarning');
      if (roWarning) {
        roWarning.style.display = isFinalized ? 'flex' : 'none';
      }

      // Evita o scroll jump no mobile ao alternar opções
      if (!preserveScroll) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      // Conditional rendering for occurrences & feedback title
      const didacticSection = document.getElementById('synthesisDidacticSection');
      const feedbackTitle = document.getElementById('synthesisFeedbackTitle');
      const feedbackBlock = document.getElementById('synthesisFeedbackBlock');
      const generalCommentsEl = document.getElementById('synthesisGeneralComments');
      if (obs.evaluatedType === 'coordenador') {
        if (didacticSection) didacticSection.style.display = 'none';
        if (feedbackTitle) feedbackTitle.innerText = 'Parecer Pedagógico e Devolutiva Formativa';
        if (generalCommentsEl) generalCommentsEl.placeholder = 'Pontos fortes observados, combinados formativos e orientações pedagógicas para a próxima observação...';
        if (feedbackBlock) feedbackBlock.classList.remove('no-print');
      } else {
        if (didacticSection) didacticSection.style.display = 'block';
        if (feedbackTitle) feedbackTitle.innerText = 'Parecer Pedagógico Geral (Opcional)';
        if (generalCommentsEl) generalCommentsEl.placeholder = 'Observações gerais opcionais sobre a observação...';
        if (feedbackBlock) {
          feedbackBlock.classList.toggle('no-print', !(obs.comments && obs.comments.trim().length > 0));
        }
      }

      // População do Bloco de Identificação Oficial da Observação
      const metaTarget = document.getElementById('synthesisMetaTarget');
      const metaSchool = document.getElementById('synthesisMetaSchool');
      const metaClassBox = document.getElementById('synthesisMetaClassBox');
      const metaClass = document.getElementById('synthesisMetaClass');
      const metaBimester = document.getElementById('synthesisMetaBimester');
      const metaEvaluator = document.getElementById('synthesisMetaEvaluator');
      const metaDate = document.getElementById('synthesisMetaDate');
      const roleBadge = document.getElementById('synthesisRoleBadge');

      if (metaTarget) metaTarget.innerText = obs.teacherName || '--';
      if (metaSchool) metaSchool.innerText = obs.schoolName || '--';
      if (metaBimester) metaBimester.innerText = obs.bimester || 'Acompanhamento';
      if (metaEvaluator) metaEvaluator.innerText = obs.evaluatedBy || '--';
      if (metaDate) metaDate.innerText = formatObservationDateRange(obs) || formatDateBR(obs.date || getTodayDateString());

      if (obs.evaluatedType === 'coordenador') {
        if (metaTarget) metaTarget.innerText = obs.teacherName || '--';
        if (roleBadge) {
          roleBadge.style.display = 'inline-flex';
          roleBadge.innerText = 'Coordenação Pedagógica';
          roleBadge.style.background = '#FEF3C7';
          roleBadge.style.color = '#92400E';
          roleBadge.style.borderColor = '#FDE68A';
        }
        if (metaClassBox) metaClassBox.style.display = 'none';
      } else {
        // PILAR 1: Síntese focada na TURMA e sua equipe de regência
        const regentsText = obs.teachers && obs.teachers.length > 0 ? obs.teachers.join(', ') : obs.teacherName;
        if (metaTarget) metaTarget.innerHTML = `<strong>Turma:</strong> ${obs.className} <br><span style="font-size:12px; font-weight:600; color:var(--text-secondary);">Regência Titular: ${regentsText}</span>`;
        if (roleBadge) {
          roleBadge.style.display = 'none';
          roleBadge.innerText = '';
        }
        if (metaClassBox) {
          metaClassBox.style.display = 'block';
          if (metaClass) metaClass.innerText = `${obs.className} (${obs.classShift || 'Parcial'})`;
        }
      }

      // População do Bloco de Período e Duração (Pilar 4: Suporte Adaptativo a Tempo Integral)
      const sStandardBlock = document.getElementById('synthesisStandardScheduleBlock');
      const sIntegralBlock = document.getElementById('synthesisIntegralScheduleBlock');

      if (obs.isIntegral) {
        if (sStandardBlock) sStandardBlock.style.display = 'none';
        if (sIntegralBlock) sIntegralBlock.style.display = 'block';

        const stageBadge = document.getElementById('synthesisIntegralStageBadge');
        const mStatusBadge = document.getElementById('synthesisMorningStatusBadge');
        const aStatusBadge = document.getElementById('synthesisAfternoonStatusBadge');

        const mStartInput = document.getElementById('synthesisMorningStartTime');
        const mEndInput = document.getElementById('synthesisMorningEndTime');
        const mStartDisp = document.getElementById('synthesisMorningStartTimeDisp');
        const mEndDisp = document.getElementById('synthesisMorningEndTimeDisp');

        const aStartInput = document.getElementById('synthesisAfternoonStartTime');
        const aEndInput = document.getElementById('synthesisAfternoonEndTime');
        const aStartDisp = document.getElementById('synthesisAfternoonStartTimeDisp');
        const aEndDisp = document.getElementById('synthesisAfternoonEndTimeDisp');

        if (mStartInput) mStartInput.value = obs.morningObs?.startTime || obs.startTime || '08:00';
        if (mEndInput) mEndInput.value = obs.morningObs?.endTime || '11:30';

        if (aStartInput) aStartInput.value = obs.afternoonObs?.startTime || '13:30';
        if (aEndInput) aEndInput.value = obs.afternoonObs?.endTime || '16:30';

        if (isFinalized || appState.isReadOnly) {
          if (stageBadge) {
            stageBadge.innerText = '✓ Tempo Integral Concluído (2 Turnos)';
            stageBadge.style.background = '#DCFCE7';
            stageBadge.style.color = '#166534';
            stageBadge.style.borderColor = '#BBF7D0';
          }
          if (mStatusBadge) {
            mStatusBadge.innerText = '✓ Manhã concluída';
            mStatusBadge.style.background = '#DCFCE7';
            mStatusBadge.style.color = '#166534';
          }
          if (aStatusBadge) {
            aStatusBadge.innerText = '✓ Tarde concluída';
            aStatusBadge.style.background = '#DCFCE7';
            aStatusBadge.style.color = '#166534';
          }

          if (mStartInput) mStartInput.style.display = 'none';
          if (mEndInput) mEndInput.style.display = 'none';
          if (mStartDisp) {
            mStartDisp.style.display = 'block';
            mStartDisp.innerText = obs.morningObs?.startTime || obs.startTime || '--';
          }
          if (mEndDisp) {
            mEndDisp.style.display = 'block';
            mEndDisp.innerText = obs.morningObs?.endTime || '--';
          }

          if (aStartInput) aStartInput.style.display = 'none';
          if (aEndInput) aEndInput.style.display = 'none';
          if (aStartDisp) {
            aStartDisp.style.display = 'block';
            aStartDisp.innerText = obs.afternoonObs?.startTime || '--';
          }
          if (aEndDisp) {
            aEndDisp.style.display = 'block';
            aEndDisp.innerText = obs.afternoonObs?.endTime || obs.endTime || '--';
          }
        } else {
          // Modo Rascunho
          if (obs.integralStage === 'vespertino') {
            if (stageBadge) {
              stageBadge.innerText = '🌅 Etapa 2: Turno Vespertino (Tarde)';
              stageBadge.style.background = '#FFFBEB';
              stageBadge.style.color = '#B45309';
              stageBadge.style.borderColor = '#FDE68A';
            }
            if (mStatusBadge) {
              mStatusBadge.innerText = '✓ Manhã concluída';
              mStatusBadge.style.background = '#DCFCE7';
              mStatusBadge.style.color = '#166534';
            }
            if (aStatusBadge) {
              aStatusBadge.innerText = 'Em andamento (Tarde)';
              aStatusBadge.style.background = '#FEF3C7';
              aStatusBadge.style.color = '#92400E';
            }
            if (aStartInput) aStartInput.disabled = false;
            if (aEndInput) aEndInput.disabled = false;
          } else {
            // Etapa 1: Matutino
            if (stageBadge) {
              stageBadge.innerText = '☀️ Etapa 1: Turno Matutino (Manhã)';
              stageBadge.style.background = '#FAF5FF';
              stageBadge.style.color = '#6B21A8';
              stageBadge.style.borderColor = '#E9D5FF';
            }
            if (mStatusBadge) {
              mStatusBadge.innerText = 'Em andamento (Manhã)';
              mStatusBadge.style.background = '#DBEAFE';
              mStatusBadge.style.color = '#1E40AF';
            }
            if (aStatusBadge) {
              aStatusBadge.innerText = 'Aguardando retorno à tarde';
              aStatusBadge.style.background = '#F1F5F9';
              aStatusBadge.style.color = '#64748B';
            }
            if (aStartInput) aStartInput.disabled = true;
            if (aEndInput) aEndInput.disabled = true;
          }

          if (mStartInput) mStartInput.style.display = 'block';
          if (mEndInput) mEndInput.style.display = 'block';
          if (mStartDisp) mStartDisp.style.display = 'none';
          if (mEndDisp) mEndDisp.style.display = 'none';

          if (aStartInput) aStartInput.style.display = 'block';
          if (aEndInput) aEndInput.style.display = 'block';
          if (aStartDisp) aStartDisp.style.display = 'none';
          if (aEndDisp) aEndDisp.style.display = 'none';
        }

        onSynthesisIntegralTimeChange();

      } else {
        // Observação Parcial padrão
        if (sStandardBlock) sStandardBlock.style.display = 'block';
        if (sIntegralBlock) sIntegralBlock.style.display = 'none';

        const sDateDisp = document.getElementById('synthesisDateDisplay');
        const sStartDisp = document.getElementById('synthesisStartTimeDisplay');
        const sEndDisp = document.getElementById('synthesisEndTimeDisplay');
        const sDurDisp = document.getElementById('synthesisDurationText');
        const sEndBox = document.getElementById('synthesisEndTimeBox');
        const sDurBox = document.getElementById('synthesisDurationBox');
        const sTimeNotice = document.getElementById('synthesisTimeNotice');
        const sTimeBadge = document.getElementById('synthesisTimeBadge');

        const dateInput = document.getElementById('synthesisDate');
        const startInput = document.getElementById('synthesisStartTime');
        const endInput = document.getElementById('synthesisEndTime');

        const effectiveDate = obs.endDate || obs.startDate || obs.date || getTodayDateString();
        const effectiveStart = obs.startTime || '';
        const effectiveEnd = obs.endTime || '';

        if (dateInput) dateInput.value = effectiveDate;
        if (startInput) startInput.value = effectiveStart;
        if (endInput) endInput.value = effectiveEnd;

        const dateStr = formatObservationDateRange(obs) || formatDateBR(effectiveDate);
        if (sDateDisp) sDateDisp.innerText = dateStr;
        if (sStartDisp) sStartDisp.innerText = effectiveStart || '--';
        if (sEndDisp) sEndDisp.innerText = effectiveEnd || '--';

        if (obs.status === 'finalized' || obs.status === 'concluida' || appState.isReadOnly) {
          if (sEndBox) sEndBox.style.display = 'block';
          if (sDurBox) sDurBox.style.display = 'block';
          if (sTimeNotice) sTimeNotice.style.display = 'none';
          if (sTimeBadge) sTimeBadge.innerText = 'Registro Consolidado';

          if (dateInput) dateInput.style.display = 'none';
          if (startInput) startInput.style.display = 'none';
          if (endInput) endInput.style.display = 'none';
          if (sDateDisp) sDateDisp.style.display = 'block';
          if (sStartDisp) sStartDisp.style.display = 'block';
          if (sEndDisp) sEndDisp.style.display = 'block';
        } else {
          if (sEndBox) sEndBox.style.display = 'block';
          if (sDurBox) sDurBox.style.display = 'block';
          if (sTimeNotice) sTimeNotice.style.display = 'flex';
          if (sTimeBadge) sTimeBadge.innerText = 'Horários Efetivos de Sala';

          if (dateInput) {
            dateInput.style.display = 'block';
            dateInput.disabled = false;
          }
          if (startInput) {
            startInput.style.display = 'block';
            startInput.disabled = false;
          }
          if (endInput) {
            endInput.style.display = 'none';
            endInput.disabled = false;
          }
          if (sDateDisp) sDateDisp.style.display = 'none';
          if (sStartDisp) sStartDisp.style.display = 'none';
          if (sEndDisp) {
            sEndDisp.style.display = 'block';
            sEndDisp.innerText = effectiveEnd ? effectiveEnd : 'Automático ao finalizar';
          }
        }

        recalculateSynthesisDuration();
      }

      // Signatures for PDF
      document.getElementById('printSignObserverName').innerText = obs.evaluatedBy || 'Supervisor(a) Pedagógico(a)';
      const observedDisplay = obs.evaluatedType === 'turma' 
        ? `Turma: ${obs.className} (${obs.teachers && obs.teachers.length > 0 ? obs.teachers.join(', ') : obs.teacherName})` 
        : (obs.teacherName || 'Docente');
      document.getElementById('printSignObservedName').innerText = observedDisplay;
      document.getElementById('printCurrentDate').innerText = formatObservationDateRange(obs) || obs.date || new Date().toLocaleDateString('pt-BR');

      const pendencies = getObservationPendencies(obs);
      const pendencyBox = document.getElementById('synthesisValidationBox');
      const pendencyText = document.getElementById('synthesisPendencyCountText');

      if (pendencies.length > 0 && !appState.isReadOnly) {
        pendencyBox.classList.add('visible');
        pendencyText.innerText = `Existem ${pendencies.length} item(ns) em branco nas dimensões do instrumento. O preenchimento integral é obrigatório.`;
      } else {
        pendencyBox.classList.remove('visible');
      }

      // Linked Qualitative Notes (Ocorrências e Registros de Campo)
      const notesContainer = document.getElementById('synthesisLinkedNotesContainer');
      if (notesContainer) {
        notesContainer.innerHTML = '';
        if (!obs.linkedNotes || obs.linkedNotes.length === 0) {
          notesContainer.innerHTML = `<div style="font-size:12px; color:var(--text-secondary); font-style:italic;">Nenhuma ocorrência vinculada a este roteiro de observação.</div>`;
        } else {
          obs.linkedNotes.forEach((noteText, nIdx) => {
            const item = document.createElement('div');
            item.className = 'synth-occurrence-item';
            item.innerHTML = `
              <span>${escapeHtmlSynth(noteText)}</span>
              ${!appState.isReadOnly ? `<button class="btn btn-secondary no-print" style="padding:2px 8px; font-size:10px; color:var(--red);" onclick="removeLinkedNoteFromSynthesis(${nIdx})">✕</button>` : ''}
            `;
            notesContainer.appendChild(item);
          });
        }
      }

      // Comments
      const commArea = document.getElementById('synthesisGeneralComments');
      if (commArea) {
        commArea.value = obs.comments || '';
        commArea.disabled = appState.isReadOnly;
        const syncFeedbackPrintVisibility = (val) => {
          obs.comments = val;
          if (feedbackBlock && obs.evaluatedType !== 'coordenador') {
            feedbackBlock.classList.toggle('no-print', !(val && val.trim().length > 0));
          }
        };
        commArea.oninput = (e) => syncFeedbackPrintVisibility(e.target.value);
        commArea.onchange = (e) => {
          syncFeedbackPrintVisibility(e.target.value);
          saveState();
        };
      }

      // Actions Footer
      const actions = document.getElementById('synthesisActionButtons');
      const isReadOnlyOrFinalized = !!(obs && (obs.status === 'finalized' || obs.status === 'concluida')) || appState.isReadOnly;
      if (isReadOnlyOrFinalized) {
        const returnTab = appState.returnTab || 'history';
        const returnLabel = returnTab === 'schedule' ? 'Voltar à Agenda' : 'Voltar ao Histórico';
        actions.innerHTML = `
          <div class="synthesis-actions-secondary-row">
            <button class="btn btn-secondary" onclick="exportSynthesisToPdf()">
              <svg class="btn-icon" viewBox="0 0 24 24"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
              Exportar PDF
            </button>
            <button class="btn btn-primary" onclick="navigateToTab('${returnTab}')">${returnLabel}</button>
          </div>
        `;
      } else if (obs.isIntegral && obs.integralStage === 'matutino') {
        // PILAR 4: Na Etapa 1 (Matutino), o formulário prioriza salvar a etapa matutina para aguardar a tarde
        actions.innerHTML = `
          <div class="synthesis-actions-secondary-row">
            <button class="btn btn-secondary" onclick="exportSynthesisToPdf()">
              <svg class="btn-icon" viewBox="0 0 24 24"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
              Exportar PDF
            </button>
            <button class="btn btn-secondary" onclick="saveDraftAndExit()">Salvar rascunho</button>
          </div>
          <button class="btn btn-primary synthesis-btn-main" style="background:#7C3AED; border-color:#6D28D9; font-weight:700; display:inline-flex; align-items:center; justify-content:center; gap:6px;" onclick="saveMorningStageAndExit()">
            <svg class="btn-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
            Salvar turno matutino e aguardar tarde
          </button>
        `;
      } else {
        const canFinalize = pendencies.length === 0;
        const finalizeText = obs.isIntegral
          ? (canFinalize ? 'Finalizar observação integral (Manhã + Tarde)' : `Preenchimento incompleto (${pendencies.length} restantes)`)
          : (canFinalize ? 'Finalizar observação' : `Preenchimento incompleto (${pendencies.length} restantes)`);
        actions.innerHTML = `
          <div class="synthesis-actions-secondary-row">
            <button class="btn btn-secondary" onclick="exportSynthesisToPdf()">
              <svg class="btn-icon" viewBox="0 0 24 24"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
              Exportar PDF
            </button>
            <button class="btn btn-secondary" onclick="saveDraftAndExit()">Salvar rascunho</button>
          </div>
          <button class="btn ${canFinalize ? 'btn-primary' : 'btn-secondary'} synthesis-btn-main"
                  style="${!canFinalize ? 'opacity:0.6;' : (obs.isIntegral ? 'background:#16A34A; border-color:#15803D;' : '')}"
                  onclick="finalizeObservation()">
            ${finalizeText}
          </button>
        `;
      }

      // ==========================================
      // Renderização do Bloco Interativo de Fotos na Síntese (UI em Tela)
      // ==========================================
      const photosGalleryContainer = document.getElementById('synthesisPhotosGalleryContainer');
      const photosTitle = document.getElementById('synthesisPhotosTitle');
      const photosActionBox = document.getElementById('synthesisPhotosActionBox');
      
      if (photosGalleryContainer && obs) {
        let allPhotos = [];
        if (obs.photos) {
          Object.keys(obs.photos).forEach(k => {
            const arr = obs.photos[k];
            if (Array.isArray(arr)) {
              arr.forEach((uri, idx) => {
                allPhotos.push({ critId: k, uri: uri, index: idx });
              });
            }
          });
        }

        if (photosTitle) {
          photosTitle.textContent = `Evidências fotográficas (${allPhotos.length})`;
        }

        if (photosActionBox) {
          photosActionBox.innerHTML = !appState.isReadOnly ? `
            <button class="btn btn-secondary no-print" style="font-size:11px; padding:6px 10px;" onclick="triggerPhotoUpload('geral')">
              + Adicionar foto
            </button>
          ` : '';
        }

        if (allPhotos.length === 0) {
          photosGalleryContainer.innerHTML = `
            <div style="font-size:12px; color:var(--text-secondary); font-style:italic; background:#F8FAFC; border:1px dashed #CBD5E1; border-radius:8px; padding:12px; text-align:center;">
              Nenhuma evidência fotográfica anexada aos critérios desta observação.
            </div>
          `;
        } else {
          let gHtml = `<div class="pdf-photo-grid" style="display:flex; flex-wrap:wrap; gap:12px; margin-top:8px;">`;
          allPhotos.forEach(item => {
            const badgeLabel = item.critId === 'geral' ? 'Geral' : `Crit. ${item.critId}`;
            gHtml += `
              <div class="pdf-photo-card" style="background:#F8FAFC; border:1px solid #CBD5E1; border-radius:8px; padding:6px; display:flex; flex-direction:column; align-items:center; gap:6px; position:relative;">
                <div class="photo-thumb-wrapper" style="width:64px; height:64px; cursor:pointer;" onclick="previewImage('${item.uri}')" title="Clique para ampliar evidência">
                  <img src="${item.uri}" alt="${badgeLabel}">
                </div>
                <span style="font-size:10px; font-weight:700; color:var(--primary); background:#EFF6FF; padding:2px 6px; border-radius:4px; border:1px solid #BFDBFE;">${badgeLabel}</span>
                ${!appState.isReadOnly ? `
                  <button class="photo-del-btn" style="top:2px; right:2px;" onclick="removePhoto('${item.critId}', ${item.index})" title="Remover foto">✕</button>
                ` : ''}
              </div>
            `;
          });
          gHtml += `</div>`;
          photosGalleryContainer.innerHTML = gHtml;
        }
      }

      // ==========================================
      // Renderização das Respostas Agrupadas do Instrumento (Visível na Tela e no PDF)
      // ==========================================
      const responsesSummaryContainer = document.getElementById('synthesisResponsesSummarySection');
      if (responsesSummaryContainer && obs) {
        responsesSummaryContainer.innerHTML = buildInstrumentResponsesSummaryHtml(obs, null);
      }
    }

    function escapeHtmlSynth(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function formatScaleStatusBadge(status, isCoordinator = false, critOrId = null) {
      if (typeof formatCriterionResponseMeta === 'function') {
        const meta = formatCriterionResponseMeta(status, critOrId, isCoordinator);
        return `<span class="synth-badge ${meta.badgeClass}">${meta.label}</span>`;
      }
      if (status === 'consistent' || status === 'yes') {
        const label = isCoordinator ? 'Sim / Consistente' : 'Consistente';
        return `<span class="synth-badge is-consistent">${label}</span>`;
      }
      if (status === 'partial') {
        return `<span class="synth-badge is-partial">Parcial</span>`;
      }
      if (status === 'not_done' || status === 'no') {
        const label = isCoordinator ? 'Não / Não Realizado' : 'Não Realizado';
        return `<span class="synth-badge is-notdone">${label}</span>`;
      }
      if (status === 'na' || status === 'nao_observado') {
        return `<span class="synth-badge is-na">Não se Aplica</span>`;
      }
      return `<span class="synth-badge is-empty">Sem resposta</span>`;
    }

    function resolveTeacherItemRating(obs, critId, teacherName) {
      const classVal = obs && obs.responses ? obs.responses[critId] : null;
      const scaleCfg = typeof getCriterionScaleConfig === 'function' ? getCriterionScaleConfig(critId) : { isBinary: false };
      if (classVal === 'na' || (!scaleCfg.isBinary && classVal === 'not_done')) {
        return { status: classVal, comment: '' };
      }
      const existing = (obs && obs.teacherResponses && obs.teacherResponses[critId] && obs.teacherResponses[critId][teacherName]) || null;
      if (existing && existing.status) {
        return existing;
      }
      const allTeachers = obs ? ((obs.teachers && obs.teachers.length > 0) ? obs.teachers : (obs.teacherName ? [obs.teacherName] : [])) : [];
      if (allTeachers.length === 1 && classVal) {
        return { status: classVal, comment: (existing && existing.comment) || '' };
      }
      // Retrocompatibilidade com registros legados
      if (classVal === 'partial' && obs.partialAttributions && obs.partialAttributions[critId]) {
        const attr = obs.partialAttributions[critId];
        if (Array.isArray(attr.teachers) && attr.teachers.includes(teacherName)) {
          return { status: 'partial', comment: attr.justification || '' };
        }
      }
      if (classVal === 'consistent' && obs.consistentAttributions && obs.consistentAttributions[critId]) {
        const cAttr = obs.consistentAttributions[critId];
        if (Array.isArray(cAttr.teachers) && cAttr.teachers.includes(teacherName)) {
          return { status: 'consistent', comment: cAttr.note || '' };
        }
      }
      return { status: null, comment: '' };
    }

    function buildInstrumentResponsesSummaryHtml(obs, filterTeacherName = null) {
      if (!obs) return '';
      const isCoord = obs.evaluatedType === 'coordenador';
      const sections = getActiveSections(obs) || [];
      const allTeachers = (obs.teachers && obs.teachers.length > 0)
        ? obs.teachers
        : (obs.teacherName ? [obs.teacherName] : []);
      const teachersToShow = filterTeacherName ? [filterTeacherName] : allTeachers;

      let html = `
        <div class="synth-responses-header">
          <h3 class="synth-responses-title">Respostas do Instrumento</h3>
          ${filterTeacherName ? `<span class="synth-responses-scope">Turma e avaliação individual de ${escapeHtmlSynth(filterTeacherName)}</span>` : ''}
        </div>
      `;

      sections.forEach((sec, sIdx) => {
        const dimTitleClean = (sec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        html += `<div class="synth-dim-block">`;
        html += `<div class="synth-dim-header">Dimensão ${sIdx + 1} · ${escapeHtmlSynth(dimTitleClean)}</div>`;

        (sec.subSections || []).forEach(sub => {
          const subTitleClean = (sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();
          html += `<div class="synth-sub-block">`;
          if (!(isCoord && (sec.subSections || []).length === 1)) {
            html += `<div class="synth-sub-header">Subdimensão ${escapeHtmlSynth(sub.id)} (${escapeHtmlSynth(subTitleClean)})</div>`;
          }

          (sub.criteria || []).forEach(c => {
            const classComment = ((obs.criterionComments && obs.criterionComments[c.id]) || (obs.notes && obs.notes[c.id]) || '').trim();
            const isMatLevel = c.id === '2.3.5' || c.type === 'material_level';
            const isMatType = c.id === '2.3.6' || c.type === 'material_type';

            html += `<div class="synth-item-row">`;
            html += `<div class="synth-item-head"><strong>Item ${escapeHtmlSynth(c.id)}</strong> ${escapeHtmlSynth(c.text)}</div>`;
            html += `<div class="synth-item-results">`;

            if (isMatLevel) {
              const lvlNum = obs.synthesisMaterialDimension ? Number(obs.synthesisMaterialDimension) : null;
              const lvlObj = (typeof SYNTHESIS_LEVELS !== 'undefined' && lvlNum)
                ? SYNTHESIS_LEVELS.find(l => l.level === lvlNum)
                : null;
              const lvlText = lvlObj ? lvlObj.title : (lvlNum ? `Nível ${lvlNum}` : 'Sem resposta');
              html += `<span class="synth-resp-entry"><strong>TURMA:</strong> <span class="synth-badge ${lvlNum ? 'is-info' : 'is-empty'}">${escapeHtmlSynth(lvlText)}</span>${classComment ? ` <span class="synth-inline-comment">(${escapeHtmlSynth(classComment)})</span>` : ''}</span>`;
            } else if (isMatType) {
              const matText = obs.synthesisPredominant || 'Sem resposta';
              html += `<span class="synth-resp-entry"><strong>TURMA:</strong> <span class="synth-badge ${obs.synthesisPredominant ? 'is-info' : 'is-empty'}">${escapeHtmlSynth(matText)}</span>${classComment ? ` <span class="synth-inline-comment">(${escapeHtmlSynth(classComment)})</span>` : ''}</span>`;
            } else {
              const r = obs.responses ? obs.responses[c.id] : null;
              html += `<span class="synth-resp-entry"><strong>TURMA:</strong> ${formatScaleStatusBadge(r, isCoord, c)}${classComment ? ` <span class="synth-inline-comment">(${escapeHtmlSynth(classComment)})</span>` : ''}</span>`;

              if (!isCoord && obs.evaluatedType === 'turma') {
                teachersToShow.forEach(tName => {
                  const tRating = resolveTeacherItemRating(obs, c.id, tName);
                  const tComment = (tRating && tRating.comment) ? tRating.comment.trim() : '';
                  html += `<span class="synth-resp-entry"><strong>${escapeHtmlSynth(tName)}:</strong> ${formatScaleStatusBadge(tRating ? tRating.status : null, false, c)}${tComment ? ` <span class="synth-inline-comment">(${escapeHtmlSynth(tComment)})</span>` : ''}</span>`;
                });
              }
            }

            html += `</div>`;
            html += `</div>`;
          });

          html += `</div>`;
        });

        html += `</div>`;
      });

      return html;
    }

    function getTeacherOccurrencesForReport(obs, teacherName) {
      if (!obs || !Array.isArray(obs.linkedNotes) || obs.linkedNotes.length === 0) return [];
      const cleanTeacher = String(teacherName || '').trim().toLowerCase();
      if (!cleanTeacher) return [];

      const matchingObsNotes = (typeof appState !== 'undefined' && Array.isArray(appState.notes))
        ? appState.notes.filter(n => !n.archived && n.obsId === obs.id && n.isIndividualConduct && (n.teacherName || '').trim().toLowerCase() === cleanTeacher)
        : [];

      const docentePrefix = `[docente: ${cleanTeacher}]`;
      const occPrefix = `[ocorrência: ${cleanTeacher}`;

      return obs.linkedNotes.filter(noteText => {
        const lower = String(noteText || '').trim().toLowerCase();
        if (!lower) return false;
        if (lower.startsWith(docentePrefix)) return true;
        if (lower.startsWith(occPrefix)) return true;
        return matchingObsNotes.some(n => n.content && lower.includes(String(n.content).trim().toLowerCase()));
      });
    }

    function onSynthesisTimeChange() {
      const obs = appState.currentObs;
      if (!obs || appState.isReadOnly) return;

      const dateEl = document.getElementById('synthesisDate');
      const startEl = document.getElementById('synthesisStartTime');
      const endEl = document.getElementById('synthesisEndTime');
      const hintEl = document.getElementById('synthesisTimeValidationHint');
      const todayStr = getTodayDateString();

      if (dateEl && dateEl.value && dateEl.value > todayStr) {
        showToast(`Ação bloqueada: A data da observação não pode ser futura. Ajustada para ${formatDateBR(todayStr)}.`);
        dateEl.value = todayStr;
      }

      const dateVal = dateEl ? dateEl.value : (obs.date || todayStr);
      const startVal = startEl ? startEl.value : obs.startTime;
      const endVal = endEl ? endEl.value : obs.endTime;

      let hasError = false;
      if (startVal && endVal) {
        if (endVal <= startVal) {
          hasError = true;
          if (hintEl) {
            hintEl.style.display = 'block';
            hintEl.style.color = '#DC2626';
            hintEl.innerHTML = '🚫 <strong>Horário Inconsistente:</strong> O horário de término deve ser posterior ao horário de início.';
          }
        }
      }

      if (!hasError && hintEl) {
        hintEl.style.display = 'none';
      }

      obs.date = dateVal;
      obs.startDate = dateVal;
      obs.endDate = dateVal;
      obs.startTime = startVal;
      obs.endTime = endVal;

      if (!hasError && startVal && endVal) {
        obs.durationMinutes = calculateObservationDuration(obs);
      } else {
        obs.durationMinutes = null;
      }

      recalculateSynthesisDuration();
      saveState();
    }

    function saveDraftAndExit() {
      // Bloqueio rigoroso: nunca salvar como rascunho observações que já estão finalizadas
      if (appState.currentObs && (appState.currentObs.status === 'finalized' || appState.currentObs.status === 'concluida' || appState.isReadOnly)) {
        navigateToTab('history');
        return;
      }

      if (appState.currentObs) {
        const todayStr = getTodayDateString();
        const dateEl = document.getElementById('synthesisDate');
        const startEl = document.getElementById('synthesisStartTime');
        const endEl = document.getElementById('synthesisEndTime');

        if (dateEl && dateEl.value) {
          appState.currentObs.startDate = dateEl.value;
          appState.currentObs.endDate = dateEl.value;
          appState.currentObs.date = dateEl.value;
        } else if (!appState.currentObs.startDate) {
          appState.currentObs.startDate = appState.currentObs.date || todayStr;
          appState.currentObs.date = appState.currentObs.startDate;
        }

        if (startEl && startEl.value) {
          appState.currentObs.startTime = startEl.value;
        } else if (!appState.currentObs.startTime) {
          appState.currentObs.startTime = getNowTimeString();
        }

        if (endEl && endEl.value) {
          appState.currentObs.endTime = endEl.value;
        }

        if (appState.currentObs.startTime && appState.currentObs.endTime && appState.currentObs.endTime > appState.currentObs.startTime) {
          appState.currentObs.durationMinutes = calculateObservationDuration(appState.currentObs);
        }

        recalculateSynthesisDuration();
      }
      saveState();
      showToast('Rascunho salvo com sucesso!');
      navigateToTab('home');
    }

    function recalculateSynthesisDuration() {
      const obs = appState.currentObs;
      if (!obs) return;
      const durText = document.getElementById('synthesisDurationText');
      if (!durText) return;

      const dateEl = document.getElementById('synthesisDate');
      const startEl = document.getElementById('synthesisStartTime');
      const endEl = document.getElementById('synthesisEndTime');

      const sTime = (startEl && startEl.value) ? startEl.value : obs.startTime;
      const eTime = (endEl && endEl.value) ? endEl.value : obs.endTime;

      if (!sTime || !eTime) {
        durText.innerText = 'Calculado ao finalizar';
        return;
      }

      if (eTime <= sTime) {
        durText.innerText = 'Horário inválido';
        return;
      }

      const tempObs = {
        startDate: (dateEl && dateEl.value) ? dateEl.value : (obs.startDate || obs.date || getTodayDateString()),
        endDate: (dateEl && dateEl.value) ? dateEl.value : (obs.endDate || obs.date || getTodayDateString()),
        startTime: sTime,
        endTime: eTime
      };

      const durationMins = calculateObservationDuration(tempObs);
      const hours = Math.floor(durationMins / 60);
      const mins = durationMins % 60;
      durText.innerText = hours > 0 ? `${hours}h ${mins}min (${durationMins} minutos)` : `${mins} minutos`;
    }

    // PILAR 4: Recalcula horários e soma acumulada para Turmas em Tempo Integral
    function onSynthesisIntegralTimeChange() {
      const obs = appState.currentObs;
      if (!obs || !obs.isIntegral) return;

      const mStartEl = document.getElementById('synthesisMorningStartTime');
      const mEndEl = document.getElementById('synthesisMorningEndTime');
      const mDurText = document.getElementById('synthesisMorningDurationText');

      const aStartEl = document.getElementById('synthesisAfternoonStartTime');
      const aEndEl = document.getElementById('synthesisAfternoonEndTime');
      const aDurText = document.getElementById('synthesisAfternoonDurationText');

      const totalDurText = document.getElementById('synthesisIntegralTotalDurationText');

      const todayStr = getTodayDateString();
      const curDate = obs.startDate || obs.date || todayStr;

      let mDur = 0;
      const mStart = (mStartEl && mStartEl.value) ? mStartEl.value : (obs.morningObs?.startTime || '08:00');
      const mEnd = (mEndEl && mEndEl.value) ? mEndEl.value : (obs.morningObs?.endTime || '11:30');
      if (mStart && mEnd && mEnd > mStart) {
        mDur = calculateObservationDuration({ startDate: curDate, endDate: curDate, startTime: mStart, endTime: mEnd });
        if (mDurText) {
          const h = Math.floor(mDur / 60);
          const m = mDur % 60;
          mDurText.innerText = h > 0 ? `Duração: ${h}h ${m}min (${mDur}m)` : `Duração: ${mDur}m`;
        }
      } else if (mDurText) {
        mDurText.innerText = 'Duração: --';
      }

      let aDur = 0;
      const aStart = (aStartEl && aStartEl.value) ? aStartEl.value : (obs.afternoonObs?.startTime || '13:30');
      const aEnd = (aEndEl && aEndEl.value) ? aEndEl.value : (obs.afternoonObs?.endTime || '16:30');
      if (aStart && aEnd && aEnd > aStart) {
        aDur = calculateObservationDuration({ startDate: curDate, endDate: curDate, startTime: aStart, endTime: aEnd });
        if (aDurText) {
          const h = Math.floor(aDur / 60);
          const m = aDur % 60;
          aDurText.innerText = h > 0 ? `Duração: ${h}h ${m}min (${aDur}m)` : `Duração: ${aDur}m`;
        }
      } else if (aDurText) {
        aDurText.innerText = 'Duração: --';
      }

      const totalMins = mDur + aDur;
      if (totalDurText) {
        if (totalMins > 0) {
          const h = Math.floor(totalMins / 60);
          const m = totalMins % 60;
          totalDurText.innerText = h > 0 ? `${h}h ${m}min (${totalMins} minutos somados)` : `${totalMins} minutos`;
        } else {
          totalDurText.innerText = '--';
        }
      }

      // Atualiza valores parciais no objeto em memória
      if (!obs.morningObs) obs.morningObs = {};
      obs.morningObs.startTime = mStart;
      obs.morningObs.endTime = mEnd;
      obs.morningObs.durationMinutes = mDur;

      if (!obs.afternoonObs) obs.afternoonObs = {};
      obs.afternoonObs.startTime = aStart;
      obs.afternoonObs.endTime = aEnd;
      obs.afternoonObs.durationMinutes = aDur;

      obs.totalIntegralDurationMinutes = totalMins;
      saveState();
    }

    // PILAR 4: Salva a Etapa 1 (Turno Matutino) como rascunho com transição para o turno vespertino
    function saveMorningStageAndExit() {
      const obs = appState.currentObs;
      if (!obs || !obs.isIntegral) return;

      const mStartEl = document.getElementById('synthesisMorningStartTime');
      const mEndEl = document.getElementById('synthesisMorningEndTime');
      const todayStr = getTodayDateString();
      const mDate = obs.startDate || obs.date || todayStr;
      const mStart = (mStartEl && mStartEl.value) ? mStartEl.value : (obs.morningObs?.startTime || '08:00');
      let mEnd = (mEndEl && mEndEl.value) ? mEndEl.value : (obs.morningObs?.endTime || '');

      if (!mStart) {
        showToast('Informe o horário de início da observação matutina.');
        if (mStartEl) mStartEl.focus();
        return;
      }
      if (!mEnd) {
        const nowTime = getNowTimeString();
        mEnd = (nowTime > mStart) ? nowTime : addMinutesToTime(mStart, 1);
        if (mEndEl) mEndEl.value = mEnd;
      }
      if (mEnd <= mStart) {
        showToast('Horário matutino inválido: o término deve ser posterior ao início da manhã.');
        if (mEndEl) mEndEl.focus();
        return;
      }

      const mDur = calculateObservationDuration({ startDate: mDate, endDate: mDate, startTime: mStart, endTime: mEnd });

      if (!obs.morningObs) obs.morningObs = {};
      obs.morningObs.date = mDate;
      obs.morningObs.startTime = mStart;
      obs.morningObs.endTime = mEnd;
      obs.morningObs.durationMinutes = mDur;
      obs.morningObs.completed = true;
      obs.morningObs.completedAt = new Date().toISOString();

      // Transiciona etapa
      obs.integralStage = 'vespertino';
      obs.startTime = mStart;
      obs.endTime = mEnd;
      obs.durationMinutes = mDur;

      const commentsEl = document.getElementById('synthesisGeneralComments');
      if (commentsEl) obs.comments = commentsEl.value;

      saveState();
      showToast('Turno matutino salvo com sucesso! O formulário foi guardado como rascunho. Retome no turno vespertino para registrar as práticas da tarde e concluir a turma.');
      navigateToTab('home');
    }

    function addMinutesToTime(timeStr, minsToAdd) {
      const [h, m] = timeStr.split(':').map(Number);
      const total = h * 60 + m + minsToAdd;
      const finalH = Math.floor(total / 60) % 24;
      const finalM = total % 60;
      return `${String(finalH).padStart(2, '0')}:${String(finalM).padStart(2, '0')}`;
    }

    // PILAR 5: Manipulação Reativa das Dimensões no Bloco Nominal do Docente
    function setTeacherSynthesisDimension(teacherName, dimKey, rating) {
      if (appState.isReadOnly || !appState.currentObs) return;
      const obs = appState.currentObs;

      // BLINDAGEM DE TURNO: Em turma integral na etapa matutina, bloqueia avaliação de docentes da tarde!
      if (obs.isIntegral && obs.integralStage === 'matutino') {
        const afternoonTeachers = obs.teachersAfternoon || [];
        if (afternoonTeachers.includes(teacherName)) {
          showToast(`Ação bloqueada: ${teacherName} pertence ao turno vespertino e só pode ser avaliada na Etapa 2 (Tarde).`);
          return;
        }
      }

      if (!obs.teacherSynthesis) obs.teacherSynthesis = {};
      if (!obs.teacherSynthesis[teacherName]) {
        obs.teacherSynthesis[teacherName] = {
          dimensions: {},
          feedback: ''
        };
      }
      if (!obs.teacherSynthesis[teacherName].dimensions) {
        obs.teacherSynthesis[teacherName].dimensions = {};
      }
      obs.teacherSynthesis[teacherName].dimensions[dimKey] = rating;
      saveState();
      renderSynthesisScreen(true);
    }

    // PILAR 5: Manipulação Reativa do Parecer Individual no Bloco Nominal do Docente
    function setTeacherSynthesisFeedback(teacherName, feedbackText) {
      if (appState.isReadOnly || !appState.currentObs) return;
      const obs = appState.currentObs;

      // BLINDAGEM DE TURNO: Em turma integral na etapa matutina, bloqueia parecer de docentes da tarde!
      if (obs.isIntegral && obs.integralStage === 'matutino') {
        const afternoonTeachers = obs.teachersAfternoon || [];
        if (afternoonTeachers.includes(teacherName)) {
          showToast(`Ação bloqueada: ${teacherName} pertence ao turno vespertino e só pode receber parecer na Etapa 2 (Tarde).`);
          return;
        }
      }

      if (!obs.teacherSynthesis) obs.teacherSynthesis = {};
      if (!obs.teacherSynthesis[teacherName]) {
        obs.teacherSynthesis[teacherName] = {
          dimensions: {},
          feedback: ''
        };
      }
      obs.teacherSynthesis[teacherName].feedback = feedbackText;
      saveState();
    }

    function importNotesIntoSynthesis() {
      const obs = appState.currentObs;
      if (!obs || appState.isReadOnly) return;

      // 1. FILTRAGEM INTEGRADA: Ocorrências da Turma, da Observação ou dos Docentes da Turma
      const matchingNotes = appState.notes.filter(n => 
        !n.isSample && 
        n.schoolName === obs.schoolName && 
        (
          (n.className && obs.className && n.className === obs.className) ||
          (n.obsId && n.obsId === obs.id) ||
          (n.teacherName && obs.teacherName && (n.teacherName === obs.teacherName || obs.teacherName.includes(n.teacherName))) ||
          (n.teachers && obs.teachers && n.teachers.some(t => obs.teachers.includes(t)))
        )
      );

      const targetLabel = obs.className ? `Turma ${obs.className}` : (obs.teacherName || 'observação');

      if (matchingNotes.length === 0) {
        showToast(`Nenhuma ocorrência encontrada para ${targetLabel}.`);
        return;
      }

      if (!obs.linkedNotes) obs.linkedNotes = [];
      let importedCount = 0;

      // 2. Priorização inteligente: ocorrências da observação atual (obsId) ou da turma são incorporadas
      matchingNotes.forEach(n => {
        const text = `[${n.topic} · ${n.teacherName || n.className || 'Geral'}] ${n.content}`;
        if (!obs.linkedNotes.includes(text)) {
          obs.linkedNotes.push(text);
          importedCount++;
        }
      });

      saveState();
      renderSynthesisScreen();

      if (importedCount > 0) {
        showToast(`${importedCount} ocorrência(s) vinculada(s) à síntese com sucesso!`);
      } else {
        showToast(`As ocorrências de ${targetLabel} já constam vinculadas a esta síntese.`);
      }
    }

    function removeLinkedNoteFromSynthesis(idx) {
      const obs = appState.currentObs;
      if (!obs || appState.isReadOnly) return;
      obs.linkedNotes.splice(idx, 1);
      saveState();
      renderSynthesisScreen();
    }

    function finalizeObservation() {
      const obs = appState.currentObs;
      if (!obs) return;

      const todayCheckStr = getTodayDateString();
      if (obs.bimester && typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(obs.bimester, todayCheckStr, obs.academicYear)) {
        const pInfo = typeof getBimesterPeriodsForYear === 'function' ? getBimesterPeriodsForYear(obs.academicYear)[obs.bimester] : null;
        const endMsg = (pInfo && pInfo.endDate) ? ` em ${formatDateBR(pInfo.endDate)}` : '';
        showToast(`Prazo encerrado: O período do ${obs.bimester} terminou${endMsg}. Esta observação não pode mais ser finalizada neste bimestre.`);
        return;
      }

      const pendencies = getObservationPendencies(obs);
      if (pendencies.length > 0) {
        showToast(`Impossível enviar: faltam ${pendencies.length} itens a responder.`);
        goToFirstPending();
        return;
      }

      // PILAR 4: Validação mandatória de Turmas em Tempo Integral (Duas Etapas: Manhã e Tarde)
      if (obs.isIntegral) {
        if (obs.integralStage === 'matutino' || !obs.morningObs || !obs.morningObs.completed) {
          showToast('Ação bloqueada: Para turmas de Tempo Integral, é obrigatório registrar os dois turnos (Manhã e Tarde). Salve a etapa matutina e retome à tarde.');
          return;
        }

        const aStartEl = document.getElementById('synthesisAfternoonStartTime');
        const aEndEl = document.getElementById('synthesisAfternoonEndTime');
        const todayStr = getTodayDateString();
        const aDate = obs.endDate || obs.startDate || obs.date || todayStr;
        const aStart = (aStartEl && aStartEl.value) ? aStartEl.value : (obs.afternoonObs?.startTime || '13:30');
        let aEnd = (aEndEl && aEndEl.value) ? aEndEl.value : (obs.afternoonObs?.endTime || '');

        if (!aStart) {
          showToast('Informe o horário de início do turno vespertino (tarde).');
          if (aStartEl) aStartEl.focus();
          return;
        }
        if (!aEnd) {
          const nowTime = getNowTimeString();
          aEnd = (nowTime > aStart) ? nowTime : addMinutesToTime(aStart, 1);
          if (aEndEl) aEndEl.value = aEnd;
        }
        if (aEnd <= aStart) {
          showToast('Ação bloqueada: O horário de término da tarde deve ser posterior ao horário de início da tarde.');
          if (aEndEl) aEndEl.focus();
          return;
        }

        const aDur = calculateObservationDuration({ startDate: aDate, endDate: aDate, startTime: aStart, endTime: aEnd });
        if (!obs.afternoonObs) obs.afternoonObs = {};
        obs.afternoonObs.date = aDate;
        obs.afternoonObs.startTime = aStart;
        obs.afternoonObs.endTime = aEnd;
        obs.afternoonObs.durationMinutes = aDur;
        obs.afternoonObs.completed = true;
        obs.afternoonObs.completedAt = new Date().toISOString();

        obs.totalIntegralDurationMinutes = (obs.morningObs.durationMinutes || 0) + aDur;
        obs.durationMinutes = obs.totalIntegralDurationMinutes;
        obs.integralStage = 'concluido';
        obs.endDate = aDate;
        obs.endTime = aEnd;
      }

      // Validação rigorosa dos horários anotados pelo docente/coordenador
      const dateEl = document.getElementById('synthesisDate');
      const startEl = document.getElementById('synthesisStartTime');
      const endEl = document.getElementById('synthesisEndTime');
      const todayStr = getTodayDateString();

      const finalDate = (dateEl && dateEl.value) ? dateEl.value : (obs.startDate || obs.date || todayStr);
      const finalStart = (startEl && startEl.value) ? startEl.value : (obs.startTime || getNowTimeString());
      let finalEnd = (endEl && endEl.value) ? endEl.value : obs.endTime;

      if (!finalDate) {
        showToast('Informe a data da observação antes de finalizar.');
        return;
      }
      if (finalDate > todayStr) {
        showToast('Ação bloqueada: A data da observação não pode ser futura.');
        return;
      }
      if (!finalStart) {
        showToast('Informe o horário de início da observação.');
        return;
      }
      if (!finalEnd) {
        const nowTime = getNowTimeString();
        finalEnd = (nowTime > finalStart) ? nowTime : addMinutesToTime(finalStart, 1);
        if (endEl) endEl.value = finalEnd;
      }
      if (finalEnd <= finalStart) {
        showToast('Ação bloqueada: O horário de término deve ser posterior ao horário de início.');
        if (endEl) endEl.focus();
        return;
      }

      // Atribuição fidedigna dos dados manuais (SEM sobrescrever com hora do relógio)
      obs.status = 'finalized';
      obs.startDate = finalDate;
      obs.endDate = finalDate;
      obs.date = finalDate;
      obs.startTime = finalStart;
      obs.endTime = finalEnd;
      obs.durationMinutes = calculateObservationDuration(obs);

      const commentsEl = document.getElementById('synthesisGeneralComments');
      if (commentsEl) obs.comments = commentsEl.value;

      appState.isReadOnly = true;

      // Atualiza o status do agendamento correspondente para 'realizado' (Pilar 1 e individual) e vincula observationId
      let sched = null;
      if (obs.scheduleId) {
        sched = appState.schedules.find(s => s.id === obs.scheduleId);
      }
      if (!sched) {
        sched = appState.schedules.find(s => 
          ((s.targetName && (s.targetName === obs.teacherName || (obs.teachers && obs.teachers.includes(s.targetName)))) ||
           (s.className && s.className === obs.className) ||
           (s.schoolName === obs.schoolName && obs.teachers && obs.teachers.includes(s.targetName))) &&
          s.bimester === obs.bimester && !s.archived
        );
      }
      if (sched) {
        sched.status = 'realizado';
        sched.observationId = obs.id;
        sched.plannedDate = obs.date;
        sched.date = obs.date;
        if (obs.startTime) sched.plannedTime = obs.startTime;
      }

      saveState();
      showToast('Observação finalizada com sucesso!');
      navigateToTab('history', 'finalized');
    }

    function clearIndividualTeacherPrintState() {
      document.body.classList.remove('printing-teacher-devolutiva');
      const printContainer = document.getElementById('teacherIndividualDevolutivaPrintSection');
      if (printContainer) {
        printContainer.innerHTML = '';
        printContainer.style.display = 'none';
      }
    }

    // PILAR 5: Exportação Parametrizada de PDF Segregado
    function exportSynthesisToPdf() {
      const obs = appState.currentObs;
      if (!obs) return;

      if (typeof isReportEmbargoedForUser === 'function' && isReportEmbargoedForUser(getCurrentUser(), obs.academicYear, obs.bimester)) {
        showToast('Exportação em PDF reservada até a devolutiva presencial pactuada pelo Núcleo de EI.');
        return;
      }

      if (obs.evaluatedType === 'turma') {
        openExportPdfModal();
      } else {
        // Observação de coordenação: dispara impressão direta padrão
        clearIndividualTeacherPrintState();
        renderSynthesisScreen(true);
        if (typeof triggerSmartPdfPrint === 'function') {
          triggerSmartPdfPrint({ rootEl: document.getElementById('screenSynthesis'), delayMs: 100 });
        } else {
          setTimeout(() => {
            window.print();
          }, 100);
        }
      }
    }

    function openExportPdfModal() {
      const obs = appState.currentObs;
      if (!obs) return;

      const modal = document.getElementById('modalExportPdfOptions');
      const listContainer = document.getElementById('modalExportPdfTeachersList');
      if (!modal || !listContainer) return;

      listContainer.innerHTML = '';
      const teachers = (obs.teachers && obs.teachers.length > 0)
        ? obs.teachers
        : (obs.teacherName ? [obs.teacherName] : []);

      teachers.forEach(tName => {
        const btn = document.createElement('button');
        btn.className = 'btn btn-primary';
        btn.style.cssText = 'width:100%; justify-content:center; padding:10px 14px; font-weight:700; font-size:13px; display:inline-flex; align-items:center; gap:8px;';
        btn.textContent = `Imprimir Relatório: ${tName}`;
        btn.onclick = () => {
          closeExportPdfModal();
          printIndividualTeacherDevolutiva(tName);
        };
        listContainer.appendChild(btn);
      });

      modal.classList.add('active');
    }

    function closeExportPdfModal() {
      const modal = document.getElementById('modalExportPdfOptions');
      if (modal) modal.classList.remove('active');
    }

    function printIntegratedClassReport() {
      closeExportPdfModal();
      clearIndividualTeacherPrintState();
      if (appState.currentObs) {
        renderSynthesisScreen(true);
      }
      if (typeof triggerSmartPdfPrint === 'function') {
        triggerSmartPdfPrint({ rootEl: document.getElementById('screenSynthesis'), delayMs: 150 });
      } else {
        setTimeout(() => {
          window.print();
        }, 150);
      }
    }

    // Relatório Individual por Professor(a) para Impressão / PDF
    function printIndividualTeacherDevolutiva(teacherName, autoPrint = true) {
      const obs = appState.currentObs;
      if (!obs) return;

      const printContainer = document.getElementById('teacherIndividualDevolutivaPrintSection');
      if (!printContainer) return;

      const todayStr = new Date().toLocaleDateString('pt-BR');
      const obsDateFormatted = formatObservationDateRange(obs) || formatDateBR(obs.date || getTodayDateString());
      const teacherOccurrences = getTeacherOccurrencesForReport(obs, teacherName);

      let scheduleRowHtml = '';
      if (obs.isIntegral) {
        const mStart = obs.morningObs?.startTime || obs.startTime || '08:00';
        const mEnd = obs.morningObs?.endTime || '11:30';
        const aStart = obs.afternoonObs?.startTime || '13:30';
        const aEnd = obs.afternoonObs?.endTime || '16:30';
        const totalDur = obs.totalIntegralDurationMinutes || obs.durationMinutes;
        scheduleRowHtml = `
          <tr>
            <td style="padding:4px 8px;" colspan="2">
              <strong>Horários (Tempo Integral):</strong> Manhã ${mStart}–${mEnd} · Tarde ${aStart}–${aEnd}${totalDur ? ` (${totalDur} min)` : ''}
            </td>
          </tr>
        `;
      } else {
        const sTime = obs.startTime || '--';
        const eTime = obs.endTime || '--';
        const dur = obs.durationMinutes ? ` (${obs.durationMinutes} min)` : '';
        scheduleRowHtml = `
          <tr>
            <td style="padding:4px 8px;"><strong>Horário:</strong> ${sTime} às ${eTime}${dur}</td>
            <td style="padding:4px 8px;"><strong>Avaliador(a):</strong> ${escapeHtmlSynth(obs.evaluatedBy || '--')}</td>
          </tr>
        `;
      }

      let html = `
        <div style="font-family:inherit; padding:10px; color:#1E293B;">
          <!-- Cabeçalho Oficial Institucional -->
          <div class="pdf-devolutiva-header" style="border-bottom: 2px solid #004C99; padding-bottom: 10px; margin-bottom: 12px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <div>
                <div style="font-size:14pt; font-weight:800; color:#004C99; text-transform:uppercase; letter-spacing:0.4px;">
                  Prefeitura Municipal de Patos · Paraíba
                </div>
                <div style="font-size:10.5pt; font-weight:700; color:#334155; margin-top:2px;">
                  Secretaria Municipal de Educação · Programa SerTão Criança
                </div>
                <div style="font-size:9.5pt; color:#64748B; font-weight:600;">
                  Relatório Individual de Observação Pedagógica por Professor(a)
                </div>
              </div>
              <div style="text-align:right; font-size:8.5pt; color:#64748B;">
                <strong>Emissão Oficial</strong><br>
                Data: ${todayStr}
              </div>
            </div>
          </div>

          <!-- Dados da Observação -->
          <div class="pdf-devolutiva-meta" style="border:1px solid #CBD5E1; border-radius:6px; padding:10px; margin-bottom:12px; background:#F8FAFC;">
            <div class="pdf-heading" style="font-size:10pt; font-weight:800; color:#004C99; margin-bottom:6px;">Dados da observação</div>
            <table style="width:100%; font-size:9.5pt; border-collapse:collapse;">
              <tr>
                <td style="padding:4px 8px; width:50%;"><strong>Professor(a):</strong> ${escapeHtmlSynth(teacherName)}</td>
                <td style="padding:4px 8px; width:50%;"><strong>Unidade Escolar:</strong> ${escapeHtmlSynth(obs.schoolName || '--')}</td>
              </tr>
              <tr>
                <td style="padding:4px 8px;"><strong>Turma / Turno:</strong> ${escapeHtmlSynth(obs.className || '--')} (${escapeHtmlSynth(obs.classShift || 'Parcial')})</td>
                <td style="padding:4px 8px;"><strong>Bimestre:</strong> ${escapeHtmlSynth(obs.bimester || '--')}</td>
              </tr>
              <tr>
                <td style="padding:4px 8px;"><strong>Data da Observação:</strong> ${escapeHtmlSynth(obsDateFormatted)}</td>
                ${obs.isIntegral ? `<td style="padding:4px 8px;"><strong>Avaliador(a):</strong> ${escapeHtmlSynth(obs.evaluatedBy || '--')}</td>` : '<td style="padding:4px 8px;"></td>'}
              </tr>
              ${scheduleRowHtml}
            </table>
          </div>

          <!-- Ocorrências Marcadas para o(a) Professor(a) -->
          <div class="pdf-block pdf-devolutiva-occurrences" style="margin-bottom:14px;">
            <div class="pdf-heading" style="font-size:10.5pt; font-weight:800; color:#004C99; margin-bottom:6px; border-bottom:1px solid #CBD5E1; padding-bottom:3px;">
              Ocorrências e Registros de Campo (${escapeHtmlSynth(teacherName)})
            </div>
            ${teacherOccurrences.length === 0 ? `
              <div style="font-size:9.5pt; color:#64748B; font-style:italic; padding:6px 8px; background:#F8FAFC; border:1px solid #E2E8F0; border-radius:4px;">
                Nenhuma ocorrência individual registrada para este(a) professor(a) nesta observação.
              </div>
            ` : `
              <div style="display:flex; flex-direction:column; gap:5px;">
                ${teacherOccurrences.map(noteText => `
                  <div class="synth-occurrence-item" style="font-size:9.5pt; padding:6px 10px;">
                    <span>${escapeHtmlSynth(noteText)}</span>
                  </div>
                `).join('')}
              </div>
            `}
          </div>

          <!-- Respostas do Instrumento (Turma + Professor Individual) -->
          <div class="synthesis-responses-section" style="margin-top:10px; border-top:none; padding-top:0;">
            ${buildInstrumentResponsesSummaryHtml(obs, teacherName)}
          </div>

          <!-- Bloco Oficial de Assinaturas -->
          <div class="print-signatures-box" style="margin-top:28px; page-break-inside:avoid;">
            <div class="print-signature-line">
              <span style="font-weight:700;">${escapeHtmlSynth(obs.evaluatedBy || 'Supervisor(a) Pedagógico(a)')}</span><br>
              Avaliador(a) / Coordenação Pedagógica
            </div>
            <div class="print-signature-line">
              <span style="font-weight:700;">${escapeHtmlSynth(teacherName)}</span><br>
              Professor(a) Regente Acompanhado(a) (Ciência)
            </div>
          </div>
        </div>
      `;

      printContainer.innerHTML = html;

      if (!autoPrint) {
        return;
      }

      if (typeof triggerSmartPdfPrint === 'function') {
        triggerSmartPdfPrint({
          rootEl: printContainer,
          bodyClass: 'printing-teacher-devolutiva',
          delayMs: 180,
          onAfterPrint: clearIndividualTeacherPrintState
        });
      } else {
        document.body.classList.add('printing-teacher-devolutiva');

        let cleaned = false;
        const cleanupPrintState = () => {
          if (cleaned) return;
          cleaned = true;
          clearIndividualTeacherPrintState();
          window.removeEventListener('afterprint', cleanupPrintState);
          window.removeEventListener('focus', onReturnFocus);
        };
        const onReturnFocus = () => {
          setTimeout(cleanupPrintState, 600);
        };

        window.addEventListener('afterprint', cleanupPrintState, { once: true });

        setTimeout(() => {
          window.print();
          window.addEventListener('focus', onReturnFocus, { once: true });
          setTimeout(cleanupPrintState, 45000);
        }, 180);
      }
    }

