# Référence des routes API

Base URL locale : `http://localhost:3000/api`

Toutes les routes sont sous `/api`. À l'exception de `/health` et des routes publiques `/auth/bootstrap` et `/auth/login`, l'API exige un en-tête :

```http
Authorization: Bearer <JWT>
```

Les routes sont définies dans `src/routes/` et montées par `src/server.js`.

## Authentification et santé

| Méthode | Route | Accès |
|---|---|---|
| GET | `/health` | Public |
| POST | `/auth/bootstrap` | Public, limité |
| POST | `/auth/login` | Public, limité |
| GET | `/auth/me` | JWT |
| POST | `/auth/users/:id/password` | Admin |

Le login reçoit `login_name` et `password`. La réponse de connexion contient les informations utilisateur et le jeton d'accès. `/auth/me` retourne l'utilisateur associé au jeton.

Limitation implémentée : connexion 10 tentatives par fenêtre de 15 minutes ; bootstrap 3 tentatives par heure (limiteur en mémoire par adresse IP).

## Barrières

| Méthode | Route | Accès |
|---|---|---|
| GET | `/barriers` | JWT |
| PATCH | `/barriers/:barrierId/status` | Admin |

La modification reçoit le nouvel état d'activation `is_enabled`.

## Gestion des données

| Ressource | Méthode | Route | Accès |
|---|---|---|---|
| Véhicules | GET | `/vehicles` | JWT |
| | GET | `/vehicles/:id` | JWT |
| | POST | `/vehicles` | Admin / operator pour écriture |
| | PATCH | `/vehicles/:id` | Admin / operator pour écriture |
| | DELETE | `/vehicles/:id` | Admin / operator pour écriture |
| Utilisateurs | GET | `/users` | JWT |
| | GET | `/users/:id` | JWT |
| | POST | `/users` | Admin |
| | PATCH | `/users/:id` | Admin |
| | DELETE | `/users/:id` | Admin |
| Véhicules associés | GET | `/user-vehicles` | JWT |
| | GET | `/user-vehicles/:id` | JWT |
| | POST | `/user-vehicles` | Admin / operator pour écriture |
| | PATCH | `/user-vehicles/:id` | Admin / operator pour écriture |
| Identifiants | GET | `/credentials` | JWT |
| | GET | `/credentials/:id` | JWT |
| | POST | `/credentials` | Admin / operator |
| | PATCH | `/credentials/:id` | Admin / operator |
| Autorisations | GET | `/permissions` | JWT |
| | GET | `/permissions/:id` | JWT |
| | POST | `/permissions` | Admin / operator |
| | PATCH | `/permissions/:id` | Admin / operator |
| Visites | GET | `/visits` | JWT |
| | GET | `/visits/:id` | JWT |
| | POST | `/visits` | Admin / operator |
| | POST | `/visits/:id/approve` | Admin / operator |
| | POST | `/visits/:id/reject` | Admin / operator |
| | POST | `/visits/:id/check-in` | Admin / operator |
| | POST | `/visits/:id/check-out` | Admin / operator |
| | POST | `/visits/:id/cancel` | Admin / operator |

Les opérations de suppression de véhicules et d'utilisateurs sont des désactivations logiques selon les contrôleurs/services du projet ; elles ne doivent pas être interprétées comme une suppression physique garantie.

## Simulation et files prioritaires

| Méthode | Route | Accès |
|---|---|---|
| POST | `/simulation/identify` | Admin / operator |
| POST | `/simulation/evaluate` | Admin / operator |
| POST | `/simulation/open-barrier` | Admin / operator |
| POST | `/simulation/confirm-passage` | Admin / operator |
| POST | `/simulation/manual-open` | Admin / operator |
| POST | `/simulation/manual-close` | Admin / operator |
| POST | `/simulation/clear-obstruction` | Admin / operator |
| GET | `/priority-queue` | Admin / operator |
| POST | `/priority-queue` | Admin / operator |
| POST | `/priority-queue/next` | Admin / operator |
| DELETE | `/priority-queue/:queueId` | Admin / operator |

Identification : `method` accepte `plate`, `card` ou `qr`. Pour `plate`, fournir `plate_number`. Pour `card` ou `qr`, fournir `credential_value`.

