# TEST_PLAN.md — Plan de tests

Appareil de référence : Oppo Reno, Android 13 (modèle exact à préciser). Les lignes iOS restent
ouvertes tant qu'A1 reporte iOS.

## 1. Niveaux

| Niveau | Outil | Portée |
|---|---|---|
| Unitaire | Jest | ISBN, normalisation, numéros de tomes, rapprochement, extraction OCR |
| Base de données | Jest + `node:sqlite` (Node 24) | Vraies migrations, repositories, contraintes, recherche |
| Composants | React Native Testing Library | Formulaires, états vides, erreurs, confirmations |
| Connecteurs | Jest + réponses enregistrées | Aucun appel réseau en intégration continue |
| Sur appareil | Manuel, liste signée par phase | Caméra, OCR, fichiers, tâche de fond, performances |

Les tests de base passent par la même interface que l'application, mais avec un autre pilote
que celui d'expo-sqlite (3.53.3) : l'écran Paramètres → Diagnostic
affiche la version du schéma et le résultat des contrôles d'intégrité sur l'appareil.

Règles : une fonctionnalité sans test n'est pas terminée ; tout bug corrigé reçoit un test ;
une étape non testée est déclarée comme telle.

## 2. Recette (§14)

| Id | Scénario | Résultat attendu | Niveau |
|---|---|---|---|
| CAT-1 | Œuvre avec 2 éditions et 3 exemplaires | Comptes exacts | Base |
| CAT-2 | Modifier puis relire une fiche | Valeurs et index de recherche à jour | Base, composants |
| CAT-3 | Supprimer une fiche avec exemplaires | Refus, impact affiché, puis suppression confirmée | Base, composants |
| CAT-4 | Chercher « asterix », « coeur », « cœur » | Trouve « Astérix » et « Cœur » | Base |
| CAT-5 | Chercher par ISBN-10, ISBN-13, avec tirets | Même édition | Unitaire, base |
| CAT-6 | Renommer un auteur puis le chercher | Nouveau nom trouvé, ancien absent | Base |
| SER-1 | Tomes 1 à 4 publiés, 1 possédé, 5 annoncé | 3 manquants, 1 à venir | Base |
| SER-2 | Ajouter une intégrale couvrant 2 et 3 | 1 manquant | Base |
| SER-3 | Posséder une réédition du tome 1 | Tome 1 possédé | Base |
| SER-4 | Ajouter un hors-série, un tome double, réordonner | Ordre respecté, compteur séparé | Base |
| SER-5 | Actualiser deux fois avec la même réponse | Aucun doublon | Connecteurs |
| SER-6 | Correspondance incertaine | Mise en attente, rien d'ajouté | Connecteurs |
| SER-7 | Date de sortie modifiée | Ancienne valeur dans l'historique | Base |
| SER-8 | Hors ligne, délai dépassé, quota, réponse invalide | Message clair, base intacte | Connecteurs |
| LEC-1 | À lire, Lu, note 4,5, commentaire | Enregistrés | Base, composants |
| LEC-2 | Notes 4,3 et 5,5 | Refusées | Base |
| LEC-3 | Plusieurs lectures, puis remise en « À lire » | Historique conservé | Base |
| PRE-1 | Prêter puis rendre | LOANED puis AVAILABLE, historique conservé | Base |
| PRE-2 | Prêter deux fois le même exemplaire | Refus | Base |
| PRE-3 | Désactiver un emprunteur ayant un prêt actif | Refus | Base |
| SOU-1 | Acquérir une édition souhaitée | Exemplaire créé, souhait historisé | Base |
| PHO-1 | Photographier, recadrer | Image droite, cadrage respecté | Appareil |
| PHO-2 | OCR en mode avion, dès l'installation | Texte obtenu | Appareil |
| PHO-3 | Scanner un ISBN, puis un code non-livre | Reconnu, puis ignoré | Unitaire, appareil |
| PHO-4 | Plusieurs correspondances, puis aucune | Choix proposé, puis saisie manuelle, photo conservée | Composants |
| SAU-1 | Exporter puis restaurer sur appareil vierge | Contenu et images identiques (SHA-256) | Base, appareil |
| SAU-2 | Android vers iOS, puis retour | Aucune perte | Appareil |
| SAU-3 | ZIP tronqué, JSON invalide, relation cassée, `../`, taille mensongère | Refus, bibliothèque intacte | Unitaire, base |
| SAU-4 | Arrêt forcé pendant une restauration | Ancienne bibliothèque intacte au redémarrage | Appareil |
| SAU-5 | Fusionner deux fois la même sauvegarde | Second passage sans effet | Base |
| SAU-6 | Même ISBN, UUID différents | Signalé, jamais fusionné seul | Base |
| SAU-7 | Export avec clé API configurée | Clé absente de l'archive | Base |
| CMP-1 | Toutes les fonctions du §13.1 en mode avion | Utilisables | Appareil |
| CMP-2 | Fermer et redémarrer | Données intactes | Appareil |
| CMP-3 | Migrer depuis chaque version publiée | Données conservées, contrôles réussis | Base |
| CMP-4 | Migration qui échoue | Retour à la version précédente | Base |

