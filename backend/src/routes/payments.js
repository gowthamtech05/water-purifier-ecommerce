const express = require("express");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const { db } = require("../firebaseAdmin");
const { verifyFirebaseToken } = require("../middleware/auth");
const { finalizePayment } = require("../services/paymentOrderService");
const { refundCapturedPayment } = require("../services/refundService");

const router = express.Router();

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const DELIVERY_CHARGE = 0;

router.post("/create-order", verifyFirebaseToken, async (req, res) => {
  try {
    const { cartItems, delivery } = req.body;

    if (!Array.isArray(cartItems) || cartItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty.",
      });
    }

    if (
      !delivery ||
      !delivery.customerName ||
      !delivery.phone ||
      !delivery.street ||
      !delivery.city ||
      !delivery.state ||
      !delivery.pincode
    ) {
      return res.status(400).json({
        success: false,
        message: "Complete your delivery details.",
      });
    }

    if (!/^[6-9]\d{9}$/.test(String(delivery.phone))) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 10-digit mobile number.",
      });
    }

    if (!/^[1-9]\d{5}$/.test(String(delivery.pincode))) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 6-digit PIN code.",
      });
    }

    // Validate product IDs and quantities.
    const productIds = new Set();

    for (const item of cartItems) {
      if (
        !item.id ||
        typeof item.id !== "string" ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        productIds.has(item.id)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid cart items.",
        });
      }

      productIds.add(item.id);
    }

    const userRef = db.collection("users").doc(req.user.uid);
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      return res.status(404).json({
        success: false,
        message: "Account profile not found.",
      });
    }

    const userData = userSnap.data();
    const role = userData.role;
    const approvedDealer =
      role === "dealer" && userData.dealerStatus === "approved";

    if (approvedDealer && cartItems.length > 15) {
      return res.status(400).json({
        success: false,
        message: "Dealer orders can contain up to 15 different products.",
      });
    }

    const productRefs = cartItems.map((item) =>
      db.collection("products").doc(item.id)
    );

    const productSnaps = await Promise.all(
      productRefs.map((ref) => ref.get())
    );

    const dealerPriceSnaps = approvedDealer
      ? await Promise.all(
          cartItems.map((item) =>
            db.collection("dealerPrices").doc(item.id).get()
          )
        )
      : [];

    const items = [];
    let subtotal = 0;

    for (let index = 0; index < cartItems.length; index++) {
      const cartItem = cartItems[index];
      const productSnap = productSnaps[index];

      if (!productSnap.exists) {
        return res.status(400).json({
          success: false,
          message: "A product in your cart is no longer available.",
        });
      }

      const product = productSnap.data();

      if (
        typeof product.stock !== "number" ||
        product.stock < cartItem.quantity
      ) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for ${product.name || "a product"}.`,
        });
      }

      const dealerPriceSnap = approvedDealer
        ? dealerPriceSnaps[index]
        : null;

      if (approvedDealer && !dealerPriceSnap?.exists) {
        return res.status(400).json({
          success: false,
          message: `Dealer price is not configured for ${product.name || "a product"}.`,
        });
      }

      const price = approvedDealer
        ? dealerPriceSnap.data().price
        : product.retailPrice;

      if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid price for ${product.name || "a product"}.`,
        });
      }

      const itemTotal = price * cartItem.quantity;
      subtotal += itemTotal;

      items.push({
        productId: cartItem.id,
        name: product.name || "",
        image: product.image || "",
        category: product.category || "",
        price,
        quantity: cartItem.quantity,
        total: itemTotal,
      });
    }

    const totalAmount = subtotal + DELIVERY_CHARGE;
    const amountInPaise = Math.round(totalAmount * 100);

    if (!Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid order amount.",
      });
    }

    const sessionRef = db.collection("paymentSessions").doc();

    const razorpayOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: sessionRef.id,
      notes: {
        userId: req.user.uid,
        sessionId: sessionRef.id,
      },
    });

    const orderData = {
      userId: req.user.uid,
      userRole: role,
      customerName: String(delivery.customerName).trim(),
      phone: String(delivery.phone),
      address: {
        street: String(delivery.street).trim(),
        city: String(delivery.city).trim(),
        state: String(delivery.state).trim(),
        pincode: String(delivery.pincode),
      },
      items,
      subtotal,
      deliveryCharge: DELIVERY_CHARGE,
      totalAmount,
    };

    await sessionRef.set({
      ...orderData,
      razorpayOrderId: razorpayOrder.id,
      amountInPaise,
      currency: "INR",
      status: "Created",
      createdAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      sessionId: sessionRef.id,
      razorpayOrderId: razorpayOrder.id,
      amount: amountInPaise,
      currency: "INR",
      keyId: process.env.RAZORPAY_KEY_ID,
      customerName: orderData.customerName,
      phone: orderData.phone,
    });
  } catch (error) {
    console.error("Create payment order failed:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create payment order. Please try again.",
    });
  }
});

