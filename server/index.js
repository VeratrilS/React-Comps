import express from "express";
import dotenv from "dotenv";
import connectDB from "./configs/connectDB.js";
dotenv.config();
import cors from "cors"
import cookieParser from "cookie-parser"
import authRouter from "./routes/auth.route.js";
import userRouter from "./routes/user.route.js";
import componentRouter from "./routes/component.route.js";
import paymentRouter from "./routes/payment.route.js";

const app = express();
app.disable("x-powered-by");

/* ✅ Basic security headers */
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  next();
});

const allowedOrigins = ["http://localhost:5173", "https://react-comps-zeta.vercel.app"]
if (process.env.CLIENT_URL) allowedOrigins.push(process.env.CLIENT_URL)

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,               
  })
);

/* ✅ Body parser */
app.use(express.json());
app.use((req, res, next) => {
  if (req.body === undefined) req.body = {};
  next();
});
app.use(cookieParser()); 
app.get("/", (req, res) => {
  res.json({ message: "React-Comps Backend Running 🚀" });
});

/* ✅ Ensure DB connection (needed on serverless where there is no long-running listen) */
app.use(async (req, res, next) => {
  try {
    await connectDB()
    next()
  } catch (error) {
    return res.status(500).json({ message: "Database connection failed" })
  }
})

app.use("/api/auth" , authRouter)
app.use("/api/user" , userRouter)
app.use("/api/component" , componentRouter)
app.use("/api/payment" , paymentRouter)

/* ✅ Error handler: no stack traces or internals in responses */
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.log(err);
  res.status(status).json({ message: status < 500 ? "Invalid request" : "Internal server error" });
});

// On Vercel the app is exported as a serverless function; locally we listen on a port
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 8000;
  app.listen(PORT, () => {
    console.log(`✅ Server running on port ${PORT}`);
  });
}

export default app;
