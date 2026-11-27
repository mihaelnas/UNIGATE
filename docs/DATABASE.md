# Base de données UniGate

## SGBD et connexion

- SGBD : PostgreSQL 16
- Client Node.js : `pg` avec un pool de connexions
- Taille maximale du pool configurée : 10 connexions
- Délai de connexion : 5 secondes
- Délai d'inactivité : 30 secondes

Les paramètres sont fournis par `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` et `DB_PASSWORD`.

## Migrations livrées

| Fichier | Objet |
|---|---|
| `001_initial_schema.sql` | Schéma initial : utilisateurs, véhicules, catégories, identifiants, autorisations, barrières, sessions, journaux et événements |
| `002_simulation_reliability.sql` | Ajustements de fiabilité du schéma de simulation |
| `003_visits_workflow.sql` | Workflow et contraintes des visites |
| `004_overstay_scheduler.sql` | Index de recherche des sessions actives à contrôler |
| `005_priority_queue.sql` | File d'attente des véhicules par barrière et direction |
| `006_unknown_vehicle_requests.sql` | Demandes de traitement des véhicules inconnus |

Le seed `001_initial_data.sql` insère les catégories de véhicules et les deux barrières virtuelles si elles n'existent pas déjà.

## Entités métier principales

Les entités visibles dans les migrations et le code sont :

| Table | Rôle |
|---|---|
| `users` | Comptes et personnes (étudiant, employé, visiteur, autre) |
| `vehicle_categories` | Catégories de véhicules |
| `vehicles` | Véhicules et plaques |
| `user_vehicles` | Association entre personnes et véhicules |
| `credentials` | Identifiants de type carte ou QR |
| `access_permissions` | Autorisations d'accès permanentes ou temporaires |
| `barriers` | Barrières virtuelles d'entrée et de sortie |
| `campus_sessions` | Présence d'un véhicule sur le campus |
| `access_logs` | Décisions et tentatives d'accès |
| `simulation_events` | Historique des événements de simulation |
| `visits` | Enregistrement et suivi des visites |
| `access_queue` | File d'attente des véhicules |
| `unknown_vehicle_requests` | Demandes de traitement des véhicules inconnus |

Les clés primaires sont généralement des identifiants `BIGINT` générés par identité. Les dates métier utilisent `TIMESTAMPTZ`.

## Contraintes métier notables

- Une plaque est unique parmi les véhicules actifs, après normalisation en majuscules et suppression des espaces de bord.
- Une association utilisateur-véhicule est unique pour un couple et un type de relation.
- Un identifiant est de type `card` ou `qr` et est rattaché à un utilisateur ou à un véhicule.
- Les rôles utilisateurs acceptés sont `admin`, `operator`, `viewer`.
- Les types de personne acceptés sont `student`, `employee`, `visitor`, `other`.
- Les directions de circulation sont `entry` et `exit`.
- Les statuts de file sont `waiting`, `called`, `passed`, `cancelled`.
- Un véhicule ne peut avoir qu'une entrée active dans la file pour une direction ; une barrière ne peut avoir qu'un seul élément `called`.
- Les demandes de véhicules inconnus ont les statuts `pending`, `accepted`, `rejected`, avec unicité d'une plaque en attente.

## Règles d'exploitation des migrations

1. Conserver les migrations versionnées dans `database/migrations/`.
2. Exécuter les migrations dans l'ordre sur une base neuve.
3. Sauvegarder la base avant toute évolution de schéma.
4. Ne pas supprimer les tables ni réinitialiser les données pour appliquer une correction.
5. Vérifier les contraintes et index présents sur une base existante avant de rejouer un script.

Le projet ne déclare pas dans les éléments fournis de mécanisme automatisé de suivi des migrations. L'état réellement appliqué doit donc être vérifié dans PostgreSQL.