router.post("/verify-payment", verifyFirebaseToken, async (req, res) => {
  try {
    const {
      sessionId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    if (
      !sessionId ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment verification details are incomplete.",
      });
    }

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const received = Buffer.from(razorpay_signature, "hex");
    const expected = Buffer.from(expectedSignature, "hex");

    if (
      received.length !== expected.length ||
      !crypto.timingSafeEqual(received, expected)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature.",
      });
    }

    // Confirm the payment directly with Razorpay.
    const payment = await razorpay.payments.fetch(razorpay_payment_id);

    if (
      payment.order_id !== razorpay_order_id ||
      payment.status !== "captured" ||
      payment.currency !== "INR"
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment has not been successfully captured.",
      });
    }

    // Shared service creates the order and reduces stock atomically.
    let result;

    try {
      result = await finalizePayment({
        sessionId,
        payment,
        userId: req.user.uid,
      });
    } catch (error) {
      const isStockError =
        error.message.includes("Insufficient stock") ||
        error.message.includes("is no longer available");

      if (!isStockError) {
        throw error;
      }

      // Initiate a full refund for the captured payment.
      const refund = await refundCapturedPayment(
        payment,
        error.message
      );

      const refundProcessed = refund.status === "processed";

      await db.collection("paymentSessions").doc(sessionId).update({
        status: refundProcessed ? "Refunded" : "RefundPending",
        refundId: refund.id,
        refundStatus: refund.status,
        refundUpdatedAt: new Date(),
        ...(refundProcessed ? { refundedAt: new Date() } : {}),
      });

      return res.status(200).json({
        success: true,
        refunded: true,
        message: "Payment received, but stock is unavailable. Refund initiated.",
        refundId: refund.id,
        refundStatus: refund.status,
      });
    }

    return res.json({
      success: true,
      message: result.alreadyProcessed
        ? "Payment was already processed."
        : "Payment verified and order created.",
      orderId: result.orderId,
    });
  } catch (error) {
    console.error("Payment verification failed:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to verify payment.",
    });
  }
});

