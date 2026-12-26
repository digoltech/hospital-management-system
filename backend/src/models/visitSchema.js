import mongoose from "mongoose";

const labTestSchema = new mongoose.Schema({
  testName: {
    type: String,
    required: true,
    trim: true,
  },
  status: {
    type: String,
    enum: ["Pending", "Completed"],
    default: "Pending",
    index: true,
  },
  reportFile: {
    type: String,
    default: null,
    validate: {
      validator: function (v) {
        if (!v) return true;
        if (
          /^\/api\/v1\/patients\/lab-tests\/[0-9a-fA-F]{24}\/report$/.test(v)
        ) {
          return true;
        }
        return /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/.test(
          v,
        );
      },
      message: "Invalid URL format for report file",
    },
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
    index: true,
  },
  uploadedAt: {
    type: Date,
    default: null,
  },
});

const diagnosisSchema = new mongoose.Schema({
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  symptoms: { type: String },
  diagnosis: { type: String },
  prescription: { type: String, required: true },
  prescriptionFile: {
    type: String,
    default: null,
    validate: {
      validator: function (v) {
        if (!v) return true;
        if (
          /^\/api\/v1\/patients\/diagnoses\/[0-9a-fA-F]{24}\/prescription$/.test(
            v,
          )
        ) {
          return true;
        }
        return /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/.test(
          v,
        );
      },
      message: "Invalid URL format for prescription file",
    },
  },
  prescriptionUploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  prescriptionUploadedAt: {
    type: Date,
    default: null,
  },
  labTests: [labTestSchema],
  notes: { type: String },
  diagnosedAt: { type: Date, default: Date.now },
});

const prescribedMedicineSchema = new mongoose.Schema({
  medicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Medicine",
    required: true,
  },
  dosage: { type: String, required: true },
  quantity: { type: Number, required: true },
  duration: { type: String },
  instructions: { type: String },
  isFulfilled: { type: Boolean, default: false },
  fulfilledAt: { type: Date },
  payment: {
    method: {
      type: String,
      enum: ["Cash", "Card", "UPI", "Insurance"],
      default: "Cash",
      index: true,
    },
    amount: { type: Number },
  },
});

const visitSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
      index: true,
    },
    doctors: [
      {
        doctorId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        doctorName: { type: String, required: true },
      },
    ],
    visitType: {
      type: String,
      enum: ["Checkup", "Emergency", "Follow-up", "Registration", "Renewal"],
      required: true,
    },
    visitDate: { type: Date, default: Date.now, index: true },
    validUntil: { type: Date },
    diagnoses: [diagnosisSchema],
    prescribedMedicines: [prescribedMedicineSchema],
  },
  { timestamps: true },
);

visitSchema.pre("save", async function (next) {
  if (this.visitType === "Renewal") {
    const threeMonthsLater = new Date();
    threeMonthsLater.setMonth(threeMonthsLater.getMonth() + 3);
    this.validUntil = threeMonthsLater;
  }
  next();
});

visitSchema.index({ patientId: 1, visitDate: -1 });

visitSchema.index({ "doctors.doctorId": 1, visitDate: -1 });

visitSchema.index({ "diagnoses.doctorId": 1, visitDate: -1 });

visitSchema.index({ visitType: 1, visitDate: -1 });

visitSchema.index({
  "diagnoses.symptoms": "text",
  "diagnoses.diagnosis": "text",
  "diagnoses.notes": "text",
});

visitSchema.index({
  "diagnoses.labTests.status": 1,
  "diagnoses.labTests.uploadedBy": 1,
});

export default mongoose.model("Visit", visitSchema);
