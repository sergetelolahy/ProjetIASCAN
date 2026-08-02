document.addEventListener('DOMContentLoaded', () => {
  const button = document.getElementById('analyze');
  const results = document.getElementById('results');
  const summary = document.getElementById('summary');
  const rulesScoreEl = document.getElementById('rules-score');
  const mlScoreEl = document.getElementById('ml-score');
  const combinedScoreEl = document.getElementById('combined-score');
  const languageEl = document.getElementById('language');
  const signalsEl = document.getElementById('signals');
  const errorEl = document.getElementById('error');
  const scoreCircle = document.getElementById('score-circle');
  const riskTitle = document.getElementById('risk-title');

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

      const injection = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const selectors = [
            '[data-view-name="job-details"]',
            '.description__text',
            '.jobs-description__content',
            '.jobs-box__html-content',
            '.job-details-jobs-module__description',
            'article',
          ];

          const blocks = [];
          for (const selector of selectors) {
            document.querySelectorAll(selector).forEach((element) => {
              const text = element.innerText?.trim();
              if (text && text.length > 40) {
                blocks.push(text);
              }
            });
          }

          if (blocks.length > 0) {
            return blocks.join('\n\n');
          }

          const root = document.body || document.documentElement;
          return Array.from(root.querySelectorAll('p, li'))
            .map((el) => el.innerText?.trim())
            .filter((text) => text && text.length > 30)
            .slice(0, 20)
            .join('\n\n');
        },
      });

      const text = (injection[0]?.result || '').trim();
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

      results.classList.remove('hidden');
    } catch (error) {
      console.error(error);
      errorEl.textContent = error.message || 'Une erreur inattendue est survenue.';
    }
  });
});
