import assert from "node:assert/strict";
import test from "node:test";

import express from "express";

import {
  buildCategorySeries,
  buildLabBuckets,
  buildLabReportPath,
  escapeRegExp,
  fillLabSeries,
  isValidPdfBuffer,
  resolveLabGraphRange,
} from "../src/controllers/labTestController.js";
import {
  authenticate,
  authorize,
} from "../src/middleware/auth/authMiddleware.js";
import {
  getLabGraphQuerySchema,
  getLabTestsQuerySchema,
  labTestIdParamSchema,
} from "../src/middleware/validations/patientValidation.js";

test("lab test query validation accepts valid filters and defaults", () => {
  const defaults = getLabTestsQuerySchema.parse({});
  assert.equal(defaults.page, 1);
  assert.equal(defaults.limit, 10);

  const custom = getLabTestsQuerySchema.parse({
    page: "2",
    limit: "20",
    status: "Pending",
    search: "  CBC  ",
  });
  assert.equal(custom.page, 2);
  assert.equal(custom.limit, 20);
  assert.equal(custom.status, "Pending");
  assert.equal(custom.search, "CBC");
});

test("lab test validation rejects invalid queries and IDs", () => {
  assert.equal(
    getLabTestsQuerySchema.safeParse({ status: "Done" }).success,
    false,
  );
  assert.equal(
    getLabTestsQuerySchema.safeParse({ limit: "101" }).success,
    false,
  );
  assert.equal(getLabTestsQuerySchema.safeParse({ extra: "1" }).success, false);
  assert.equal(
    labTestIdParamSchema.safeParse({ testId: "not-an-id" }).success,
    false,
  );
  assert.equal(
    labTestIdParamSchema.safeParse({ testId: "6b2cf301aea730f7ecb5d724" })
      .success,
    true,
  );
});

test("PDF buffer and path helpers validate input safely", () => {
  assert.equal(isValidPdfBuffer(Buffer.from("%PDF-1.7 test")), true);
  assert.equal(isValidPdfBuffer(Buffer.from("not a pdf")), false);
  assert.equal(isValidPdfBuffer("not a buffer"), false);
  assert.equal(escapeRegExp("CBC (Blood)+?"), "CBC \\(Blood\\)\\+\\?");
  assert.throws(() => buildLabReportPath("../etc/passwd"));
  assert.equal(
    buildLabReportPath("6b2cf301aea730f7ecb5d724").endsWith(
      "6b2cf301aea730f7ecb5d724.pdf",
    ),
    true,
  );
});

test("lab report upload and download routes enforce role authorization", async (t) => {
  const app = express();
  app.use((req, _res, next) => {
    req.cookies = {};
    next();
  });

  app.get("/anon", authenticate, (_req, res) => res.sendStatus(200));
  for (const role of ["labtechnician", "doctor", "admin", "pharmacist"]) {
    app.get(
      `/download/${role}`,
      (req, _res, next) => {
        req.role = role;
        next();
      },
      authorize("labtechnician", "doctor", "admin"),
      (_req, res) => res.sendStatus(200),
    );
    app.post(
      `/upload/${role}`,
      (req, _res, next) => {
        req.role = role;
        next();
      },
      authorize("labtechnician", "admin"),
      (_req, res) => res.sendStatus(200),
    );
  }

  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise((resolve, reject) =>
    server.once("listening", resolve).once("error", reject),
  );

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  for (const [method, route, expected] of [
    ["GET", "/anon", 401],
    ["GET", "/download/labtechnician", 200],
    ["GET", "/download/doctor", 200],
    ["GET", "/download/admin", 200],
    ["GET", "/download/pharmacist", 403],
    ["POST", "/upload/labtechnician", 200],
    ["POST", "/upload/admin", 200],
    ["POST", "/upload/doctor", 403],
  ]) {
    const response = await globalThis.fetch(`${baseUrl}${route}`, { method });
    assert.equal(response.status, expected, `${method} ${route}`);
    await response.text();
  }
});

test("lab graph query validation and bucket helpers work accurately", () => {
  assert.equal(getLabGraphQuerySchema.safeParse({}).success, true);
  assert.equal(
    getLabGraphQuerySchema.safeParse({ year: "2026" }).success,
    true,
  );
  assert.equal(
    getLabGraphQuerySchema.safeParse({
      startDate: "2026-12-01",
      endDate: "2026-12-10",
    }).success,
    true,
  );
  assert.equal(
    getLabGraphQuerySchema.safeParse({ startDate: "2026-12-01" }).success,
    false,
  );
  assert.equal(
    getLabGraphQuerySchema.safeParse({
      startDate: "2024-01-01",
      endDate: "2025-01-01",
    }).success,
    false,
  );

  const yearRange = resolveLabGraphRange({ year: 2026 });
  const yearBuckets = buildLabBuckets(yearRange);
  assert.equal(yearBuckets.length, 12);

  const series = fillLabSeries(yearBuckets, [
    { _id: "2026-12", total: 3, pending: 1, completed: 2 },
  ]);
  assert.equal(series[0].total, 0);
  assert.equal(series[11].completed, 2);
  assert.equal(series[11].pending, 1);

  const dayRange = resolveLabGraphRange({
    startDate: "2026-12-01",
    endDate: "2026-12-03",
  });
  const dayBuckets = buildLabBuckets(dayRange);
  assert.equal(dayBuckets.length, 3);

  const categorySeries = buildCategorySeries(
    dayBuckets,
    [
      { _id: { date: "2026-12-01", testName: "CBC" }, count: 2 },
      { _id: { date: "2026-12-03", testName: "Sugar" }, count: 1 },
    ],
    ["CBC", "Sugar"],
  );
  assert.deepEqual(categorySeries, [
    { name: "CBC", data: [2, 0, 0] },
    { name: "Sugar", data: [0, 0, 1] },
  ]);
});