## 3. Performances, sur appareil

Jeu généré de 10 000 éditions et 2 000 images. Seuils proposés, à confirmer sur votre
téléphone le plus ancien :

| Mesure | Seuil |
|---|---|
| Recherche, de la frappe au résultat | 200 ms |
| Ouverture à froid jusqu'à la collection | 3 s |
| Défilement de la grille | Sans saccade visible |
| Export complet | Interface utilisable, mémoire stable |

## 4. Accessibilité

Libellés pour lecteur d'écran, zones tactiles d'au moins 44 pt, texte agrandi à 200 %,
contraste AA dans les deux thèmes, statuts jamais signalés par la seule couleur.

## 5. Intégration continue

Vérification des types, ESLint et Jest à chaque push. Avant chaque fin de phase : build
installable et liste de contrôle sur appareil.

## 6. Liste de contrôle sur appareil, phase 1

| Id | Action | Attendu |
|---|---|---|
| P1-1 | Installer l'APK et l'ouvrir | Cinq onglets, textes accentués corrects |
| P1-2 | Paramètres → Sombre, fermer complètement, rouvrir | Thème sombre conservé |
| P1-3 | Diagnostic → Base de données | Schéma 4, relations actives, intégrité correcte |
| P1-4 | **En mode avion**, photographier une couverture | Texte reconnu, vignette affichée |
| P1-5 | Fermer complètement, rouvrir Diagnostic | Vignettes toujours présentes |
| P1-6 | Archive ZIP, 100 Mo puis 1 Go | Débits affichés, pas de fermeture brutale |
| P1-7 | Refuser l'accès à l'appareil photo | Message clair |

Résultats sur émulateur Android 15 (x86_64) : P1-1 à P1-5 et P1-7 conformes, avec une couverture
factice importée pour la lecture du texte (P1-4). P1-6 vérifié avec 100 Mo seulement. Durées de
l'émulateur non représentatives : OCR 16 à 18 s, ZIP 9 Mo/s.

Sur l'Oppo Reno (Android 13), APK 0.1.0 : l'utilisateur déclare que tous les essais ont fonctionné.
Durées de lecture de texte, débits ZIP, textes reconnus et modèle exact non communiqués : à relever
avant la phase 3 bis (ZIP) et la phase 5 (OCR).

## 7. Liste de contrôle sur appareil, étapes 2.1 et 2.2

| Id | Action | Attendu |
|---|---|---|
| P2-1 | Ajouter une BD : titre, auteurs, éditeur, date, couverture | La fiche s'ouvre, complète |
| P2-2 | Enregistrer sans titre, ou avec un ISBN faux | Message sous le champ, rien n'est enregistré |
| P2-3 | Commencer une saisie puis revenir en arrière | Confirmation avant l'abandon |
| P2-4 | Corriger le titre de l'œuvre et l'accent d'un auteur | Fiche et collection à jour |
| P2-5 | Ajouter un second exemplaire, puis une autre édition | Comptes exacts sur la fiche |
| P2-6 | Ressaisir un ISBN déjà connu | Proposition d'ouvrir la fiche existante |
| P2-7 | Passer en liste, fermer complètement, rouvrir | Données et affichage en liste conservés |
| P2-8 | Supprimer un exemplaire, puis une édition | Conséquences annoncées, puis retour à la collection |

Résultats sur émulateur Android 15 (x86_64), version 0.2.0 : P2-1 à P2-8 conformes, avec une
couverture importée et des textes saisis sans accents ; la correction d'un accent est couverte par
les tests automatisés. **L'Oppo reste à tester**, dont la prise de photo.

Ces fiches détaillées ont été retirées après l'essai de la 0.2.0 (décision A9 de `ROADMAP.md`).

## 8. Liste de contrôle sur appareil, version 0.3.0

