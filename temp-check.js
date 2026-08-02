const { predict } = require('./rules');
const text = 'Nous vous demandons d’envoyer votre RIB et votre pièce d’identité avant l’entrevue. Vous pouvez gagner beaucoup d’argent rapidement.';
console.log(predict(text));