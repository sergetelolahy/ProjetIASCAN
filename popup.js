document.addEventListener('DOMContentLoaded', () => {
  const button = document.getElementById('analyze');
  const results = document.getElementById('results');
  const summary = document.getElementById('summary');
  const rulesScoreEl = document.getElementById('rules-score');
  const mlScoreEl = document.getElementById('ml-score');
  const combinedScoreEl = document.getElementById('combined-score');
  const languageEl = document.getElementById('language');
  const mlLabelEl = document.getElementById('ml-label');
  const scanProofEl = document.getElementById('scan-proof');
  const scannedTextEl = document.getElementById('scanned-text');
  const signalsEl = document.getElementById('signals');
  const errorEl = document.getElementById('error');
  const scoreCircle = document.getElementById('score-circle');
  const riskTitle = document.getElementById('risk-title');
  const modeHintEl = document.getElementById('mode-hint');
  let selectionModeEnabled = false;

  if (!button || !results || !summary || !rulesScoreEl || !mlScoreEl || !combinedScoreEl || !languageEl || !signalsEl || !errorEl) {
    console.error('Structure de popup incomplette');
    return;
  }

  button.addEventListener('click', async () => {
    errorEl.textContent = '';
    results.classList.add('hidden');

    try {
      if (!chrome.tabs || !chrome.scripting) {
        throw new Error('L’API Chrome n’est pas disponible dans cet environnement.');
      }

      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        throw new Error('Aucun onglet actif n’a pu être identifié.');
      }

      if (!selectionModeEnabled) {
        selectionModeEnabled = true;
        button.textContent = 'Sélectionnez puis cliquez à nouveau';
        button.classList.add('is-active');
        if (modeHintEl) {
          modeHintEl.textContent = 'Sélectionnez la zone à analyser dans la page, puis cliquez à nouveau.';
        }
        errorEl.textContent = 'Sélectionnez la zone à analyser dans la page.';
        return;
      }

      selectionModeEnabled = false;
      button.textContent = 'Analyser la page active';
      button.classList.remove('is-active');
      if (modeHintEl) {
        modeHintEl.textContent = 'Analyse en cours…';
      }

      const injection = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const selection = window.getSelection ? window.getSelection().toString().trim() : '';
          if (selection) {
            return { text: selection, source: 'selection' };
          }

          const selectors = [
            '[data-view-name="job-details"]',
            '.description__text',
            '.jobs-description__content',
            '.jobs-box__html-content',
            '.job-details-jobs-module__description',
            '.jobs-description',
            '.job-details',
            'article',
          ];

          const candidateTexts = [];

          for (const selector of selectors) {
            const elements = Array.from(document.querySelectorAll(selector));
            for (const element of elements) {
              const text = (element.innerText || '').trim();
              if (!text || text.length < 80) continue;
              const cleaned = text
                .replace(/\s+/g, ' ')
                .replace(/(\d+ commentaires|\d+ republications|\d+ reactions)/gi, '')
                .trim();
              if (cleaned.length > 120) {
                candidateTexts.push(cleaned);
              }
            }
          }

          if (candidateTexts.length > 0) {
            candidateTexts.sort((a, b) => b.length - a.length);
            return { text: candidateTexts[0], source: 'auto' };
          }

          const root = document.body || document.documentElement;
          const fallbackText = Array.from(root.querySelectorAll('p, li'))
            .map((el) => (el.innerText || '').trim())
            .filter((text) => text && text.length > 80 && !/commentaire|republication|réaction|connexion|abonnement/i.test(text))
            .slice(0, 20)
            .join('\n\n');
          return { text: fallbackText, source: 'auto' };
        },
      });

      const extracted = injection[0]?.result || {};
      const text = (extracted.text || '').trim();
      const source = extracted.source || 'auto';
      if (!text) {
        throw new Error('Aucun texte exploitable n’a été extrait de la page LinkedIn.');
      }

      const rulesResult = window.rules.predict(text);
      const mlResult = await window.mlPredict.predictML(text);

      const combinedScore = Math.round((rulesResult.score * 0.6) + (mlResult.score * 0.4));
      const riskLevel = combinedScore >= 70 ? 'élevé' : combinedScore >= 40 ? 'moyen' : 'faible';
      const signalCount = rulesResult.signals.length;

      summary.textContent = `Score de risque ${combinedScore}/100 (${riskLevel}) avec ${signalCount} signal${signalCount > 1 ? 's' : ''} détecté${signalCount > 1 ? 's' : ''}.`;
      rulesScoreEl.textContent = `${rulesResult.score} signaux`;
      mlScoreEl.textContent = `${mlResult.score}%`;
      combinedScoreEl.textContent = `${combinedScore}`;
      languageEl.textContent = mlResult.langue || '—';

      if (mlLabelEl) mlLabelEl.textContent = `IA (${(mlResult.langue || '—').toUpperCase()})`;
      if (scanProofEl) {
        const details = mlResult.languageDetails;
        const evidence = details ? `indices FR ${details.scoreFR} / EN ${details.scoreEN}` : 'indices indisponibles';
        const sourceLabel = source === 'selection' ? 'sélection manuelle' : 'détection automatique';
        scanProofEl.textContent = `Preuve : ${text.length} caractères extraits (${sourceLabel}) — ${evidence}.`;
      }
      if (scannedTextEl) scannedTextEl.textContent = text.slice(0, 4000);

      if (scoreCircle) {
        scoreCircle.className = 'score-circle';
        scoreCircle.classList.add(combinedScore >= 70 ? 'high' : combinedScore >= 40 ? 'medium' : 'low');
      }

      if (riskTitle) {
        riskTitle.textContent = combinedScore >= 70 ? 'Risque élevé' : combinedScore >= 40 ? 'Risque moyen' : 'Risque faible';
      }

      signalsEl.innerHTML = '';
      if (rulesResult.signals.length) {
        for (const signal of rulesResult.signals) {
          const item = document.createElement('div');
          item.className = 'signal-item';
          item.textContent = signal;
          signalsEl.appendChild(item);
        }
      } else {
        const item = document.createElement('div');
        item.className = 'signal-item';
        item.textContent = 'Aucun signal heuristique fort n’a été détecté.';
        signalsEl.appendChild(item);
      }

      if (modeHintEl) {
        modeHintEl.textContent = source === 'selection'
          ? 'Analyse réalisée à partir de votre sélection.'
          : 'Analyse réalisée à partir du contenu détecté automatiquement.';
      }

      results.classList.remove('hidden');
    } catch (error) {
      console.error(error);
      errorEl.textContent = error.message || 'Une erreur inattendue est survenue.';
    }
  });
});
