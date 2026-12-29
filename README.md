# LinkedIn Fake Recruiting Detector

Cette extension Chrome analyse localement des contenus de recrutement pour détecter des signaux de risque liés à des pratiques suspectes.

## Fonctionnement

- Un moteur de règles heuristiques évalue des signaux comme les frais de dossier, les demandes de documents sensibles, les redirections vers WhatsApp/Telegram ou les promesses de gains rapides.
- Un modèle de machine learning local (TF-IDF + régression logistique) est chargé en JavaScript depuis les fichiers JSON fournis dans le dossier models.
- L’extension ne fait aucun appel réseau : tout se passe dans le navigateur.

## Limites du modèle français

Le modèle français est une version volontairement limitée, entraînée sur un corpus réduit et assez hétérogène. Il peut encore être influencé par le registre de rédaction (plus formel ou plus familier) ainsi que par le vocabulaire présent dans les exemples d’entraînement, plutôt que seulement par la présence de signaux de fraude. Cette limitation est connue et doit être traitée comme un signal de risque indicatif, pas comme une vérité absolue.

## Vérification Python/JavaScript

Un script de vérification est disponible dans [verify-models.js](verify-models.js). Il charge les modèles JSON et calcule les probabilités via la réimplémentation JavaScript pour les comparer à une référence Python si vous la fournissez.

## Tests

Exécutez les tests avec :

```bash
node --test tests/*.test.js
```

## Architecture backend et déploiement

L'extension Chrome garde son fonctionnement local et ses modèles JSON. Le backend FastAPI est un service complémentaire : il entraîne un modèle à partir de `dataset_complet.csv`, expose une API de prédiction, puis s'exécute dans Docker. L'extension n'appelle pas automatiquement cette API.

### Lancer l'API localement

Depuis la racine du dépôt, avec Python 3.11+ et Docker installés :

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt
python backend/app/train.py --data dataset_complet.csv --output backend/artifacts/model.joblib
uvicorn app.main:app --app-dir backend --reload
```

L'API est disponible sur `http://127.0.0.1:8000`. La documentation interactive est sur `/docs`, l'état sur `/health`, les prédictions sur `POST /predict` avec `{"text":"..."}`, et les compteurs Prometheus sur `/metrics`.

### Entraînement et suivi

Le script d'entraînement journalise les paramètres, métriques et modèle dans MLflow (`mlruns/`). Pour générer un rapport Evidently de dérive, fournir un CSV récent avec une colonne `texte` :

```powershell
python backend/app/monitor_drift.py --current chemin\vers\offres_recentes.csv
```

Le rapport HTML est créé dans `backend/artifacts/data-drift.html`. L'API expose aussi des compteurs de requêtes Prometheus; elle ne conserve pas les textes envoyés.

### Docker et Render

`Dockerfile` entraîne le modèle lors de la construction de l'image puis démarre FastAPI sur le port 10000. Pour tester localement :

```powershell
docker build -t scan-eo-api .
docker run --rm -p 10000:10000 scan-eo-api
```

Le fichier `render.yaml` configure un service Render avec contrôle de santé `/health` et déploiement après réussite des contrôles CI. Dans Render, créez un **Blueprint** depuis le dépôt GitHub contenant ce fichier et confirmez le plan proposé. Après le premier déploiement, l'URL publique `/docs` permet de vérifier l'API. GitHub Actions exécute les tests existants, vérifie le code Python et construit l'image Docker avant le déploiement Render.
