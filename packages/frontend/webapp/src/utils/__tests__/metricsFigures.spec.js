import { describe, it, expect } from "vitest";
import {
    readFigure,
    computePercentage,
    computeEvolution,
} from "@/utils/metricsFigures";

describe("metricsFigures", () => {
    describe("readFigure()", () => {
        it("retourne le nombre pour la période 'to' quand la métrique est un nombre", () => {
            expect(readFigure(12, "to")).toBe(12);
        });

        it("retourne 0 pour la période 'from' quand la métrique est un nombre", () => {
            expect(readFigure(12, "from")).toBe(0);
        });

        it("retourne la valeur de la période quand la métrique est un objet { from, to }", () => {
            const metric = { from: 3, to: 8 };
            expect(readFigure(metric, "from")).toBe(3);
            expect(readFigure(metric, "to")).toBe(8);
        });

        it("retourne 0 quand la métrique est absente, null ou undefined", () => {
            expect(readFigure(undefined, "to")).toBe(0);
            expect(readFigure(null, "to")).toBe(0);
        });

        it("retourne 0 quand la période est absente de l'objet", () => {
            expect(readFigure({ to: 5 }, "from")).toBe(0);
            expect(readFigure({}, "to")).toBe(0);
        });

        it("retourne 0 quand la valeur de la période n'est pas un nombre", () => {
            expect(readFigure({ from: "3", to: null }, "from")).toBe(0);
            expect(readFigure({ from: "3", to: null }, "to")).toBe(0);
        });
    });

    describe("computePercentage()", () => {
        it("retourne un entier arrondi", () => {
            expect(computePercentage(1, 3)).toBe(33);
            expect(computePercentage(2, 3)).toBe(67);
            expect(computePercentage(1, 2)).toBe(50);
        });

        it("retourne 0 quand le total est 0, null ou undefined", () => {
            expect(computePercentage(5, 0)).toBe(0);
            expect(computePercentage(5, null)).toBe(0);
            expect(computePercentage(5, undefined)).toBe(0);
        });

        it("retourne 0 quand la part est 0", () => {
            expect(computePercentage(0, 10)).toBe(0);
        });

        it("retourne 100 quand la part égale le total", () => {
            expect(computePercentage(10, 10)).toBe(100);
        });
    });

    describe("computeEvolution()", () => {
        it("retourne un pourcentage positif en cas de hausse", () => {
            expect(computeEvolution(10, 15)).toBe(50);
        });

        it("retourne un pourcentage négatif en cas de baisse", () => {
            expect(computeEvolution(10, 5)).toBe(-50);
        });

        it("retourne 0 quand la valeur est stable", () => {
            expect(computeEvolution(10, 10)).toBe(0);
        });

        it("retourne null quand from vaut 0", () => {
            expect(computeEvolution(0, 10)).toBeNull();
        });

        it("retourne null quand from est négatif", () => {
            expect(computeEvolution(-4, 10)).toBeNull();
        });

        it("retourne null quand from est undefined", () => {
            expect(computeEvolution(undefined, 10)).toBeNull();
        });

        it("retourne null quand from est null", () => {
            expect(computeEvolution(null, 10)).toBeNull();
        });

        it("retourne null quand from est NaN", () => {
            expect(computeEvolution(Number.NaN, 10)).toBeNull();
        });

        it("arrondit le résultat à l'entier le plus proche", () => {
            expect(computeEvolution(3, 4)).toBe(33);
            expect(computeEvolution(3, 5)).toBe(67);
        });
    });
});
