/**
 * Lit la valeur d'une métrique pour une période donnée.
 * Tolère un nombre seul (valeur uniquement pour "to") ou un objet { from, to }.
 * Retourne 0 si la valeur est absente ou invalide.
 */
export function readFigure(metric, period) {
    if (typeof metric === "number") {
        return period === "to" ? metric : 0;
    }

    const value = metric?.[period];
    return typeof value === "number" ? value : 0;
}

/**
 * Pourcentage entier arrondi de `part` par rapport à `total`.
 * Retourne 0 si le total est nul ou absent.
 */
export function computePercentage(part, total) {
    if (!total) {
        return 0;
    }

    return Math.round((part * 100) / total);
}

/**
 * Évolution en pourcentage (arrondi) entre `from` et `to`.
 * Retourne null si `from` n'est pas un nombre strictement positif (nul,
 * négatif, null, undefined ou NaN) : l'évolution n'est pas calculable,
 * l'affichage montre alors "-".
 */
export function computeEvolution(from, to) {
    if (!(from > 0)) {
        return null;
    }

    return Math.round(((to - from) * 100) / from);
}
