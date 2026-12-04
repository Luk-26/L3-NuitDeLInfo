/**
 * Système de cartes à collectionner (TCG) du Musée de l'Humanité.
 *
 * Chaque événement de database/database.json devient une carte. La rareté
 * découle du niveau d'impact de l'événement :
 *   1 → Commune (fréquente) … 5 → Légendaire (rare).
 *
 * Un booster contient 5 cartes, chacune tirée selon ces probabilités : la
 * rareté décroît donc strictement de l'impact 1 (le plus commun) à l'impact 5.
 * La progression (boosters ouverts, butin par rareté) est conservée dans le
 * localStorage du navigateur.
 */

// Chemins (la page vit dans assets/html/) et réglages du jeu
const CHEMIN_EVENEMENTS = "../../database/database.json";
const IMAGE_PAR_DEFAUT = "../images/cards/placeholder.webp";
const IMPACT_MAX = 5;
const CARTES_PAR_BOOSTER = 5;
const ETOILE_PLEINE = "★";
const ETOILE_VIDE = "☆";
const TENTATIVES_UNICITE = 12;
const CLE_STOCKAGE_BOOSTERS = "musee-tcg-boosters";
const CLE_STOCKAGE_BUTIN = "musee-tcg-butin";
const CLE_STOCKAGE_INVENTAIRE = "musee-tcg-inventaire";
const MESSAGE_VIDE = "Ouvre un booster pour révéler ses cartes.";

/**
 * Définition des raretés, indexées par niveau d'impact.
 * `poids` : probabilité relative d'apparition dans un emplacement normal
 * (le total des poids vaut 100, donc `poids` se lit aussi en pourcentage).
 */
const RARETES = {
    1: { nom: "Commune", classe: "commune", poids: 60 },
    2: { nom: "Peu commune", classe: "peu-commune", poids: 25 },
    3: { nom: "Rare", classe: "rare", poids: 10 },
    4: { nom: "Épique", classe: "epique", poids: 4 },
    5: { nom: "Légendaire", classe: "legendaire", poids: 1 },
};

// Poids de tirage de chaque carte, dérivés de RARETES.
const POIDS_TIRAGE = { 1: 60, 2: 25, 3: 10, 4: 4, 5: 1 };

const etat = {
    cartesParImpact: new Map(),
    cartesParId: new Map(),
    boostersOuverts: 0,
    butin: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    inventaire: {},
    pret: false,
};

const elements = {
    boutonOuvrir: null,
    boutonReinitialiser: null,
    compteur: null,
    grille: null,
    vide: null,
    listeRaretes: null,
    compteursRarete: {},
    inventaire: null,
    inventaireResume: null,
};

/**
 * Ramène un impact dans l'intervalle 1–5 (les données peuvent être des chaînes).
 * @param {string|number} valeur
 * @returns {number}
 */
function normaliserImpact(valeur) {
    const nombre = Math.trunc(Number(valeur));
    if (!Number.isFinite(nombre)) {
        return 1;
    }
    return Math.min(Math.max(nombre, 1), IMPACT_MAX);
}

/**
 * Construit la note sous forme d'étoiles (ex. ★★★☆☆ pour un impact de 3/5).
 * @param {number} impact Note de 1 à 5.
 * @returns {string}
 */
function formerEtoiles(impact) {
    const note = normaliserImpact(impact);
    return ETOILE_PLEINE.repeat(note) + ETOILE_VIDE.repeat(IMPACT_MAX - note);
}

/**
 * Tire un niveau d'impact au hasard selon des poids, en ignorant les impacts
 * absents du jeu de données.
 * @param {Object<number, number>} poids
 * @returns {number|null}
 */
