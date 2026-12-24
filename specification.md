# CAHIER DES SPÉCIFICATIONS FONCTIONNELLES ET TECHNIQUES
# Application mobile de gestion de bibliothèque personnelle

**Version :** 1.0  
**Statut :** Référence initiale du projet  
**Plateformes :** Android et iOS  
**Nom :** Bulleo (anciennement « Ma Bibliothèque »)

---

# 1. PRÉSENTATION DU PROJET

## 1.1 Objectif

Développer une application mobile personnelle permettant de gérer une bibliothèque de livres et de bandes dessinées.

L'application doit permettre de :
- Cataloguer les livres et bandes dessinées possédés.
- Gérer les différentes éditions d'une même œuvre.
- Organiser les albums par séries.
- Identifier automatiquement les tomes manquants.
- Suivre l'évolution des séries et détecter les nouveaux albums publiés.
- Gérer une liste de souhaits.
- Suivre les lectures, attribuer des notes et rédiger des commentaires.
- Gérer les livres et BD prêtés à des tiers.
- Ajouter des références manuellement ou à partir d'une photographie de couverture.
- Sauvegarder et restaurer l'intégralité de la bibliothèque par fichiers.

L'application est destinée à un usage personnel.

## 1.2 Principes fondamentaux

Les principes suivants sont impératifs :

1. Application compatible Android et iOS.
2. Une seule base de code pour les deux plateformes.
3. Stockage local des données.
4. Aucun backend.
5. Aucune authentification.
6. Aucune gestion de comptes utilisateurs.
7. Aucune synchronisation cloud.
8. Aucun abonnement nécessaire au fonctionnement principal.
9. Fonctionnement hors ligne pour toutes les fonctionnalités locales.
10. Import et export complets des données.
11. Interface moderne, légère et intuitive.
12. Architecture modulaire permettant des évolutions futures.

Les connexions Internet sont uniquement utilisées pour les fonctionnalités facultatives de recherche bibliographique et d'actualisation des séries.

---

# 2. ARCHITECTURE TECHNIQUE

## 2.1 Stack technologique imposée

Utiliser les technologies suivantes :

| Composant | Technologie |
|---|---|
| Framework mobile | React Native |
| Environnement | Expo |
| Langage | TypeScript |
| Navigation | Expo Router |
| Base de données | SQLite |
| Accès SQLite | expo-sqlite |
| Gestion des images | expo-image |
| Système de fichiers | expo-file-system |
| Appareil photo | expo-camera |
| Sélection de photos | expo-image-picker |
| Sélection de fichiers | expo-document-picker |
| Validation des données | Zod |
| Gestion des formulaires | React Hook Form |
| Tests unitaires | Jest ou Vitest compatible avec le projet |
| Tests composants | React Native Testing Library |

Les versions des dépendances doivent être compatibles entre elles et avec la version Expo retenue.

Privilégier les bibliothèques natives Expo et limiter les dépendances externes.

## 2.2 Architecture générale

L'application est organisée en trois couches principales.

### Couche présentation
- Écrans.
- Composants graphiques.
- Navigation.
- Formulaires.
- Gestion des interactions.

### Couche métier
- Gestion des œuvres.
- Gestion des éditions.
- Gestion des collections.
- Gestion des séries.
- Gestion des lectures.
- Gestion des prêts.
- Gestion des souhaits.
- Gestion des actualisations.

### Couche données et services
- Base SQLite.
- Gestion des fichiers.
- Gestion des couvertures.
- Import/export.
- OCR.
- Recherche bibliographique externe.
- Connecteurs de catalogues.

Les composants graphiques ne doivent pas accéder directement à SQLite.

Toutes les opérations passent par des services et des repositories.

## 2.3 Organisation du projet

Arborescence recommandée :

src/
  app/
    (tabs)/
    works/
    editions/
    series/
    loans/
    wishlist/
    settings/

  components/
    BookCard.tsx
    CoverImage.tsx
    RatingStars.tsx
    SearchBar.tsx
    FilterPanel.tsx
    StatusBadge.tsx

  features/
    catalog/
    collection/
    editions/
    series/
    wishlist/
    reading/
    loans/
    photography/
    synchronization/
    backup/

  database/
    schema/
    migrations/
    repositories/

  services/
    camera/
    ocr/
    isbn/
    bibliography/
    seriesUpdates/
    importExport/
    imageStorage/

  types/
  hooks/
  utils/
  constants/

