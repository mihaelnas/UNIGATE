# Architecture technique du backend

## Vue d'ensemble

```text
Client Web (React à intégrer)
        |
        | HTTP / JSON + Bearer JWT
        v
Express 5 — serveur HTTP
        |
        +-- Middlewares (Helmet, CORS, JSON, authentification, rôles)
        |
        +-- Routes
              |
              v
          Controllers
              |
              v
           Services  <----> Socket.IO / événements
              |
              v
          Repositories
              |
              v
          PostgreSQL 16
```

Le traitement OCR utilise Multer pour recevoir une image en mémoire, puis Tesseract.js pour la reconnaissance. Le résultat OCR est une proposition et la réponse indique qu'une confirmation manuelle est requise.

## Responsabilités des couches

| Couche | Responsabilité |
|---|---|
| Routes | Associe méthode HTTP, URL, contrôleur et contrôle de rôle |
| Controllers | Lit `req.params`, `req.query`, `req.body`, appelle le service et renvoie JSON/CSV |
| Services | Applique les règles métier, valide les transitions et coordonne les traitements |
| Repositories | Exécute les requêtes SQL paramétrées |
| Validators | Vérifie types, formats, valeurs autorisées et identifiants |
| Middlewares | Authentifie, autorise, limite les tentatives et traite les fichiers |
| Socket layer | Authentifie les connexions et diffuse les événements |
| Scheduler | Recherche périodiquement les dépassements de durée de présence |

## Démarrage et arrêt

`src/server.js` :
1. charge les variables d'environnement ;
2. configure Express, Helmet, CORS et le parseur JSON ;
3. initialise Socket.IO ;
4. monte les routes publiques puis protège les autres routes `/api` ;
5. vérifie la connexion PostgreSQL ;
6. démarre le planificateur de dépassement ;
7. démarre le serveur HTTP.

À la réception de `SIGINT` ou `SIGTERM`, le serveur arrête le planificateur, ferme Socket.IO, termine le worker OCR puis ferme le pool PostgreSQL.

## Transactions

Les opérations critiques de simulation utilisent des transactions PostgreSQL. Les notifications temps réel correspondantes sont émises après validation (`COMMIT`) de la transaction afin de ne pas annoncer un changement qui aurait été annulé (`ROLLBACK`).

## Sécurité transversale

- `authenticateToken` vérifie le Bearer JWT et recharge l'utilisateur courant afin de confirmer que son compte est encore actif.
- `authorizeApiAccess` interdit les écritures aux rôles en lecture seule et réserve les modifications de comptes aux administrateurs.
- `requireRoles(...)` protège les opérations nécessitant explicitement un rôle.
- Les erreurs PostgreSQL connues sont traduites en réponses HTTP adaptées.
