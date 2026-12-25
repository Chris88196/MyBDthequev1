# ROADMAP.md — Plan de réalisation

Phase 0 validée le 22 décembre 2026. Chaque phase se termine par une présentation des
résultats et votre accord avant la suivante.

## 1. Phases

| Phase | Contenu | Terminée quand |
|---|---|---|
| **0. Conception** | Ces quatre documents | Arbitrages A1 à A8 tranchés |
| **1. Socle** | Projet Expo SDK 58, navigation, thème clair/sombre, base et migrations, stockage des images, tests, intégration continue. **Prototypes jetables** : OCR et ZIP de 1 Go | L'application s'installe sur un vrai téléphone, garde ses données après redémarrage ; les deux prototypes sont mesurés |
| **2. Catalogue** | Œuvres, éditions, exemplaires, auteurs, éditeurs, séries, tomes manquants, recherche, lecture de l'ISBN sur photo | Recherche fluide sur 10 000 éditions, sur appareil |
| **3. Gestion personnelle** | Lectures, notes, prêts, emprunteurs, tableau de bord | Scénarios Lectures et Prêts validés |
| **3 bis. Sauvegarde complète** | Export complet et restauration | Restauration sur appareil vierge sans perte |
| **4. Suivi des séries** | Connecteurs BnF, Wikidata, Open Library ; actualisation, validation des doutes, notifications | Nouveau tome détecté sans doublon |
| **5. Photographie** | Recadrage, lecture du titre sur la couverture (la lecture de l'ISBN est faite en phase 2, A14) | Ajout possible même sans aucune reconnaissance |
| **6. Sauvegarde, suite** | Exports partiels, fusion | Fusion de deux sauvegardes sans doublon ; Android vers iOS dès qu'un iPhone est disponible |
| **7. Finalisation** | Performances, accessibilité, documentation, installation | Recette complète sur les deux plateformes |

**Ordre retenu (A7)** : l'export complet et la restauration forment une phase 3 bis, avant le
suivi des séries. La phase 6 garde les exports partiels et la fusion. La vraie collection peut
ainsi être saisie plus tôt sans risque.

## 2. Arbitrages

Tous validés. Contexte de A1 : téléphone Android Oppo Reno disponible, pas de Mac.

| N° | Question | Décision |
|---|---|---|
| **A1** | Comment installer sur iPhone ? | Reporter iOS : code gardé compatible, mais non testé ; Android d'abord (§3) |
| **A2** | Rattacher les tomes aux œuvres plutôt qu'à une édition unique ? | Oui, avec table de couverture des intégrales |
| **A3** | Accepter un suivi des nouveautés limité par les sources gratuites ? | Oui : BnF + Wikidata + saisie manuelle, sans scraping |
| **A4** | Accepter ML Kit sur Android malgré ses métriques envoyées à Google ? | Oui, avec information dans l'application. Sinon : pas d'OCR sur Android, scan ISBN conservé |
| **A5** | Où placer l'écran d'accueil ? | En tête de l'onglet Collection |
| **A6** | Valider les dépendances ajoutées ? | Oui, liste dans `ARCHITECTURE.md` §2 |
| **A7** | Avancer la sauvegarde complète après la phase 3 ? | Oui |
| **A8** | Compter les hors-séries dans les manquants ? | Non, compteur séparé |
| **A9** | Quelles informations saisir pour un livre ? (23 décembre 2026, après essai de la 0.2.0) | Titre, auteur, éditeur, année, ISBN, résumé, et une photo de couverture facultative. Rien d'autre |
| **A10** | Quelles informations pour une série ? (23 décembre 2026) | Son nom et le numéro de tome, saisis dans la fiche du livre. Les tomes manquants sont déduits des numéros possédés |
| **A11** | Avancer la recherche en ligne par ISBN ? (23 décembre 2026) | Oui, dès la phase 2 : BnF puis Open Library, couverture comprise |
| **A12** | Nom de l'application (23 décembre 2026) | Bulleo. L'identifiant Android ne change pas, pour garder les données |
| **A13** | Ajouter des filtres à la collection ? (23 décembre 2026) | Non en phase 2 : la recherche et les tris suffisent. À revoir avec les prêts et les lectures |
| **A14** | Lire l'ISBN sur une photo dès la phase 2 ? (23 décembre 2026) | Oui, par reconnaissance de texte sur le téléphone. La photo est effacée après la lecture |
| **A15** | Chercher ailleurs quand la BnF et Open Library ne suffisent pas ? (23 décembre 2026) | Oui : Google Livres pour les fiches, adresse d'image d'Amazon en dernier recours pour les couvertures. Seul l'ISBN est envoyé |
| **A16** | Compléter les couvertures en une fois ? (23 décembre 2026) | Oui : bouton dans les Paramètres, compte rendu livre par livre. Les livres sans ISBN sont signalés, pas cherchés |
| **A17** | Illustrer les séries et montrer la part possédée ? (23 décembre 2026) | Oui : bouton « Mettre à jour les séries » dans les Paramètres. Vignette modifiable à la main, nombre d'albums trouvé en ligne, barre de progression dans la liste |
| **A18** | Noter les livres dès la phase 2 ? (23 décembre 2026) | Oui : 0 à 5 étoiles entières sur la fiche, indépendantes des lectures. Remplace les demi-étoiles du cahier des charges et la note par lecture |
| **A19** | Réglages de la collection et des séries (23 décembre 2026) | Grille de 2 à 5 colonnes, tri par série avec les livres sans série à la fin, nombre d'albums corrigeable, lien vers Wikipédia |
| **A20** | Refonte graphique aux couleurs du logo (issue nº 2, 23 décembre 2026) | Validée et intégrée à `main` le 24 décembre 2026 (0.10.0). Aucun changement des données ni des fonctions |
| **A21** | Plusieurs collections ? (24 décembre 2026) | Oui, en 0.11.0. Une œuvre appartient à une collection et une seule ; dans deux collections, elle a deux enregistrements. Accueil à chaque lancement avec le logo et la liste des collections. Seule une collection vide se supprime, et il en reste toujours une. Vignette, nombre d'albums et article d'une série sont communs ; tomes possédés et manquants sont propres à chaque collection. Souhaits et Paramètres communs |
| **A22** | Vocabulaire (24 décembre 2026) | « Œuvre » partout à l'écran ; « livre » ne désigne plus que l'objet en papier (dos du livre) |
| **A23** | Chercher par titre ou auteur dès maintenant ? (24 décembre 2026) | Oui, en 0.12.0, dans l'onglet Ajouter. BnF et Open Library ensemble, Google Livres si rien n'est trouvé. Seules les œuvres ayant un ISBN sont proposées ; choisir en charge la fiche par ISBN. Réglages : 5, 10, 20 ou 30 résultats (10), toutes les éditions ou la plus récente (toutes), français ou toutes les langues (français). Seuls les mots saisis et la langue sont envoyés |
| **A24** | Ajustements d'écran (24 décembre 2026) | En 0.13.0. Onglets : Accueil, Œuvres, Séries, Ajouter, Souhaits ; Paramètres par la roue de l'accueil. « Changer » ouvre un menu, la dernière collection utilisée est rouverte. Ordre des collections choisi à la main (migration 0008). Tri par menu, ordre inversé, séries réunies en une vignette (désactivé au départ, sans effet pendant une recherche). Résumé coupé à 10 lignes, réglable |
| **A25** | Trouver une œuvre par la photo de sa couverture (24 décembre 2026) | Oui, par lecture du texte sur le téléphone : la photo n'est ni envoyée ni gardée. Les mots lus remplissent la recherche par titre et se corrigent. Pas de service de reconnaissance d'images en ligne |
| **A26** | Des conseils de lecture par IA ? (24 décembre 2026) | Oui, en 0.14.0, dans l'onglet Reco. Par partage vers l'application Claude et copier-coller de sa réponse : sans clé, sans serveur, sans coût en plus de l'abonnement. Sont envoyés, par l'utilisateur lui-même : sa demande, et les titres, séries, auteurs et notes de la collection ouverte. Une clé API reste possible plus tard. Mistral écarté : son API n'est plus gratuite |
| **A27** | Garder la liste de souhaits ? (24 décembre 2026) | Non, abandonnée ; l'onglet Reco prend sa place. La table `wishlist` reste vide en base, sans migration |
| **A28** | Importer et exporter une collection ? (25 décembre 2026) | Oui, en 0.15.0, avant la sauvegarde complète (3 bis). CSV, fichier plat ou JSON, par le menu de partage ; notes comprises, couvertures exclues. À l'import, seuls les fichiers de Bulleo sont lus ; les doublons sont ignorés et rien n'est écrit avant l'accord de l'utilisateur |
| **A29** | Lier l'onglet Reco à une seule IA ? (25 décembre 2026) | Non : les textes ne nomment plus Claude. La demande vise des œuvres similaires à la collection et ayant eu du succès |
| **A30** | Mises à jour depuis internet (issues nº 3, 5, 6 et 8, 25 décembre 2026) | En 0.16.0. Les œuvres sont complétées d'après leur ISBN : champs vides et couverture, sans rien remplacer ; les collections sont demandées avant. Après un import, œuvres puis séries sont mises à jour toutes seules, avec un réglage pour chacune. Cela continue quand on change d'écran, se met en pause hors de Bulleo et reprend au retour. Pas de service Android permanent. Ce qui n'est pas trouvé est cherché de nouveau à chaque fois |
| **A31** | Donner un contact aux sources ? (25 décembre 2026) | Oui, si l'utilisateur saisit une adresse dans les Paramètres. Envoyée à Wikipédia et à Open Library seulement, jamais écrite dans le code ni dans l'APK |
| **A32** | Accès rapide dans les longues listes (issue nº 7, 25 décembre 2026) | Barre « # A … Z » dans Œuvres et Séries, avec un titre par section. Années, ou décennies au-delà de 18 années, pour le tri par année ; pas de barre pour « Ajout récent » ni pendant une recherche. Auteurs classés au nom de famille du premier : « Van Hamme » à V, « de Crécy » à C. « Les Tuniques Bleues » reste à L |
| **A33** | Ordre des collections (issue nº 9, 25 décembre 2026) | Appui long puis glissement sur l'accueil ; un crayon à droite ouvre la modification |
| **A34** | Animation à l'ouverture (issue nº 11, 25 décembre 2026) | Le logo s'assemble en huit morceaux, 2,6 s, une fois par démarrage. Un appui la passe ; absente si le téléphone réduit les animations. L'écran de démarrage d'Android n'affiche plus de logo |
| **A35** | Synchronisations trop longues (issue nº 12, 25 décembre 2026) | En 0.17.0. La BnF met 2 à 4 s à répondre : plusieurs œuvres sont traitées à la fois. Rythme au choix, Prudent (une), Normal (deux) ou Rapide (trois), sans jamais dépasser les limites connues de Wikipédia et des couvertures d'Open Library. Chaque fiche porte la date de sa dernière synchronisation réussie, ou « KO ». Une œuvre ou une série synchronisée depuis moins de 30 jours (réglable, 0 : tout refaire) est laissée de côté ; une œuvre KO est toujours refaite. Remplace la dernière phrase de A30 |
| **A36** | Page des œuvres (issue nº 14, 25 décembre 2026) | Barres « Recherche » et « Tri » fixes et moins hautes. Tri par note : meilleures d'abord, sans note à la fin ; une série réunie prend sa meilleure note. Le tri par série réunit les séries, sans changer le choix habituel. Auteur entre parenthèses sous le titre pour le tri par auteur, en grille |
| **A37** | Page Ajouter (issue nº 17, 25 décembre 2026) | Bandeau de collection, un seul bloc de recherche, puis la fiche à remplir librement ou par la recherche. La page « Nouvelle œuvre » disparaît. Une nouvelle recherche efface ce que la précédente avait rempli, jamais la saisie à la main |
| **A38** | Onglets, bandeau et animation (issues nº 13, 15 et 16, 25 décembre 2026) | Ajouter passe en dernier, après Reco. Bandeau : ▾ à côté du nom, nombre d'œuvres à droite. L'animation reste une seconde de plus, 3,3 s en tout |
| **A39** | Retours sur la 0.17.0 (issues nº 18 à 24, 25 décembre 2026) | En 0.18.0. Mise à jour des œuvres : aucune collection choisie au départ, sauf s'il n'y en a qu'une. Logo animé pendant la recherche d'une fiche. Accueil : logo à 30 % de la hauteur, espace de 10 %. Consultation : poubelle à droite de « Modifier ». Couverture centrée, icônes sans texte à droite, dans Modifier et dans Ajouter. Barres de l'onglet Œuvres : Étroit (au départ) ou Large (+30 %) |

Choix faits sans attendre, à contester si besoin : une intégrale est une œuvre à part entière ; une date dépassée ne rend pas un
tome « publié » ; « abandonné » signifie que la publication est arrêtée.

**Portée de A9.** Cette décision remplace les champs détaillés de `specification.md` (type, genre,
rôles des auteurs, éditions multiples, format, prix, état, emplacement…). La base garde sa structure :
un livre y est une édition, son œuvre et un exemplaire, car les prêts et les séries s'y rattachent.
Les colonnes devenues inutiles restent vides ; aucune migration n'est nécessaire.

## 3. Installation et coûts

**iOS.** Le livrable 3 (application installable) et le principe 8 (aucun abonnement)
s'opposent sur la distribution, pas sur le fonctionnement :

| Voie | Coût | Contrainte |
|---|---|---|
| Programme développeur Apple | 99 $/an | Installation durable, sans Mac grâce à EAS Build |
| Compte Apple gratuit | 0 | Mac avec Xcode obligatoire, réinstallation tous les 7 jours |
| Reporter iOS | 0 | Code compatible, mais **non testé** sur iPhone |

**Android.** Un APK s'installe directement. Google étend en 2027 la vérification des
développeurs aux applications hors Play Store ; l'installation par ADB et un parcours avancé
restent annoncés. À revérifier en phase 7.

**Environnement.** Le Codespace permet d'écrire le code et de lancer les tests automatisés,
pas d'exécuter un simulateur iOS. Les essais se font sur vos téléphones.

## 4. Risques

| Risque | Niveau | Réponse |
|---|---|---|
| Nouveautés BD mal couvertes | Élevé | Connecteurs remplaçables, saisie manuelle de premier rang |
| iOS jamais testé tant qu'il est reporté | Élevé | Aucune dépendance propre à Android ; la recette iOS reste ouverte et signalée |
| ColorOS (Oppo) limite les tâches de fond | Moyen | Vérification à l'ouverture comme mécanisme principal |
| ZIP trop lent ou trop gourmand | Moyen | Prototype en phase 1 ; repli : module ZIP natif |
| OCR peu fiable sur titres stylisés | Moyen | Scan ISBN mis en avant, correction manuelle |
| Évolution du catalogue BnF | Moyen | Réponses réelles enregistrées comme jeux de test |
| Faux manquants ou doublons | Moyen | Validation humaine, contraintes d'unicité |
| Perte de données lors d'une migration | Faible, grave | Copie préalable, transaction, tests depuis chaque version |
| Montée de version d'Expo | Faible | SDK figé pendant le projet, mise à jour en phase dédiée |
