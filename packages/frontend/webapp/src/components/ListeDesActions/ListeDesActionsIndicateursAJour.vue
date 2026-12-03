<template>
    <ul
        v-if="statistics.dihal.total > 0 || statistics.sixMonths.total > 0"
        class="fr-raw-list fr-mb-0"
    >
        <li v-if="statistics.dihal.total > 0">
            <DsfrBadge
                :type="badges.dihal.variant"
                :label="badges.dihal.label"
                noIcon
                small
            />
            des actions actives en {{ previousYear }}, financées par la DIHAL
            ont des indicateurs mis à jour depuis moins de 3 mois ({{
                formatActionsCount(statistics.dihal)
            }}
            en {{ previousYear }})
        </li>
        <li v-if="statistics.sixMonths.total > 0">
            <DsfrBadge
                :type="badges.sixMonths.variant"
                :label="badges.sixMonths.label"
                noIcon
                small
            />
            des actions actives en {{ previousYear }} ont des indicateurs mis à
            jour dans les 6 derniers mois ({{
                formatActionsCount(statistics.sixMonths)
            }}
            en {{ previousYear }})
        </li>
    </ul>
</template>

<script setup>
import pluralize from "@/utils/pluralize";

/**
 * Formate « N action(s) sur M active(s) » avec les accords du français :
 * 0 et 1 restent au singulier.
 *
 * @param {{ updated: number, total: number }} count Numérateur et dénominateur
 * @returns {string} Par exemple « 1 action sur 2 actives »
 */
function formatActionsCount({ updated, total }) {
    return `${updated} ${pluralize(
        updated,
        "action",
        "actions"
    )} sur ${total} ${pluralize(total, "active", "actives")}`;
}

defineProps({
    statistics: {
        type: Object,
        required: true,
    },
    badges: {
        type: Object,
        required: true,
    },
    previousYear: {
        type: Number,
        required: true,
    },
});
</script>
