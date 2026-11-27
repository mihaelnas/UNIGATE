# Communication temps réel — Socket.IO

## Connexion

Socket.IO est initialisé sur le même serveur HTTP que l'API REST.

La connexion est authentifiée. Le client peut transmettre le JWT dans :

```javascript
const socket = io("http://localhost:3000", {
  auth: { token: accessToken }
});
```

Le serveur accepte aussi un en-tête `Authorization: Bearer ...`. Le compte est rechargé depuis le service d'authentification ; les connexions sans jeton valide sont refusées.

Après connexion, le serveur :
- place le socket dans `user:<user_id>` ;
- place le socket dans `role:<role>` ;
- émet `connection:ready` avec les informations de connexion ;
- émet `auth:expired` puis déconnecte le client à l'expiration du JWT.

## Événements diffusés

| Événement | Signification |
|---|---|
| `connection:ready` | Connexion authentifiée établie |
| `auth:expired` | Jeton expiré, déconnexion imminente |
| `barrier:updated` | État d'une barrière modifié |
| `access:decided` | Décision d'accès prise |
| `passage:confirmed` | Passage confirmé |
| `vehicle:entered` | Véhicule entré sur le campus |
| `vehicle:exited` | Véhicule sorti du campus |
| `obstruction:detected` | Obstruction détectée |
| `obstruction:cleared` | Obstruction levée |
| `overstay:detected` | Dépassement de durée détecté |
| `queue:updated` | File d'attente mise à jour |

Les événements de simulation incluent généralement `emitted_at`. Les mises à jour transactionnelles sont émises après le `COMMIT`.

## Surveillance des dépassements

Le planificateur `src/simulation/overstayScheduler.js` lance une vérification au démarrage, puis périodiquement. L'intervalle par défaut est de 30 secondes et peut être configuré par `OVERSTAY_CHECK_INTERVAL_MS` (minimum 5 secondes, maximum 1 heure). Les alertes détectées sont diffusées via `overstay:detected`.