// Receive and authenticate Razorpay webhook events.
router.post("/webhook", async (req, res) => {
  try {
    const rawBody = req.body;
    const signature = req.headers["x-razorpay-signature"];
    const eventId = req.headers["x-razorpay-event-id"];

    if (
      !Buffer.isBuffer(rawBody) ||
      !signature ||
      !/^[a-f0-9]{64}$/i.test(signature) ||
      !eventId
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook request.",
      });
    }

    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!webhookSecret) {
      return res.status(500).json({
        success: false,
        message: "Webhook secret is not configured.",
      });
    }

    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest();

    const receivedSignature = Buffer.from(signature, "hex");

    if (
      receivedSignature.length !== expectedSignature.length ||
      !crypto.timingSafeEqual(
        receivedSignature,
        expectedSignature
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook signature.",
      });
    }

    const payload = JSON.parse(rawBody.toString("utf8"));
    const eventName = payload.event || "unknown";

    const eventRef = db
      .collection("razorpayWebhookEvents")
      .doc(eventId);

    const existingEvent = await eventRef.get();

    if (existingEvent.exists && existingEvent.data().processed === true) {
      return res.status(200).json({
        success: true,
        message: "Webhook event already processed.",
      });
    }

    // Process successful captured payments.
    if (eventName === "payment.captured") {
      const paymentEntity = payload.payment?.entity;

      if (!paymentEntity?.id || !paymentEntity?.order_id) {
        return res.status(400).json({
          success: false,
          message: "Payment details are missing from webhook.",
        });
      }

      // Fetch the payment independently from Razorpay.
      const payment = await razorpay.payments.fetch(paymentEntity.id);

      if (
        payment.status !== "captured" ||
        payment.order_id !== paymentEntity.order_id
      ) {
        return res.status(400).json({
          success: false,
          message: "Payment capture could not be confirmed.",
        });
      }

      // Find the original payment session.
      const sessions = await db
        .collection("paymentSessions")
        .where("razorpayOrderId", "==", payment.order_id)
        .limit(1)
        .get();

      if (sessions.empty) {
        throw new Error("Payment session not found for this Razorpay order.");
      }

      const sessionId = sessions.docs[0].id;

      // Same function used by mobile payment verification.
      let result;

      try {
        result = await finalizePayment({
          sessionId,
          payment,
        });
      } catch (error) {
        const isStockError =
          error.message.includes("Insufficient stock") ||
          error.message.includes("is no longer available");

        if (!isStockError) {
          throw error;
        }

        console.log("Stock unavailable. Initiating customer refund.");

        // Refund the full captured payment.
        const refund = await refundCapturedPayment(
          payment,
          error.message
        );

        const refundProcessed = refund.status === "processed";

        await db.collection("paymentSessions").doc(sessionId).update({
          status: refundProcessed ? "Refunded" : "RefundPending",
          refundId: refund.id,
          refundStatus: refund.status,
          refundUpdatedAt: new Date(),
          ...(refundProcessed ? { refundedAt: new Date() } : {}),
        });

        // Mark this webhook as successfully handled.
        await eventRef.set({
          eventId,
          event: eventName,
          processed: true,
          refundId: refund.id,
          refundStatus: refund.status,
          receivedAt: new Date(),
          processedAt: new Date(),
        });

        return res.status(200).json({
          success: true,
          message: "Stock unavailable. Refund initiated.",
          refundId: refund.id,
        });
      }

      await eventRef.set({
        eventId,
        event: eventName,
        processed: true,
        orderId: result.orderId,
        receivedAt: new Date(),
        processedAt: new Date(),
      });

      return res.status(200).json({
        success: true,
        message: "Payment webhook processed.",
        orderId: result.orderId,
      });
    }

    // Record failed payment attempts without closing the payment session.
    if (eventName === "payment.failed") {
      const paymentEntity = payload.payment?.entity;

      if (paymentEntity?.order_id) {
        const sessions = await db
          .collection("paymentSessions")
          .where("razorpayOrderId", "==", paymentEntity.order_id)
          .limit(1)
          .get();

        if (!sessions.empty) {
          await sessions.docs[0].ref.update({
            lastPaymentFailure: {
              paymentId: paymentEntity.id || null,
              reason:
                paymentEntity.error_description || "Payment failed.",
              code: paymentEntity.error_code || null,
              recordedAt: new Date(),
            },
          });
        }
      }
    }

    // Handle refund status updates from Razorpay.
    if (
      eventName === "refund.created" ||
      eventName === "refund.processed" ||
      eventName === "refund.failed"
    ) {
      const refundEntity = payload.refund?.entity;

      if (!refundEntity?.id || !refundEntity?.payment_id) {
        throw new Error("Refund details are missing from webhook.");
      }

      const refundRef = db
        .collection("paymentRefunds")
        .doc(refundEntity.payment_id);

      const refundSnap = await refundRef.get();

      if (!refundSnap.exists) {
        throw new Error("Refund record not found. Razorpay should retry.");
      }

      const savedRefund = refundSnap.data();

      const expectedRefundStatus =
        eventName === "refund.created"
          ? "pending"
          : eventName === "refund.processed"
            ? "processed"
            : "failed";

      if (
        savedRefund.refundId !== refundEntity.id ||
        savedRefund.paymentId !== refundEntity.payment_id ||
        savedRefund.amount !== refundEntity.amount ||
        savedRefund.currency !== refundEntity.currency ||
        refundEntity.status !== expectedRefundStatus
      ) {
        throw new Error("Refund details do not match the saved record.");
      }

      const sessions = await db
        .collection("paymentSessions")
        .where("refundId", "==", refundEntity.id)
        .limit(1)
        .get();

      if (sessions.empty) {
        throw new Error("Payment session not found for this refund.");
      }

      const sessionRef = sessions.docs[0].ref;

      await db.runTransaction(async (transaction) => {
        const currentRefundSnap = await transaction.get(refundRef);
        const currentSessionSnap = await transaction.get(sessionRef);

        if (!currentRefundSnap.exists || !currentSessionSnap.exists) {
          throw new Error("Refund or payment session record not found.");
        }

        const currentRefund = currentRefundSnap.data();

        // A processed refund must never be downgraded.
        // A failed refund can still be corrected by a later processed event.
        // Ignore an older created event after a failure.
        const incomingStatus =
          eventName === "refund.processed"
            ? "processed"
            : eventName === "refund.failed"
              ? "failed"
              : "pending";

        if (currentRefund.status === "processed") {
          return;
        }

        if (
          currentRefund.status === "failed" &&
          incomingStatus !== "processed"
        ) {
          return;
        }

        const sessionStatus =
          incomingStatus === "processed"
            ? "Refunded"
            : incomingStatus === "failed"
              ? "RefundFailed"
              : "RefundPending";

        const now = new Date();

        transaction.update(refundRef, {
          status: refundEntity.status,
          updatedAt: now,
        });

        const sessionUpdate = {
          status: sessionStatus,
          refundStatus: refundEntity.status,
          refundUpdatedAt: now,
        };

        if (sessionStatus === "Refunded") {
          sessionUpdate.refundedAt = now;
        }

        transaction.update(sessionRef, sessionUpdate);
      });
    }

    // Record the webhook event as processed.
    await eventRef.set({
      eventId,
      event: eventName,
      processed: true,
      receivedAt: new Date(),
      processedAt: new Date(),
    });

    return res.status(200).json({
      success: true,
      message: "Webhook event processed.",
    });
  } catch (error) {
    console.error("Razorpay webhook error:", error);

    // A non-2xx response allows Razorpay to retry.
    return res.status(500).json({
      success: false,
      message: "Webhook processing failed.",
    });
  }
});

module.exports = router;