/**
 * Chargement de la chronologie du Musée de l'Humanité.
 *
 * Lit chaque entrée de database/database.json et génère une carte (<article>)
 * dans le <main> de index.html, en alternant les cartes à gauche et à droite
 * de l'axe vertical (voir assets/css/style.css).
 */

// Chemins et constantes du rendu
const CHEMIN_EVENEMENTS = "database/database.json";
const IMAGE_PAR_DEFAUT = "assets/images/cards/placeholder.webp";
const IMPACT_MAX = 5;
const ETOILE_PLEINE = "★";
const ETOILE_VIDE = "☆";
const ANNEE_PIVOT_FUTUR = 2027;
const ID_ANCRE_AUJOURDHUI = "aujourdhui";
const LIBELLE_ANCRE_AUJOURDHUI = "Aujourd'hui";

/**
 * Construit la note sous forme d'étoiles (ex. ★★★☆☆ pour un impact de 3/5).
 * @param {number} impact Note de 1 à 5.
 * @returns {string}
 */
function formerEtoiles(impact) {
    const note = Math.min(Math.max(Math.trunc(impact) || 0, 0), IMPACT_MAX);
    return ETOILE_PLEINE.repeat(note) + ETOILE_VIDE.repeat(IMPACT_MAX - note);
}

/**
 * Crée la carte d'un événement.
 * @param {{nom: string, date: string, lienImage: string, desc: string, impact: number}} evenement
 * @param {number} index Position dans la chronologie (pour l'alternance gauche/droite).
 * @returns {HTMLElement}
 */
function creerCarte(evenement, index) {
    const carte = document.createElement("article");
    carte.className = index % 2 === 0 ? "left" : "right";

    const image = document.createElement("img");
    image.src = evenement.lienImage || IMAGE_PAR_DEFAUT;
    image.alt = evenement.nom;
    image.loading = "lazy";
    image.decoding = "async";
    carte.appendChild(image);

    const titre = document.createElement("h2");
    titre.textContent = evenement.nom;
    carte.appendChild(titre);

    const date = document.createElement("p");
    const dateItalique = document.createElement("em");
    dateItalique.textContent = evenement.date;
    date.appendChild(dateItalique);
    carte.appendChild(date);

    const description = document.createElement("p");
    description.className = "description";
    description.textContent = evenement.desc;
    carte.appendChild(description);

    const note = document.createElement("p");
    note.textContent = formerEtoiles(evenement.impact);
    note.title = "Impact : " + evenement.impact + "/" + IMPACT_MAX;
    note.setAttribute("aria-label", "Impact : " + evenement.impact + " sur " + IMPACT_MAX);
    carte.appendChild(note);

    return carte;
}

/**
 * Extrait l'année d'une date (nombre, chaîne « AAAA », « JJ-MM-AAAA », etc.).
 * @param {string|number} date
 * @returns {number}
 */
function extraireAnnee(date) {
    if (typeof date === "number" && Number.isFinite(date)) {
        return Math.trunc(date);
    }
    const texte = String(date || "");
    const matchAnnee4 = texte.match(/(?:^|\D)(-?\d{4})(?:\D|$)/);
    if (matchAnnee4) {
        return parseInt(matchAnnee4[1], 10);
    }
    return parseInt(texte, 10) || 0;
}

/**
 * Trie les événements par année croissante puis par identifiant.
 * @param {Array<{date: string|number, id: number}>} evenements
 * @returns {Array}
 */
function trierEvenements(evenements) {
    return evenements.slice().sort(function (a, b) {
        const anneeA = extraireAnnee(a.date);
        const anneeB = extraireAnnee(b.date);
        return anneeA - anneeB || a.id - b.id;
    });
}

/**
 * Crée l'ancre visible marquant « Aujourd'hui » entre 2026 et 2027 sur la frise.
 * @returns {HTMLElement}
 */
function creerAncreAujourdhui() {
    const ancre = document.createElement("div");
    ancre.id = ID_ANCRE_AUJOURDHUI;
    ancre.className = "ancre-aujourdhui";
    ancre.setAttribute("role", "separator");
    ancre.setAttribute("aria-label", LIBELLE_ANCRE_AUJOURDHUI);

    const libelle = document.createElement("span");
    libelle.textContent = LIBELLE_ANCRE_AUJOURDHUI;
    ancre.appendChild(libelle);

    return ancre;
}

