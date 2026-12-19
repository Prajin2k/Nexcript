import mongoose from "mongoose";
const { Schema } = mongoose;
const owner = { type: Schema.Types.ObjectId, ref: "User", required: true };
// Legacy thread IDs equal the upload ID. Named threads carry a file reference.
const conversation = new Schema(
  { file:Schema.Types.ObjectId,name:String,user: owner, count: { type: Number, default: 0 } },
  { timestamps: true, autoIndex: false },
);
conversation.index({ user: 1, updatedAt: -1, _id: -1 });
conversation.index({user:1,file:1,updatedAt:-1});
const message = new Schema(
  {
    conversation: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
    },
    user: owner,
    position: { type: Number, required: true },
    sender: { type: String, enum: ["user", "ai"], required: true },
    text: { type: String, required: true, maxlength: 20000 },
    mode: String,
    usage: { totalTokens: Number },
    citations: {
      type: [
        {
          _id: false,
          document: String,
          revision:String,
          title: String,
          page: Number,
          chunk: String,
          excerpt: String,
          method: String,
        },
      ],
      default: undefined,
    },
    requestId: String,
    createdAt: Date,
  },
  { autoIndex: false },
);
message.index({ conversation: 1, position: 1 }, { unique: true });
message.index(
  { conversation: 1, requestId: 1 },
  { unique: true, partialFilterExpression: { requestId: { $type: "string" } } },
);
export const Conversation = mongoose.model("Conversation", conversation);
export const Message = mongoose.model("Message", message);
