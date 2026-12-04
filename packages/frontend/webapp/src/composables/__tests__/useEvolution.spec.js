import { describe, it, expect } from "vitest";
import { ref } from "vue";
import { useEvolution } from "@/composables/useEvolution";

const RED = "bg-red200 text-red700";
const GREEN = "bg-green200 text-green700";
const GREY = "bg-G200";

describe("useEvolution()", () => {
    describe("evolution et wording", () => {
        it("calcule une hausse avec le signe +", () => {
            const { evolution, wording } = useEvolution(100, 150);
            expect(evolution.value).toBe(50);
            expect(wording.value).toBe("+50 %");
        });

        it("calcule une baisse avec le signe -", () => {
            const { evolution, wording } = useEvolution(100, 75);
            expect(evolution.value).toBe(-25);
            expect(wording.value).toBe("-25 %");
        });

        it("affiche +0 % quand la valeur est stable", () => {
            const { evolution, wording } = useEvolution(100, 100);
            expect(evolution.value).toBe(0);
            expect(wording.value).toBe("+0 %");
        });

        it("retourne null et '-' quand from vaut 0", () => {
            const { evolution, wording } = useEvolution(0, 10);
            expect(evolution.value).toBeNull();
            expect(wording.value).toBe("-");
        });

        it("retourne null et '-' quand from est négatif", () => {
            const { evolution, wording } = useEvolution(-5, 10);
            expect(evolution.value).toBeNull();
            expect(wording.value).toBe("-");
        });

        it("retourne null et '-' quand from est null", () => {
            const { evolution, wording } = useEvolution(null, 10);
            expect(evolution.value).toBeNull();
            expect(wording.value).toBe("-");
        });

        it("retourne null, '-', bg-G200 et pas de rotation quand from est undefined", () => {
            const { evolution, wording, color, iconRotation } = useEvolution(
                undefined,
                10
            );
            expect(evolution.value).toBeNull();
            expect(wording.value).toBe("-");
            expect(color.value).toBe(GREY);
            expect(iconRotation.value).toBe("");
        });

        it("accepte des refs et des getters", () => {
            const from = ref(200);
            const { evolution } = useEvolution(from, () => 300);
            expect(evolution.value).toBe(50);
        });
    });

    describe("color", () => {
        it("higherIsBetter=false : hausse rouge, baisse verte", () => {
            expect(useEvolution(100, 150).color.value).toBe(RED);
            expect(useEvolution(100, 50).color.value).toBe(GREEN);
        });

        it("higherIsBetter=true : hausse verte, baisse rouge", () => {
            const options = { higherIsBetter: true };
            expect(useEvolution(100, 150, options).color.value).toBe(GREEN);
            expect(useEvolution(100, 50, options).color.value).toBe(RED);
        });

        it("retourne bg-G200 pour null ou 0, quel que soit higherIsBetter", () => {
            [false, true].forEach((higherIsBetter) => {
                const options = { higherIsBetter };
                expect(useEvolution(0, 10, options).color.value).toBe(GREY);
                expect(useEvolution(100, 100, options).color.value).toBe(GREY);
            });
        });
    });

    describe("iconRotation", () => {
        it("dépend de la valeur et pas de higherIsBetter", () => {
            [false, true].forEach((higherIsBetter) => {
                const options = { higherIsBetter };
                expect(useEvolution(100, 150, options).iconRotation.value).toBe(
                    "up"
                );
                expect(useEvolution(100, 50, options).iconRotation.value).toBe(
                    "down"
                );
                expect(useEvolution(100, 100, options).iconRotation.value).toBe(
                    ""
                );
                expect(useEvolution(0, 10, options).iconRotation.value).toBe(
                    ""
                );
            });
        });
    });

    describe("srLabel", () => {
        const srLabels = { up: "en hausse", down: "en baisse" };

        it("retourne une chaîne vide sans srLabels", () => {
            expect(useEvolution(100, 150).srLabel.value).toBe("");
            expect(useEvolution(100, 50).srLabel.value).toBe("");
        });

        it("retourne up pour une hausse et down pour une baisse", () => {
            expect(useEvolution(100, 150, { srLabels }).srLabel.value).toBe(
                "en hausse"
            );
            expect(useEvolution(100, 50, { srLabels }).srLabel.value).toBe(
                "en baisse"
            );
        });

        it("retourne une chaîne vide pour une évolution nulle ou non calculable", () => {
            expect(useEvolution(100, 100, { srLabels }).srLabel.value).toBe("");
            expect(useEvolution(0, 10, { srLabels }).srLabel.value).toBe("");
        });
    });

    describe("réactivité", () => {
        it("met à jour wording et color quand la ref 'to' change", () => {
            const to = ref(150);
            const { wording, color } = useEvolution(100, to);
            expect(wording.value).toBe("+50 %");
            expect(color.value).toBe(RED);

            to.value = 50;
            expect(wording.value).toBe("-50 %");
            expect(color.value).toBe(GREEN);
        });
    });
});
