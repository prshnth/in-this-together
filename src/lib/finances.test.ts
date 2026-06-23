import test from "node:test";
import assert from "node:assert/strict";
import { recurringBillDateForMonth } from "./finances";

test("recurringBillDateForMonth clamps due day to the selected month", () => {
  assert.equal(
    recurringBillDateForMonth(
      { year: 2026, month: 2 },
      31,
      "America/New_York",
    ),
    "2026-02-28",
  );
  assert.equal(
    recurringBillDateForMonth(
      { year: 2026, month: 7 },
      15,
      "America/New_York",
    ),
    "2026-07-15",
  );
});