| Id | Action | Attendu |
|---|---|---|
| R-1 | Ajouter un livre avec tous ses champs et une photo | Fiche complète |
| R-2 | Enregistrer sans titre | Message près du bouton, rien n'est enregistré |
| R-3 | Modifier le livre | Fiche et collection à jour |
| R-4 | Chercher un titre sans ses accents, puis un auteur, un éditeur, un ISBN | Résultats pendant la frappe |
| R-5 | Chercher un mot absent, puis effacer | Message clair, puis collection entière |
| R-6 | Trier par auteur, année, ajout récent | Ordre correct |
| R-7 | Installer par-dessus la 0.2.0 | Livres déjà saisis conservés |
| R-8 | Supprimer un livre | Confirmation, puis retour à la collection |

Résultats sur émulateur Android 15 (x86_64) : R-1 à R-5, R-7 et R-8 conformes, avec une couverture
importée ; R-6 vérifié à l'écran pour l'ajout récent, par les tests automatisés pour les autres tris.
**L'Oppo reste à tester.**

## 9. Liste de contrôle sur appareil, version 0.4.0 (Bulleo)

| Id | Action | Attendu |
|---|---|---|
| S-1 | Installer par-dessus la version précédente | Nom « Bulleo », livres déjà saisis conservés |
| S-2 | Onglet Ajouter : chercher 9782800151557 | Fiche remplie, série « Pierre Tombal », tome 28, couverture |
| S-3 | Chercher un ISBN introuvable | Message clair, saisie à la main possible |
| S-4 | Chercher en mode avion | Message sur la connexion, saisie gardée |
| S-5 | Modifier un livre déjà saisi : « Remplir avec internet » | Seuls les champs vides sont remplis |
| S-6 | Onglet Séries | Séries, nombre de livres, tomes manquants ; un appui ouvre la liste des livres |
| S-7 | Changer la série ou le tome d'un livre | Onglet Séries à jour |

Résultats sur émulateur Android 15 (x86_64) : S-1 à S-6 conformes. S-1 a utilisé le code JavaScript de
la 0.3.0 dans un APK x86_64. S-7 est couvert par les tests automatisés, et à l'écran pour l'ajout d'une
série à un livre existant. **L'Oppo reste à tester.**

## 10. Liste de contrôle sur appareil, version 0.5.0 (fin de la phase 2)

| Id | Action | Attendu |
|---|---|---|
| T-1 | Installer par-dessus la version précédente | Livres déjà saisis conservés |
| T-2 | Ajouter → Photographier l'ISBN, au dos d'un livre | ISBN lu, fiche remplie |
| T-3 | Ouvrir la galerie du téléphone | La photo de l'ISBN n'y est pas |
| T-4 | Photographier une page sans ISBN | Message clair, saisie possible |
| T-5 | Annuler la prise de vue | Retour à l'onglet Ajouter, sans message |
| T-6 | Photographier un ISBN en mode avion | ISBN lu, puis message sur la connexion |
| T-7 | Modifier un livre avec couverture : « Remplir avec internet », puis enregistrer | Textes et couverture trouvés remplacent les anciens ; le reste est gardé |
| T-8 | Paramètres → Diagnostic → Mesurer la vitesse | « Objectif de 200 ms respecté » |

Résultats sur émulateur Android 15 (x86_64) : T-1 (depuis la 0.4.0), T-2, T-3, T-5, T-7 et T-8 conformes.
L'ISBN a été lu sur un dos de livre fabriqué pour l'essai, placé devant la caméra virtuelle ; après la
lecture, la photo n'était ni dans le cache ni dans la galerie. T-4 est couvert par les tests automatisés,
T-6 n'a pas été essayé. Vitesse (T-8) : recherche 60 ms, tris 75 ms, 1 200 livres affichés 146 ms, séries
197 ms. **L'Oppo reste à tester** : la phase 2 sera close après cet essai.

Résultats sur l'Oppo Reno : ISBN lu sur certains livres seulement (T-2) ; photo absente de la galerie
(T-3) ; remplacement conforme (T-7). Vitesse : recherche 151 ms, tris 138 ms, 1 200 livres affichés
316 ms, séries 229 ms. Les deux derniers dépassent 200 ms : corrigé dans la 0.6.0.

## 11. Liste de contrôle sur appareil, version 0.6.0

| Id | Action | Attendu |
|---|---|---|
| U-1 | Installer par-dessus la version précédente | Livres déjà saisis conservés |
| U-2 | Photographier les ISBN qui n'étaient pas lus | ISBN lu, avec ou sans code-barres |
| U-3 | Chercher un livre auparavant introuvable | Fiche trouvée, ou message clair |
| U-4 | Chercher un livre auparavant sans couverture | Couverture trouvée, sauf ISBN en 979 sans image |
| U-5 | Fiche d'un livre : toucher la couverture, puis toucher de nouveau | Plein écran, puis retour à la fiche |
| U-6 | Couverture en plein écran : bouton retour | Retour à la fiche, pas à la collection |
| U-7 | Diagnostic → Mesurer la vitesse | « Objectif de 200 ms respecté » |