La structure peut être adaptée si une organisation plus pertinente est proposée, mais la séparation des responsabilités doit être conservée.

---

# 3. MODÈLE DE DONNÉES

## 3.1 Principes de modélisation

Il est impératif de distinguer :

- L'œuvre intellectuelle.
- L'édition bibliographique.
- L'exemplaire physique.
- La lecture personnelle.

Exemple :

Une œuvre peut être publiée sous plusieurs éditions :
- Édition originale.
- Réédition.
- Intégrale.
- Édition collector.

Chaque édition est une référence bibliographique distincte.

Une édition peut être possédée en plusieurs exemplaires physiques.

La note personnelle et l'historique de lecture sont rattachés à l'œuvre, avec possibilité de préciser l'édition lue.

## 3.2 Tables principales

### WORKS

Représente une œuvre intellectuelle.

Champs :
- id : UUID.
- title : titre.
- original_title : titre original facultatif.
- work_type : BD, manga, roman, livre, autre.
- description.
- genre.
- language.
- created_at.
- updated_at.

### EDITIONS

Représente une édition bibliographique.

Champs :
- id : UUID.
- work_id : référence vers WORKS.
- title : titre affiché.
- isbn.
- publisher_id.
- publication_year.
- publication_date.
- edition_type : originale, réédition, intégrale, collector, poche, autre.
- volume_number.
- page_count.
- format.
- language.
- cover_image_id.
- external_identifier.
- external_source.
- created_at.
- updated_at.

Un ISBN n'est pas obligatoire.

Un ISBN ne doit pas être considéré comme un identifiant unique absolu.

### AUTHORS

Champs :
- id.
- first_name.
- last_name.
- display_name.

### WORK_AUTHORS

Association entre œuvres et auteurs.

Champs :
- work_id.
- author_id.
- role : scénariste, dessinateur, illustrateur, traducteur, auteur, autre.
- display_order.

Une œuvre peut avoir plusieurs auteurs et plusieurs rôles.

### PUBLISHERS

Champs :
- id.
- name.
- website facultatif.

### SERIES

Représente une série.

Champs :
- id.
- name.
- description.
- main_language.
- genre.
- total_volumes facultatif.
- is_followed.
- automatic_updates_enabled.
- preferred_source_id.
- last_checked_at.
- created_at.
- updated_at.

### SERIES_ENTRIES

Représente les tomes connus d'une série, y compris ceux qui ne sont pas encore possédés.

Champs :
- id.
- series_id.
- edition_id facultatif.
- volume_number.
- volume_label.
- title.
- publication_status.
- expected_publication_date.
- actual_publication_date.
- is_special_volume.
- external_identifier.
- source_id.
- last_updated_at.

Les numéros de tomes doivent accepter des valeurs particulières : hors-séries, intégrales, tomes doubles et éditions spéciales.

### SERIES_EXTERNAL_IDENTIFIERS

Permet d'associer une série à plusieurs catalogues externes.

Champs :
- id.
- series_id.
- source_id.
- external_series_id.
- external_url facultatif.
- confidence.
- verified_at.

### COPIES

Représente les exemplaires physiques possédés.

Champs :
- id.
- edition_id.
- acquisition_date.
- purchase_price.
- physical_condition.
- location.
- personal_comment.
- availability_status.
- created_at.
- updated_at.

availability_status :
- AVAILABLE.
- LOANED.

### READING_RECORDS

Représente les informations personnelles de lecture.

Champs :
- id.
- work_id.
- edition_id facultatif.
- rating.
- comment.
- reading_status.
- reading_date.
- created_at.
- updated_at.

reading_status :
- TO_READ.
- READ.

La note accepte les valeurs de 0 à 5 par incréments de 0,5.

L'historique doit permettre plusieurs lectures d'une même œuvre.

### BORROWERS

Champs :
- id.
- name.
- comment facultatif.
- is_active.
- created_at.

