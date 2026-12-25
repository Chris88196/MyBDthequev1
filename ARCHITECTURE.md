# ARCHITECTURE.md — Architecture logicielle

Conception validée le 22 décembre 2026. Voir aussi `DATABASE.md`, `ROADMAP.md`, `TEST_PLAN.md`.
Versions relevées sur npm le 22 décembre 2026.

## 1. Faisabilité

| Exigence | Verdict | Conséquence |
|---|---|---|
| Expo, TypeScript, Expo Router, SQLite | Faisable | Les versions retenues se résolvent ensemble |
| Expo Go | Insuffisant | L'OCR exige du code natif : APK autonome dès la phase 1 |
| Recherche sans accents, 10 000 éditions | Faisable | FTS5 activé par défaut dans expo-sqlite |
| Recadrage de couverture | Faisable avec ajout | Sur iOS, l'éditeur d'`expo-image-picker` impose un carré : écran de recadrage maison + `expo-image-manipulator` |
| Scan ISBN en direct | Faisable | `expo-camera`, EAN-13 |
| Scan ISBN sur une photo enregistrée | Android seulement | `scanFromURLAsync` ne lit que les QR codes sur iOS : repli par OCR du texte de l'ISBN |
| OCR local | Faisable avec module natif | Voir §6 |
| Tâche de fond hebdomadaire | Partielle | Moment choisi par l'OS, sans garantie ; indisponible sur simulateur iOS |
| Sauvegarde ZIP volumineuse | Faisable, à prototyper | Traitement en flux obligatoire ; débit inconnu sous Hermes |
| Détection de nouveaux tomes BD | **Incertaine** | Aucune source gratuite ne couvre bien les parutions à venir (§7) |
| iOS installable « sans abonnement » | **Contradiction** | Voir `ROADMAP.md` §3 |

## 2. Versions et dépendances

**Expo SDK 58** (58.1.5, React Native 0.88.2, React 19.3.0). Le SDK 59 existe depuis le
9 décembre 2026 mais porte encore l'étiquette `next` et non `latest`.
Minimum : Android 7, iOS 16.4, Xcode 26.4.

### Imposées par le cahier des charges

`expo-router` 58.1, `expo-sqlite` 58.0, `expo-image` 58.0, `expo-file-system` 58.0,
`expo-camera` 58.0, `expo-image-picker` 58.0, `expo-document-picker` 58.0, `zod` 4.6,
`react-hook-form` 7.94, `@testing-library/react-native` 14.1.

### Ajouts validés (A6)

| Dépendance | Raison | Phase |
|---|---|---|
| `expo-crypto` | UUID et empreintes SHA-256 | 1 |
| `expo-symbols` | Exigé par les onglets natifs d'Expo Router pour les icônes Android | 1 |
| `expo-image-manipulator` | Redimensionnement, vignettes, recadrage | 1 |
| `react-native-gesture-handler`, `react-native-reanimated`, `react-native-worklets` | Fournis par le modèle Expo ; utiles au recadrage | 1 |
| `@hookform/resolvers` | Relie Zod à React Hook Form | 2 |
| `@react-native-community/datetimepicker` | Saisie des dates | 2 |
| `expo-background-task`, `expo-task-manager` | Actualisation en arrière-plan | 4 |
| `expo-notifications` | Notifications **locales** seulement. Embarque la bibliothèque Firebase Messaging sur Android ; aucun jeton push n'est demandé | 4 |
| `expo-secure-store` | Clé API éventuelle, hors base et hors sauvegarde | 4 |
| `fast-xml-parser` | Réponses XML de la BnF | 2 |
| `fflate` | ZIP en flux, JavaScript pur | 1 (prototype), 3 bis |
| `@expo-google-fonts/manrope` | Police de l'identité visuelle, intégrée à l'APK par `expo-font` | 2 |
| `expo-sharing` | Remise du fichier exporté à l'utilisateur | 3 bis |

Développement : `jest` 30, `jest-expo` 58, `test-renderer` 1, `typescript` 6.0,
`eslint-config-expo` 58.

