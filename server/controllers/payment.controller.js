import crypto from "crypto"
import razorpay from "../utils/razorpay.js";
import Payment from "../models/payment.model.js";
import User from "../models/user.model.js";

// Server-side source of truth for purchasable plans (amount in INR)
const PLANS = {
  99: 200,
};

export const createOrder = async (req,res) => {
    try {
        const amount = Number(req.body.amount);
        const aiCredits = PLANS[amount];
          if (!aiCredits) {
      return res.status(400).json({ message: "Invalid plan data" });
    }

     const options = {
      amount: amount * 100, // convert to paise
      currency: "INR",
      receipt: `receipt_${Date.now()}`,
    };

    const order = await razorpay.orders.create(options)

     await Payment.create({
      userId: req.userId,
      amount,
      aiCredits,
      razorpayOrderId: order.id,
      status: "created",
    });

    return res.json(order);

    
    } catch (error) {
      console.log(error)
         return res.status(500).json({message:`failed to create Razorpay order ${error}`})
         
    }
}


export const verifyPayment = async (req,res) => {
    try {
        const {razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature} = req.body

      const body = razorpay_order_id + "|" + razorpay_payment_id;

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest("hex");

    // constant-time comparison so the signature can't be guessed byte by byte
    const expected = Buffer.from(expectedSignature);
    const received = Buffer.from(String(razorpay_signature || ""));
    if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
      return res.status(400).json({ message: "Invalid payment signature" });
    }

    // atomic "created" -> "paid" transition so two parallel verify calls can't both add credits
    const payment = await Payment.findOneAndUpdate(
      { razorpayOrderId: razorpay_order_id, userId: req.userId, status: "created" },
      { status: "paid", razorpayPaymentId: razorpay_payment_id },
      { new: true }
    );

    if (!payment) {
      const existing = await Payment.findOne({
        razorpayOrderId: razorpay_order_id,
        userId: req.userId,
      });
      if (!existing) {
        return res.status(404).json({ message: "Payment not found" });
      }
      return res.json({ message: "Already processed" });
    }

    // Add credits to user; if that fails, undo "paid" so the client can retry
    let updatedUser;
    try {
      updatedUser = await User.findByIdAndUpdate(payment.userId, {
        $inc: { aiCredits: payment.aiCredits }
      },{new:true});
    } catch (error) {
      await Payment.findOneAndUpdate(
        { razorpayOrderId: razorpay_order_id, userId: req.userId, status: "paid" },
        { status: "created" }
      );
      throw error;
    }

    res.json({
      success: true,
      message: "Payment verified and credits added",
      user: updatedUser,
    });

    } catch (error) {
         return res.status(500).json({message:`failed to verify Razorpay payment ${error}`})
    }
}