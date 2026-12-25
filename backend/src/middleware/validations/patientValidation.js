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

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const isValidIsoDate = (value) => {
  if (!isoDateRegex.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
};

const isoDateSchema = z
  .string()
  .trim()
  .refine(isValidIsoDate, { message: "Date must be a valid YYYY-MM-DD value" });

const MAX_LAB_RANGE_DAYS = 366;

export const getLabGraphQuerySchema = z
  .object({
    year: z.coerce
      .number()
      .int("Year must be a whole number")
      .min(2000, "Year must be 2000 or later")
      .max(2100, "Year must be 2100 or earlier")
      .optional(),
    startDate: isoDateSchema.optional(),
    endDate: isoDateSchema.optional(),
  })
  .strict({ message: "Unknown fields are not allowed" })
  .superRefine((data, ctx) => {
    const hasStart = Boolean(data.startDate);
    const hasEnd = Boolean(data.endDate);

    if (hasStart !== hasEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasStart ? "endDate" : "startDate"],
        message: "Both startDate and endDate must be provided together",
      });
      return;
    }

    if (hasStart && hasEnd) {
      const start = new Date(`${data.startDate}T00:00:00.000Z`);
      const end = new Date(`${data.endDate}T00:00:00.000Z`);
      if (start > end) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["startDate"],
          message: "startDate cannot be after endDate",
        });
        return;
      }
      const diffDays = Math.floor((end - start) / (24 * 60 * 60 * 1000)) + 1;
      if (diffDays > MAX_LAB_RANGE_DAYS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["endDate"],
          message: `Date range cannot exceed ${MAX_LAB_RANGE_DAYS} days`,
        });
      }
    }
  });
