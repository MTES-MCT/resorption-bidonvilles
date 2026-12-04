<template>
    <section>
        <component
            :is="linkTo ? 'router-link' : 'article'"
            v-bind="linkTo ? { to: linkTo } : {}"
            class="group relative rounded cursor-pointer block py-2 bg-white"
            @click="toggle"
        >
            <!-- Bordure décorative : inset à gauche/droite sans décaler le contenu -->
            <span
                aria-hidden="true"
                class="pointer-events-none absolute inset-y-0 rounded border border-[color:var(--border-default-grey)] group-hover:border-[color:var(--border-active-blue-france)]"
                :class="
                    variant === 'secondary'
                        ? 'left-4 right-4'
                        : variant === 'tertiary'
                        ? 'left-8 right-8'
                        : 'left-0 right-0'
                "
            ></span>
            <div
                class="grid text-right"
                :class="[
                    variant === 'primary'
                        ? 'grid-template'
                        : `grid-template-${variant}`,
                    variant === 'secondary'
                        ? '[&>*:first-child]:pl-4 [&>*:last-child]:pr-4'
                        : '',
                    variant === 'tertiary'
                        ? '[&>*:first-child]:pl-8 [&>*:last-child]:pr-8'
                        : '',
                ]"
            >
                <GrilleCelluleHeader
                    :separator="false"
                    :pl="
                        variant === 'primary'
                            ? 4
                            : variant === 'secondary'
                            ? 0
                            : 2
                    "
                >
                    <span class="mr-4" v-if="variant !== 'tertiary'"
                        ><Icon
                            :icon="collapsed ? 'chevron-right' : 'chevron-down'"
                            class="cursor-pointer"
                            :class="
                                metrics.children?.length > 0 ? '' : 'invisible'
                            "
                    /></span>
                    {{ metrics.name }}</GrilleCelluleHeader
                >
                <GrilleCelluleEvolution>
                    <template v-slot:evolution>
                        <div
                            class="flex h-6 w-full items-center justify-center"
                            :class="townsWithWaterEvolutionColor"
                        >
                            <Icon
                                :class="[
                                    townsWithWaterEvolutionIconRotation,
                                    'fr-mr-1v',
                                ]"
                                icon="arrow-alt-circle-right"
                            />
                            {{ townsWithWaterEvolutionWording }}
                        </div>
                    </template>
                    <template v-slot:figure>
                        <div class="text-center">
                            <div>
                                <span class="fr-sr-only"
                                    >Sites avec accès à l'eau :</span
                                >
                                {{ formatStat(townsWithWaterTo) }}
                                ({{ townsWithWaterPercentage }}&nbsp;%)
                            </div>
                            <span class="block">
                                <span class="fr-sr-only"
                                    >Habitants couverts :</span
                                >
                                <Icon icon="user" class="mr-1" />
                                {{ formatStat(personsWithWaterTo) }}
                                ({{ personsWithWaterPercentage }}&nbsp;%)
                            </span>
                        </div>
                    </template>
                </GrilleCelluleEvolution>
                <GrilleCelluleEvolution>
                    <template v-slot:evolution>
                        <div
                            class="flex h-6 w-full items-center justify-center"
                            :class="populationEvolutionColor"
                        >
                            <Icon
                                :class="[
                                    populationEvolutionIconRotation,
                                    'fr-mr-1v',
                                ]"
                                icon="arrow-alt-circle-right"
                            />
                            {{ populationEvolutionWording }}
                        </div>
                    </template>
                    <template v-slot:figure>
                        {{ formatStat(metrics.metrics.number_of_persons.to) }}
                    </template>
                </GrilleCelluleEvolution>
                <GrilleCelluleEvolution :separator="false">
                    <template v-slot:evolution>
                        <div
                            class="flex h-6 w-full items-center justify-center"
                            :class="townEvolutionColor"
                        >
                            <Icon
                                :class="[townEvolutionIconRotation, 'fr-mr-1v']"
                                icon="arrow-alt-circle-right"
                            />
                            {{ townEvolutionWording }}
                        </div>
                    </template>

                    <template v-slot:figure>
                        {{ formatStat(metrics.metrics.number_of_towns.to) }}
                    </template>
                </GrilleCelluleEvolution>
            </div>
        </component>

        <div
            class="bg-G100"
            :class="variant === 'primary' ? 'py-3' : ''"
            v-if="metrics.children?.length > 0 && !collapsed"
        >
            <GrilleLigne
                v-for="m in metrics.children"
                :key="m.uid"
                class="mt-2"
                :metrics="m"
                :variant="variant === 'primary' ? 'secondary' : 'tertiary'"
                :collapseByDefault="collapseByDefault"
            />
        </div>
    </section>
</template>

<style scoped lang="scss" src="./grid.scss" />

<script setup>
import { computed, toRefs } from "vue";
import { useMetricsStore } from "@/stores/metrics.store";
import formatStat from "@common/utils/formatStat";
import {
    readFigure,
    computePercentage,
    computeEvolution,
} from "@/utils/metricsFigures";

import GrilleCelluleHeader from "./GrilleCelluleHeader.vue";
import GrilleCelluleEvolution from "./GrilleCelluleEvolution.vue";
import { Icon } from "@resorptionbidonvilles/ui";

