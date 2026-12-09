import { roundMoney, roundWeight } from "@gold-platform/types";

export type PoolBalance = { totalWeightGb: number; totalWeightGm: number; totalCost: number }

export type DecrementPlan =
    | { _tag: 'Insufficient'; requested: number; available: number }
    | { _tag: 'Take'; weightGb: number; weightGm: number; costDelta: number; emptied: boolean }

/**
 * Decides what leaves a pool, as a pure function of the locked balance row.
 *
 * Sufficiency is judged on the purity's **entered** unit: grams for 99.9%, baht for 96.5%. The
 * other column is derived per movement and rounded to 6 places each time, so a pool's derived
 * total is a sum of rounded parts and drifts from a conversion of the whole. A 99.9% pool held
 * exactly 3000 g but 196.798739 GB, while 3000 g converts to 196.79874 GB, so comparing baht
 * refused a withdrawal of gold that was physically there.
 *
 * A withdrawal that drains the entered unit takes the whole row, derived weight and cost included,
 * so the empty pool keeps no residue and the movement records exactly what the balance lost.
 */
export function planDecrement(
    pool: PoolBalance | undefined,
    unitOfMeasure: 'g' | 'gb',
    weightGb: number,
    weightGm: number,
): DecrementPlan {
    const available = pool ? (unitOfMeasure === 'g' ? pool.totalWeightGm : pool.totalWeightGb) : 0
    const requested = unitOfMeasure === 'g' ? weightGm : weightGb
    if (!pool || available < requested) {
        return { _tag: 'Insufficient', requested: weightGb, available: pool?.totalWeightGb ?? 0 }
    }

    if (roundWeight(available - requested) <= 0) {
        return {
            _tag: 'Take',
            weightGb: pool.totalWeightGb,
            weightGm: pool.totalWeightGm,
            costDelta: pool.totalCost,
            emptied: true,
        }
    }

    // live WAC, never stored, so not rounded; see the comment on `decrementWithin`
    const rate = pool.totalWeightGb > 0 ? pool.totalCost / pool.totalWeightGb : 0
    // the derived unit can exceed what the pool holds by its rounding residue; never take more
    const takeGb = Math.min(weightGb, pool.totalWeightGb)
    const takeGm = Math.min(weightGm, pool.totalWeightGm)
    return {
        _tag: 'Take',
        weightGb: takeGb,
        weightGm: takeGm,
        costDelta: Math.min(roundMoney(takeGb * rate), pool.totalCost),
        emptied: false,
    }
}