Résultats sur émulateur Android 15 (x86_64) : U-1 (depuis la 0.5.0) et U-4 à U-7 conformes. U-2 : ancien ISBN
sans le mot « ISBN », non lu par la 0.5.0, et code-barres sans chiffres lisibles, tous deux lus. U-3 est
couvert par les tests automatisés. Vitesse, au pire de deux mesures : recherche 57 ms, tris 55 ms, séries
188 ms. La ligne « 1 200 livres » mesure désormais la lecture de la page suivante (38 ms), seule à être faite
pendant le défilement. **L'Oppo reste à tester.**

## 12. Liste de contrôle sur appareil, version 0.7.0

| Id | Action | Attendu |
|---|---|---|
| V-1 | Installer par-dessus la version précédente, puis Paramètres | Version 0.7.0, livres conservés |
| V-2 | Taper l'ISBN 2800100303 | « 60 gags de Boule et Bill », avec couverture |
| V-3 | Enregistrer, puis « Ajouter un autre livre » | Onglet Ajouter, sans repasser par la collection |
| V-4 | Toucher la couverture, dans la fiche puis dans le formulaire | Plein écran ; appui ou bouton retour : écran précédent |
| V-5 | Paramètres → Chercher les couvertures manquantes | Résultat affiché pour chaque livre, couvertures ajoutées |
| V-6 | Photographier l'ISBN des albums de 1981, 1986 et 1987 | ISBN lu, ou numéro proposé à corriger |

Résultats sur émulateur Android 15 (x86_64) : V-2 à V-5 conformes ; V-5 essayé avec un livre connu, un ISBN
sans couverture et un livre sans ISBN. V-1 : l'installation par-dessus la 0.6.0 n'a pas été essayée ; la base
n'a pas changé. V-6 : ISBN lu sur 10 photos fabriquées sur 14, échec sur les 4 floues ou très pâles.
**L'Oppo reste à tester.**

## 13. Liste de contrôle sur appareil, version 0.8.0

| Id | Action | Attendu |
|---|---|---|
| S-1 | Installer par-dessus la 0.7.0 | Version 0.8.0, livres et couvertures conservés |
| S-2 | Paramètres → Mettre à jour les séries | Compte rendu par série : nombre d'albums et vignette |
| S-3 | Onglet Séries | Vignette, barre et pourcentage d'albums possédés |
| S-4 | Ouvrir une série → Changer la vignette | Nouvelle image, dans la série et dans la liste |
| S-5 | Relancer la mise à jour | La vignette choisie en S-4 est gardée |
| S-6 | Enregistrer un nouveau livre | « Ajouter un autre livre » en bas de la fiche |

Résultats sur émulateur Android 15 (x86_64) : S-1 à S-6 conformes, avec trois livres saisis dans la 0.7.0 puis
Blacksad (7 albums) et One Piece (115 albums). La recherche seule a aussi été essayée sur une douzaine d'autres séries : pour
Gaston, dont la fiche Wikipédia détaille quatre éditions, l'application retient 19 albums au lieu de 24 environ.
Ensuite, seul l'arrondi du pourcentage a changé (1 % au moins dès qu'un album est possédé) : couvert par les tests
automatisés, non revu sur émulateur. **L'Oppo reste à tester.**

## 14. Liste de contrôle sur appareil, version 0.9.0

| Id | Action | Attendu |
|---|---|---|
| N-1 | Installer par-dessus la 0.8.0 | Version 0.9.0, livres, vignettes et nombres d'albums conservés |
| N-2 | Série → Corriger le nombre d'albums, puis mise à jour des séries | Le nombre corrigé est gardé |
| N-3 | Série → Voir la page Wikipédia | L'article de la série s'ouvre dans le navigateur |
| N-4 | Paramètres → 2, 3, 4 puis 5 colonnes | La grille de la collection change au retour |
| N-5 | Collection → tri Série | Séries par ordre alphabétique, tomes dans l'ordre, livres sans série à la fin |
| N-6 | Fiche d'un livre → étoiles | Note gardée ; même étoile touchée deux fois : zéro ; Effacer la note |