function tirerImpact(poids) {
    const candidats = Object.keys(poids)
        .map(Number)
        .filter(function (impact) {
            const paquet = etat.cartesParImpact.get(impact);
            return poids[impact] > 0 && paquet && paquet.length > 0;
        });

    if (candidats.length === 0) {
        return null;
    }

    const total = candidats.reduce(function (somme, impact) {
        return somme + poids[impact];
    }, 0);

    let seuil = Math.random() * total;
    for (let i = 0; i < candidats.length; i++) {
        seuil -= poids[candidats[i]];
        if (seuil < 0) {
            return candidats[i];
        }
    }
    return candidats[candidats.length - 1];
}

/**
 * Tire une carte d'un niveau d'impact donné, en évitant les doublons du booster
 * tant que c'est possible.
 * @param {number} impact
 * @param {Set<number>} identifiants Cartes déjà présentes dans le booster.
 * @returns {Object|null}
 */
function tirerCarte(impact, identifiants) {
    const paquet = etat.cartesParImpact.get(impact) || [];
    if (paquet.length === 0) {
        return null;
    }

    for (let tentative = 0; tentative < TENTATIVES_UNICITE; tentative++) {
        const carte = paquet[Math.floor(Math.random() * paquet.length)];
        if (!identifiants || !identifiants.has(carte.id)) {
            return carte;
        }
    }

    // Tout le niveau est déjà dans le booster : on accepte un doublon.
    return paquet[Math.floor(Math.random() * paquet.length)];
}

/**
 * Compose un booster : 5 cartes, chacune tirée selon POIDS_TIRAGE.
 * @returns {Array<Object>}
 */
function composerBooster() {
    const cartes = [];
    const identifiants = new Set();

    for (let emplacement = 0; emplacement < CARTES_PAR_BOOSTER; emplacement++) {
        const impact = tirerImpact(POIDS_TIRAGE);
        if (impact === null) {
            break;
        }
        const carte = tirerCarte(impact, identifiants);
        if (carte) {
            cartes.push(carte);
            identifiants.add(carte.id);
        }
    }

    return cartes;
}

/**
 * Adapte un chemin d'image défini depuis la racine du projet pour la page assets/html/booster.html.
 * @param {string} lien
 * @returns {string}
 */
function resoudreLienImage(lien) {
    if (!lien) {
        return IMAGE_PAR_DEFAUT;
    }
    if (lien.indexOf("assets/") === 0) {
        return "../" + lien.slice("assets/".length);
    }
    return lien;
}

/**
 * Crée la carte HTML d'un événement.
 * @param {{nom: string, date: string|number, lienImage: string, desc: string, impact: number, theme?: string}} evenement
 * @param {number} position Position dans le booster (délai d'animation).
 * @returns {HTMLElement}
 */
function creerCarte(evenement, position) {
    const impact = normaliserImpact(evenement.impact);
    const rarete = RARETES[impact];

    const carte = document.createElement("article");
    carte.className = "carte " + rarete.classe;
    carte.setAttribute("data-impact", String(impact));
    carte.setAttribute("aria-label", evenement.nom + " — " + rarete.nom);
    if (carte.style && typeof carte.style.setProperty === "function") {
        carte.style.setProperty("--delai", position * 0.12 + "s");
    }

    const entete = document.createElement("div");
    entete.className = "carte-entete";

    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = rarete.nom;
    entete.appendChild(badge);

    const annee = document.createElement("span");
    annee.className = "annee";
    annee.textContent = evenement.date;
    entete.appendChild(annee);
    carte.appendChild(entete);

    const image = document.createElement("img");
    image.src = resoudreLienImage(evenement.lienImage);
    image.alt = evenement.nom;
    image.loading = "lazy";
    image.decoding = "async";
    carte.appendChild(image);

    const titre = document.createElement("h3");
    titre.textContent = evenement.nom;
    carte.appendChild(titre);

    if (evenement.theme) {
        const theme = document.createElement("p");
        theme.className = "carte-theme";
        theme.textContent = evenement.theme;
        carte.appendChild(theme);
    }

    const description = document.createElement("p");
    description.className = "carte-desc";
    description.textContent = evenement.desc;
    carte.appendChild(description);

    const note = document.createElement("p");
    note.className = "carte-impact";
    note.textContent = formerEtoiles(impact);
    note.title = "Impact : " + impact + "/" + IMPACT_MAX;
    note.setAttribute("aria-label", "Impact : " + impact + " sur " + IMPACT_MAX);
    carte.appendChild(note);

    return carte;
}

