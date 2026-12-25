import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import Visit from "../models/visitSchema.js";
import { sendError, sendSuccess } from "../utils/sendResponse.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LAB_REPORTS_DIR = path.resolve(__dirname, "../../uploads/lab-reports");
const MAX_PDF_BYTES = 5 * 1024 * 1024;
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const resolveLabGraphRange = (query = {}) => {
  if (query.startDate && query.endDate) {
    const start = new Date(`${query.startDate}T00:00:00.000Z`);
    const end = new Date(`${query.endDate}T00:00:00.000Z`);
    return {
      mode: "range",
      startDate: query.startDate,
      endDate: query.endDate,
      start,
      endExclusive: new Date(end.getTime() + MS_PER_DAY),
      dateFormat: "%Y-%m-%d",
    };
  }

  const year = query.year ?? new Date().getUTCFullYear();
  return {
    mode: "year",
    year,
    start: new Date(Date.UTC(year, 0, 1)),
    endExclusive: new Date(Date.UTC(year + 1, 0, 1)),
    dateFormat: "%Y-%m",
  };
};

export const buildLabBuckets = (range) => {
  if (range.mode === "year") {
    return MONTH_LABELS.map((label, index) => ({
      key: `${range.year}-${String(index + 1).padStart(2, "0")}`,
      label,
    }));
  }

  const buckets = [];
  for (
    let time = range.start.getTime();
    time < range.endExclusive.getTime();
    time += MS_PER_DAY
  ) {
    const key = new Date(time).toISOString().slice(0, 10);
    buckets.push({ key, label: key });
  }
  return buckets;
};

export const fillLabSeries = (buckets, rows) => {
  const rowMap = new Map(rows.map((row) => [row._id, row]));
  return buckets.map(({ key, label }) => {
    const row = rowMap.get(key);
    return {
      key,
      label,
      total: row?.total || 0,
      pending: row?.pending || 0,
      completed: row?.completed || 0,
    };
  });
};

export const buildCategorySeries = (buckets, rows, categories) => {
  const countMap = new Map(
    rows.map((row) => [`${row._id.date}::${row._id.testName}`, row.count]),
  );
  return categories.map((name) => ({
    name,
    data: buckets.map(({ key }) => countMap.get(`${key}::${name}`) || 0),
  }));
};

export const escapeRegExp = (value = "") =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const isValidPdfBuffer = (buffer) =>
  Buffer.isBuffer(buffer) &&
  buffer.length >= 5 &&
  buffer.subarray(0, 5).toString("ascii") === "%PDF-";

export const buildLabReportPath = (testId) => {
  if (!OBJECT_ID_REGEX.test(String(testId))) {
    throw new Error("Invalid lab test ID");
  }
  return path.join(LAB_REPORTS_DIR, `${testId}.pdf`);
};

const sanitizeFilename = (name = "lab_report") => {
  const cleaned = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return `${cleaned || "lab_report"}.pdf`;
};