/**
 * Fait défiler la page pour placer l'ancre au milieu de la zone visible.
 * @param {HTMLElement} ancre
 */
function centrerSurAncre(ancre) {
    if (window.location.hash && window.location.hash !== "#" + ID_ANCRE_AUJOURDHUI) {
        return;
    }
    if ("scrollRestoration" in history) {
        history.scrollRestoration = "manual";
    }

    let utilisateurAInteragi = false;
    const marquerInteraction = function () {
        utilisateurAInteragi = true;
    };
    ["wheel", "touchstart", "pointerdown", "keydown"].forEach(function (typeEvenement) {
        window.addEventListener(typeEvenement, marquerInteraction, {
            once: true,
            passive: true,
        });
    });

    const positionner = function () {
        if (utilisateurAInteragi) {
            return;
        }
        const rect = ancre.getBoundingClientRect();
        const header = document.querySelector("header");
        const hautHeader = header ? header.offsetHeight : 0;
        const hauteurVisible = window.innerHeight - hautHeader;
        const cibleY =
            window.scrollY +
            rect.top -
            hautHeader -
            (hauteurVisible - rect.height) / 2;

        window.scrollTo(0, Math.max(0, cibleY));
    };

    requestAnimationFrame(positionner);
    if (document.readyState !== "complete") {
        window.addEventListener("load", positionner, { once: true });
    }
}

/**
 * Affiche un message d'information ou d'erreur dans la chronologie.
 * @param {HTMLElement} conteneur
 * @param {string} texte
 */
function afficherMessage(conteneur, texte) {
    const message = document.createElement("p");
    message.className = "message";
    message.textContent = texte;
    conteneur.appendChild(message);
}

/**
 * Fait défiler la page jusqu'à une entrée de l'année d'arrivée (2026),
 * afin que le visiteur commence sa visite à l'« actualité » du musée.
 * @param {HTMLElement[]} entrees Cartes correspondant à l'année d'arrivée.
 */
function ouvrirSurAnnee(entrees) {
    if (!entrees.length) {
        return;
    }

    // « une des entrées » : tirage au sort si l'année en compte plusieurs.
    const cible = entrees[Math.floor(Math.random() * entrees.length)];

    const defiler = function () {
        cible.scrollIntoView({ behavior: "smooth", block: "center" });
    };

    // On attend la fin du chargement (les images changent la hauteur des cartes)
    // pour ne pas atterrir à côté de la carte visée.
    if (document.readyState === "complete" || typeof window === "undefined") {
        defiler();
    } else {
        window.addEventListener("load", defiler, { once: true });
    }
}

/**
 * Récupère les événements du JSON et les injecte dans le <main>.
 */
async function chargerChronologie() {
    const conteneur = document.querySelector("main");
    if (!conteneur) {
        console.error("Chronologie : aucun élément <main> trouvé dans la page.");
        return;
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

        // On retire les cartes statiques de la maquette et une éventuelle ancre précédente.
        conteneur.querySelectorAll("article, .ancre-aujourdhui").forEach(function (element) {
            element.remove();
        });

        const ancre = creerAncreAujourdhui();
        let ancreInseree = false;

        trierEvenements(evenements).forEach(function (evenement, index) {
            if (!ancreInseree && extraireAnnee(evenement.date) >= ANNEE_PIVOT_FUTUR) {
                conteneur.appendChild(ancre);
                ancreInseree = true;
            }
            conteneur.appendChild(creerCarte(evenement, index));
        });

        if (!ancreInseree) {
            conteneur.appendChild(ancre);
        }

        centrerSurAncre(ancre);
    } catch (erreur) {
        console.error("Impossible de charger la chronologie :", erreur);
        afficherMessage(
            conteneur,
            "Impossible de charger les événements. Ouvrez le site via un serveur HTTP " +
            "(par exemple « python3 -m http.server ») puis rechargez la page."
        );
    }
}

// Le script peut être chargé avant ou après la fin du chargement du DOM.
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", chargerChronologie);
} else {
    chargerChronologie();
}