### LOANS

Champs :
- id.
- copy_id.
- borrower_id.
- loan_date.
- expected_return_date.
- actual_return_date.
- comment.

Un exemplaire ne peut pas faire l'objet de plusieurs prêts actifs simultanément.

### WISHLIST

Représente les éditions souhaitées.

Champs :
- id.
- edition_id.
- priority.
- comment.
- target_price facultatif.
- added_at.

Une édition souhaitée peut être différente d'une édition possédée de la même œuvre.

### IMAGES

Champs :
- id.
- file_name.
- relative_path.
- mime_type.
- width.
- height.
- file_size.
- image_type.
- created_at.

Les images sont stockées dans le système de fichiers et non directement dans SQLite.

### EXTERNAL_SOURCES

Référentiel des fournisseurs bibliographiques.

Champs :
- id.
- name.
- provider_type.
- base_url.
- is_enabled.
- configuration.
- last_successful_request.

### SERIES_SYNC_HISTORY

Historique des actualisations.

Champs :
- id.
- series_id.
- source_id.
- started_at.
- completed_at.
- status.
- new_entries_count.
- updated_entries_count.
- error_message.

## 3.3 Relations et intégrité

Mettre en place :
- Clés primaires UUID.
- Clés étrangères.
- Index sur les titres, ISBN et identifiants externes.
- Contraintes d'unicité adaptées.
- Transactions SQLite.
- Règles de suppression explicites.
- Migrations versionnées.

La suppression d'une œuvre ou d'une édition ne doit jamais provoquer une perte de données personnelles sans confirmation.

Ne pas utiliser de suppression en cascade non maîtrisée.

---

# 4. FONCTIONNALITÉS : CATALOGUE

## 4.1 Collection personnelle

L'application doit afficher les éditions possédées et leurs exemplaires.

Fonctionnalités :
- Consultation.
- Ajout.
- Modification.
- Suppression.
- Recherche.
- Tri.
- Filtrage.

Modes d'affichage :
- Grille de couvertures.
- Liste détaillée.

## 4.2 Recherche

La recherche doit porter sur :
- Titre.
- Auteur.
- Série.
- Éditeur.
- ISBN.
- Numéro de tome.

La recherche doit être rapide et insensible à la casse et aux accents.

## 4.3 Filtres

Reportés : voir la décision A13 de `ROADMAP.md`.

Prévoir :
- Type de publication.
- Série.
- Auteur.
- Éditeur.
- Statut de lecture.
- Disponibilité.
- Note.
- Année.
- Genre.

## 4.4 Fiche d'édition

Afficher :
- Couverture.
- Titre.
- Œuvre associée.
- Série et tome.
- Auteur(s) et rôles.
- Éditeur.
- Année.
- ISBN.
- Format.
- Exemplaires possédés.
- Statut de lecture.
- Note.
- Commentaire.
- Historique des prêts.

---

# 5. FONCTIONNALITÉS : SÉRIES

## 5.1 Gestion des séries

L'utilisateur peut :
- Créer une série.
- Modifier une série.
- Supprimer une série.
- Associer des œuvres.
- Associer des éditions.
- Définir l'ordre des tomes.
- Définir les tomes spéciaux.
- Activer le suivi automatique.

Une œuvre peut appartenir à plusieurs regroupements de séries si nécessaire.

## 5.2 Identification des tomes manquants

L'application compare les tomes publiés connus avec les éditions et exemplaires possédés.

Pour chaque série, afficher :
- Nombre de tomes publiés connus.
- Nombre de tomes possédés.
- Nombre de tomes manquants.
- Liste des tomes possédés.
- Liste des tomes manquants.
- Liste des tomes annoncés.
- Liste des prochaines sorties.

Un tome annoncé mais non publié ne doit pas être comptabilisé comme un tome publié manquant.

La numérotation doit prendre en compte les particularités éditoriales.

## 5.3 Suivi des séries

L'utilisateur peut activer ou désactiver le suivi d'une série.

Chaque série suivie possède :
- Une source bibliographique préférée.
- Des identifiants externes.
- Une date de dernière vérification.
- Un historique des actualisations.

