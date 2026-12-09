import { describe, expect, it } from "vitest";
import { roundWeight } from "@gold-platform/types";
import { planDecrement } from "./decrement-plan.js";

const FACTOR = 15.244
const gbOf = (gm: number) => roundWeight(gm / FACTOR)

describe("planDecrement", () => {
    it("drains a 99.9% pool whose derived baht total rounded below a conversion of the whole", () => {
        // the reported case: the pool holds the grams, its baht column is 1e-6 short
        const pool = { totalWeightGm: 3000, totalWeightGb: 196.798739, totalCost: 7_900_000 }
        expect(gbOf(3000)).toBe(196.79874)

        expect(planDecrement(pool, 'g', gbOf(3000), 3000)).toEqual({
            _tag: 'Take', weightGb: 196.798739, weightGm: 3000, costDelta: 7_900_000, emptied: true,
        })
    })

    it("refuses a 99.9% withdrawal of more grams than the pool holds", () => {
        const pool = { totalWeightGm: 3000, totalWeightGb: 196.798739, totalCost: 7_900_000 }
        expect(planDecrement(pool, 'g', gbOf(3000.5), 3000.5)).toEqual({
            _tag: 'Insufficient', requested: gbOf(3000.5), available: 196.798739,
        })
    })

    it("takes a partial 99.9% withdrawal at live WAC without exceeding the derived balance", () => {
        const pool = { totalWeightGm: 3000.000001, totalWeightGb: 196.798739, totalCost: 7_900_000 }
        const plan = planDecrement(pool, 'g', gbOf(3000), 3000)
        expect(plan).toMatchObject({ _tag: 'Take', weightGm: 3000, weightGb: 196.798739, emptied: false })
    })

    it("judges 96.5% on baht", () => {
        const pool = { totalWeightGb: 10, totalWeightGm: 152.44, totalCost: 400_000 }
        expect(planDecrement(pool, 'gb', 4, 60.976)).toEqual({
            _tag: 'Take', weightGb: 4, weightGm: 60.976, costDelta: 160_000, emptied: false,
        })
        expect(planDecrement(pool, 'gb', 10.5, 160.062)).toMatchObject({ _tag: 'Insufficient' })
    })

    it("refuses a pool that does not exist", () => {
        expect(planDecrement(undefined, 'g', 1, 15.244)).toEqual({ _tag: 'Insufficient', requested: 1, available: 0 })
    })
})