Résultats sur émulateur Android 15 (x86_64), par-dessus une 0.8.0 contenant quatre livres et trois séries : N-1, N-2 et
N-4 à N-6 conformes. N-3 : le bouton ouvre bien Chrome, arrêté sur son écran de premier démarrage ; l'adresse a été
vérifiée à part. Tri par série sur 10 000 livres : 60 ms au pire sur le serveur, non mesuré sur téléphone.
Constaté, non corrigé : Open Library peut donner une collection d'éditeur comme série (« Le livre de poche -- 2033 »).
**L'Oppo reste à tester.**

## 15. Liste de contrôle sur appareil, version 0.11.0

| Id | Action | Attendu |
|---|---|---|
| K-1 | Installer par-dessus la 0.10.0 | Accueil avec le logo et « Mes BD », qui contient toutes les œuvres déjà saisies |
| K-2 | + Nouvelle collection → « Collection de Jean » | Elle apparaît dans la liste, avec 0 œuvre |
| K-3 | Ouvrir une collection | Son nom en haut des onglets Œuvres et Séries, qui n'affichent qu'elle |
| K-4 | Modifier une œuvre → choisir l'autre collection | Elle change de collection, avec sa note et sa couverture |
| K-5 | Toucher le nom de la collection | Retour à l'accueil |
| K-6 | Appui long sur une collection | Renommer ; suppression possible seulement si elle est vide |
| K-7 | Ajouter un ISBN déjà présent dans une autre collection | Le message nomme cette collection ; « Ajouter quand même » crée une seconde fiche |
| K-8 | Fermer puis relancer l'application | Retour à l'accueil |

Résultats sur émulateur Android 15 (x86_64), par-dessus une 0.10.0 contenant une œuvre notée avec sa couverture : K-1 à K-8
conformes, sauf le renommage (K-6), couvert par les tests automatisés seulement. Vitesse avec 10 000 œuvres, sur cet
émulateur : recherche 173 ms au pire, tri par série 360 à 428 ms, séries 370 à 513 ms. L'objectif de 200 ms est dépassé
sur ces deux lignes, mais la 0.10.0 donne 362 et 398 ms dans les mêmes conditions : à mesurer sur l'Oppo.
**L'Oppo reste à tester.**

## 16. Liste de contrôle sur appareil, version 0.12.0

| Id | Action | Attendu |
|---|---|---|
| R-1 | Installer par-dessus la 0.11.0 | Version 0.12.0, collections et œuvres conservées |
| R-2 | Ajouter → « one piece 12 » → Chercher sur internet | Tome 12 proposé, avec couverture |
| R-3 | Toucher une proposition | Fiche remplie par son ISBN, enregistrée dans la collection ouverte |
| R-4 | Refaire la même recherche | L'œuvre porte « Déjà dans » et le nom de sa collection |
| R-5 | Paramètres → 5 résultats, la plus récente | La recherche suivante en tient compte, une ligne par album |
| R-6 | Chercher en mode avion | Message d'erreur et bouton Réessayer |

Résultats sur émulateur Android 15 (x86_64), par-dessus une 0.11.0 sans œuvre : R-1 à R-6 conformes ; la conservation des
œuvres (R-1) n'a donc pas été revue, la base ne changeant pas. Sur neuf recherches réelles : premiers résultats en 2 à 5 s,
liste complète en 3 à 8 s. Constaté, non corrigé : avec « la plus récente », un album nommé « tome 5 » par une source et par
son titre par l'autre garde deux lignes. **L'Oppo reste à tester.**

Essai sur l'Oppo Reno le 24 décembre 2026 : concluant. Vitesse avec 10 000 œuvres : recherche 203 ms, tri par série 422 ms,
tris 155 ms, suite de la liste 203 ms, séries 291 ms. L'objectif de 200 ms est frôlé pour la recherche et la suite de la
liste, dépassé pour le tri par série et les séries.

## 17. Liste de contrôle sur appareil, version 0.13.0

| N° | Action | Résultat attendu |
|---|---|---|
| S-1 | Installer par-dessus la 0.12.0 | Collections et œuvres conservées, collections dans l'ordre de création |
| S-2 | Regarder l'accueil en clair puis en sombre | Un seul fond, aucune coupure ; « Bulléo » lisible ; la roue ouvre les Paramètres |
| S-3 | Œuvres ou Séries → « Changer » | Menu des collections ; le choix change la liste sans quitter l'onglet |
| S-4 | Relancer l'application, ouvrir Œuvres sans passer par une collection | Dernière collection utilisée |
| S-5 | Appui long sur une collection → « Descendre » | L'ordre change sur l'accueil, dans le menu et dans la fiche |
| S-6 | Œuvres : changer le tri, inverser l'ordre | La liste suit ; sans auteur, année ou série : toujours à la fin |
| S-7 | Réunir les séries | Une vignette en pile par série d'au moins deux œuvres, avec leur nombre ; l'appui ouvre la série |
| S-8 | Nouvelle œuvre, titre rempli | « Enregistrer » en haut et en bas ; collections sur une ligne |
| S-9 | Ouvrir une œuvre au long résumé | 10 lignes ; un appui l'ouvre, un autre le referme ; réglage dans les Paramètres |
| S-10 | Ajouter → « Photographier la couverture » | Les mots lus remplissent le champ ; on peut en ajouter, en retirer, corriger, puis chercher |
| S-11 | Diagnostic → Mesurer la vitesse | À comparer aux mesures de la 0.12.0 |

