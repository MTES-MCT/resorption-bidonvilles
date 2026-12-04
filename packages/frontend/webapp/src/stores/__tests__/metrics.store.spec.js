import { describe, it, expect, vi, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";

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

import { getNationMetrics } from "@/api/metrics.api";
import { useMetricsStore } from "@/stores/metrics.store";

function buildMetropole() {
    return {
        uid: "metropole",
        level: "nation",
        name: "France métropolitaine",
        metrics: {
            number_of_towns: { from: 8, to: 10 },
            number_of_towns_european_10_and_over: { from: 4, to: 5 },
            number_of_towns_out_of_date: { from: 1, to: 2 },
            number_of_towns_unknown_origin: { from: 0, to: 1 },
            number_of_persons: { from: 90, to: 100 },
            number_of_persons_european_10_and_over: { from: 40, to: 50 },
            number_of_towns_with_water: { from: 3, to: 6 },
            number_of_persons_with_water: { from: 30, to: 60 },
        },
        children: [],
    };
}

describe("metrics.store", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        vi.mocked(getNationMetrics).mockReset();
    });

    describe("load()", () => {
        it("n'appelle getNationMetrics qu'une seule fois avec les dates from et to", async () => {
            const data = [buildMetropole()];
            vi.mocked(getNationMetrics).mockResolvedValue(data);
            const store = useMetricsStore();

            await store.load();

            expect(getNationMetrics).toHaveBeenCalledTimes(1);
            expect(getNationMetrics).toHaveBeenCalledWith(store.from, store.to);
        });

        it("expose les métriques renvoyées par l'API telles quelles", async () => {
            const data = [buildMetropole()];
            vi.mocked(getNationMetrics).mockResolvedValue(data);
            const store = useMetricsStore();

            const result = await store.load();

            expect(store.nationStatus).toBe("loaded");
            expect(store.metrics).toEqual(data);
            expect(result).toEqual(data);
            expect(store.metrics[0].metrics.number_of_towns_with_water).toEqual(
                { from: 3, to: 6 }
            );
            expect(store.hexagoneMetrics.summary.number_of_towns.all).toBe(10);
        });

        it("renseigne l'erreur et repasse le statut à null en cas d'échec", async () => {
            vi.mocked(getNationMetrics).mockRejectedValue({
                user_message: "Échec du chargement",
            });
            const store = useMetricsStore();

            const result = await store.load();

            expect(result).toBeNull();
            expect(store.error).toBe("Échec du chargement");
            expect(store.nationStatus).toBeNull();
        });
    });
});
