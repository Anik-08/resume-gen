import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const ResumeVersionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "Users", required: true, index: true },
    resumeId: { type: Schema.Types.ObjectId, ref: "Resume", required: true, index: true },

    jobId: { type: Schema.Types.ObjectId, ref: "Job", default: null, index: true },
    name: { type: String, default: "" },

    templateId: { type: String, required: true },
    styleTokens: { type: Schema.Types.Mixed, default: {} },

    resumeJsonSnapshot: { type: Schema.Types.Mixed, required: true },
    atsScoreSnapshot: { type: Schema.Types.Mixed, default: null },
    changeLog: { type: [Schema.Types.Mixed], default: [] },

    exportPdfUrl: { type: String, default: "" },
    exportPdfPublicId: { type: String, default: "" },
  },
  { timestamps: true }
);

export type ResumeVersionDocument = InferSchemaType<typeof ResumeVersionSchema>;

export const ResumeVersion: Model<ResumeVersionDocument> =
  mongoose.models.ResumeVersion || mongoose.model("ResumeVersion", ResumeVersionSchema);