Résultats sur émulateur Android 15 (x86_64), par-dessus une 0.12.0 contenant cinq œuvres et deux collections : S-1 à S-11
conformes. S-5 essayé avec « Monter » ; S-8 : enregistré avec le bouton du haut ; S-9 : réglage du nombre de lignes non
essayé. S-10 : une couverture de Blacksad placée devant la caméra virtuelle est lue en 5 s environ ; le titre est juste, les
petits caractères sont mal lus ; la photo est effacée. S-11, au pire : recherche 36 ms, tri par série 68 ms, séries réunies
77 ms, tris 17 ms, suite de la liste 19 ms, séries 63 ms. **L'Oppo reste à tester.**

Essai sur l'Oppo Reno le 24 décembre 2026 : concluant, d'après l'utilisateur. Mesures de vitesse (S-11) non communiquées.

## 18. Liste de contrôle sur appareil, version 0.14.0

| N° | Action | Résultat attendu |
|---|---|---|
| U-1 | Installer par-dessus la 0.13.0 | Collections et œuvres conservées ; l'onglet Reco remplace Souhaits |
| U-2 | Reco : écrire une demande → « 1. Demander à Claude » | Le menu de partage propose l'application Claude ; elle reçoit la demande et la collection |
| U-3 | Dans Claude, copier la réponse, revenir → « 2. Coller la réponse » | Dix propositions avec leur raison ; les couvertures arrivent une à une, en 20 s environ |
| U-4 | Toucher une proposition trouvée, l'enregistrer | Fiche remplie ; au retour, « Déjà dans… » |
| U-5 | Toucher une proposition introuvable | Recherche ouverte avec le titre et l'auteur |
| U-6 | Copier un texte quelconque → « 2. Coller la réponse » | Message clair, propositions précédentes gardées |
| U-7 | Fermer l'application et la rouvrir | Demande et propositions toujours là |
| U-8 | Changer de collection dans Reco | Chaque collection garde ses propositions |
| U-9 | Mode avion → « 2. Coller la réponse » | Propositions affichées, « Un catalogue n'a pas répondu », puis « Réessayer les catalogues » |
| U-10 | Demander sans rien écrire | Propositions fondées sur la collection seule |

Résultats sur émulateur Android 15 (x86_64), par-dessus une 0.13.0 contenant une œuvre notée : U-1 et U-4 à U-9 conformes, avec
quatre propositions écrites à la main. U-2 : le menu de partage reçoit la demande et la collection, mais l'application Claude
n'y est pas installée. U-3 et U-10 : essayés hors application, avec les réponses réelles de Claude passées au même code :
40 propositions sur 40 lues et retrouvées. **L'Oppo reste à tester**, surtout l'aller-retour avec l'application Claude.

## 19. Liste de contrôle sur appareil, version 0.15.0

| N° | Action | Résultat attendu |
|---|---|---|
| V-1 | Installer par-dessus la 0.14.0 | Collections, œuvres et propositions conservées |
| V-2 | Accueil | Vide sous le logo ; bouton rond « + » en bas à droite, qui ouvre « Nouvelle collection » |
| V-3 | Nouvelle œuvre | Dans l'ordre : ISBN et « Remplir » à sa droite, photo de couverture, collection (s'il y en a plusieurs), titre |
| V-4 | Photo de couverture : appareil photo, galerie, corbeille | Icônes à côté de l'image ; la corbeille n'apparaît qu'avec une image |
| V-5 | Reco → « 1. Demander à votre IA » | Le message demande des œuvres similaires à la collection et ayant eu du succès |
| V-6 | Refaire l'aller-retour avec chaque IA utilisée | Dix propositions lues |
| V-7 | Appui long sur une collection → « Importer ou exporter » → Exporter, dans chaque format | Menu de partage avec un fichier au nom de la collection et à la date du jour |
| V-8 | Ouvrir le CSV dans un tableur | Une colonne par champ, accents justes |
| V-9 | Importer ce fichier dans la même collection | « 0 œuvre à ajouter », doublons comptés |
| V-10 | L'importer dans une collection vide | Toutes les œuvres, avec leurs notes |
| V-11 | Importer un fichier quelconque | Message clair, rien n'est ajouté |

