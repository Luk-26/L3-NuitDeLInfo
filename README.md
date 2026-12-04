# Musée de l'Humanité — Chronologie interactive & TCG

> Projet réalisé pour la **Nuit de l'Info 2026** — sujet national n°1 (« Musée 2026 ») et défi **CGI « All in sur l'expérience utilisateur »** (thème : ergonomie et accessibilité).

**Équipe Saint Denis 2** — Lucas GUILLEMAUD, Ady Cabanel.

Le **Musée de l'Humanité** est une frise chronologique interactive qui parcourt 40 ans d'histoire, de **2006 à 2046**, à travers **156 événements** classés par thème et par niveau d'impact. Une seconde page transforme ces événements en **cartes à collectionner (TCG)** : on ouvre des boosters, les cartes les plus rares sont celles des événements les plus marquants, et la collection est conservée dans le navigateur.

Le projet est **100 % statique** (HTML, CSS, JavaScript natifs) : aucune dépendance, aucun outil de build, aucune base de données. Les données vivent dans un unique fichier JSON.

---

## Sommaire

1. [Le défi et notre réponse](#le-défi-et-notre-réponse)
2. [Fonctionnalités](#fonctionnalités)
3. [Démarrage rapide](#démarrage-rapide)
4. [Structure du projet](#structure-du-projet)
5. [Les données](#les-données)
6. [Choix techniques](#choix-techniques)
7. [Références casino](#références-casino)
8. [Perspectives](#perspectives)
9. [Compatibilité et licence](#compatibilité-et-licence)

---

## Le défi et notre réponse

Le défi CGI demandait d'intégrer au projet une fonctionnalité originale inspirée de l'univers du casino : utile, réellement intégrée, exploitant au moins une mécanique de jeu, avec une composante d'intelligence artificielle et **sans argent réel**.

| Attendu par le défi | Notre réponse |
| --- | --- |
| Une fonctionnalité inspirée du casino | Un **jeu de cartes à collectionner** : ouverture de boosters, tirage aléatoire pondéré, raretés, « butin » par rareté et inventaire persistant. |
| Intégrée au projet et utile | La page TCG est alimentée **par les mêmes données** que la frise : chaque événement devient une carte (image, thème, impact). Collectionner récompense l'exploration du contenu. |
| Mécanique détournée de façon originale | La **rareté n'est pas arbitraire** : elle traduit l'importance historique de l'événement (impact 1 → commune, 5 → légendaire). Jouer, c'est relire la chronologie. |
| Aucun argent réel | Aucune monnaie, aucun achat, aucune publicité : le seul « gain » est une carte. |
| Composante d'IA | ⚠️ **Piste identifiée mais non implémentée à ce jour** (voir [Perspectives](#perspectives)). |

## Fonctionnalités

### 1. La chronologie (`index.html`)

- **Frise verticale** générée côté client à partir de `database/database.json` : les cartes alternent à gauche et à droite d'un axe central (CSS pur, `flex` + pseudo-éléments).
- **156 événements** de 2006 à 2046, triés par année puis par identifiant.
- **Ancre « Aujourd'hui »** insérée entre 2026 et 2027 (frontière passé / futur). Au chargement, la page se **centre automatiquement** sur cette ancre ; le défilement est interrompu dès que l'utilisateur interagit (molette, tactile, clavier) et une ancre d'URL est respectée.
- **Filtres par thème** générés dynamiquement (9 thèmes) : boutons `aria-pressed`, masquage des cartes, **rééquilibrage automatique gauche/droite** après filtrage, et message si aucun événement ne correspond.
- **Cartes** : image (`loading="lazy"`, `decoding="async"`), titre, année, thème, description et note d'impact en étoiles.
- La hauteur réelle du `header` est mesurée en JavaScript (`--header-height`) pour que le contenu ne passe jamais dessous, y compris au redimensionnement.

### 2. Le système de cartes (`assets/html/booster.html`)

- **Ouvrir un booster** : 5 cartes tirées au hasard selon des probabilités pondérées.
- **Rareté = impact** : 1 commune → 5 légendaire.
- **Animation de révélation** en cascade (rotation 3D) et reflet animé sur les légendaires, désactivés si `prefers-reduced-motion`.
- **Légende** des raretés avec probabilités et **butin** cumulé par niveau.
- **Inventaire** : une ligne par carte obtenue (nom + « ×N »), triée par rareté puis par nom, avec un résumé (« cartes obtenues / cartes différentes »).
- **Progression conservée** dans le `localStorage` du navigateur (voir [Les données](#les-données)).
- Bouton **Réinitialiser** (avec confirmation) qui purge toute la progression.

### 3. Interface, ergonomie et accessibilité

- **Pastille TCG flottante** en haut à droite (décollée des bords) et **bandeau de pied de page** fixe en bas à gauche (`10dvh`).
- **Barres de défilement personnalisées** : piste transparente, curseur orange translucide (WebKit/Blink et Firefox), thème `color-scheme: dark`.
- **Mise en page responsive** : unités `dvh`, `clamp()`, `grid(auto-fit, minmax())`, points de rupture à 600 px et 480 px.
- **Accessibilité** : `lang="fr"`, titres hiérarchisés, `alt` sur les images, `aria-label` sur les notes d'impact, `aria-pressed` sur les filtres, `aria-live` sur la grille de cartes, titres « visuellement cachés », styles `:focus-visible`, respect de `prefers-reduced-motion`, libellés explicites sur les boutons.
- **Robustesse** : tout le contenu est injecté via `textContent` (aucune injection HTML possible) et un message explicite s'affiche si le JSON ne peut pas être chargé.

---

## Démarrage rapide

### Prérequis

- Un navigateur récent (Chrome/Edge, Firefox, Safari).
- **Un serveur HTTP local** : les pages chargent leurs données avec `fetch()`, or les navigateurs bloquent ces requêtes en `file://` (CORS). Ouvrir `index.html` par double-clic affiche donc un message d'erreur.

### Lancer le projet

```bash
# depuis la racine du dépôt
python3 -m http.server 8000
```

Puis ouvrir **http://localhost:8000/** (chronologie) et **http://localhost:8000/assets/html/booster.html** (TCG).

Équivalents possibles : `npx serve .` (Node), `php -S localhost:8000`, ou tout autre serveur statique. Aucune installation, aucune compilation, aucune variable d'environnement.

## Structure du projet

```
.
├── index.html                    # Chronologie (page d'accueil)
├── README.md
├── LICENSE                       # MIT
├── database/
│   └── database.json             # Les 156 événements (source unique de vérité)
└── assets/
    ├── css/
    │   ├── style.css             # Chronologie, éléments flottants, barres de défilement
    │   └── booster.css           # Page TCG (cartes, raretés, inventaire)
    ├── html/
    │   └── booster.html          # Page « Boosters / collection »
    ├── images/
    │   ├── brandak-footer.png    # Bandeau du pied de page
    │   └── cards/
    │       ├── placeholder.webp  # Image de secours
    │       └── imgCarde001.webp … imgCarde156.webp
    └── javascript/
        ├── timeline.js           # Rendu de la frise, filtres, ancre « Aujourd'hui »
        └── booster.js            # Tirage des boosters, raretés, inventaire
```

Les deux pages sont indépendantes : chaque `.html` charge sa feuille de style et son script, sans bundler ni framework.

## Les données

### Format de `database/database.json`

Un tableau d'objets. Chaque objet = un événement = une carte.

| Champ | Type | Description |
| --- | --- | --- |
| `id` | nombre | Identifiant unique (sert de clé d'inventaire). |
| `nom` | chaîne | Titre de l'événement / nom de la carte. |
| `date` | chaîne | Année au format `"AAAA"` (de `"2006"` à `"2046"`). |
| `lienImage` | chaîne | Chemin relatif de l'illustration (`""` → `placeholder.webp`). |
| `desc` | chaîne | Description affichée sur la carte. |
| `impact` | nombre | 1 à 5 : importance de l'événement, donc **rareté** de la carte. |
| `theme` | chaîne | Thème utilisé par les filtres (et affiché sur la carte). |

Exemple :

```json
{
    "id": 1,
    "nom": "Début de la prise de conscience climatique mondiale",
    "date": "2027",
    "lienImage": "assets/images/cards/imgCarde001.webp",
    "desc": "Dès janvier, une succession de catastrophes climatiques…",
    "impact": 5,
    "theme": "Environnement"
}
```

### Contenu actuel

- **156 événements**, de **2006** (Web social, rapport Stern) à **2046** (bilan des transformations).
- **9 thèmes** : Environnement (42), Société & Éducation (18), Numérique & IA (17), Politique & Géopolitique (17), Énergie (15), Économie & Travail (14), Santé (13), Mobilité (11), Science & Espace (9).
- **Impacts** : 1 → 33, 2 → 12, 3 → 58, 4 → 37, 5 → 16.
- **156 illustrations WebP** plus une image de secours.

### Ajouter un événement

1. Ajouter une entrée dans `database/database.json` avec un `id` **unique**.
2. Déposer l'image dans `assets/images/cards/` et renseigner `lienImage`.
3. C'est tout : la frise le trie par année, les filtres créent le thème s'il est nouveau et le TCG en fait automatiquement une carte de la rareté correspondant à son `impact`.

### Persistance dans le navigateur

La page TCG enregistre la progression dans le `localStorage` (propre au navigateur et au profil, jamais envoyé à un serveur) :

| Clé | Contenu |
| --- | --- |
| `musee-tcg-boosters` | Nombre de boosters ouverts. |
| `musee-tcg-butin` | Nombre de cartes obtenues par niveau d'impact. |
| `musee-tcg-inventaire` | Quantité obtenue pour chaque carte, sous la forme `{ "<id>": quantité }`. |

Le bouton **Réinitialiser** supprime ces trois clés et remet les compteurs à zéro.

## Choix techniques

- **Vanilla JS, zéro dépendance** : temps de chargement minimal, aucun risque de version, code lisible par le jury.
- **Une seule source de données** (`database.json`) partagée par la frise et le TCG : pas de duplication, pas de désynchronisation.
- **Rendu côté client** : le HTML ne contient que la structure ; cartes, filtres et inventaire sont générés en JavaScript.
- **Sécurité** : aucune utilisation de `innerHTML`, tout passe par `textContent` — une donnée corrompue ne peut pas injecter de HTML.
- **Dégradation gracieuse** : si le JSON ou une image manque, un message explicite s'affiche et l'interface reste utilisable.
- **Persistance locale** : `localStorage`, aucune donnée envoyée à un serveur.
- **CSS sans framework** : variables CSS, `grid`, `flex`, `clamp()` et `dvh` pour une mise en page fluide.
- **Accessibilité** prise en compte dès la conception plutôt qu'ajoutée après coup.

## Références casino

Le défi demandait de détourner l'univers du casino ; voici les références assumées :

| Référence | Où / comment |
| --- | --- |
| Jeu de cartes | Toute la page `booster.html` : chaque événement est une carte à collectionner. |
| Boosters / packs | Bouton « Ouvrir un booster » : 5 cartes révélées à chaque ouverture. |
| Hasard et probabilités | Tirage aléatoire **pondéré** : 60 % / 25 % / 10 % / 4 % / 1 % selon l'impact. |
| Raretés | Commune, Peu commune, Rare, Épique, Légendaire, avec couleurs et effets dédiés. |
| Jackpot | Une carte légendaire (impact 5) : ~1 % par carte, reflet animé pour la mettre en valeur. |
| Jetons / butin | Compteur de boosters ouverts et butin cumulé par rareté, conservés d'une visite à l'autre. |
| Collection | Inventaire trié par rareté, avec la quantité de chaque carte obtenue. |

Aucun argent réel, aucune monnaie interne, aucun achat : le jeu ne fait que mettre en scène le contenu du musée.

## Perspectives

- **Composante d'IA** (exigence du défi, encore à intégrer). Pistes cohérentes avec le projet :
  - un **conseiller de booster** qui analyse la collection et recommande quelle carte rechercher ;
  - une **IA qui commente** la carte tirée en reliant l'événement au présent ;
  - un **adversaire qui bluffe** dans un mini-jeu de probabilités ;
  - un **résumé automatique** de l'inventaire.
- **Bonus casino** : page 404 thématisée, easter eggs dans les descriptions, sons d'ouverture, mode aléatoire, avatars.
- **Fonctionnalités** : succès (« collectionner les 156 cartes »), recherche dans l'inventaire, export de la collection.
- **Qualité** : tests automatisés des fonctions de tirage et de rendu, audit d'accessibilité (contrastes, navigation clavier complète).

## Compatibilité et licence

- Navigateurs récents : Chrome/Edge 108+, Firefox 101+, Safari 15.4+ (unités `dvh`, `replaceChildren`, `aspect-ratio`, `color-scheme`).
- La personnalisation des barres de défilement s'appuie sur `::-webkit-scrollbar` (Chromium/Safari) et sur `scrollbar-color` (Firefox).
- Projet sous licence **MIT** — © 2026 Lucas GUILLEMAUD (voir [LICENSE](LICENSE)).
