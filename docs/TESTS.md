# Validation et tests du backend

## Suite exécutée

Script PowerShell : `test-unigate.ps1`
Date du dernier résultat communiqué : 27 novembre 2026.

**Résultat : 32 PASS / 0 FAIL**

La suite a validé :

- disponibilité de l'API et de PostgreSQL ;
- authentification administrateur et route `/auth/me` ;
- consultation des barrières, véhicules, utilisateurs, identifiants et autorisations ;
- files prioritaires entrée et sortie ;
- journaux d'accès, sessions et événements ;
- associations utilisateur-véhicule et visites ;
- tableau de bord statistique et quatre rapports ;
- préconditions de simulation ;
- ouverture automatique de la barrière d'entrée et confirmation du passage ;
- évaluation de la sortie, ouverture et confirmation du passage de sortie ;
- état final des barrières, journaux, sessions et files.

Le scénario de simulation a utilisé le véhicule de test configuré dans le script. Le journal de test a indiqué que les barrières étaient dans leur état final attendu et que la session avait été clôturée.

## Rejouer les tests

Depuis `backend` :

```powershell
.\test-unigate.ps1
```

Le script demande le mot de passe administrateur de façon interactive. Ne pas inscrire le mot de passe ou le JWT directement dans le fichier.

## Résultat attendu

```text
PASS : 32
FAIL : 0
```

Le script de test indique qu'il ne supprime aucune donnée existante. Il crée toutefois des événements et journaux de simulation dans la base ; prévoir des données de test dédiées si la suite est exécutée dans un environnement partagé.

## Limite actuelle du script npm

Dans `package.json`, `npm test` est encore un placeholder qui échoue volontairement avec `no test specified`. La validation 32/0 correspond au script PowerShell d'intégration et non à une suite `npm test`.
