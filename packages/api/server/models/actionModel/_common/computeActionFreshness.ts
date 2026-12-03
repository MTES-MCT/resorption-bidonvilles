import computeIndicatorsFreshness from './computeIndicatorsFreshness';
import isActiveInYear from './isActiveInYear';
import { ActionFreshness, FreshnessRow, IndicatorsFreshness } from './Freshness';

/**
 * Règle « indicateurs à jour » d'une action, partagée par la liste et l'export Excel. Une action inactive en N-1
 * est exclue en entier : ses deux drapeaux « à jour » sont à false.
 */
export default function computeActionFreshness(
    startedAt: number | string | Date,
    endedAt: number | string | Date | null,
    freshnessRows: FreshnessRow[],
    referenceDate: Date,
): ActionFreshness {
    const isActivePreviousYear = isActiveInYear(startedAt, endedAt, referenceDate.getFullYear() - 1);
    const freshness: IndicatorsFreshness = isActivePreviousYear
        ? computeIndicatorsFreshness(freshnessRows, referenceDate)
        : { isUpToDate90Days: false, isUpToDate180Days: false };

    return { isActivePreviousYear, ...freshness };
}
