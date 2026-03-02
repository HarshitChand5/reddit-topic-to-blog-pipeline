import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IQuestion extends Document {
  redditId: string;
  topicId: Types.ObjectId;
  subreddit: string;
  title: string;
  body: string;
  flair: string | null;
  upvotes: number;
  url: string;
  createdAt: Date; // From Reddit
  insertedAt: Date; // When we inserted into DB
  isQuestion: boolean;
  clusterTag?: string;
}

const QuestionSchema: Schema = new Schema(
  {
    redditId: {
      type: String,
      required: true,
      unique: true,
    },
    topicId: {
      type: Schema.Types.ObjectId,
      ref: 'Topic',
      required: true,
    },
    subreddit: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    body: {
      type: String,
      default: '',
    },
    flair: {
      type: String,
      default: null,
    },
    upvotes: {
      type: Number,
      required: true,
      default: 0,
    },
    url: {
      type: String,
      required: true,
    },
    createdAt: {
      type: Date,
      required: true,
    },
    insertedAt: {
      type: Date,
      default: Date.now,
    },
    isQuestion: {
      type: Boolean,
      required: true,
      default: false,
    },
    clusterTag: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: false, // We manage our own timestamps
  }
);

// Indexes for faster queries
QuestionSchema.index({ topicId: 1 });
// Note: redditId index is automatically created by unique: true above
QuestionSchema.index({ clusterTag: 1 });

const Question: Model<IQuestion> = mongoose.models.Question || mongoose.model<IQuestion>('Question', QuestionSchema);

export default Question;