/**
 * Affiche un message à la place de la grille de cartes.
 * @param {string} texte
 * @param {boolean} [estErreur]
 */
function afficherMessage(texte, estErreur) {
    elements.vide.textContent = texte;
    elements.vide.className = estErreur ? "vide erreur" : "vide";
    elements.vide.hidden = false;
}

/**
 * Affiche les cartes d'un booster.
 * @param {Array<Object>} cartes
 */
function afficherBooster(cartes) {
    elements.grille.replaceChildren();
    cartes.forEach(function (evenement, position) {
        elements.grille.appendChild(creerCarte(evenement, position));
    });
    elements.vide.hidden = cartes.length > 0;
}

/**
 * Construit la légende des raretés avec un compteur de butin par niveau.
 */
function construireLegende() {
    elements.listeRaretes.replaceChildren();

    for (let impact = 1; impact <= IMPACT_MAX; impact++) {
        const rarete = RARETES[impact];

        const ligne = document.createElement("li");
        ligne.className = "rarete " + rarete.classe;

        const nom = document.createElement("span");
        nom.className = "nom";
        nom.textContent = rarete.nom;
        ligne.appendChild(nom);

        const details = document.createElement("span");
        details.className = "details";
        details.textContent = "impact " + impact + "/" + IMPACT_MAX + " · " + rarete.poids + " %";
        ligne.appendChild(details);

        const butin = document.createElement("span");
        butin.className = "butin";
        butin.textContent = "×0";
        ligne.appendChild(butin);

        elements.compteursRarete[impact] = butin;
        elements.listeRaretes.appendChild(ligne);
    }
}

/**
 * Met à jour le compteur de boosters et le butin affiché.
 */
function mettreAJourCompteurs() {
    if (elements.compteur) {
        elements.compteur.textContent = "Boosters ouverts : " + etat.boostersOuverts;
    }

    for (let impact = 1; impact <= IMPACT_MAX; impact++) {
        const cellule = elements.compteursRarete[impact];
        if (cellule) {
            cellule.textContent = "×" + etat.butin[impact];
        }
    }
}

/**
 * Ajoute les cartes d'un booster à l'inventaire (quantité par carte).
 * @param {Array<{id: number}>} cartes
 */
function ajouterAInventaire(cartes) {
    cartes.forEach(function (carte) {
        const cle = String(carte.id);
        const quantite = parseInt(etat.inventaire[cle], 10);
        etat.inventaire[cle] = (Number.isFinite(quantite) && quantite > 0 ? quantite : 0) + 1;
    });
}

/**
 * Affiche l'inventaire : une ligne par carte obtenue, avec son nom et sa quantité.
 * Les cartes les plus rares apparaissent en premier.
 */
