import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import Visit from "../models/visitSchema.js";
import { sendError, sendSuccess } from "../utils/sendResponse.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRESCRIPTIONS_DIR = path.resolve(
  __dirname,
  "../../uploads/prescriptions",
);
const MAX_PDF_BYTES = 5 * 1024 * 1024;
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const escapeRegExp = (value = "") =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const isValidPrescriptionPdfBuffer = (buffer) =>
  Buffer.isBuffer(buffer) &&
  buffer.length >= 5 &&
  buffer.subarray(0, 5).toString("ascii") === "%PDF-";

export const buildPrescriptionFilePath = (diagnosisId) => {
  if (!OBJECT_ID_REGEX.test(String(diagnosisId))) {
    throw new Error("Invalid diagnosis ID");
  }
  return path.join(PRESCRIPTIONS_DIR, `${diagnosisId}.pdf`);
};

const sanitizeFilename = (name = "prescription") => {
  const cleaned = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return `${cleaned || "prescription"}.pdf`;
};

export const getPrescriptions = async (req, res) => {
  try {
    const page = req.query.page ?? 1;
    const limit = req.query.limit ?? 10;
    const search = req.query.search?.trim() || "";
    const skip = (page - 1) * limit;

    const pipeline = [
      { $unwind: "$diagnoses" },
      {
        $match: {
          "diagnoses.prescription": {
            $exists: true,
            $type: "string",
            $ne: "",
          },
        },
      },
      {
        $lookup: {
          from: "patients",
          localField: "patientId",
          foreignField: "_id",
          as: "patient",
        },
      },
      { $unwind: { path: "$patient", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "diagnoses.doctorId",
          foreignField: "_id",
          as: "doctor",
        },
      },
      { $unwind: { path: "$doctor", preserveNullAndEmptyArrays: true } },
    ];

    if (search) {
      const searchRegex = new RegExp(escapeRegExp(search), "i");
      pipeline.push({
        $match: {
          $or: [
            { "patient.name": searchRegex },
            { "patient.phoneNumber": searchRegex },
            { "doctor.name": searchRegex },
            { "diagnoses.diagnosis": searchRegex },
            { "diagnoses.prescription": searchRegex },
          ],
        },
      });
    }

    pipeline.push(
      { $sort: { "diagnoses.diagnosedAt": -1, visitDate: -1 } },
      {
        $facet: {
          items: [
            { $skip: skip },
            { $limit: limit },
            {
              $project: {
                _id: "$diagnoses._id",
                visitId: "$_id",
                visitDate: "$visitDate",
                patientId: "$patientId",
                patientName: { $ifNull: ["$patient.name", "Unknown Patient"] },
                patientPhone: { $ifNull: ["$patient.phoneNumber", "N/A"] },
                doctorId: "$diagnoses.doctorId",
                doctorName: { $ifNull: ["$doctor.name", ""] },
                diagnosis: { $ifNull: ["$diagnoses.diagnosis", ""] },
                prescription: "$diagnoses.prescription",
                prescriptionFile: {
                  $ifNull: ["$diagnoses.prescriptionFile", null],
                },
                prescriptionUploadedAt: {
                  $ifNull: ["$diagnoses.prescriptionUploadedAt", null],
                },
                notes: { $ifNull: ["$diagnoses.notes", ""] },
                diagnosedAt: "$diagnoses.diagnosedAt",
              },
            },
          ],
          totalCount: [{ $count: "count" }],
        },
      },
    );

    const [result] = await Visit.aggregate(pipeline);
    const items = result?.items || [];
    const total = result?.totalCount?.[0]?.count || 0;
    const totalPages = Math.max(Math.ceil(total / limit), 1);

    return sendSuccess(res, 200, "Prescriptions fetched successfully", {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasPrev: page > 1,
        hasNext: page < totalPages,
      },
    });
  } catch (error) {
    return sendError(res, 500, "Failed to fetch prescriptions", error);
  }
};

export const uploadPrescriptionAttachment = async (req, res) => {
  try {
    const { diagnosisId } = req.params;
    const pdfBuffer = req.body;

    if (!isValidPrescriptionPdfBuffer(pdfBuffer)) {
      return sendError(res, 400, "Please upload a valid PDF file");
    }
    if (pdfBuffer.length > MAX_PDF_BYTES) {
      return sendError(res, 400, "PDF file must be 5 MB or smaller");
    }

    const visit = await Visit.findOne({ "diagnoses._id": diagnosisId });
    if (!visit) {
      return sendError(res, 404, "Diagnosis not found");
    }

    const matchedDiagnosis = visit.diagnoses.id(diagnosisId);
    if (!matchedDiagnosis) {
      return sendError(res, 404, "Diagnosis not found");
    }

    await fs.mkdir(PRESCRIPTIONS_DIR, { recursive: true });
    const filePath = buildPrescriptionFilePath(diagnosisId);
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.writeFile(filePath, pdfBuffer);

    const fileUrl = `/api/v1/patients/diagnoses/${diagnosisId}/prescription`;
    matchedDiagnosis.prescriptionFile = fileUrl;
    matchedDiagnosis.prescriptionUploadedBy = req.userId;
    matchedDiagnosis.prescriptionUploadedAt = new Date();
    await visit.save();

    return sendSuccess(res, 200, "Prescription PDF uploaded successfully", {
      diagnosisId,
      prescriptionFile: matchedDiagnosis.prescriptionFile,
      prescriptionUploadedAt: matchedDiagnosis.prescriptionUploadedAt,
    });
  } catch (error) {
    return sendError(res, 500, "Failed to upload prescription PDF", error);
  }
};

export const downloadPrescriptionAttachment = async (req, res) => {
  try {
    const { diagnosisId } = req.params;
    const isDownload = req.query.download === "1";

    const visit = await Visit.findOne({
      "diagnoses._id": diagnosisId,
    }).lean();
    if (!visit) {
      return sendError(res, 404, "Diagnosis not found");
    }

    const matchedDiagnosis = visit.diagnoses?.find(
      (item) => String(item._id) === diagnosisId,
    );
    if (!matchedDiagnosis || !matchedDiagnosis.prescriptionFile) {
      return sendError(res, 404, "Prescription PDF not uploaded yet");
    }

    const filePath = buildPrescriptionFilePath(diagnosisId);
    try {
      await fs.access(filePath);
    } catch {
      return sendError(res, 404, "Prescription PDF not found on server");
    }

    const filename = sanitizeFilename(
      `prescription_${matchedDiagnosis.diagnosis || diagnosisId}`,
    );
    const disposition = isDownload ? "attachment" : "inline";
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Disposition",
      `${disposition}; filename="${filename}"`,
    );

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    const buffer = await fs.readFile(filePath);
    return res.status(200).send(buffer);
  } catch (error) {
    return sendError(res, 500, "Failed to download prescription PDF", error);
  }
};
