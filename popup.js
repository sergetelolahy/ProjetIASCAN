let popup;
let views;
let errorEl;
let analyzeBtn;
let pasteBtn;
let manualText;
let resetBtn;
let scanStepEl;

const SCAN_STEPS = [
  "Lecture du contenu de la page…",
  "Recherche de signaux suspects…",
  "Évaluation par le modèle IA…",
];

let scanStepTimer = null;
const MIN_SCAN_DURATION_MS = 1400;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function setState(state) {
  if (!popup || !views) return;
  popup.dataset.state = state;
  views.forEach((v) => {
    v.hidden = v.dataset.view !== state;
  });
  hideError();
}

function showError(message) {
  if (!errorEl) return;
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function hideError() {
  if (!errorEl) return;
  errorEl.hidden = true;
  errorEl.textContent = "";
}

function cycleScanSteps() {
  if (!scanStepEl) return;
  let i = 0;
  scanStepEl.textContent = SCAN_STEPS[0];
  scanStepTimer = setInterval(() => {
    i = (i + 1) % SCAN_STEPS.length;
    scanStepEl.textContent = SCAN_STEPS[i];
  }, 900);
}

function stopScanSteps() {
  if (scanStepTimer) {
    clearInterval(scanStepTimer);
    scanStepTimer = null;
  }
}

async function getSelectedPageText() {
  if (typeof chrome === "undefined" || !chrome.tabs) {
    throw new Error("Sélectionnez le texte de l'offre ou collez-le manuellement.");
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      const active = document.activeElement;
      const canReadSelection =
        active &&
        (active.tagName === "TEXTAREA" ||
          (active.tagName === "INPUT" && /^(text|search|url|email|tel)$/i.test(active.type || "text")));

      if (
        canReadSelection &&
        typeof active.selectionStart === "number" &&
        typeof active.selectionEnd === "number" &&
        active.selectionEnd > active.selectionStart
      ) {
        return active.value.slice(active.selectionStart, active.selectionEnd);
      }

      return window.getSelection().toString();
    },
  });

  if (!result || !result.trim()) {
    throw new Error("Aucun texte sélectionné. Sélectionnez le passage de l'offre à analyser, puis relancez le scan.");
  }

  return result;
}

async function runAnalysis(text) {
  const rulesEngine = globalThis.RulesEngine || globalThis.rules;
  const mlEngine = globalThis.MLPredict || globalThis.mlPredict;
  const rules =
    rulesEngine && typeof rulesEngine.predict === "function"
      ? rulesEngine.predict(text)
      : { signals: [], score: 0 };
  const ml =
    mlEngine && typeof mlEngine.predictML === "function"
      ? await mlEngine.predictML(text)
      : { score: 0, langue: "—" };

  const mlScore = Number.isFinite(ml.score) ? ml.score : Math.round((ml.probability || 0) * 100);
  const combined = Math.round(rules.score * 0.5 + mlScore * 0.5);

  return {
    combinedScore: combined,
    ruleSignals: rules.signals || [],
    mlProbability: Math.round(mlScore),
    scannedText: text,
    summary: rules.summary || "",
    language: ml.langue || rules.language || "—",
  };
}

function riskLabel(score) {
  if (score >= 66) return "Risque élevé";
  if (score >= 33) return "Risque moyen";
  return "Risque faible";
}

function renderResults(data) {
  const dial = document.getElementById("score-dial");
  if (dial) {
    dial.style.setProperty("--score", data.combinedScore);
  }

  document.getElementById("combined-score").textContent = data.combinedScore;
  document.getElementById("risk-title").textContent = riskLabel(data.combinedScore);

  document.getElementById("rules-score").textContent = `${data.ruleSignals.length} signaux`;
  document.getElementById("ml-score").textContent = `${data.mlProbability}%`;

  const signalsEl = document.getElementById("signals");
  if (signalsEl) {
    signalsEl.innerHTML = "";
    data.ruleSignals.forEach((signal) => {
      const item = document.createElement("div");
      item.className = "signal-item";
      item.textContent = signal;
      signalsEl.appendChild(item);
    });
  }

  document.getElementById("scanned-text").textContent = data.scannedText;
  document.getElementById("summary").textContent = data.summary;
  document.getElementById("language").textContent = data.language;
  document.getElementById(
    "scan-proof"
  ).textContent = `Analysé le ${new Date().toLocaleString("fr-FR")}`;
}

function initPopup() {
  popup = document.getElementById("popup");
  views = document.querySelectorAll(".view");
  errorEl = document.getElementById("error");
  analyzeBtn = document.getElementById("analyze");
  pasteBtn = document.getElementById("paste-manual");
  manualText = document.getElementById("manual-text");
  resetBtn = document.getElementById("reset");
  scanStepEl = document.getElementById("scan-step");

  if (!popup || !views.length || !analyzeBtn || !pasteBtn || !manualText || !resetBtn || !scanStepEl || !errorEl) {
    console.error("Initialisation popup échouée", { popup, views, analyzeBtn, pasteBtn, manualText, resetBtn, scanStepEl, errorEl });
    return;
  }

  pasteBtn.addEventListener("click", () => {
    manualText.classList.toggle("hidden");
    if (!manualText.classList.contains("hidden")) manualText.focus();
  });

  analyzeBtn.addEventListener("click", async () => {
    const manualValue = manualText.value.trim();
    setState("scan");
    cycleScanSteps();
    const scanStartedAt = Date.now();

    try {
      const text = manualValue || (await getSelectedPageText());
      const result = await runAnalysis(text);
      const elapsed = Date.now() - scanStartedAt;
      if (elapsed < MIN_SCAN_DURATION_MS) {
        await wait(MIN_SCAN_DURATION_MS - elapsed);
      }
      stopScanSteps();
      renderResults(result);
      setState("results");
    } catch (err) {
      stopScanSteps();
      setState("idle");
      showError(err?.message || "Une erreur est survenue pendant l'analyse.");
    }
  });

  resetBtn.addEventListener("click", () => {
    manualText.value = "";
    manualText.classList.add("hidden");
    setState("idle");
  });

  setState("idle");
}

window.addEventListener("DOMContentLoaded", initPopup);
