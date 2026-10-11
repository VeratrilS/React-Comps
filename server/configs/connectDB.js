import mongoose from "mongoose";

// Cache the connection so serverless invocations reuse it instead of reconnecting
let connPromise = null;

const connectDB = async () => {
    if (mongoose.connection.readyState === 1) return
    if (!connPromise) {
        connPromise = mongoose.connect(process.env.MONGODB_URL)
            .then(() => console.log("DB connected"))
            .catch((error) => {
                connPromise = null
                console.log("DB error", error)
                throw error
            })
    }
    return connPromise
}
export default connectDB