export const getLabTests = async (req, res) => {
  try {
    const page = req.query.page ?? 1;
    const limit = req.query.limit ?? 10;
    const status = req.query.status;
    const search = req.query.search?.trim() || "";
    const skip = (page - 1) * limit;

    const pipeline = [
      { $unwind: "$diagnoses" },
      { $unwind: "$diagnoses.labTests" },
    ];

    if (status) {
      pipeline.push({ $match: { "diagnoses.labTests.status": status } });
    }

    pipeline.push(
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
    );

    if (search) {
      const searchRegex = new RegExp(escapeRegExp(search), "i");
      pipeline.push({
        $match: {
          $or: [
            { "patient.name": searchRegex },
            { "patient.phoneNumber": searchRegex },
            { "doctor.name": searchRegex },
            { "diagnoses.labTests.testName": searchRegex },
          ],
        },
      });
    }

    pipeline.push(
      {
        $sort: {
          "diagnoses.labTests.status": -1,
          "diagnoses.diagnosedAt": -1,
          visitDate: -1,
        },
      },
      {
        $facet: {
          items: [
            { $skip: skip },
            { $limit: limit },
            {
              $project: {
                _id: "$diagnoses.labTests._id",
                visitId: "$_id",
                diagnosisId: "$diagnoses._id",
                patientId: "$patientId",
                patientName: { $ifNull: ["$patient.name", "Unknown Patient"] },
                patientPhone: { $ifNull: ["$patient.phoneNumber", "N/A"] },
                doctorName: { $ifNull: ["$doctor.name", ""] },
                testName: "$diagnoses.labTests.testName",
                status: "$diagnoses.labTests.status",
                reportFile: "$diagnoses.labTests.reportFile",
                uploadedBy: "$diagnoses.labTests.uploadedBy",
                uploadedAt: "$diagnoses.labTests.uploadedAt",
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

    return sendSuccess(res, 200, "Lab tests fetched successfully", {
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
    return sendError(res, 500, "Failed to fetch lab tests", error);
  }
};

export const uploadLabReport = async (req, res) => {
  try {
    const { testId } = req.params;
    const pdfBuffer = req.body;

    if (!isValidPdfBuffer(pdfBuffer)) {
      return sendError(res, 400, "Please upload a valid PDF file");
    }
    if (pdfBuffer.length > MAX_PDF_BYTES) {
      return sendError(res, 400, "PDF file must be 5 MB or smaller");
    }

    const visit = await Visit.findOne({ "diagnoses.labTests._id": testId });
    if (!visit) {
      return sendError(res, 404, "Lab test not found");
    }

    let matchedTest = null;
    for (const diagnosis of visit.diagnoses) {
      const found = diagnosis.labTests.id(testId);
      if (found) {
        matchedTest = found;
        break;
      }
    }
    if (!matchedTest) {
      return sendError(res, 404, "Lab test not found");
    }

    await fs.mkdir(LAB_REPORTS_DIR, { recursive: true });
    const filePath = buildLabReportPath(testId);
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.writeFile(filePath, pdfBuffer);

    const reportUrl = `/api/v1/patients/lab-tests/${testId}/report`;
    matchedTest.reportFile = reportUrl;
    matchedTest.status = "Completed";
    matchedTest.uploadedBy = req.userId;
    matchedTest.uploadedAt = new Date();
    await visit.save();

    return sendSuccess(res, 200, "Lab report uploaded successfully", {
      testId,
      status: matchedTest.status,
      reportFile: matchedTest.reportFile,
      uploadedAt: matchedTest.uploadedAt,
    });
  } catch (error) {
    return sendError(res, 500, "Failed to upload lab report", error);
  }
};

export const downloadLabReport = async (req, res) => {
  try {
    const { testId } = req.params;
    const isDownload = req.query.download === "1";

    const visit = await Visit.findOne({
      "diagnoses.labTests._id": testId,
    }).lean();
    if (!visit) {
      return sendError(res, 404, "Lab test not found");
    }

    let matchedTest = null;
    for (const diagnosis of visit.diagnoses) {
      const found = diagnosis.labTests?.find(
        (test) => String(test._id) === testId,
      );
      if (found) {
        matchedTest = found;
        break;
      }
    }
    if (!matchedTest || !matchedTest.reportFile) {
      return sendError(res, 404, "Lab report PDF not uploaded yet");
    }

    const filePath = buildLabReportPath(testId);
    try {
      await fs.access(filePath);
    } catch {
      return sendError(res, 404, "Lab report file not found on server");
    }

    const filename = sanitizeFilename(matchedTest.testName);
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
    return sendError(res, 500, "Failed to download lab report", error);
  }
};

export const getLabGraphs = async (req, res) => {
  try {
    const range = resolveLabGraphRange(req.query);

    const [facetResult] = await Visit.aggregate([
      { $unwind: "$diagnoses" },
      { $unwind: "$diagnoses.labTests" },
      {
        $addFields: {
          labDate: {
            $ifNull: [
              "$diagnoses.labTests.uploadedAt",
              { $ifNull: ["$diagnoses.diagnosedAt", "$visitDate"] },
            ],
          },
        },
      },
      { $match: { labDate: { $gte: range.start, $lt: range.endExclusive } } },
      {
        $facet: {
          series: [
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: range.dateFormat,
                    date: "$labDate",
                    timezone: "UTC",
                  },
                },
                total: { $sum: 1 },
                completed: {
                  $sum: {
                    $cond: [
                      { $eq: ["$diagnoses.labTests.status", "Completed"] },
                      1,
                      0,
                    ],
                  },
                },
                pending: {
                  $sum: {
                    $cond: [
                      { $eq: ["$diagnoses.labTests.status", "Pending"] },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
            { $sort: { _id: 1 } },
          ],
          summary: [
            {
              $group: {
                _id: null,
                totalTests: { $sum: 1 },
                completedTests: {
                  $sum: {
                    $cond: [
                      { $eq: ["$diagnoses.labTests.status", "Completed"] },
                      1,
                      0,
                    ],
                  },
                },
                pendingTests: {
                  $sum: {
                    $cond: [
                      { $eq: ["$diagnoses.labTests.status", "Pending"] },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ],
          topTests: [
            {
              $group: {
                _id: "$diagnoses.labTests.testName",
                count: { $sum: 1 },
              },
            },
            { $sort: { count: -1, _id: 1 } },
            { $limit: 6 },
          ],
          byCategory: [
            {
              $group: {
                _id: {
                  date: {
                    $dateToString: {
                      format: range.dateFormat,
                      date: "$labDate",
                      timezone: "UTC",
                    },
                  },
                  testName: "$diagnoses.labTests.testName",
                },
                count: { $sum: 1 },
              },
            },
            { $sort: { "_id.date": 1 } },
          ],
        },
      },
    ]);

    const summaryDoc = facetResult?.summary?.[0];
    const totalTests = summaryDoc?.totalTests || 0;
    const completedTests = summaryDoc?.completedTests || 0;
    const pendingTests = summaryDoc?.pendingTests || 0;
    const completionRate =
      totalTests > 0 ? Math.round((completedTests / totalTests) * 100) : 0;

    const buckets = buildLabBuckets(range);
    const series = fillLabSeries(buckets, facetResult?.series || []);
    const topTests = (facetResult?.topTests || []).map((item) => ({
      testName: item._id,
      count: item.count,
    }));
    const categories = topTests.map((item) => item.testName);
    const categorySeries = buildCategorySeries(
      buckets,
      facetResult?.byCategory || [],
      categories,
    );

    const rangeMeta =
      range.mode === "year"
        ? { mode: range.mode, year: range.year }
        : {
            mode: range.mode,
            startDate: range.startDate,
            endDate: range.endDate,
          };

    return sendSuccess(res, 200, "Lab graph data fetched successfully", {
      ...rangeMeta,
      summary: { totalTests, completedTests, pendingTests, completionRate },
      series,
      topTests,
      categories,
      categorySeries,
    });
  } catch (error) {
    return sendError(res, 500, "Failed to fetch lab graph data", error);
  }
};
