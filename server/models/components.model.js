import mongoose from "mongoose";
const componentSchema = new mongoose.Schema({
  name: String,
  code: String,

  props: [String],   // customizable props

  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  }, // from User model!

  visibility: {
    type: String,
    enum: ["private", "public"],
    default: "private"
  },

  npmPackage: String // only for admins!

}, { timestamps: true });

const Component = mongoose.model("Component", componentSchema);

export default Component