## 5.4 Actualisation automatique

Prévoir plusieurs mécanismes :

1. Actualisation manuelle d'une série.
2. Actualisation de toutes les séries.
3. Vérification à l'ouverture de l'application si une actualisation est due.
4. Actualisation périodique en arrière-plan lorsque le système mobile l'autorise.

La fréquence doit être configurable.

Valeur par défaut recommandée : une vérification hebdomadaire, sous réserve des limites des plateformes et des fournisseurs.

L'application ne doit pas promettre une exécution quotidienne garantie en arrière-plan.

## 5.5 Détection des nouveautés

Lorsqu'un nouveau tome est détecté :

1. Identifier la série.
2. Identifier le numéro du tome.
3. Vérifier les références existantes.
4. Vérifier les éventuels doublons.
5. Récupérer les informations bibliographiques.
6. Enregistrer la nouvelle entrée.
7. Signaler le tome comme manquant s'il est publié et non possédé.
8. Proposer son ajout à la liste de souhaits.

Les correspondances incertaines doivent être soumises à validation.

## 5.6 Statuts des publications

Gérer les états :
- PLANNED.
- ANNOUNCED.
- RELEASE_DATE_KNOWN.
- PUBLISHED.
- CANCELLED.
- DISCONTINUED.

Conserver l'historique des modifications de dates de sortie.

## 5.7 Sources bibliographiques

Prévoir une architecture de connecteurs indépendants.

Sources à étudier :
- Google Books API.
- Open Library.
- Catalogues bibliographiques spécialisés BD.
- Autres catalogues disposant d'un accès exploitable.

Ne pas présumer que toutes les sources proposent une API complète.

Avant d'intégrer une source :
- Vérifier les conditions d'accès.
- Vérifier les quotas.
- Vérifier les conditions d'utilisation.
- Vérifier la qualité des données.
- Vérifier la couverture des séries et des éditions.

Ne pas créer de dépendance à un fournisseur unique.

Les sources doivent être remplaçables sans modifier les fonctionnalités métier.

---

# 6. FONCTIONNALITÉS : LISTE DE SOUHAITS

Permettre :
- L'ajout d'une édition.
- La modification d'une priorité.
- La rédaction d'un commentaire.
- La définition d'un prix cible facultatif.
- La consultation des souhaits.
- Le passage d'une édition en collection après acquisition.

Priorités :
- LOW.
- NORMAL.
- HIGH.

Une acquisition doit préserver les informations personnelles de la liste de souhaits dans l'historique si nécessaire.

---

# 7. FONCTIONNALITÉS : LECTURES

Pour chaque œuvre :
- Statut À lire.
- Statut Lu.
- Note de 0 à 5.
- Demi-étoiles.
- Commentaire.
- Date de lecture.
- Historique des lectures.

Permettre plusieurs lectures d'une même œuvre.

La note doit être indépendante de la disponibilité de l'exemplaire.

---

# 8. FONCTIONNALITÉS : PRÊTS

Permettre :
- La création d'une liste d'emprunteurs.
- La modification des emprunteurs.
- La désactivation d'un emprunteur.
- Le prêt d'un exemplaire.
- Le retour d'un exemplaire.
- La consultation des prêts actifs.
- La consultation de l'historique.

Lorsqu'un exemplaire est prêté :
- Sa disponibilité devient LOANED.
- L'emprunteur est enregistré.
- La date du prêt est enregistrée.

Lors du retour :
- La date effective est enregistrée.
- L'exemplaire redevient AVAILABLE.
- Le prêt est conservé dans l'historique.

Un emprunteur peut avoir plusieurs exemplaires simultanément.

---

# 9. FONCTIONNALITÉS : AJOUT PAR PHOTOGRAPHIE

## 9.1 Objectif

Permettre l'ajout d'un livre ou d'une BD à partir d'une photographie de sa couverture.

La reconnaissance est assistée et nécessite une validation humaine.

## 9.2 Processus