Résultats sur émulateur Android 15 (x86_64), par-dessus une 0.14.0 contenant deux collections vides : V-1 à V-3, V-5, V-7 et
V-9 à V-11 conformes. V-4 : corbeille essayée, ni l'appareil photo ni la galerie. V-8 : contenu des fichiers contrôlé, sans
tableur. Un CSV enregistré dans l'encodage de Windows, avec un ISBN arrondi et une ligne fausse, est lu comme prévu. Import de
3 000 œuvres : 6 s sur ordinateur, non mesuré sur téléphone. V-6 non essayé. **L'Oppo reste à tester.**

## 20. Liste de contrôle sur appareil, version 0.16.0

| N° | Action | Résultat attendu |
|---|---|---|
| W-1 | Installer par-dessus la 0.15.0 | Collections, œuvres, notes et couvertures conservées |
| W-2 | Ouvrir l'application | Le logo s'assemble morceau par morceau, en moins de 3 s ; un appui passe l'animation |
| W-3 | Paramètres → Adresse de contact → saisir et enregistrer | « Adresse enregistrée » ; toujours là après un redémarrage |
| W-4 | Importer environ 250 œuvres | Les œuvres puis les séries se mettent à jour toutes seules, avancement sur l'accueil |
| W-5 | Pendant ce temps, changer d'écran, ouvrir une fiche, défiler | La mise à jour continue, l'application reste fluide |
| W-6 | Mettre le téléphone en veille quelques minutes, puis revenir | La mise à jour reprend où elle en était |
| W-7 | Fermer l'application pendant la mise à jour, puis la rouvrir | Même chose |
| W-8 | Onglet Séries, à la fin | Une barre de progression pour chaque série dont le nombre d'albums est trouvé |
| W-9 | Paramètres : « Non » aux deux mises à jour après un import, puis importer | Rien n'est lancé |
| W-10 | Paramètres → Mettre à jour les œuvres | Les collections sont demandées ; les champs déjà remplis ne changent pas |
| W-11 | Œuvres : toucher une lettre, glisser sur la barre, remonter | Accès à la bonne section ; la liste ne saute pas en remontant |
| W-12 | Trier par auteur, puis par année ; inverser ; réunir les séries | Noms de famille, puis années ; la barre suit |
| W-13 | Onglet Séries : barre d'accès rapide | Même comportement |
| W-14 | Accueil : appui long sur une collection, puis glisser | L'ordre change et reste après un redémarrage |
| W-15 | Accueil : crayon à droite d'une collection | « Modifier la collection », sans la carte « Ordre » |
| W-16 | Modifier une œuvre | « Photographier », « Choisir une image », « Retirer » à côté des icônes |
| W-17 | Importer ou exporter | CSV, Texte et JSON sur une seule ligne |

**Résultats sur émulateur (Android 15, 25 décembre 2026)**, import de 250 œuvres réelles réparties dans 62 séries, avec une adresse de contact :

- Conformes : W-2 à W-5, W-7 à W-9, W-12 pour les tris (ordre inversé et séries réunies non essayés), W-15 à W-17, W-10 pour le choix des collections.
- W-1 : mise à niveau essayée sur une collection vide seulement. W-6 : essayé 20 secondes en arrière-plan, pas la veille.
- W-11 : toucher une lettre et remonter, conformes ; glisser sur la barre, non essayé. W-13 : barre affichée, non touchée.
- W-14 : ordre changé par glissement et gardé après redémarrage.
- Rythme : environ 2 s par œuvre, soit 8 à 10 minutes pour 250. Wikipédia n'a pas bloqué.
- La BnF a coupé les connexions du Codespace pendant une partie de l'essai : les autres sources ont pris le relais, et une seconde mise à
  jour a complété des œuvres une fois la BnF revenue.
- Reste à essayer sur l'Oppo : toute la liste, avec les vraies collections.

Essai sur l'Oppo Reno le 25 décembre 2026 : version 0.16.0 concluante, d'après l'utilisateur. Détail par point non communiqué.

## 21. Liste de contrôle sur appareil, version 0.17.0

