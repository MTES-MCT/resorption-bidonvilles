import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

vi.mock("@resorptionbidonvilles/ui", async () => {
    const { defineComponent, h } = await import("vue");
    return {
        Icon: defineComponent({
            name: "IconStub",
            render() {
                return h("i", { "data-test": "icon" });
            },
        }),
    };
});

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
    getNationMetrics: vi.fn(),
    getNationMetricsEvolution: vi.fn(),
}));

import GrilleLigne from "../GrilleLigne.vue";

function buildMetrics(waterFrom, waterTo) {
    return {
        uid: "75",
        level: "region",
        name: "Zone test",
        children: [],
        metrics: {
            number_of_persons: { from: 100, to: 100 },
            number_of_towns: { from: 10, to: 10 },
            number_of_towns_with_water: { from: waterFrom, to: waterTo },
            number_of_persons_with_water: { from: 50, to: 50 },
        },
    };
}

describe("GrilleLigne - pastille d'évolution de l'accès à l'eau", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
    });

    function findWaterPill(wrapper) {
        // la première cellule d'évolution du tableau est celle de l'eau
        return wrapper.find("div.px-2 > div");
    }

    function mountWith(waterFrom, waterTo) {
        return mount(GrilleLigne, {
            props: { metrics: buildMetrics(waterFrom, waterTo) },
        });
    }

    it("affiche une hausse en vert avec un libellé masqué d'amélioration", () => {
        const pill = findWaterPill(mountWith(10, 11));

        expect(pill.classes()).toContain("bg-green200");
        expect(pill.classes()).not.toContain("bg-red200");
        expect(pill.find(".fr-sr-only").text()).toBe(
            "Amélioration de l'accès à l'eau :"
        );
        expect(pill.text()).toContain("+10");
    });

    it("affiche une baisse en rouge avec un libellé masqué de dégradation", () => {
        const pill = findWaterPill(mountWith(10, 9));

        expect(pill.classes()).toContain("bg-red200");
        expect(pill.classes()).not.toContain("bg-green200");
        expect(pill.find(".fr-sr-only").text()).toBe(
            "Dégradation de l'accès à l'eau :"
        );
    });

    it("affiche une pastille grise sans libellé masqué quand l'évolution est nulle", () => {
        const pill = findWaterPill(mountWith(10, 10));

        expect(pill.classes()).toContain("bg-G200");
        expect(pill.find(".fr-sr-only").exists()).toBe(false);
    });
});