Choix écartés :

- **`expo-dev-client`** : il impose de relier le téléphone au Codespace. L'APK autonome suffit.
- **Vitest** : `jest-expo` est la voie prise en charge par Expo.
- **ORM (Drizzle)** : FTS5, triggers et vues demandent du SQL natif de toute façon.
- **Gestionnaire d'état global** : SQLite est la source de vérité ; un signal d'invalidation
  par domaine suffit à rafraîchir les écrans.
- **FlashList** : `FlatList` d'abord ; à ajouter seulement si la mesure le justifie.

**Node 24 est requis pour le développement.** Le `node:sqlite` de Node 22.15 (version du
Codespace) n'inclut pas FTS5, et `better-sqlite3` 13 n'y fonctionne pas (glibc 2.31).

## 3. Couches

```mermaid
flowchart TB
  UI["Présentation<br/>app/, components/, features/*/ui"] --> UC["Métier<br/>features/*/services"]
  UC --> P["Contrats<br/>interfaces des repositories et services"]
  R["database/repositories"] -.implémente.-> P
  S["services/ OCR, sources, images, ZIP"] -.implémente.-> P
  R --> DB[(SQLite)]
  S --> FS[(Fichiers)]
  S --> NET((Internet))
```

- Un composant n'importe jamais `expo-sqlite` ni un repository : règle ESLint
  `no-restricted-imports`.
- Les services métier reçoivent leurs dépendances par constructeur, assemblées dans
  `src/bootstrap/container.ts`. Ils se testent donc sans téléphone.
- Une opération métier = une transaction. Les appels réseau ont lieu avant la transaction.
- Les fichiers sont écrits avant le commit et supprimés après : un échec laisse au pire un
  fichier orphelin, nettoyé plus tard, jamais une référence cassée.

## 4. Arborescence

```text
modules/
  text-recognition/        module Expo local (Swift, Kotlin)
src/
  app/                     routes uniquement
    _layout.tsx
    index.tsx              accueil : logo et collections
    (tabs)/                index (Accueil), works (Œuvres), series, add, reco
    works/ editions/ series/ loans/ borrowers/ capture/ backup/
  bootstrap/               ouverture de la base, migrations, assemblage
  components/              composants partagés, thème
  features/
    catalog/ series/ reading/ reco/ loans/ capture/ tracking/ backup/ dashboard/
      services/  ui/  schemas.ts
  database/
    client.ts  transaction.ts  migrations/  repositories/  search/
  services/
    ocr/  barcode/  isbn/  images/  archive/  notifications/  background/
    bibliography/          contrat, registre, connectors/
  types/  utils/  constants/
```

Par rapport au §2.3 : `collection`, `editions` et `catalog` sont réunis, car ils partagent
les mêmes entités. `synchronization` et `seriesUpdates` deviennent `tracking`.

## 5. Interfaces principales

