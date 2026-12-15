import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  sender: {
    type: String,
    enum: ["user", "ai"],
    required: true,
  },

  text: {
    type: String,
    required: true,
    maxlength: 20000,
  },
});

const chatSchema = new mongoose.Schema(
  {
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Upload",
      required: true,
      index: true,
    },

    messages: [messageSchema],
  },
  {
    timestamps: true,
    autoIndex: false, // Prevent unintended automatic index mutations in production
  }
);

// Verified 0 duplicates in main DB. Apply unique index explicitly via approved migration command.
const Chat = mongoose.model("Chat", chatSchema);

export default Chat;
