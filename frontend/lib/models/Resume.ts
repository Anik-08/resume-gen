import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const ResumeSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "Users", required: true, index: true },

    // Original upload stored in Cloudinary
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    publicId: { type: String, required: true, unique: true, index: true },
    secureUrl: { type: String, required: true },

    // Parse + template workflow
    parseStatus: {
      type: String,
      enum: ["pending", "processing", "done", "failed"],
      default: "pending",
      index: true,
    },
    rawText: { type: String, default: "" },
    parsedJson: { type: Schema.Types.Mixed, default: null },
    templateResumeJson: { type: Schema.Types.Mixed, default: null },

    // When true, templateResumeJson is placeholder/demo data and can be safely
    // replaced by parsedJson once parsing completes.
    templateIsDemo: { type: Boolean, default: false, index: true },

    activeTemplateId: { type: String, default: "ats_classic" },

    parseWarnings: { type: [String], default: [] },
    parseConfidence: { type: Number, default: 0 },

    // Version tracking: links a derived resume (tailored/template) back to its source
    parentResumeId: { type: Schema.Types.ObjectId, ref: "Resume", default: null, index: true },
    resumeType: {
      type: String,
      enum: ["original", "tailored", "template"],
      default: "original",
      index: true,
    },

    // Soft-delete marker used for atomic delete + rollback.
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

export type ResumeDocument = InferSchemaType<typeof ResumeSchema>;

export const Resume: Model<ResumeDocument> =
  mongoose.models.Resume || mongoose.model("Resume", ResumeSchema);