```ts
export type UUID = string;
export type IsoDateTime = string;
/** AAAA, AAAA-MM ou AAAA-MM-JJ */
export type PartialDate = string;

export type WorkType = 'BD' | 'MANGA' | 'NOVEL' | 'BOOK' | 'OTHER';
export type EditionType = 'ORIGINAL' | 'REISSUE' | 'OMNIBUS' | 'COLLECTOR' | 'POCKET' | 'OTHER';
export type AuthorRole = 'WRITER' | 'ARTIST' | 'ILLUSTRATOR' | 'TRANSLATOR' | 'AUTHOR' | 'OTHER';
export type PublicationStatus =
  | 'PLANNED' | 'ANNOUNCED' | 'RELEASE_DATE_KNOWN' | 'PUBLISHED' | 'CANCELLED' | 'DISCONTINUED';
export type ReadingStatus = 'TO_READ' | 'READ';
export type Rating = 0 | 0.5 | 1 | 1.5 | 2 | 2.5 | 3 | 3.5 | 4 | 4.5 | 5;

export interface Work {
  id: UUID; title: string; originalTitle: string | null; workType: WorkType;
  description: string | null; genre: string | null; language: string | null;
  createdAt: IsoDateTime; updatedAt: IsoDateTime;
}
export interface Edition {
  id: UUID; workId: UUID; title: string; isbn: string | null; isbn13: string | null;
  publisherId: UUID | null; publicationDate: PartialDate | null;
  readonly publicationYear: number | null; editionType: EditionType;
  pageCount: number | null; format: string | null; language: string | null;
  coverImageId: UUID | null; externalIdentifier: string | null; externalSource: string | null;
  createdAt: IsoDateTime; updatedAt: IsoDateTime;
}
export interface SeriesEntry {
  id: UUID; seriesId: UUID; workId: UUID | null;
  volumeNumber: number | null; volumeNumberEnd: number | null; volumeLabel: string | null;
  sortOrder: number; title: string | null; publicationStatus: PublicationStatus;
  expectedPublicationDate: PartialDate | null; actualPublicationDate: PartialDate | null;
  isSpecialVolume: boolean;
}
export interface SeriesProgress {
  seriesId: UUID; publishedCount: number; ownedCount: number; missingCount: number;
  missingSpecialCount: number; upcomingCount: number;
}

// --- Données
export interface Tx { run(sql: string, params?: (string | number | null)[]): Promise<{ changes: number }> }
export interface TransactionRunner {
  /** `Tx` est exigé par toute méthode d'écriture : oublier la transaction ne compile pas. */
  run<T>(task: (tx: Tx) => Promise<T>): Promise<T>;
}
export interface Page<T> { items: T[]; nextCursor: string | null }
export interface CollectionQuery {
  text?: string; workTypes?: WorkType[]; seriesId?: UUID; authorId?: UUID; publisherId?: UUID;
  readingStatus?: ReadingStatus | 'NONE'; availability?: 'AVAILABLE' | 'LOANED';
  minRating?: Rating; yearFrom?: number; yearTo?: number; genre?: string;
  sort: 'TITLE' | 'SERIES' | 'ADDED_AT' | 'YEAR' | 'RATING'; direction: 'ASC' | 'DESC';
  cursor?: string; limit: number;
}
export interface CollectionItem {
  editionId: UUID; workId: UUID; title: string; seriesName: string | null;
  volumeLabel: string | null; thumbnailPath: string | null; copyCount: number;
  loanedCount: number; readingStatus: ReadingStatus | null; rating: Rating | null;
}
export interface CollectionRepository {
  search(query: CollectionQuery): Promise<Page<CollectionItem>>;
}
export interface DeletionImpact {
  canDelete: boolean;
  blockers: { kind: 'EDITION' | 'COPY' | 'LOAN' | 'READING' | 'WISH' | 'ENTRY'; count: number }[];
}

// --- Sources bibliographiques
export type ConnectorCapability = 'ISBN' | 'TEXT_SEARCH' | 'SERIES_SEARCH' | 'SERIES_VOLUMES';
export interface BibliographicRecord {
  source: string; externalId: string; title: string; seriesTitle: string | null;
  volumeNumber: number | null; volumeLabel: string | null;
  authors: { name: string; role: AuthorRole }[]; publisher: string | null;
  publicationDate: PartialDate | null; isbns: string[]; pageCount: number | null;
  language: string | null; coverUrl: string | null;
}
export type ConnectorError =
  | { kind: 'OFFLINE' } | { kind: 'TIMEOUT' } | { kind: 'QUOTA'; retryAfterSeconds?: number }
  | { kind: 'AUTH' } | { kind: 'INVALID_RESPONSE'; detail: string };
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
export interface BibliographicConnector {
  readonly providerType: string;
  readonly capabilities: ReadonlySet<ConnectorCapability>;
  findByIsbn?(isbn: string, signal: AbortSignal): Promise<Result<BibliographicRecord[], ConnectorError>>;
  search?(q: { title?: string; author?: string; publisher?: string }, signal: AbortSignal):
    Promise<Result<BibliographicRecord[], ConnectorError>>;
  listSeriesVolumes?(externalSeriesId: string, signal: AbortSignal):
    Promise<Result<BibliographicRecord[], ConnectorError>>;
}

// --- Photographie
export interface TextBlock {
  text: string; box: { x: number; y: number; width: number; height: number };
}
export interface TextRecognitionService {
  recognize(imageUri: string): Promise<TextBlock[]>;
}
export interface BarcodeRecognitionService {
  /** Valide la clé et ne retient que les préfixes 978 et 979. */
  toIsbn(rawValue: string): string | null;
}
export interface CoverCaptureService {
  store(sourceUri: string, crop?: TextBlock['box']): Promise<{ imageId: UUID; uri: string }>;
}

// --- Sauvegarde
export type ExportScope = 'FULL_WITH_IMAGES' | 'FULL_WITHOUT_IMAGES' | 'BIBLIOGRAPHIC' | 'PERSONAL';
export interface BackupManifest {
  formatVersion: number; schemaVersion: number; scope: ExportScope; exportedAt: IsoDateTime;
  libraryId: UUID; counts: { works: number; editions: number; copies: number; images: number };
  databaseSha256: string;
}
export interface MergeConflict {
  table: string; localId: UUID; incomingId: UUID;
  reason: 'SAME_ID_DIFFERENT_CONTENT' | 'POSSIBLE_DUPLICATE' | 'CONSTRAINT';
}
export type MergeDecision = 'KEEP_LOCAL' | 'TAKE_INCOMING' | 'KEEP_BOTH';
export interface BackupService {
  export(scope: ExportScope, onProgress: (ratio: number) => void): Promise<{ uri: string }>;
  inspect(uri: string): Promise<BackupManifest>;
  restore(uri: string): Promise<void>;
  planMerge(uri: string): Promise<{ additions: number; conflicts: MergeConflict[] }>;
  merge(uri: string, decisions: ReadonlyMap<UUID, MergeDecision>): Promise<void>;
}
```