function afficherInventaire() {
    if (!elements.inventaire || !elements.inventaireResume) {
        return;
    }

    const entrees = Object.keys(etat.inventaire)
        .map(function (cle) {
            const carte = etat.cartesParId.get(Number(cle));
            return {
                nom: carte ? carte.nom : "Carte #" + cle,
                impact: carte ? normaliserImpact(carte.impact) : 1,
                quantite: etat.inventaire[cle],
            };
        })
        .sort(function (a, b) {
            return b.impact - a.impact || a.nom.localeCompare(b.nom, "fr");
        });

    elements.inventaire.replaceChildren();

    entrees.forEach(function (entree) {
        const ligne = document.createElement("li");
        ligne.className = "carte-inventaire " + RARETES[entree.impact].classe;
        ligne.setAttribute("data-impact", String(entree.impact));

        const nom = document.createElement("span");
        nom.className = "nom";
        nom.textContent = entree.nom;
        ligne.appendChild(nom);

        const quantite = document.createElement("span");
        quantite.className = "quantite";
        quantite.textContent = "×" + entree.quantite;
        quantite.title = entree.quantite + " obtention" + (entree.quantite > 1 ? "s" : "");
        ligne.appendChild(quantite);

        elements.inventaire.appendChild(ligne);
    });

    if (entrees.length === 0) {
        elements.inventaireResume.textContent = "Aucune carte obtenue pour l'instant.";
        return;
    }

    const total = entrees.reduce(function (somme, entree) {
        return somme + entree.quantite;
    }, 0);
    elements.inventaireResume.textContent =
        "Cartes obtenues : " + total + " · Cartes différentes : " + entrees.length;
}

/**
 * Lit une valeur du localStorage sans faire échouer la page.
 * @param {string} cle
 * @returns {string|null}
 */
function lireStockage(cle) {
    try {
        if (typeof window === "undefined" || !window.localStorage) {
            return null;
        }
        return window.localStorage.getItem(cle);
    } catch (erreur) {
        return null;
    }
}

/**
 * Écrit une valeur dans le localStorage sans faire échouer la page.
 * @param {string} cle
 * @param {string} valeur
 */
function ecrireStockage(cle, valeur) {
    try {
        if (typeof window !== "undefined" && window.localStorage) {
            window.localStorage.setItem(cle, valeur);
        }
    } catch (erreur) {
        console.warn("Boosters : progression non enregistrée.", erreur);
    }
}

/**
 * Supprime une clé du localStorage sans faire échouer la page.
 * @param {string} cle
 */
function supprimerStockage(cle) {
    try {
        if (typeof window !== "undefined" && window.localStorage) {
            window.localStorage.removeItem(cle);
        }
    } catch (erreur) {
        console.warn("Boosters : progression non supprimée.", erreur);
    }
}

/**
 * Restaure la progression enregistrée.
 */
function chargerSauvegarde() {
    const boosters = parseInt(lireStockage(CLE_STOCKAGE_BOOSTERS), 10);
    etat.boostersOuverts = Number.isFinite(boosters) && boosters > 0 ? boosters : 0;

    let butin = {};
    try {
        butin = JSON.parse(lireStockage(CLE_STOCKAGE_BUTIN) || "{}") || {};
    } catch (erreur) {
        butin = {};
    }

    for (let impact = 1; impact <= IMPACT_MAX; impact++) {
        const valeur = parseInt(butin[impact], 10);
        etat.butin[impact] = Number.isFinite(valeur) && valeur > 0 ? valeur : 0;
    }

    let inventaire = {};
    try {
        inventaire = JSON.parse(lireStockage(CLE_STOCKAGE_INVENTAIRE) || "{}") || {};
    } catch (erreur) {
        inventaire = {};
    }

    etat.inventaire = {};
    Object.keys(inventaire).forEach(function (cle) {
        const quantite = parseInt(inventaire[cle], 10);
        if (Number.isFinite(quantite) && quantite > 0) {
            etat.inventaire[cle] = quantite;
        }
    });
}

/**
 * Enregistre la progression.
 */
function sauvegarder() {
    ecrireStockage(CLE_STOCKAGE_BOOSTERS, String(etat.boostersOuverts));
    ecrireStockage(CLE_STOCKAGE_BUTIN, JSON.stringify(etat.butin));
    ecrireStockage(CLE_STOCKAGE_INVENTAIRE, JSON.stringify(etat.inventaire));
}

/**
 * Ouvre un booster : tirage, affichage puis mise à jour de la progression.
 */