1. Ouvrir l'appareil photo.
2. Photographier la couverture.
3. Recadrer l'image.
4. Compresser et enregistrer l'image.
5. Effectuer une reconnaissance de texte.
6. Extraire les informations détectées.
7. Rechercher une correspondance bibliographique.
8. Proposer une ou plusieurs éditions.
9. Afficher une fiche préremplie.
10. Permettre la correction manuelle.
11. Valider et enregistrer.

## 9.3 Informations à reconnaître

- Titre.
- Auteur(s).
- Éditeur.
- Numéro de tome.
- ISBN si visible.

## 9.4 Reconnaissance

Séparer les services :

CoverCaptureService.
TextRecognitionService.
BarcodeRecognitionService.
BibliographicSearchService.

Privilégier un OCR local compatible avec Android et iOS.

L'utilisation d'un service externe de reconnaissance doit être facultative et ne jamais être obligatoire.

Le scan ISBN doit être proposé comme méthode complémentaire.

## 9.5 Gestion des erreurs

Si aucune correspondance n'est trouvée :
- Permettre une saisie manuelle.
- Conserver la photographie.
- Ne pas bloquer l'ajout.

Si plusieurs correspondances sont trouvées :
- Présenter les résultats.
- Permettre de choisir la bonne édition.

---

# 10. FONCTIONNALITÉS : IMPORT / EXPORT

## 10.1 Principes

L'intégralité des données doit pouvoir être transférée entre deux téléphones Android ou iOS.

Le format de sauvegarde est indépendant du système d'exploitation.

## 10.2 Format

Créer une archive ZIP versionnée.

Structure recommandée :

bibliotheque_backup.zip

  manifest.json
  database.json
  covers/
  metadata/
    export_info.json

Le fichier JSON contient les données relationnelles et leurs identifiants.

Les images sont référencées par des chemins relatifs.

Le manifeste contient :
- Version du format.
- Date d'export.
- Identifiant de bibliothèque.
- Nombre d'œuvres.
- Nombre d'éditions.
- Nombre d'exemplaires.
- Nombre d'images.

## 10.3 Export

Prévoir :
- Export intégral.
- Export des seules données bibliographiques.
- Export des données personnelles.
- Export complet avec images.

L'export complet est la sauvegarde de référence.

## 10.4 Import

Prévoir deux modes :

RESTAURATION :
- Remplacement de la bibliothèque existante.
- Confirmation obligatoire.
- Sauvegarde préalable.
- Contrôle d'intégrité.

FUSION :
- Ajout des références absentes.
- Détection des doublons.
- Conservation des identifiants.
- Résolution des conflits.
- Conservation des données personnelles.

Les UUID constituent la référence principale pour identifier les objets lors des transferts.

L'ISBN et les identifiants externes servent à détecter d'éventuels doublons, mais ne doivent jamais entraîner une fusion automatique ambiguë.

## 10.5 Sécurité des imports

- Vérifier la structure ZIP.
- Vérifier la taille des fichiers.
- Vérifier les chemins pour empêcher les extractions hors du répertoire prévu.
- Valider les JSON.
- Contrôler les relations.
- Utiliser des transactions.
- Ne jamais laisser une restauration partielle en cas d'erreur.

---

# 11. INTERFACE UTILISATEUR

## 11.1 Navigation principale

Créer cinq onglets :

1. Collection.
2. Séries.
3. Ajouter.
4. Souhaits.
5. Paramètres.

## 11.2 Écran d'accueil

Afficher :
- Nombre d'œuvres.
- Nombre d'éditions.
- Nombre d'exemplaires.
- Nombre de séries.
- Nombre de tomes manquants.
- Nombre d'œuvres à lire.
- Nombre d'œuvres prêtées.
- Derniers ajouts.
- Nouveautés des séries suivies.

## 11.3 Écran collection

Afficher les couvertures sous forme de grille.

Prévoir :
- Recherche.
- Tri.
- Filtres.
- Accès à la fiche détaillée.

## 11.4 Écran séries

Afficher :
- Toutes les séries.
- Séries suivies.
- Progression de chaque série.
- Nombre de tomes manquants.
- Nouveautés détectées.
- Prochaines sorties.

## 11.5 Écran d'ajout

Proposer :
- Ajout manuel.
- Photographie.
- Scan ISBN.
- Recherche bibliographique.