**Archives** : l'écriture utilise `fflate` ; la lecture passe par la table centrale du ZIP
(`src/services/archive/zipReader.ts`), car la lecture en flux de `fflate` recherche les
limites de fichiers octet par octet et était nettement plus lente à l'essai.

## 6. Photographie et OCR

Aucune bibliothèque OCR officielle n'existe chez Expo. Proposition : un petit module Expo
local derrière `TextRecognitionService`.

| Option | iOS | Android | Remarque |
|---|---|---|---|
| **Module local (recommandé)** | Vision d'Apple | ML Kit, modèle embarqué | Deux fichiers natifs à maintenir, hors ligne dès l'installation |
| `expo-text-extractor` 2.0 | Vision | ML Kit via Play Services | Modèle téléchargé par Play Services : contraire au « hors ligne » au premier usage |
| `rn-mlkit-ocr` 0.4 | ML Kit | ML Kit, embarquable | Ajoute aussi ML Kit et sa télémétrie sur iOS |

**Point de confidentialité** : ML Kit traite les images sur l'appareil, mais Google indique
que la bibliothèque lui envoie des métriques de performance et d'utilisation. C'est en
tension avec le §13.2. Voir l'arbitrage A4 de `ROADMAP.md`.

Chaîne : capture → recadrage → JPEG 1 200 px + vignette 300 px → OCR → extraction (ISBN,
tome, éditeurs connus ; le plus grand texte est candidat titre) → recherche → choix → fiche
modifiable. Chaque étape peut échouer sans bloquer la saisie manuelle ni perdre la photo.

**Lecture de l'ISBN (A14, en service)** : `src/services/ocr/isbnPhoto.ts` photographie, lit le
code-barres, à défaut le texte, puis efface la photo, même après un échec. Elle ne passe ni par la galerie ni par la bibliothèque. Si
Android ferme l'application pendant la prise de vue, le cache est vidé au démarrage suivant.
`src/services/isbn/findIsbn.ts` ne retient qu'un numéro dont la clé de contrôle est juste.
Un numéro qui suit le mot ISBN mais dont la clé est fausse est proposé à la correction. Essai sur émulateur
avec 14 photos fabriquées : ML Kit lit un texte de 11 pixels de haut, tourné ou penché, mais pas un texte flou
ou très pâle. Agrandir, réduire, tourner ou contraster la photo n'en a sauvé aucune : inutile de le refaire.

