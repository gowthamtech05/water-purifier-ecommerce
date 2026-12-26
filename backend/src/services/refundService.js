
const crypto = require("crypto");
const { db } = require("../firebaseAdmin");

async function refundCapturedPayment(payment, reason) {
  if (
    !payment?.id ||
    payment.status !== "captured" ||
    !Number.isInteger(payment.amount) ||
    payment.amount <= 0
  ) {
    throw new Error("Invalid captured payment for refund.");
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error("Razorpay credentials are not configured.");
  }

  const refundRef = db.collection("paymentRefunds").doc(payment.id);

  const authorization =
    "Basic " +
    Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const existingSnap = await refundRef.get();

  // Check the latest Razorpay status of an existing refund.
  if (existingSnap.exists) {
    const existing = existingSnap.data();

    if (
      existing.paymentId !== payment.id ||
      existing.amount !== payment.amount
    ) {
      throw new Error("Existing refund record does not match the payment.");
    }

    if (existing.refundId) {
      const response = await fetch(
        `https://api.razorpay.com/v1/refunds/${existing.refundId}`,
        {
          method: "GET",
          headers: { Authorization: authorization },
        }
      );

      const latest = await response.json();

      if (!response.ok) {
        throw new Error(
          latest?.error?.description ||
          "Unable to verify the existing refund."
        );
      }

      if (
        latest.id !== existing.refundId ||
        latest.payment_id !== payment.id ||
        latest.amount !== payment.amount
      ) {
        throw new Error("Razorpay refund details do not match.");
      }

      await refundRef.set(
        {
          status: latest.status,
          updatedAt: new Date(),
        },
        { merge: true }
      );

      if (latest.status === "pending" || latest.status === "processed") {
        return latest;
      }

      if (latest.status === "failed") {
        throw new Error(
          "The previous refund failed. Please review it in Razorpay Dashboard before retrying."
        );
      }

      throw new Error("Unknown refund status. Manual review is required.");
    }
  }

  const idempotencyKey = `refund_${payment.id}`;

  const receipt = `stock-${crypto
    .createHash("sha256")
    .update(payment.id)
    .digest("hex")
    .slice(0, 24)}`;

  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${payment.id}/refund`,
    {
      method: "POST",
      headers: {
        Authorization: authorization,
        "Content-Type": "application/json",
        "X-Refund-Idempotency": idempotencyKey,
      },
      body: JSON.stringify({
        amount: payment.amount,
        speed: "normal",
        receipt,
        notes: {
          reason: "Product unavailable",
        },
      }),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    console.error("Razorpay refund request failed:", result);
    throw new Error(
      result?.error?.description ||
      "Razorpay refund request failed."
    );
  }

  if (
    !result.id ||
    result.payment_id !== payment.id ||
    result.amount !== payment.amount
  ) {
    throw new Error("Razorpay returned an unexpected refund response.");
  }

  await refundRef.set(
    {
      paymentId: payment.id,
      refundId: result.id,
      amount: result.amount,
      currency: result.currency,
      status: result.status,
      reason: String(reason || "Product unavailable").slice(0, 200),
      idempotencyKey,
      updatedAt: new Date(),
    },
    { merge: true }
  );

  if (result.status === "failed") {
    throw new Error(
      "Razorpay refund failed. Please review it in Razorpay Dashboard."
    );
  }

  if (result.status !== "pending" && result.status !== "processed") {
    throw new Error("Unknown refund status. Manual review is required.");
  }

  return result;
}

module.exports = { refundCapturedPayment };
