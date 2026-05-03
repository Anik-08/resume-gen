import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const ResumeChunkSchema = new Schema(
  {
    resumeId: { type: Schema.Types.ObjectId, ref: "Resume", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "Users", required: true, index: true },

    content: { type: String, required: true },
    embedding: { type: [Number], default: [] }, // Atlas Vector Search

    source: { type: String, default: "" },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export type ResumeChunkDocument = InferSchemaType<typeof ResumeChunkSchema>;

export const ResumeChunk: Model<ResumeChunkDocument> =
  mongoose.models.ResumeChunk || mongoose.model("ResumeChunk", ResumeChunkSchema);