## 7. Sources bibliographiques

Essais réels du 22 décembre 2026, peu nombreux : ils indiquent une tendance, pas un taux de
couverture.

| Source | Constat | Rôle proposé |
|---|---|---|
| **BnF, API SRU** | Sans clé. Notice « Blacksad » avec ISBN, série, tome et rôles des auteurs. `bib.fuzzyISBN` trouve ISBN-10, ISBN-13 et EAN, alors que `bib.isbn` avec l'ISBN-13 échoue sur une notice de 2006. Couvertures pour une partie des notices (`/couverture`). Catalogue en transition (Noemi) en 2026 | Principale pour l'ISBN |
| **Wikidata** | Sans clé. Blacksad : 7 tomes numérotés ; Thorgal : 42 éléments. Une série testée (Lanfeust de Troy) sans résultat, homonymes fréquents | Liste des tomes, validation obligatoire |
| **Open Library** | Sans clé, 1 requête/s. Rien trouvé pour l'ISBN français testé. Déconseillée par l'éditeur comme socle de service tiers | Complément, couvertures |
| **Google Books** | API actuelle : appel sans clé refusé (erreur 429). Ancien flux public `books/feeds/volumes` : répond sans clé | Secours pour l'ISBN |
| **Amazon, images** | Adresse par ISBN-10, non documentée | Dernier recours pour la couverture |
| **Bedetheque / BDGest** | Aucune API publique trouvée | Exclue : pas de scraping sans accord écrit |

Conséquence : le suivi trouvera surtout des tomes **déjà parus**, parfois avec retard. Les
annonces reposeront en grande partie sur la saisie manuelle.

Règles : délai d'attente, une requête à la fois par source, cache, arrêt sur 429.
Dans la recherche par ISBN (`src/services/lookup`), la BnF est prioritaire ; Google Livres prend le
relais si elle ne connaît pas le livre ou ne répond pas ; Open Library complète. La couverture vient de
la première source qui en a une : BnF, Open Library, puis Amazon. Ce qui est trouvé remplace la saisie,
couverture comprise ; ce qui ne l'est pas la laisse intacte.

Essai du 23 décembre 2026 sur 30 ISBN français tirés du catalogue BnF : fiche dans l'ancien flux public
de Google pour 26 (3 des 4 autres : refus passager 403), dans Open Library pour 7. Couverture chez Amazon
pour les 28 ISBN en 978, dans Open Library pour 4, à la BnF pour 4 des 15 qu'elle a eu le temps de traiter
avant de cesser de répondre. Ni l'ancien flux de Google ni l'adresse d'image d'Amazon ne sont garantis :
s'ils disparaissent, la recherche continue sans eux. Les livres en 979 n'ont pas d'image chez Amazon.

Google est interrogé à une seconde adresse si la première refuse (0.7.0).

**Mises à jour en tâche de fond** (0.16.0, `src/features/updates`) : `updater.ts` traite une file d'œuvres puis de séries, une à
la fois. Il vit dans le conteneur, pas dans un écran : changer d'écran ne l'arrête pas. La file et la position sont gardées dans
`app_settings`, donc la mise à jour reprend après une fermeture. Android suspend les attentes de l'application hors de
l'écran : un essai coupé pendant une absence est refait au retour. Quatre échecs de suite signalent une connexion perdue :
reprise au retour dans Bulleo.
- *Œuvres* : `fillGaps` ne remplit que les champs vides ; une série déjà connue sous un nom voisin est réutilisée. Une fiche
  ouverte pendant ce temps n'efface rien à l'enregistrement : `mergeEdit` n'écrit que les champs modifiés à la main.
- *Rythme* (`patient.ts`) : un délai par source, et l'attente que la source réclame (`Retry-After`). « Sans réponse » est
  distingué de « introuvable », et se relance à part. Après trois demandes de suite sans réponse, ou des refus répétés, la source
  est laissée de côté 5 minutes : une panne ne ralentit pas toutes les œuvres suivantes.
