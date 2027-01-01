import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  DELIVERY_PREFERENCE_LABELS,
  QUICK_AMENITY_DEFINITIONS,
  adjustAmenityQuantity,
  buildDepartmentServicePayloads,
  toggleAmenitySelection,
} from "../src/modules/guest-portal/serviceRequestBatch.ts";

describe("Suite service selection & department batching", () => {
  it("toggles amenity selection on first tap and deselects cleanly on second tap", () => {
    const initial: Record<string, number> = {};
    const selected = toggleAmenitySelection(initial, "pillows");
    assert.deepEqual(selected, { pillows: 1 });
    assert.deepEqual(initial, {});

    const deselected = toggleAmenitySelection(selected, "pillows");
    assert.deepEqual(deselected, {});
    assert.deepEqual(selected, { pillows: 1 });
  });

  it("adjusts amenity quantity within bounds and removes item at zero", () => {
    const base = { towels: 1 };
    const inc = adjustAmenityQuantity(base, "towels", 1, 3);
    assert.deepEqual(inc, { towels: 2 });

    const capped = adjustAmenityQuantity(inc, "towels", 10, 3);
    assert.deepEqual(capped, { towels: 3 });

    const dec = adjustAmenityQuantity(base, "towels", -1, 3);
    assert.deepEqual(dec, {});

    assert.deepEqual(base, { towels: 1 });
  });

  it("formats single item without × 1 suffix and formats qty > 1 cleanly across languages", () => {
    const single = buildDepartmentServicePayloads({ pillows: 1 }, "ar");
    assert.equal(single.length, 1);
    assert.equal(single[0].department, "housekeeping");
    assert.deepEqual(single[0].itemIds, ["pillows"]);
    assert.equal(single[0].title.ar, "وسائد إضافية");
    assert.equal(single[0].title.en, "Extra Pillows");
    assert.equal(single[0].title.fr, "Oreillers supplémentaires");
    assert.equal(single[0].title.tr, "Ekstra Yastık");
    assert.equal(single[0].originalText, "وسائد إضافية");

    const multipleQty = buildDepartmentServicePayloads({ water: 3 }, "en");
    assert.equal(multipleQty.length, 1);
    assert.equal(multipleQty[0].department, "room_service");
    assert.equal(multipleQty[0].title.en, "Drinking Water × 3");
    assert.equal(multipleQty[0].title.ar, "مياه شرب × 3");
    assert.equal(multipleQty[0].originalText, "Drinking Water × 3");
  });

  it("groups multi-department selections into at most two department payloads in stable order", () => {
    const payloads = buildDepartmentServicePayloads(
      {
        clean: 1,
        water: 2,
        pillows: 2,
        ice: 1,
        prayer: 1,
      },
      "ar"
    );

    assert.equal(payloads.length, 2);
    assert.equal(payloads[0].department, "housekeeping");
    assert.deepEqual(payloads[0].itemIds, ["pillows", "prayer", "clean"]);
    assert.equal(
      payloads[0].title.ar,
      "وسائد إضافية × 2، سجادة صلاة، تنظيف الغرفة الآن"
    );
    assert.equal(
      payloads[0].title.en,
      "Extra Pillows × 2, Prayer Mat, Clean Room Now"
    );

    assert.equal(payloads[1].department, "room_service");
    assert.deepEqual(payloads[1].itemIds, ["water", "ice"]);
    assert.equal(payloads[1].title.ar, "مياه شرب × 2، مكعبات ثلج");
    assert.equal(payloads[1].title.en, "Drinking Water × 2, Ice Bucket");

    assert.equal(QUICK_AMENITY_DEFINITIONS.length, 9);
  });

  it("appends delivery preference and trimmed note (capped at 140 chars) and omits empty values", () => {
    const withEmpty = buildDepartmentServicePayloads({ towels: 1 }, "ar", {
      deliveryPref: null,
      note: "   ",
    });
    assert.equal(withEmpty[0].originalText, "مناشف نظيفة");

    const longNote = "  " + "a".repeat(160) + "  ";
    const withOptions = buildDepartmentServicePayloads({ towels: 1 }, "en", {
      deliveryPref: "leave_at_door",
      note: longNote,
    });
    assert.equal(
      withOptions[0].originalText,
      `Fresh Towels — ${DELIVERY_PREFERENCE_LABELS.leave_at_door.en} — ${"a".repeat(140)}`
    );

    const arWithPref = buildDepartmentServicePayloads({ ice: 2 }, "ar", {
      deliveryPref: "in_15_min",
      note: "بدون طرق قوي",
    });
    assert.equal(
      arWithPref[0].originalText,
      "مكعبات ثلج × 2 — خلال 15 دقيقة — بدون طرق قوي"
    );
  });
});
