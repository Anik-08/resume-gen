import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const JobSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "Users", required: true, index: true },
    title: { type: String, default: "" },
    company: { type: String, default: "" },
    description: { type: String, required: true },

    keywords: { type: [String], default: [] },
    embedding: { type: [Number], default: [] }, // Atlas Vector Search
  },
  { timestamps: true }
);

export type JobDocument = InferSchemaType<typeof JobSchema>;

export const Job: Model<JobDocument> = mongoose.models.Job || mongoose.model("Job", JobSchema);