## 11.6 Écran paramètres

Prévoir :
- Import.
- Export.
- Gestion des emprunteurs.
- Gestion des sources bibliographiques.
- Paramétrage du suivi automatique.
- Gestion des notifications.
- Informations sur la version de l'application.
- Informations sur la base de données.

## 11.7 Ergonomie

- Interface adaptée aux petits écrans.
- Navigation intuitive.
- Affichage rapide des couvertures.
- Thème clair et sombre.
- Gestion des erreurs explicite.
- Confirmations pour les opérations destructives.
- Accessibilité des commandes principales.

---

# 12. STOCKAGE ET PERFORMANCE

## 12.1 Base locale

SQLite est la source de vérité de l'application.

Prévoir :
- Index de recherche.
- Transactions.
- Migrations.
- Contrôle d'intégrité.
- Gestion des erreurs.

## 12.2 Images

Stocker les couvertures dans un répertoire local.

Prévoir :
- Redimensionnement.
- Compression JPEG ou WebP selon compatibilité.
- Vignettes.
- Chargement différé.
- Suppression des images orphelines.

Les images doivent rester lisibles après export et restauration.

## 12.3 Performance

Objectifs :
- Recherche fluide sur 10 000 éditions.
- Affichage paginé des collections importantes.
- Chargement différé des couvertures.
- Absence de blocage de l'interface pendant les traitements.
- Actualisation bibliographique effectuée en tâche de fond lorsque possible.

---

# 13. CONTRAINTES DE FONCTIONNEMENT

## 13.1 Fonctionnement hors ligne

Les fonctions suivantes doivent être totalement utilisables hors ligne :
- Consultation de la collection.
- Consultation des séries déjà enregistrées.
- Recherche locale.
- Ajout manuel.
- Modification.
- Suppression.
- Gestion des lectures.
- Notes et commentaires.
- Prêts.
- Liste de souhaits.
- Photographie et stockage local.
- Import et export.

Seules les recherches bibliographiques externes et les actualisations des séries nécessitent une connexion Internet.

## 13.2 Protection des données

Aucune donnée ne doit être transmise automatiquement.

Aucune télémétrie personnelle ne doit être ajoutée.

Les requêtes externes doivent être déclenchées par une action explicite ou une actualisation configurée.

Les données personnelles ne sont pas envoyées aux fournisseurs bibliographiques.

---

# 14. TESTS ET CRITÈRES DE RECETTE

Les scénarios suivants doivent être testés.

## Catalogue
- Ajouter une œuvre.
- Créer plusieurs éditions.
- Ajouter plusieurs exemplaires.
- Modifier une fiche.
- Supprimer une fiche.
- Rechercher par ISBN.
- Rechercher par auteur.
- Rechercher sans accent.

## Séries
- Créer une série.
- Ajouter des tomes.
- Modifier leur ordre.
- Identifier les tomes manquants.
- Ajouter une nouvelle édition.
- Ajouter un hors-série.
- Actualiser une série.
- Détecter un nouveau tome.
- Modifier une date de sortie.
- Éviter les doublons.

## Lectures
- Passer une œuvre en À lire.
- Passer une œuvre en Lu.
- Attribuer une note.
- Enregistrer un commentaire.
- Ajouter plusieurs lectures.

## Prêts
- Créer un emprunteur.
- Prêter un exemplaire.
- Vérifier son indisponibilité.
- Enregistrer le retour.
- Vérifier l'historique.

## Photographie
- Photographier une couverture.
- Recadrer.
- Effectuer un OCR.
- Scanner un ISBN.
- Proposer plusieurs correspondances.
- Corriger manuellement.
- Ajouter sans reconnaissance.

## Import / export
- Exporter une bibliothèque.
- Restaurer sur un appareil vierge.
- Fusionner deux sauvegardes.
- Détecter les doublons.
- Vérifier les images.
- Vérifier les relations.
- Simuler un fichier corrompu.
- Vérifier qu'une erreur ne laisse pas une base partiellement restaurée.

## Compatibilité
- Tester Android.
- Tester iOS.
- Tester sans Internet.
- Tester après fermeture et redémarrage.
- Tester après migration de base de données.

