import test from "node:test";
import assert from "node:assert/strict";
import { centsInputValue, formatCents, parseCents } from "./money";

test("parseCents keeps money in integer minor units", () => {
  assert.equal(parseCents("42"), 4200);
  assert.equal(parseCents("42.5"), 4250);
  assert.equal(parseCents("$1,234.56"), 123456);
  assert.equal(parseCents("12.345"), null);
  assert.equal(parseCents("abc"), null);
});

test("money display helpers round-trip cents", () => {
  assert.equal(centsInputValue(4250), "42.50");
  assert.equal(formatCents(4250, "USD"), "$42.50");
});
