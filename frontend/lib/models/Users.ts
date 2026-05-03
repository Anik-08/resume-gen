import { Schema, model, models, Document } from "mongoose";

export interface IUser extends Document {
  name: string;
  email: string;
  password: string; // hashed
  photoUrl?: string;
  settings?: {
    defaultTemplateId?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    photoUrl: {
      type: String,
      default: "",
    },
    settings: {
      defaultTemplateId: {
        type: String,
        default: "ats_classic",
      },
    },
  },
  { timestamps: true }
);

export const User = models.User || model<IUser>("User", UserSchema);