function ouvrirBooster() {
    if (!etat.pret) {
        return;
    }

    const cartes = composerBooster();
    if (cartes.length === 0) {
        afficherMessage("Aucune carte n'a pu être tirée. Vérifie le fichier de données.", true);
        return;
    }

    afficherBooster(cartes);

    etat.boostersOuverts += 1;
    cartes.forEach(function (carte) {
        etat.butin[normaliserImpact(carte.impact)] += 1;
    });
    ajouterAInventaire(cartes);
    sauvegarder();
    mettreAJourCompteurs();
    afficherInventaire();
}

/**
 * Remet la collection et le compteur de boosters à zéro.
 */
function reinitialiser() {
    etat.boostersOuverts = 0;
    for (let impact = 1; impact <= IMPACT_MAX; impact++) {
        etat.butin[impact] = 0;
    }
    etat.inventaire = {};
    supprimerStockage(CLE_STOCKAGE_BOOSTERS);
    supprimerStockage(CLE_STOCKAGE_BUTIN);
    supprimerStockage(CLE_STOCKAGE_INVENTAIRE);

    elements.grille.replaceChildren();
    afficherMessage(MESSAGE_VIDE, false);
    mettreAJourCompteurs();
    afficherInventaire();
}

/**
 * Prépare la page : légende, sauvegarde puis chargement des cartes.
 */
async function initialiser() {
    elements.boutonOuvrir = document.getElementById("ouvrir");
    elements.boutonReinitialiser = document.getElementById("reinitialiser");
    elements.compteur = document.getElementById("compteur");
    elements.grille = document.getElementById("grille");
    elements.vide = document.getElementById("vide");
    elements.listeRaretes = document.getElementById("liste-raretes");
    elements.inventaire = document.getElementById("inventaire");
    elements.inventaireResume = document.getElementById("inventaire-resume");

    construireLegende();
    chargerSauvegarde();
    mettreAJourCompteurs();
    afficherInventaire();

    if (elements.boutonReinitialiser) {
        elements.boutonReinitialiser.addEventListener("click", function () {
            const confirmation = typeof window !== "undefined" && typeof window.confirm === "function"
                ? window.confirm("Réinitialiser la collection et le compteur de boosters ?")
                : true;
            if (confirmation) {
                reinitialiser();
            }
        });
    }

    try {
        const reponse = await fetch(CHEMIN_EVENEMENTS);
        if (!reponse.ok) {
            throw new Error("HTTP " + reponse.status);
        }

        const evenements = await reponse.json();
        if (!Array.isArray(evenements)) {
            throw new Error("Le fichier JSON ne contient pas un tableau.");
        }

        const paquets = new Map();
        const parId = new Map();
        evenements.forEach(function (evenement) {
            if (!evenement || !evenement.nom) {
                return;
            }
            const impact = normaliserImpact(evenement.impact);
            const carte = Object.assign({}, evenement, { impact: impact });
            if (!paquets.has(impact)) {
                paquets.set(impact, []);
            }
            paquets.get(impact).push(carte);
            parId.set(Number(carte.id), carte);
        });

        etat.cartesParImpact = paquets;
        etat.cartesParId = parId;
        etat.pret = paquets.size > 0;
        if (!etat.pret) {
            throw new Error("Aucune carte exploitable.");
        }
    } catch (erreur) {
        console.error("Boosters : chargement impossible.", erreur);
        etat.pret = false;
        afficherMessage(
            "Impossible de charger les cartes. Ouvre le site via un serveur HTTP " +
                "(par exemple « python3 -m http.server ») puis recharge la page.",
            true
        );
    }

    // Les noms des cartes ne sont connus qu'après le chargement : second rendu.
    afficherInventaire();

    if (elements.boutonOuvrir) {
        elements.boutonOuvrir.disabled = !etat.pret;
        elements.boutonOuvrir.addEventListener("click", ouvrirBooster);
    }
}

// Le script peut être chargé avant ou après la fin du chargement du DOM.
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialiser);
} else {
    initialiser();
}