- *Couverture* : Open Library par ISBN passe après Amazon, car elle est limitée à 100 demandes par 5 minutes. Elle reste utile : elle a
  parfois la couverture d'un livre que son catalogue ne connaît pas.
- *Écrans* : prévenus toutes les 3 secondes au plus, pour ne pas relire la base à chaque œuvre.
- *Mesures du 25 décembre 2026, depuis le Codespace* : avec une adresse de contact, Wikipédia accepte 60 demandes en 30 s et
  Open Library 25 en 9 s, sans refus ; sans adresse, Wikipédia refuse après une dizaine.

**Mise à jour des séries** (0.8.0, `seriesLookup.ts`) : lancée depuis les Paramètres ou après un import, série par série.
- *Nombre d'albums* : fiche de l'article de Wikipédia en français qui porte exactement le nom de la série, à
  l'article près (« Une aventure d'Astérix » = « Astérix »). À défaut, plus grand tome connu de la BnF, qui peut
  être en retard : ce nombre ne fait jamais baisser celui déjà enregistré.
- *Vignette* : couverture du premier tome qui en a une (BnF, Open Library, Amazon), puis photo de Wikipédia. Sans
  vignette, l'application montre la couverture du premier livre possédé. Une vignette existante est toujours gardée.
- *Limites mesurées le 23 décembre 2026* : Wikipédia refuse les demandes trop rapprochées (erreur 429) ; la BnF met
  de 3 à plus de 30 secondes pour 100 notices. Elle n'est donc interrogée que s'il manque quelque chose. Relancer
  la mise à jour complète ce qui a manqué.

Depuis la 0.9.0, un nombre d'albums corrigé à la main n'est plus jamais remplacé, et l'adresse de l'article de
Wikipédia est gardée, même quand son nombre d'albums n'est pas clair.

Une image reçue n'est gardée que si c'est un JPEG, un PNG ou un WebP : la BnF envoie parfois un TIFF.

Seuls un ISBN, un titre, un auteur, un éditeur ou un identifiant de série sont envoyés.
L'en-tête `User-Agent` nomme l'application. L'adresse de contact saisie dans les Paramètres, facultative, y est ajoutée pour
Wikipédia et Open Library seulement ; elle n'est ni dans le code ni dans l'APK.

Décision automatique : identifiant externe déjà connu → mise à jour ; identifiant de série
validé **et** numéro absent → ajout ; tout le reste → `sync_candidates`.

**Reco** (0.14.0, `src/features/reco`) : l'application n'appelle aucune IA. `request.ts` écrit la demande, partagée par le
menu d'Android ; `answer.ts` lit la réponse dans le presse-papiers, une ligne « Titre | Série | Auteurs | Raison » par
œuvre ; `checkProposal.ts` cherche chaque œuvre dans les catalogues ci-dessus, car une IA peut en inventer et ne donne pas
d'ISBN. Pour une série, seul le premier tome est accepté. Les dernières propositions de chaque collection sont gardées dans
`app_settings`. Essai du 24 décembre 2026, collection fictive : 40 propositions sur 40 retrouvées, en 16 à 18 s pour dix.

**Listes à sections** (0.16.0, `SectionedList`) : le dépôt compte les éléments de chaque section, et l'écran ne lit que la partie
affichée. Un accès rapide commence une nouvelle liste au début de la section, puis la complète vers le haut : la position est
juste quelle que soit la hauteur des lignes. Le nom de famille est calculé par `authorKey.ts`.

**Import et export d'une collection** (0.15.0, `src/features/transfer`) : trois formats, relus sans perte. CSV à
points-virgules et fichier plat à tabulations partagent `delimited.ts` ; le JSON porte `application` et `version`. Le format
est reconnu au contenu, pas à l'extension. `planImport.ts` écarte les doublons, puis `catalog.addAll` ajoute tout en une
transaction, ou rien. Les couvertures, le nombre d'albums et la vignette des séries ne sont pas dans le fichier : ce n'est
pas la sauvegarde complète du §9.

