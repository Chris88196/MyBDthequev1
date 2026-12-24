# Bulleo

Application mobile personnelle de gestion de livres et de bandes dessinées : locale, sans
compte ni serveur. Android d'abord ; le code reste compatible iOS, non testé à ce jour.

| Document | Contenu |
|---|---|
| `specification.md` | Cahier des charges, référence fonctionnelle |
| `ARCHITECTURE.md` | Couches, dépendances, choix techniques |
| `DATABASE.md` | Modèle SQLite et migrations |
| `ROADMAP.md` | Phases, arbitrages, risques |
| `TEST_PLAN.md` | Tests et recette |

## Développer

Node 24 est nécessaire (`nvm use`) : les tests utilisent son SQLite intégré.

```bash
npm ci
npm run check    # types, lint et tests
```

## Produire l'APK Android

Il faut Java 17 ou plus et le SDK Android, par défaut dans `~/android-sdk` (sinon définir
`ANDROID_HOME`), avec : `platform-tools`, `platforms;android-36`, `platforms;android-37.0`,
`build-tools;36.0.0`, `build-tools;37.0.0`, `ndk;27.1.12297006`, `cmake;3.22.1`.

```bash
npm run apk      # crée dist/bulleo-<version>.apk (arm64)
```

Vérifier ensuite qu'il démarre sur l'appareil ou l'émulateur connecté :

```bash
scripts/smoke-android.sh dist/bulleo-<version>.apk
```

Cette étape est obligatoire avant toute remise : les tests Jest ne voient ni les modules natifs
manquants, ni les effets de l'optimiseur R8.

L'APK est signé avec une clé privée, gardée hors du dépôt (`BIBLIO_KEYS`). Ni cette clé ni
l'identifiant `fr.mabibliotheque.app` ne doivent changer, même si l'application s'appelle
désormais Bulleo : Android y verrait une autre application, sans les livres déjà saisis.
