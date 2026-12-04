import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

// Les dépendances lourdes sont remplacées par des composants minimaux : seuls
// DonneesStatistiques, Onglets, Tab et le store des onglets sont réels.
function stubFactory(name) {
    return async function factory() {
        const { defineComponent, h } = await import("vue");
        return {
            default: defineComponent({
                name,
                render() {
                    return h("div", { "data-test": name });
                },
            }),
        };
    };
}

vi.mock("@resorptionbidonvilles/ui", async () => {
    const { defineComponent, h } = await import("vue");
    return {
        Button: defineComponent({
            name: "RbButtonStub",
            render() {
                return h("button");
            },
        }),
        ContentWrapper: defineComponent({
            name: "ContentWrapper",
            setup(_, { slots }) {
                return function render() {
                    return h("div", slots.default?.());
                };
            },
        }),
    };
});

vi.mock("../Title.vue", stubFactory("Title"));
vi.mock("../Header.vue", stubFactory("Header"));
vi.mock("../Grille.vue", stubFactory("Grille"));
vi.mock("../EvolutionNationale.vue", stubFactory("EvolutionNationale"));
vi.mock("@/components/Loading/Loading.vue", stubFactory("Loading"));
vi.mock("@/components/ViewError/ViewError.vue", stubFactory("ViewError"));
vi.mock(
    "@/components/ButtonContact/ButtonContact.vue",
    stubFactory("ButtonContact")
);
vi.mock(
    "../../DonneesStatistiquesDepartement/components/header/DonneesStatistiquesDepartementBigFigures.vue",
    stubFactory("DonneesStatistiquesDepartementBigFigures")
);

vi.mock("@/helpers/matomo", () => ({ trackEvent: vi.fn() }));

vi.mock(
    "@/components/DonneesStatistiquesDepartement/DonneesStatistiquesDepartement.sort",
    () => ({
        default: {},
    })
);

vi.mock("@common/helpers/event-bus", async () => {
    const { ref } = await import("vue");
    const bus = ref(new Map());
    return {
        useEventBus: function useEventBus() {
            return { bus, emit: vi.fn() };
        },
    };
});

vi.mock("@/api/metrics.api", () => ({
    getDepartementMetrics: vi.fn(),
    getDepartementMetricsEvolution: vi.fn(),
}));

vi.mock("@/stores/metrics.store", () => ({
    useMetricsStore: function useMetricsStore() {
        return {
            nationStatus: "loaded",
            error: null,
            hexagoneMetrics: null,
            filteredMetrics: [],
            metrics: [],
            load: vi.fn(),
        };
    },
}));

vi.mock("@/stores/user.store", () => ({
    useUserStore: function useUserStore() {
        return { user: { intervention_areas: { is_national: true } } };
    },
}));

import DonneesStatistiques from "../DonneesStatistiques.vue";
import { useDepartementMetricsStore } from "@/stores/metrics.departement.store";

function findTab(wrapper, id) {
    return wrapper.find(`[id="${id}"]`);
}

describe("DonneesStatistiques - onglets", () => {
    let wrapper;
    let store;

    beforeEach(() => {
        setActivePinia(createPinia());
        store = useDepartementMetricsStore();
        wrapper = mount(DonneesStatistiques);
    });

    function hasGrille() {
        return wrapper.find('[data-test="Grille"]').exists();
    }

    function hasEvolution() {
        return wrapper.find('[data-test="EvolutionNationale"]').exists();
    }

    it("affiche le tableau par défaut", () => {
        expect(hasGrille()).toBe(true);
        expect(hasEvolution()).toBe(false);
    });

    it("garde le tableau affiché après un clic hors onglet dans la barre", async () => {
        const barre = findTab(wrapper, "tableau").element.parentElement;
        barre.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        await wrapper.vm.$nextTick();

        expect(hasGrille()).toBe(true);
        expect(hasEvolution()).toBe(false);
    });

    it("affiche l'évolution au clic sur l'onglet Évolution", async () => {
        await findTab(wrapper, "evolution").trigger("click");

        expect(hasEvolution()).toBe(true);
        expect(hasGrille()).toBe(false);
    });

    it("ré-affiche le tableau au retour sur l'onglet Tableau", async () => {
        await findTab(wrapper, "evolution").trigger("click");
        await findTab(wrapper, "tableau").trigger("click");

        expect(hasGrille()).toBe(true);
        expect(hasEvolution()).toBe(false);
    });

    it("replie sur le tableau si le store contient une valeur inattendue", async () => {
        store.activeTab = "summary";
        await wrapper.vm.$nextTick();

        expect(hasGrille()).toBe(true);
        expect(hasEvolution()).toBe(false);
    });
});