## 8. Actualisation

`TrackingService.refreshDue()` est le point d'entrée unique, appelé à la main, à l'ouverture
et par la tâche de fond. Une série est due si `last_checked_at` dépasse la fréquence choisie
(7 jours par défaut). Chaque série est validée séparément : une interruption par l'OS ne perd
que la série en cours. La vérification à l'ouverture est le mécanisme fiable ; la tâche de
fond est un bonus.

## 9. Stockage et sauvegarde

```text
<Documents>/libraries/<uuid>/library.db
<Documents>/libraries/<uuid>/covers/        originaux, sauvegardés
<Cache>/thumbnails/                         recréées à la demande
```

Un pointeur indique la bibliothèque active, dans une petite base séparée
(`expo-sqlite/kv-store`).

**Restauration atomique** : contrôle de l'archive → sauvegarde préalable → import dans un
*nouveau* dossier → contrôles d'intégrité → bascule du pointeur → suppression ultérieure de
l'ancien dossier. Avant la bascule, la bibliothèque courante n'est jamais modifiée.

**Fusion** : plan calculé sans écriture, conflits présentés, puis une seule transaction. Une
suppression locale n'est pas tracée : fusionner une ancienne sauvegarde peut
faire réapparaître des éléments supprimés, ce que l'écran signale.

**Portées** : « intégral » = toutes les données sans images ; « complet » = avec images.
L'export personnel inclut l'identité minimale des œuvres et éditions, sans quoi il serait
inexploitable. Seuls les exports complets ou intégraux sont restaurables ; les autres ne
peuvent qu'être fusionnés.

**Contrôles d'archive** : liste blanche de chemins (`manifest.json`, `database.json`,
`metadata/`, `covers/<uuid>.<ext>`), refus de `..` et des chemins absolus, taille
décompressée comptée pendant la lecture, validation Zod, SHA-256, `foreign_key_check`.

## 10. Écrans

**Depuis la 0.11.0 (A21)** : l'accueil est une page à part, affichée à chaque lancement, où l'on choisit une collection.
Les onglets Œuvres, Séries et Reco n'affichent qu'elle ; les Paramètres sont communs. La collection ouverte est gardée
en mémoire par `CurrentCollectionProvider`, jamais enregistrée. La proposition d'origine ci-dessous est conservée pour
mémoire.

Le §11.1 fixe cinq onglets et le §11.2 décrit un accueil qui n'a pas d'onglet. Proposition :
l'accueil est l'en-tête repliable de l'onglet Collection.

```text
+--------------------------+   +--------------------------+
| Bulleo                   |   | Séries      [Suivies v]  |
| 412 œuvres  430 éd.      |   | Blacksad         6/7     |
| 12 manquants  3 prêts    |   | [=========== ] 1 manque  |
| Nouveautés >             |   | Thorgal          40/42   |
| [ Rechercher...  ] [Filtre]  | [=========== ] 2 manquent|
| [img] [img] [img]        |   | À venir (2) >            |
| [img] [img] [img]        |   | À valider (1) >          |
+--------------------------+   +--------------------------+
| Coll Séries + Souh. Param|   | Coll Séries + Souh. Param|
+--------------------------+   +--------------------------+

+--------------------------+   +--------------------------+
| < Fiche d'édition        |   | Ajouter                  |
| [couv]  Âme rouge        |   | [ Scanner un ISBN      ] |
|         Blacksad, T3     |   | [ Photographier        ] |
|         Dargaud, 2006    |   | [ Rechercher en ligne  ] |
| Lu   ****+   Noter       |   | [ Saisir à la main     ] |
| Exemplaires (1)  Prêter  |   |                          |
| Historique des prêts >   |   | Hors ligne : recherche   |
| Autres éditions >        |   | en ligne indisponible    |
+--------------------------+   +--------------------------+
```

Les prêts actifs s'ouvrent depuis le compteur de l'accueil et depuis Paramètres.
Ces schémas fixent la structure ; le style visuel sera proposé en phase 1.
