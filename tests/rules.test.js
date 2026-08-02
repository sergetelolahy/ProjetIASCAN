const test = require('node:test');
const assert = require('node:assert/strict');
const { predict } = require('../rules');

test('détecte une arnaque évidente', () => {
  const result = predict('Nous vous demandons d’envoyer votre RIB et votre pièce d’identité avant l’entrevue. Vous pouvez gagner beaucoup d’argent rapidement.');
  assert.ok(result.score >= 70);
  assert.ok(result.signals.length >= 2);
});

test('ne remonte pas de signal sur un texte de poste classique', () => {
  const result = predict('Nous recherchons un développeur expérimenté pour rejoindre une équipe en CDI avec entretien et description claire des missions.');
  assert.ok(result.score < 40);
});

test('gère un texte vide proprement', () => {
  const result = predict('   ');
  assert.strictEqual(result.score, 0);
  assert.deepStrictEqual(result.signals, []);
});