const props = defineProps({
    metrics: {
        type: Object,
        required: true,
    },
    variant: {
        type: String,
        default: "primary",
    },
    collapseByDefault: {
        type: Boolean,
        required: false,
        default: true,
    },
});
const { metrics, variant, collapseByDefault } = toRefs(props);

const metricsStore = useMetricsStore();
const collapsed = computed(() => {
    const { uid, level } = metrics.value;
    return (
        metricsStore.collapsedStatuses[`${level}-${uid}`] ??
        collapseByDefault.value
    );
});

const linkTo = computed(() => {
    if (metrics.value.level === "departement") {
        return `/visualisation-donnees/departement/${metrics.value.uid}#donnees`;
    }

    return null;
});

function toggle() {
    const { uid, level } = metrics.value;
    metricsStore.collapsedStatuses[`${level}-${uid}`] = !collapsed.value;
}

// on setup l'affichage des variations de population
const populationEvolution = computed(() => {
    if (metrics.value.metrics.number_of_persons.from === 0) {
        return null;
    }
    return Math.round(
        ((metrics.value.metrics.number_of_persons.to -
            metrics.value.metrics.number_of_persons.from) *
            100) /
            metrics.value.metrics.number_of_persons.from
    );
});

const populationEvolutionWording = computed(() => {
    if (populationEvolution.value === null) {
        return "-";
    }

    return `${populationEvolution.value >= 0 ? "+" : "-"}${Math.abs(
        populationEvolution.value
    )}\u00A0%`;
});

const populationEvolutionColor = computed(() => {
    if (populationEvolution.value === null || populationEvolution.value === 0) {
        return "bg-G200";
    } else if (populationEvolution.value > 0) {
        return "bg-red200 text-red700";
    } else {
        return "bg-green200 text-green700";
    }
});

const populationEvolutionIconRotation = computed(() => {
    if (populationEvolution.value === null || populationEvolution.value === 0) {
        return "";
    } else if (populationEvolution.value > 0) {
        return "up";
    } else {
        return "down";
    }
});

const townsWithWaterTo = computed(() =>
    readFigure(metrics.value.metrics.number_of_towns_with_water, "to")
);
const townsWithWaterFrom = computed(() =>
    readFigure(metrics.value.metrics.number_of_towns_with_water, "from")
);
const personsWithWaterTo = computed(() =>
    readFigure(metrics.value.metrics.number_of_persons_with_water, "to")
);

const townsWithWaterPercentage = computed(() =>
    computePercentage(
        townsWithWaterTo.value,
        metrics.value.metrics.number_of_towns.to
    )
);

const personsWithWaterPercentage = computed(() =>
    computePercentage(
        personsWithWaterTo.value,
        metrics.value.metrics.number_of_persons.to
    )
);

const townsWithWaterEvolution = computed(() =>
    computeEvolution(townsWithWaterFrom.value, townsWithWaterTo.value)
);

const townsWithWaterEvolutionWording = computed(() => {
    if (townsWithWaterEvolution.value === null) {
        return "-";
    }

    return `${townsWithWaterEvolution.value >= 0 ? "+" : "-"}${Math.abs(
        townsWithWaterEvolution.value
    )}\u00A0%`;
});

const townsWithWaterEvolutionColor = computed(() => {
    if (
        townsWithWaterEvolution.value === null ||
        townsWithWaterEvolution.value === 0
    ) {
        return "bg-G200";
    }

    return townsWithWaterEvolution.value > 0
        ? "bg-red200 text-red700"
        : "bg-green200 text-green700";
});

const townsWithWaterEvolutionIconRotation = computed(() => {
    if (
        townsWithWaterEvolution.value === null ||
        townsWithWaterEvolution.value === 0
    ) {
        return "";
    }

    return townsWithWaterEvolution.value > 0 ? "up" : "down";
});

// on setup l'affichage des variations de nombre de sites

const townEvolution = computed(() => {
    if (metrics.value.metrics.number_of_towns.from === 0) {
        return null;
    }
    return Math.round(
        ((metrics.value.metrics.number_of_towns.to -
            metrics.value.metrics.number_of_towns.from) *
            100) /
            metrics.value.metrics.number_of_towns.from
    );
});

const townEvolutionWording = computed(() => {
    if (townEvolution.value === null) {
        return "-";
    }

    return `${townEvolution.value >= 0 ? "+" : "-"}${Math.abs(
        townEvolution.value
    )}\u00A0%`;
});

const townEvolutionColor = computed(() => {
    if (townEvolution.value === null || townEvolution.value === 0) {
        return "bg-G200";
    } else if (townEvolution.value > 0) {
        return "bg-red200 text-red700";
    } else {
        return "bg-green200 text-green700";
    }
});

const townEvolutionIconRotation = computed(() => {
    if (townEvolution.value === null || townEvolution.value === 0) {
        return "";
    } else if (townEvolution.value > 0) {
        return "up";
    } else {
        return "down";
    }
});
</script>

<style scoped>
.down {
    transform: rotate(45deg);
}
.up {
    transform: rotate(-45deg);
}
</style>
