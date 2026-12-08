// GENERATED from packages/shared/src/manual-payment-code.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
// Gentle help for the typed M-Pesa code: when a code looks like it went in the wrong box, or looks unlike a normal M-Pesa code, the form says so before the
// person submits. It only ever warns and never blocks, because it can judge a code's shape but cannot tell whether the payment exists: staff still match each code
// to the paybill statement in the portal.
//
// REMOVING THIS WHEN STK PUSH REPLACES THE TYPED CODE: delete this file and run `node scripts/sync-shared.mjs` (it removes the two app copies), delete
// apps/welcome/components/manual-code-notice.tsx, apps/portal/components/registration/manual-code-notice.tsx and apps/welcome/tests/manual-payment-code.test.ts, then delete the
// lines marked "typed M-Pesa code" in apps/welcome/components/payment-card.tsx and apps/portal/components/registration/registration.tsx (an import, a hook call, an input's
// extra props and a notice). Nothing else uses them.
import { codeConcerns } from "@/lib/mpesa-code"

// The letters and digits a discount code is made from. Copied from random_discount_code() in supabase/migrations/0023_discount_codes.sql (no 0, O, 1, I or L,
// so a code is easy to read out), and kept eight long there.
const discountCodeCharacters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
const discountCodeLength = 8
const completeCodeLength = 10

// The old waiver codes (CAMPMBSA21, CAMPFEARLESS) all start with CAMP and are ten characters, so they are told apart by that start, not by length.
const legacyCodePrefix = "CAMP"

export const looksLikeDiscountCode = (typed: string) =>
  typed.startsWith(legacyCodePrefix) || (typed.length === discountCodeLength && [...typed].every((character) => discountCodeCharacters.includes(character)))

export const discountCodeInPaymentBox =
  "This looks like a discount code, not an M-Pesa code. Discount codes go in the “Have a discount code?” box above. Your M-Pesa code is in the SMS you got after paying."

export const unusualPaymentCode =
  "Please check this code. It does not look like a usual M-Pesa code. You can still continue, but if our team cannot match it to a payment, your registration may be cancelled."

// What to say under the M-Pesa box, or null. `leftTheBox` is true once the person has moved on from the box: an eight-character code could still be an M-Pesa code
// being typed, so the "discount code" hint waits until then. `formHasDiscountBox` is false for the walk-in desk, which has no discount box to point to.
// A complete code is judged by the same rules that put a "Check code" badge on the Payments screen (lib/mpesa-code.ts, minus its comparison with other codes on file,
// which a form cannot do), so a code that warns here is also flagged for staff.
export function paymentBoxNotice(code: string, leftTheBox: boolean, formHasDiscountBox: boolean): string | null {
  if (formHasDiscountBox && leftTheBox && looksLikeDiscountCode(code)) return discountCodeInPaymentBox
  if (code.length === completeCodeLength && codeConcerns(code).length > 0) return unusualPaymentCode
  return null
}
