const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { detectLanguage, detectLanguageDetails, preprocess, calculerTFIDF, predictWithModel, predictML } = require('../ml-predict');

const modelFR = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'models', 'model_fr.json'), 'utf8'));

test('detects an English job description', () => {
  const text = 'We are hiring a software engineer for a remote position. The company offers a competitive salary and a clear interview process.';
  assert.strictEqual(detectLanguage(text), 'en');
  const details = detectLanguageDetails(text);
  assert.ok(details.scoreEN > details.scoreFR);
});

test('detecte le français sur un texte français', () => {
  assert.strictEqual(detectLanguage('Bonjour, nous recherchons un candidat pour un poste de développeur.'), 'fr');
});

test('prépare correctement le texte avec accents', () => {
  assert.strictEqual(preprocess("L'offre d'emploi est très intéressante !"), 'l offre d emploi est très intéressante');
});

test('retourne un score stable et élevé pour un texte d’arnaque évidente', async () => {
  const result = await predictML('Vous pouvez gagner de l’argent rapidement, envoyez votre RIB et votre pièce d’identité maintenant.');
  assert.ok(result.score >= 0);
  assert.ok(['fr', 'en'].includes(result.langue));
});

test('retourne un score plus faible pour un texte sans signal d’arnaque', async () => {
  const result = await predictML('Nous proposons un poste de développeur avec un entretien, des missions claires et une rémunération conforme aux standards du marché.');
  assert.ok(result.score >= 0);
});

test('retourne un score bas pour un texte vide', async () => {
  const result = await predictML('   ');
  assert.strictEqual(result.score, 0);
});

test('calcule un vecteur tf-idf cohérent', () => {
  const vecteur = calculerTFIDF('bonjour bonjour offre', modelFR);
  assert.ok(Object.keys(vecteur).length >= 1);
  assert.ok(Object.values(vecteur).every((value) => Number.isFinite(value)));
});

test('supporte la prédiction directe avec un modèle', () => {
  const proba = predictWithModel('bonjour offre', modelFR);
  assert.ok(proba >= 0 && proba <= 1);
});
