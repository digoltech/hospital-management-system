import express from "express";

import {
  downloadLabReport,
  getLabTests,
  uploadLabReport,
} from "../controllers/labTestController.js";
import {
  addPatient,
  deletePatient,
  getPatientDetails,
  getAllPatients,
  updatePatientDetails,
  addDiagnosis,
  updateDiagnosis,
  deleteDiagnosis,
  assignDoctorToPatient,
  unassignDoctorFromPatient,
  addVisit,
  getVisit,
  deleteVisit,
} from "../controllers/patientController.js";
import {
  getStatsByDate,
  getStatsByYear,
} from "../controllers/patientSummaryController.js";
import {
  downloadPrescriptionAttachment,
  getPrescriptions,
  uploadPrescriptionAttachment,
} from "../controllers/prescriptionController.js";
import { authenticate, authorize } from "../middleware/auth/authMiddleware.js";
import {
  addPatientSchema,
  addVisitQuerySchema,
  addDiagnosisSchema,
  updateDiagnosisSchema,
  updateDiagnosisParamSchema,
  doctorAssignQuerySchema,
  updatePatientSchema,
  idParamSchema,
  getPrescriptionsQuerySchema,
  getLabTestsQuerySchema,
  labTestIdParamSchema,
  diagnosisIdParamSchema,
} from "../middleware/validations/patientValidation.js";
import {
  validateBody,
  validateQuery,
  validateParams,
} from "../middleware/validations/zodValidator.js";

const router = express.Router();

router.use(authenticate);

router.post(
  "/add",
  authorize("doctor", "receptionist"),
  validateBody(addPatientSchema),
  addPatient,
);

router.delete(
  "/delete/:id",
  authorize("doctor", "receptionist", "admin"),
  validateParams(idParamSchema),
  deletePatient,
);

router.post(
  "/addVisit",
  authorize("doctor", "receptionist"),
  validateQuery(addVisitQuerySchema),
  addVisit,
);

router.get(
  "/getVisit/:visitId",
  authorize("doctor", "receptionist", "labtechnician", "admin", "pharmacist"),
  getVisit,
);

router.delete(
  "/deleteVisit/:visitId",
  authorize("doctor", "receptionist"),
  deleteVisit,
);

router.get(
  "/details",
  authorize("doctor", "receptionist", "labtechnician", "admin", "pharmacist"),
  getPatientDetails,
);

router.get(
  "/prescriptions",
  authorize("pharmacist", "admin", "doctor"),
  validateQuery(getPrescriptionsQuerySchema, {
    errorMessage: "Invalid prescription query parameters",
  }),
  getPrescriptions,
);

router.post(
  "/diagnoses/:diagnosisId/prescription",
  authorize("doctor", "admin"),
  validateParams(diagnosisIdParamSchema, {
    errorMessage: "Invalid diagnosis ID",
  }),
  express.raw({ type: "application/pdf", limit: "5mb" }),
  uploadPrescriptionAttachment,
);

router.get(
  "/diagnoses/:diagnosisId/prescription",
  authorize("doctor", "pharmacist", "receptionist", "admin"),
  validateParams(diagnosisIdParamSchema, {
    errorMessage: "Invalid diagnosis ID",
  }),
  downloadPrescriptionAttachment,
);

router.get(
  "/lab-tests",
  authorize("labtechnician", "doctor", "admin"),
  validateQuery(getLabTestsQuerySchema, {
    errorMessage: "Invalid lab test query parameters",
  }),
  getLabTests,
);

router.post(
  "/lab-tests/:testId/report",
  authorize("labtechnician", "admin"),
  validateParams(labTestIdParamSchema, {
    errorMessage: "Invalid lab test ID",
  }),
  express.raw({ type: "application/pdf", limit: "5mb" }),
  uploadLabReport,
);

router.get(
  "/lab-tests/:testId/report",
  authorize("labtechnician", "doctor", "admin"),
  validateParams(labTestIdParamSchema, {
    errorMessage: "Invalid lab test ID",
  }),
  downloadLabReport,
);

router.get(
  "/",
  authorize("doctor", "receptionist", "labtechnician", "admin", "pharmacist"),
  getAllPatients,
);

router.put(
  "/:id",
  authorize("doctor", "receptionist"),
  validateParams(idParamSchema),
  validateBody(updatePatientSchema),
  updatePatientDetails,
);

router.post(
  "/diagnosis/add",
  authorize("doctor"),
  validateBody(addDiagnosisSchema),
  addDiagnosis,
);

router.put(
  "/diagnosis/:diagnosisId",
  authorize("doctor"),
  validateParams(updateDiagnosisParamSchema),
  validateBody(updateDiagnosisSchema),
  updateDiagnosis,
);

router.delete(
  "/diagnosis/:diagnosisId",
  authorize("doctor"),
  validateParams(updateDiagnosisParamSchema),
  deleteDiagnosis,
);

router.patch(
  "/assign",
  authorize("receptionist"),
  validateQuery(doctorAssignQuerySchema),
  assignDoctorToPatient,
);

router.patch(
  "/unassign",
  authorize("receptionist"),
  validateQuery(doctorAssignQuerySchema),
  unassignDoctorFromPatient,
);

router.get("/stats/date", authorize("admin", "receptionist"), getStatsByDate);

router.get("/stats/year", authorize("admin", "receptionist"), getStatsByYear);

export default router;
