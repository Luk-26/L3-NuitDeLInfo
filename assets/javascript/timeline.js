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

// Année sur laquelle la page s'ouvre automatiquement (l'« actualité » du musée)
const ANNEE_ARRIVEE = "2026";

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
 * Trie les événements par année croissante puis par identifiant.
 * @param {Array<{date: string, id: number}>} evenements
 * @returns {Array}
 */
function trierEvenements(evenements) {
    return evenements.slice().sort(function (a, b) {
        const anneeA = parseInt(a.date, 10) || 0;
        const anneeB = parseInt(b.date, 10) || 0;
        return anneeA - anneeB || a.id - b.id;
    });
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

        // On retire les cartes statiques de la maquette avant d'insérer les vraies données.
        conteneur.querySelectorAll("article").forEach(function (carte) {
            carte.remove();
        });

        const entreesArrivee = [];
        trierEvenements(evenements).forEach(function (evenement, index) {
            const carte = creerCarte(evenement, index);
            if (evenement.date === ANNEE_ARRIVEE) {
                entreesArrivee.push(carte);
            }
            conteneur.appendChild(carte);
        });

        // Arrivée directe sur l'actualité (2026) plutôt qu'en haut de la frise.
        ouvrirSurAnnee(entreesArrivee);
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
