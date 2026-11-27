# UniGate — Backend API

**Version documentaire :** 1.0
**Date :** 27 novembre 2026
**Projet :** Système intelligent de simulation d'une barrière automatique de contrôle d'accès à un campus universitaire.

Le backend expose une API REST sécurisée, connectée à PostgreSQL, et un canal temps réel Socket.IO. Il gère les utilisateurs, véhicules, identifiants, autorisations, visites, files prioritaires, sessions de présence, événements et statistiques. La reconnaissance de plaques par OCR est également intégrée.

> Cette documentation décrit le code source fourni pour l'audit documentaire. Les détails de champs propres à chaque opération doivent être confirmés dans les validateurs et services correspondants avant d'être utilisés comme contrat d'intégration définitif.

## Sommaire

- [Technologies](#technologies)
- [Architecture](docs/ARCHITECTURE.md)
- [Installation](#installation)
- [Configuration](#configuration)
- [Démarrage](#démarrage)
- [API](docs/API.md)
- [Base de données](docs/DATABASE.md)
- [Temps réel](docs/REALTIME.md)
- [Tests](docs/TESTS.md)
- [Sécurité et exploitation](#sécurité-et-exploitation)

## Technologies

| Composant | Technologie |
|---|---|
| Runtime | Node.js |
| Serveur HTTP | Express 5 |
| Base de données | PostgreSQL 16 |
| Accès SQL | `pg` |
| Authentification | JWT (`jsonwebtoken`) |
| Hachage de mots de passe | `bcryptjs` |
| Sécurité HTTP | Helmet, CORS |
| Temps réel | Socket.IO 4 |
| OCR | Tesseract.js 7 |
| Upload image | Multer 2 |
| Développement | Nodemon |

Les dépendances et versions déclarées sont consultables dans `package.json`.

## Architecture

Le code suit une séparation en couches :

- `routes/` : déclaration des routes HTTP et des permissions par rôle ;
- `controllers/` : réception des requêtes et construction des réponses ;
- `services/` : règles métier et orchestration ;
- `repositories/` : requêtes PostgreSQL ;
- `validators/` : validation des données entrantes ;
- `middlewares/` : authentification, autorisations, limitation et upload ;
- `sockets/` : connexion et émission des événements temps réel ;
- `simulation/` : tâches automatiques de simulation ;
- `config/` : configuration de la base de données ;
- `utils/` : fonctions partagées.

Voir [Architecture détaillée](docs/ARCHITECTURE.md).

## Installation

Prérequis :
- Node.js compatible avec le projet ;
- npm ;
- PostgreSQL 16 accessible depuis le backend ;
- Git (facultatif pour l'exécution locale).

Depuis le dossier `backend` :

```powershell
cd E:\hope\Unigate\backend
npm install
```

La base PostgreSQL doit être créée et accessible avant le démarrage. Les scripts SQL se trouvent dans `database/migrations/` et `database/seeds/`.

### Initialisation de la base

Appliquer les migrations dans l'ordre numérique, une seule fois sur une base neuve :

1. `001_initial_schema.sql`
2. `002_simulation_reliability.sql`
3. `003_visits_workflow.sql`
4. `004_overstay_scheduler.sql`
5. `005_priority_queue.sql`
6. `006_unknown_vehicle_requests.sql`

Puis appliquer le seed `database/seeds/001_initial_data.sql`.

**Base déjà utilisée :** ne pas rejouer aveuglément les migrations ou le seed. Vérifier l'état réel du schéma et des données avant toute opération. Ne jamais réinitialiser la base de production ou de démonstration.

## Configuration

Créer `backend/.env` à partir de `backend/.env.example` si ce dernier est présent dans le dépôt. Exemple de variables attendues par le code :

```dotenv
NODE_ENV=development
PORT=3000

DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=unigate_db
DB_USER=unigate_user
DB_PASSWORD=CHANGE_ME

JWT_SECRET=CHANGE_WITH_A_LONG_RANDOM_SECRET
JWT_EXPIRES_IN=8h

CREDENTIAL_PEPPER=CHANGE_WITH_A_DIFFERENT_RANDOM_SECRET
ADMIN_BOOTSTRAP_TOKEN=CHANGE_WITH_A_RANDOM_BOOTSTRAP_TOKEN

CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
OVERSTAY_CHECK_INTERVAL_MS=30000
```

Les valeurs ci-dessus sont des exemples de configuration, pas des secrets valides. Générer des secrets forts et distincts. Ne jamais publier `.env`, jetons JWT, mots de passe, clés ou valeurs de pepper dans GitHub.

En production, `CORS_ORIGINS` doit contenir au moins une origine autorisée. Le serveur refuse de démarrer en production si cette liste est vide. `OVERSTAY_CHECK_INTERVAL_MS` doit être compris entre 5 000 et 3 600 000 ms.

## Démarrage

Mode développement :

```powershell
npm run dev
```

Mode exécution :

```powershell
npm start
```

Par défaut, l'API écoute sur `http://localhost:3000`.

- Contrôle de santé : `GET http://localhost:3000/api/health`
- Racine : `GET http://localhost:3000/`
- Socket.IO : même serveur HTTP.

Réponse de santé attendue : `success: true`, API `online`, base de données `online`.

## Scripts npm

| Script | Commande | Usage |
|---|---|---|
| `dev` | `nodemon src/server.js` | Développement avec redémarrage automatique |
| `start` | `node src/server.js` | Démarrage normal |
| `test` | placeholder actuel | Le script `test` de `package.json` n'est pas configuré |

La suite de tests API PowerShell utilisée pendant la validation du projet est `test-unigate.ps1` (à conserver dans le dépôt si elle fait partie des livrables du projet).

## Sécurité et exploitation

- Toutes les routes `/api` sont protégées par JWT, à l'exception de `/api/health` et des routes d'authentification publiques.
- Les opérations sensibles appliquent des contrôles de rôle supplémentaires.
- Les réponses d'erreur internes ne renvoient pas les détails techniques au client ; les erreurs sont journalisées côté serveur.
- Helmet est activé ; CORS est limité aux origines configurées.
- Le corps JSON est limité à 100 Ko.
- L'upload OCR accepte JPG, PNG et WEBP, avec une limite de 5 Mo et vérification de signature.
- Le serveur ferme proprement le planificateur, Socket.IO, le worker OCR et le pool PostgreSQL lors de l'arrêt.
- Les identifiants de cartes/QR sont hachés avant comparaison ; conserver `CREDENTIAL_PEPPER` stable et secret.
- Prévoir sauvegardes PostgreSQL régulières, supervision des logs et rotation des secrets.

## Résultats de validation

La suite d'API exécutée le 27 novembre 2026 a terminé avec **32 PASS et 0 FAIL**, y compris l'authentification, les principaux endpoints, les rapports, puis un cycle complet d'entrée et de sortie avec confirmation de passage.

Voir [Tests](docs/TESTS.md).

## Structure du backend

```text
backend/
├── src/
│   ├── config/
│   ├── controllers/
│   ├── middlewares/
│   ├── repositories/
│   ├── routes/
│   ├── services/
│   ├── simulation/
│   ├── sockets/
│   ├── utils/
│   ├── validators/
│   └── server.js
├── package.json
└── .env                 # local uniquement, ne pas versionner
```

Les migrations et seeds sont dans le dossier `database/` à la racine du projet.