---

# 15. PLAN DE DÉVELOPPEMENT

Le développement doit suivre les phases suivantes.

PHASE 0 : CONCEPTION
- Architecture.
- Modèle relationnel.
- Interfaces TypeScript.
- Maquettes.
- Dépendances.
- Plan de tests.

PHASE 1 : SOCLE
- Initialisation Expo.
- Navigation.
- SQLite.
- Migrations.
- Stockage des images.

PHASE 2 : CATALOGUE
- Œuvres.
- Éditions.
- Exemplaires.
- Auteurs.
- Éditeurs.
- Séries.
- Recherche.

PHASE 3 : GESTION PERSONNELLE
- Lectures.
- Notes.
- Commentaires.
- Souhaits.
- Prêts.
- Emprunteurs.

PHASE 4 : SUIVI DES SÉRIES
- Références externes.
- Connecteurs bibliographiques.
- Actualisation.
- Détection des nouveaux tomes.
- Détection des manquants.
- Historique.
- Notifications.

PHASE 5 : PHOTOGRAPHIE
- Appareil photo.
- Recadrage.
- OCR.
- Scan ISBN.
- Recherche bibliographique.
- Validation.

PHASE 6 : SAUVEGARDE
- Export ZIP.
- Import ZIP.
- Fusion.
- Restauration.
- Tests de portabilité.

PHASE 7 : FINALISATION
- Tests Android et iOS.
- Optimisation.
- Corrections.
- Documentation.
- Préparation des installations.

---

# 16. MÉTHODE DE TRAVAIL IMPOSÉE À CLAUDE CODE

Tu dois travailler comme un ingénieur logiciel senior.

## Première intervention

Ne commence pas immédiatement à coder.

Commence par :
1. Analyser intégralement ce cahier des charges.
2. Identifier les éventuelles ambiguïtés.
3. Vérifier la faisabilité technique.
4. Vérifier les versions des bibliothèques.
5. Proposer l'architecture détaillée.
6. Concevoir le modèle SQLite.
7. Définir les interfaces TypeScript.
8. Définir les migrations initiales.
9. Identifier les risques techniques.
10. Présenter un plan de réalisation détaillé.

Créer ensuite les documents :
- SPECIFICATIONS.md
- ARCHITECTURE.md
- DATABASE.md
- ROADMAP.md
- TEST_PLAN.md

## Développement

Développer progressivement, phase par phase.

À chaque phase :
- Présenter les objectifs.
- Identifier les fichiers concernés.
- Développer.
- Exécuter les tests.
- Corriger les erreurs.
- Mettre à jour la documentation.
- Présenter les résultats.

Ne pas considérer une fonctionnalité comme terminée sans test.

Ne pas remplacer une vraie fonctionnalité par une maquette ou des données fictives sans le signaler.

Ne pas introduire de backend, d'authentification ou de cloud.

Ne pas ajouter de dépendances inutiles.

Ne pas modifier les choix structurants de l'architecture sans expliquer les conséquences et obtenir validation.

## Gestion du code

Utiliser Git.

Faire des commits cohérents après chaque phase validée.

Ne jamais mélanger les données personnelles de la bibliothèque avec le code source.

Conserver les fichiers de configuration et les instructions de développement dans le dépôt.

## Gestion des évolutions

Ce cahier des charges constitue la référence fonctionnelle.

Toute évolution doit :
- Être identifiée.
- Être documentée.
- Être compatible avec les données existantes.
- Prévoir les migrations nécessaires.
- Ajouter les tests correspondants.

---

# 17. LIVRABLE FINAL ATTENDU

Le projet final doit comprendre :

1. Le code source complet.
2. Une application Android installable.
3. Une application iOS installable.
4. Une base SQLite fonctionnelle.
5. Le système d'import/export.
6. Le système de suivi des séries.
7. Le système de reconnaissance assistée des couvertures.
8. Les tests.
9. La documentation technique.
10. La procédure d'installation et de mise à jour.

L'application doit pouvoir fonctionner durablement sans serveur, sans abonnement et sans compte utilisateur.

FIN DU CAHIER DES SPÉCIFICATIONS.
