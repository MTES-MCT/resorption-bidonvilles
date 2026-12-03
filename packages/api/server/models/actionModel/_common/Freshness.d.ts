/** Ligne de fraîcheur d'une action : les dates de mise à jour (en ms) d'une année de métriques, par nature. */
export type FreshnessRow = {
    year: number,
    indicators_updated_at: number | null,
    scolaire_updated_at: number | null,
};

/** Fraîcheur des indicateurs d'une action, aux deux seuils de la règle « à jour » (90 et 180 jours). */
export type IndicatorsFreshness = {
    isUpToDate90Days: boolean,
    isUpToDate180Days: boolean,
};

/** Fraîcheur d'une action : celle de ses indicateurs, et son activité en N-1 (une action inactive est exclue). */
export type ActionFreshness = IndicatorsFreshness & {
    isActivePreviousYear: boolean,
};
