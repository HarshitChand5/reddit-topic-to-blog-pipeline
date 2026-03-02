import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ITopic extends Document {
  keyword: string;
  lastFetchedAt?: Date;
  searchCount: number;
  mode: 'FREE' | 'OAUTH';
  createdAt: Date;
  updatedAt: Date;
}

const TopicSchema: Schema = new Schema(
  {
    keyword: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    lastFetchedAt: {
      type: Date,
      default: null,
    },
    searchCount: {
      type: Number,
      default: 0,
    },
    mode: {
      type: String,
      enum: ['FREE', 'OAUTH'],
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Note: keyword index is automatically created by unique: true above

const Topic: Model<ITopic> = mongoose.models.Topic || mongoose.model<ITopic>('Topic', TopicSchema);

export default Topic;
