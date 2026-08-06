// popup.js — orchestration de l'état de la popup
// Suppose que rules.js expose `window.RulesEngine.analyze(text)` et
// ml-predict.js expose `window.MLPredict.analyze(text)` (adaptez les noms
// à votre implémentation réelle si différents : ce fichier ne fait que
// l'orchestration UI, pas l'analyse elle-même).

const popup = document.getElementById("popup");
const views = document.querySelectorAll(".view");
const errorEl = document.getElementById("error");

const analyzeBtn = document.getElementById("analyze");
const pasteBtn = document.getElementById("paste-manual");
const manualText = document.getElementById("manual-text");
const resetBtn = document.getElementById("reset");
const scanStepEl = document.getElementById("scan-step");

const SCAN_STEPS = [
  "Lecture du contenu de la page…",
  "Recherche de signaux suspects…",
  "Évaluation par le modèle IA…",
];

let scanStepTimer = null;

function setState(state) {
  popup.dataset.state = state;
  views.forEach((v) => {
    v.hidden = v.dataset.view !== state;
  });
  hideError();
}

function showError(message) {
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function hideError() {
  errorEl.hidden = true;
  errorEl.textContent = "";
}

function cycleScanSteps() {
  let i = 0;
  scanStepEl.textContent = SCAN_STEPS[0];
  scanStepTimer = setInterval(() => {
    i = (i + 1) % SCAN_STEPS.length;
    scanStepEl.textContent = SCAN_STEPS[i];
  }, 900);
}

function stopScanSteps() {
  clearInterval(scanStepTimer);
}

// Bascule la zone de saisie manuelle
pasteBtn.addEventListener("click", () => {
  manualText.classList.toggle("hidden");
  if (!manualText.classList.contains("hidden")) manualText.focus();
});

// Lance une analyse (page active OU texte collé)
analyzeBtn.addEventListener("click", async () => {
  const manualValue = manualText.value.trim();
  setState("scan");
  cycleScanSteps();

  try {
    const text = manualValue || (await getActivePageText());
    const result = await runAnalysis(text);
    stopScanSteps();
    renderResults(result);
    setState("results");
  } catch (err) {
    stopScanSteps();
    setState("idle");
    showError(err.message || "Une erreur est survenue pendant l'analyse.");
  }
});

resetBtn.addEventListener("click", () => {
  manualText.value = "";
  manualText.classList.add("hidden");
  setState("idle");
});

// Récupère le texte de la page active via le content script de l'extension.
// Adaptez cette fonction à votre mécanisme réel de messagerie (chrome.tabs / chrome.runtime).
async function getActivePageText() {
  if (typeof chrome === "undefined" || !chrome.tabs) {
    throw new Error("Sélectionnez une offre ou collez un texte à analyser.");
  }
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => document.body.innerText,
  });
  if (!result || !result.trim()) {
    throw new Error("Aucun contenu détecté sur cette page.");
  }
  return result;
}

// Combine les signaux de rules.js et le score du modèle ml-predict.js.
// Remplacez ces appels par votre implémentation existante si l'API diffère.
async function runAnalysis(text) {
  const rules =
    typeof RulesEngine !== "undefined" ? RulesEngine.analyze(text) : { signals: [], score: 0 };
  const ml =
    typeof MLPredict !== "undefined" ? await MLPredict.analyze(text) : { probability: 0 };

  const combined = Math.round(rules.score * 0.5 + ml.probability * 100 * 0.5);

  return {
    combinedScore: combined,
    ruleSignals: rules.signals || [],
    mlProbability: Math.round((ml.probability || 0) * 100),
    scannedText: text,
    summary: rules.summary || "",
    language: rules.language || "—",
  };
}

function riskLabel(score) {
  if (score >= 66) return "Risque élevé";
  if (score >= 33) return "Risque moyen";
  return "Risque faible";
}

function renderResults(data) {
  const dial = document.getElementById("score-dial");
  dial.style.setProperty("--score", data.combinedScore);
  document.getElementById("combined-score").textContent = data.combinedScore;
  document.getElementById("risk-title").textContent = riskLabel(data.combinedScore);

  document.getElementById("rules-score").textContent = `${data.ruleSignals.length} signaux`;
  document.getElementById("ml-score").textContent = `${data.mlProbability}%`;

  const signalsEl = document.getElementById("signals");
  signalsEl.innerHTML = "";
  data.ruleSignals.forEach((signal) => {
    const item = document.createElement("div");
    item.className = "signal-item";
    item.textContent = signal;
    signalsEl.appendChild(item);
  });

  document.getElementById("scanned-text").textContent = data.scannedText;
  document.getElementById("summary").textContent = data.summary;
  document.getElementById("language").textContent = data.language;
  document.getElementById(
    "scan-proof"
  ).textContent = `Analysé le ${new Date().toLocaleString("fr-FR")}`;
}

setState("idle");