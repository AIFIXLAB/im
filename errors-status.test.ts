import { describe, expect, it } from "vitest";
import { errorMessage, GENERIC } from "@/lib/utils/errors";
import { stepIndex, TRACKING_STEPS, STATUS_LABEL } from "@/features/orders/status";

describe("error codes", () => {
  it("maps DB codes to Thai", () => expect(errorMessage({ message: "JOB_ALREADY_TAKEN" })).toBe("งานนี้มีไรเดอร์รับไปแล้ว"));
  it("keeps detail after the colon", () => expect(errorMessage({ message: "ITEM_UNAVAILABLE:ข้าวผัด" })).toContain("ข้าวผัด"));
  it("hides raw database errors", () => expect(errorMessage({ message: 'relation "x" does not exist' })).toBe(GENERIC));
  it("maps RLS errors to forbidden", () => expect(errorMessage({ message: "new row violates row-level security policy" })).toContain("สิทธิ์"));
});

describe("order status", () => {
  it("every tracking step has a label", () => TRACKING_STEPS.forEach((s) => expect(STATUS_LABEL[s.key]).toBeTruthy()));
  it("tracking order follows the lifecycle", () => expect(stepIndex("PICKED_UP")).toBeGreaterThan(stepIndex("RIDER_ASSIGNED")));
});