Évaluation : `direction` accepte `entry` ou `exit`, avec `vehicle_id`. Pour un taxi à l'entrée, le type d'utilisation peut être requis par les règles métier.

Confirmation de passage : le service vérifie les données de passage et les états de la barrière/session. Les tests d'intégration utilisent `direction`, `vehicle_id`, `access_log_id`, `sensor_confirmed` et `obstacle_present`.

La file utilise les directions `entry` et `exit`, les états `waiting`, `called`, `passed`, `cancelled` et les usages `dropoff`, `parking`, `both`. Les véhicules d'urgence sont marqués prioritaires par la logique métier.

## OCR

| Méthode | Route | Accès |
|---|---|---|
| POST | `/ocr/recognize` | Admin / operator |

Envoyer une requête `multipart/form-data` avec le champ fichier `image`. Formats autorisés : JPEG, PNG, WEBP. Taille maximale : 5 Mo. Le résultat doit être considéré comme une lecture candidate, à confirmer par un opérateur.

## Journaux, sessions et événements

| Méthode | Route | Accès |
|---|---|---|
| GET | `/access-logs` | JWT |
| GET | `/access-logs/:id` | JWT |
| GET | `/access-logs/export/csv` | JWT |
| GET | `/campus-sessions` | JWT |
| GET | `/campus-sessions/:id` | JWT |
| GET | `/campus-sessions/export/csv` | JWT |
| GET | `/simulation-events` | JWT |
| GET | `/simulation-events/:id` | JWT |
| GET | `/simulation-events/export/csv` | JWT |

Les listes prennent en charge la pagination selon les validateurs/services correspondants. Les filtres disponibles varient selon la ressource ; consulter les validateurs et services associés avant d'intégrer des filtres supplémentaires.

## Véhicules inconnus

| Méthode | Route | Accès |
|---|---|---|
| GET | `/unknown-vehicles` | Admin / operator |
| GET | `/unknown-vehicles/:id` | Admin / operator |
| POST | `/unknown-vehicles` | Admin / operator |
| PATCH | `/unknown-vehicles/:id/decision` | Admin / operator |

Création : plaque et catégorie sont obligatoires. Les informations de marque, modèle, couleur, visiteur, contact et motif sont facultatives.

Décision : `status` vaut `accepted` ou `rejected`. Une acceptation exige une date `valid_until` future au format ISO 8601 avec fuseau horaire, ainsi qu'une durée positive `max_presence_minutes`. `usage_type` accepte `dropoff`, `parking` ou `both`.

## Statistiques et rapports

| Méthode | Route | Accès |
|---|---|---|
| GET | `/statistics/dashboard` | JWT |
| GET | `/statistics/reports/daily` | JWT |
| GET | `/statistics/reports/decisions` | JWT |
| GET | `/statistics/reports/peak-hours` | JWT |
| GET | `/statistics/reports/denial-reasons` | JWT |

Les quatre rapports acceptent `date_from` et `date_to` au format `YYYY-MM-DD`. Par défaut, la période couvre les 30 derniers jours. La période maximale acceptée est de 366 jours.

## Format général des réponses

Les contrôleurs renvoient généralement un objet JSON contenant `success` et `data`, parfois `count` et `message`. Les routes d'export renvoient du CSV avec `Content-Type: text/csv; charset=utf-8`.

Exemple indicatif de réponse de succès :

```json
{
  "success": true,
  "data": {}
}
```

Exemple indicatif d'erreur :

```json
{
  "success": false,
  "message": "Message d'erreur"
}
```

## Codes HTTP courants

| Code | Signification |
|---|---|
| 200 | Requête exécutée |
| 201 | Ressource créée |
| 400 | Données ou paramètres invalides |
| 401 | Authentification absente ou invalide |
| 403 | Rôle insuffisant ou origine refusée |
| 404 | Route ou ressource introuvable |
| 409 | Conflit d'unicité |
| 413 | Corps ou fichier trop volumineux |
| 429 | Trop de tentatives |
| 500 | Erreur interne |
| 503 | Base de données indisponible (health check) |
