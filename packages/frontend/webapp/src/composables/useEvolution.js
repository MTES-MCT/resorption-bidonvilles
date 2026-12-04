import { computed, toValue } from "vue";
import { computeEvolution } from "@/utils/metricsFigures";

// Espace insécable (U+00A0) suivie de "%", construite sans caractère littéral
const PERCENT_SUFFIX = `${String.fromCodePoint(0xa0)}%`;

/**
 * Composable d'affichage d'une évolution entre deux valeurs.
 *
 * @param {number | Ref<number> | (() => number)} from Valeur de départ
 * @param {number | Ref<number> | (() => number)} to Valeur d'arrivée
 * @param {object} [options]
 * @param {boolean} [options.higherIsBetter=false] Une hausse est-elle favorable ?
 * @param {{ up: string, down: string }} [options.srLabels] Libellés pour lecteurs d'écran
 * @returns {{
 *   evolution: ComputedRef<number | null>,
 *   wording: ComputedRef<string>,
 *   color: ComputedRef<string>,
 *   iconRotation: ComputedRef<string>,
 *   srLabel: ComputedRef<string>,
 * }}
 */
export function useEvolution(from, to, options = {}) {
    const { higherIsBetter = false, srLabels } = options;

    const evolution = computed(function computeEvolutionValue() {
        return computeEvolution(toValue(from), toValue(to));
    });

    const wording = computed(function computeWording() {
        if (evolution.value === null) {
            return "-";
        }

        const sign = evolution.value >= 0 ? "+" : "-";
        return `${sign}${Math.abs(evolution.value)}${PERCENT_SUFFIX}`;
    });

    const color = computed(function computeColor() {
        if (evolution.value === null || evolution.value === 0) {
            return "bg-G200";
        }

        const isFavorable = higherIsBetter
            ? evolution.value > 0
            : evolution.value < 0;

        return isFavorable
            ? "bg-green200 text-green700"
            : "bg-red200 text-red700";
    });

    const iconRotation = computed(function computeIconRotation() {
        if (evolution.value === null || evolution.value === 0) {
            return "";
        }

        return evolution.value > 0 ? "up" : "down";
    });

    const srLabel = computed(function computeSrLabel() {
        if (!srLabels || evolution.value === null || evolution.value === 0) {
            return "";
        }

        return evolution.value > 0 ? srLabels.up : srLabels.down;
    });

    return { evolution, wording, color, iconRotation, srLabel };
}
