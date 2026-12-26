import assert from "node:assert/strict";
import test from "node:test";

import express from "express";

import {
  buildPrescriptionFilePath,
  escapeRegExp,
  isValidPrescriptionPdfBuffer,
} from "../src/controllers/prescriptionController.js";
import {
  authenticate,
  authorize,
} from "../src/middleware/auth/authMiddleware.js";
import {
  diagnosisIdParamSchema,
  getPrescriptionsQuerySchema,
} from "../src/middleware/validations/patientValidation.js";

test("prescriptions query validation accepts valid params and defaults", () => {
  const defaults = getPrescriptionsQuerySchema.parse({});
  assert.equal(defaults.page, 1);
  assert.equal(defaults.limit, 10);

  const custom = getPrescriptionsQuerySchema.parse({
    page: "2",
    limit: "25",
    search: "  paracetamol  ",
  });
  assert.equal(custom.page, 2);
  assert.equal(custom.limit, 25);
  assert.equal(custom.search, "paracetamol");
});

test("prescriptions query validation rejects invalid values", () => {
  assert.equal(
    getPrescriptionsQuerySchema.safeParse({ page: "0" }).success,
    false,
  );
  assert.equal(
    getPrescriptionsQuerySchema.safeParse({ limit: "101" }).success,
    false,
  );
  assert.equal(
    getPrescriptionsQuerySchema.safeParse({ extra: "bad" }).success,
    false,
  );
});

test("escapeRegExp neutralizes regex metacharacters", () => {
  assert.equal(escapeRegExp("para (500mg)+?"), "para \\(500mg\\)\\+\\?");
});

test("prescriptions route authorization allows pharmacist/admin/doctor only", async (t) => {
  const app = express();
  app.use((req, _res, next) => {
    req.cookies = {};
    next();
  });

  app.get("/anon", authenticate, (_req, res) => res.sendStatus(200));
  for (const role of ["pharmacist", "admin", "doctor", "receptionist"]) {
    app.get(
      `/${role}`,
      (req, _res, next) => {
        req.role = role;
        next();
      },
      authorize("pharmacist", "admin", "doctor"),
      (_req, res) => res.sendStatus(200),
    );
  }

  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise((resolve, reject) =>
    server.once("listening", resolve).once("error", reject),
  );

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  for (const [path, expected] of [
    ["/anon", 401],
    ["/receptionist", 403],
    ["/pharmacist", 200],
    ["/admin", 200],
    ["/doctor", 200],
  ]) {
    const response = await globalThis.fetch(`${baseUrl}${path}`);
    assert.equal(response.status, expected, path);
    await response.text();
  }
});

test("diagnosisIdParamSchema validates 24-char hex IDs strictly", () => {
  const validId = "507f1f77bcf86cd799439011";
  assert.equal(
    diagnosisIdParamSchema.parse({ diagnosisId: validId }).diagnosisId,
    validId,
  );
  assert.equal(
    diagnosisIdParamSchema.safeParse({ diagnosisId: "bad-id" }).success,
    false,
  );
  assert.equal(
    diagnosisIdParamSchema.safeParse({ diagnosisId: validId, extra: true })
      .success,
    false,
  );
});

test("prescription PDF buffer and path helpers validate input safely", () => {
  assert.equal(
    isValidPrescriptionPdfBuffer(Buffer.from("%PDF-1.4\ncontent")),
    true,
  );
  assert.equal(isValidPrescriptionPdfBuffer(Buffer.from("not-a-pdf")), false);
  assert.equal(isValidPrescriptionPdfBuffer("string"), false);

  const validId = "507f1f77bcf86cd799439011";
  assert.equal(
    buildPrescriptionFilePath(validId).endsWith(`prescriptions/${validId}.pdf`),
    true,
  );
  assert.throws(() => buildPrescriptionFilePath("../evil"), {
    message: "Invalid diagnosis ID",
  });
});

test("prescription attachment routes enforce role authorization", async (t) => {
  const app = express();
  app.use((req, _res, next) => {
    req.cookies = {};
    next();
  });

  app.post("/upload-anon", authenticate, (_req, res) => res.sendStatus(200));
  for (const role of ["doctor", "admin", "pharmacist", "receptionist"]) {
    app.post(
      `/upload/${role}`,
      (req, _res, next) => {
        req.role = role;
        next();
      },
      authorize("doctor", "admin"),
      (_req, res) => res.sendStatus(200),
    );
    app.get(
      `/download/${role}`,
      (req, _res, next) => {
        req.role = role;
        next();
      },
      authorize("doctor", "pharmacist", "receptionist", "admin"),
      (_req, res) => res.sendStatus(200),
    );
  }
  app.get(
    "/download/labtechnician",
    (req, _res, next) => {
      req.role = "labtechnician";
      next();
    },
    authorize("doctor", "pharmacist", "receptionist", "admin"),
    (_req, res) => res.sendStatus(200),
  );

  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise((resolve, reject) =>
    server.once("listening", resolve).once("error", reject),
  );

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  for (const [method, route, expected] of [
    ["POST", "/upload-anon", 401],
    ["POST", "/upload/doctor", 200],
    ["POST", "/upload/admin", 200],
    ["POST", "/upload/pharmacist", 403],
    ["POST", "/upload/receptionist", 403],
    ["GET", "/download/doctor", 200],
    ["GET", "/download/pharmacist", 200],
    ["GET", "/download/receptionist", 200],
    ["GET", "/download/admin", 200],
    ["GET", "/download/labtechnician", 403],
  ]) {
    const response = await globalThis.fetch(`${baseUrl}${route}`, { method });
    assert.equal(response.status, expected, `${method} ${route}`);
    await response.text();
  }
});
