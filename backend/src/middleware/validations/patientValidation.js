import { z } from "zod";

// Params
export const idParamSchema = z.object({
  id: z.string().length(24, "Invalid ID format"),
});

// Query
export const addVisitQuerySchema = z.object({
  patientId: z.string().length(24, "Invalid patient ID"),
  visitType: z.string().min(1, "Visit type is required"),
});

export const updateDiagnosisParamSchema = z.object({
  diagnosisId: z.string().length(24, "Invalid ID format"),
});

export const doctorAssignQuerySchema = z.object({
  visitId: z.string().length(24, "Invalid visit ID"),
  doctorId: z.string().length(24, "Invalid doctor ID"),
});

// Body
export const addPatientSchema = z.object({
  name: z.string().min(1),
  phoneNumber: z.string().min(10),
  gender: z.string(),
  dob: z.string().optional(),
  address: z.string().optional(),
  village: z.string().optional(),
  city: z.string().optional(),
  district: z.string().optional(),
  state: z.string().optional(),
  pinCode: z.string().min(4),
  bloodGroup: z.string().min(1),
});

export const updatePatientSchema = z.object({
  name: z.string().optional(),
  gender: z.string().optional(),
  dob: z.string().optional(),
  phoneNumber: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  district: z.string().optional(),
  state: z.string().optional(),
  pinCode: z.number().optional(),
  bloodGroup: z.string().optional(),
});

export const addDiagnosisSchema = z.object({
  visitId: z
    .string()
    .length(24, "Visit ID must be a valid 24-character MongoDB ObjectId"),
  symptoms: z.string().optional(),
  diagnosis: z.string().optional(),
  prescription: z.string().min(1, "Prescription is required"),
  notes: z.string().optional(),
  labTests: z
    .array(
      z.string().trim().min(1, "Each lab test name must be a non-empty string"),
    )
    .optional(),
});

export const updateDiagnosisSchema = z.object({
  symptoms: z.string().optional(),
  diagnosis: z.string().optional(),
  prescription: z
    .string()
    .min(1, "Prescription must be a non-empty string if provided")
    .optional(),
  notes: z.string().optional(),
  labTests: z
    .array(
      z.string().trim().min(1, "Each lab test name must be a non-empty string"),
    )
    .optional(),
});

export const getPrescriptionsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().max(100).optional(),
  })
  .strict({ message: "Unknown fields are not allowed" });

export const getLabTestsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    status: z.enum(["Pending", "Completed"]).optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict({ message: "Unknown fields are not allowed" });

export const labTestIdParamSchema = z
  .object({
    testId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid lab test ID"),
  })
  .strict({ message: "Unknown fields are not allowed" });

export const diagnosisIdParamSchema = z
  .object({
    diagnosisId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid diagnosis ID"),
  })
  .strict({ message: "Unknown fields are not allowed" });