| N° | Action | Résultat attendu |
|---|---|---|
| X-1 | Installer par-dessus la 0.16.0 | Collections, œuvres, notes et couvertures conservées |
| X-2 | Ouvrir l'application | Le logo entier reste environ une seconde ; un appui passe l'animation |
| X-3 | Regarder les onglets et le bandeau | Ajouter en dernier ; ▾ à côté du nom, nombre d'œuvres à droite |
| X-4 | Œuvres : faire défiler | Les barres « Recherche » et « Tri » restent visibles |
| X-5 | Trier par note, puis inverser | Meilleures d'abord ; les œuvres sans note à la fin dans les deux sens |
| X-6 | Trier par série, séparer les séries, revenir au tri par titre | Séries réunies d'office ; le choix habituel revient |
| X-7 | Trier par auteur, en grille | Auteur entre parenthèses sous le titre |
| X-8 | Ajouter : loupe et appareil photo de chaque champ | Résultats, ou fiche remplie en dessous |
| X-9 | Chercher deux œuvres à la suite sans enregistrer | Rien de la première ne reste dans la fiche de la seconde |
| X-10 | Remplir à la main, changer de collection par le bandeau, enregistrer | L'œuvre est dans la collection affichée ; la fiche d'Ajouter est vide |
| X-11 | Reco : toucher une proposition trouvée | L'onglet Ajouter s'ouvre, fiche remplie |
| X-12 | Paramètres → rythme Rapide, puis mettre à jour les œuvres | Nettement plus rapide qu'en 0.16.0 |
| X-13 | Ouvrir une fiche mise à jour | « Synchronisée le … », ou « KO » si une source n'a pas répondu |
| X-14 | Relancer la mise à jour des œuvres | Seules les œuvres KO ou jamais synchronisées sont comptées |
| X-15 | Paramètres → délai à 0 | Toutes les œuvres incomplètes ayant un ISBN sont de nouveau comptées |

**Résultats sur émulateur (Android 15, 25 décembre 2026)**, 12 œuvres importées en 0.16.0 puis mise à niveau :

- Conformes : X-1 (la mise à jour commencée en 0.16.0 a repris), X-3, X-4, X-6 pour les séries réunies d'office, X-7, X-9, X-13 pour la date, X-14 pour le compte.
- X-5 : ordre conforme, ordre inversé non essayé. X-8 : loupes conformes, photos non essayées. X-10 : enregistrement et fiche vidée
  conformes, changement de collection non essayé. X-12 : réglage enregistré, vitesse non mesurée dans l'application.
- Non essayés : X-2, X-11, X-15, et l'affichage « KO ».
- Mesure depuis le Codespace, 8 œuvres : 5,4 s par œuvre une par une, 1,6 s trois à la fois ; la BnF répond en 2 à 6 s et n'a pas répondu en 10 s à 4 demandes sur 16.
- Défaut connu : après le choix d'une œuvre dans les résultats, le champ ISBN de la fiche reste vide pendant la recherche, puis se remplit
  avec elle. Lire la demande au retour sur l'onglet (`useFocusEffect`) ne suffit pas ; les tests ne le reproduisent pas.
- **L'Oppo reste à tester.**

Issues nº 12 à 17 fermées par l'utilisateur le 25 décembre 2026. Détail de l'essai sur l'Oppo non communiqué.

## 22. Version 0.18.0 : retours sur la 0.17.0 (issues nº 18 à 24)

À essayer sur l'Oppo, installée par-dessus la 0.17.0 :

- [ ] Ajouter : choisir un résultat de recherche ; l'ISBN s'affiche tout de suite et le logo s'anime pendant la recherche.
- [ ] Reco : une proposition ouvre Ajouter avec son ISBN, puis la fiche remplie.
- [ ] Ajouter et Modifier : photographier, choisir et retirer une couverture avec les icônes sans texte.
- [ ] Paramètres, « Mettre à jour les œuvres » : aucune collection choisie au départ ; toucher la collection la coche, et le bouton reprend son nombre.
- [ ] Accueil : taille du logo et espace avant les collections.
- [ ] Consultation : la poubelle demande confirmation avant de supprimer.
- [ ] Paramètres, « Hauteur des barres de recherche et de tri » : Large agrandit les deux barres de l'onglet Œuvres.

**Résultats sur émulateur (Android 15, 25 décembre 2026)** : mise à niveau depuis la 0.17.0 (13 œuvres gardées), ISBN affiché pendant la recherche et sans réseau, logo animé, accueil, bloc de la couverture dans Ajouter, icône poubelle, barres larges et choix des collections conformes. Non essayés sur émulateur : l'arrivée depuis Reco, les boutons photo, la suppression, un nombre d'œuvres à synchroniser différent de 0 (couvert par les tests automatiques).
