
const { db } = require("../firebaseAdmin");

async function finalizePayment({
  sessionId,
  payment,
  userId = null,
}) {
  if (
    !sessionId ||
    !payment?.id ||
    !payment?.order_id ||
    payment.status !== "captured" ||
    payment.currency !== "INR" ||
    !Number.isSafeInteger(payment.amount) ||
    payment.amount <= 0
  ) {
    throw new Error("Invalid or uncaptured payment details.");
  }

  const sessionRef = db.collection("paymentSessions").doc(sessionId);
  const paymentRef = db.collection("verifiedPayments").doc(payment.id);

  return db.runTransaction(async (transaction) => {
    const sessionSnap = await transaction.get(sessionRef);
    const paymentSnap = await transaction.get(paymentRef);

    if (!sessionSnap.exists) {
      throw new Error("Payment session not found.");
    }

    const session = sessionSnap.data();

    if (!session.userId || (userId && session.userId !== userId)) {
      throw new Error("Payment belongs to another user.");
    }

    if (session.razorpayOrderId !== payment.order_id) {
      throw new Error("Razorpay order does not match.");
    }

    if (
      !Number.isSafeInteger(session.amountInPaise) ||
      payment.amount !== session.amountInPaise
    ) {
      throw new Error("Payment amount does not match.");
    }

    if (paymentSnap.exists) {
      const existingPayment = paymentSnap.data();

      if (
        existingPayment.sessionId !== sessionId ||
        existingPayment.userId !== session.userId ||
        existingPayment.razorpayOrderId !== payment.order_id ||
        existingPayment.razorpayPaymentId !== payment.id ||
        !existingPayment.orderId
      ) {
        throw new Error("Payment was already used for another transaction.");
      }

      return {
        orderId: existingPayment.orderId,
        alreadyProcessed: true,
      };
    }

    if (session.status === "Paid") {
      if (
        !session.finalOrderId ||
        session.razorpayPaymentId !== payment.id
      ) {
        throw new Error("Payment session has an inconsistent payment record.");
      }

      return {
        orderId: session.finalOrderId,
        alreadyProcessed: true,
      };
    }

    if (session.status !== "Created") {
      throw new Error("Payment session is not available.");
    }

    // Validate the saved order details.
    if (
      !Array.isArray(session.items) ||
      session.items.length === 0 ||
      !Number.isFinite(session.subtotal) ||
      !Number.isFinite(session.deliveryCharge) ||
      !Number.isFinite(session.totalAmount) ||
      session.subtotal <= 0 ||
      session.deliveryCharge < 0 ||
      session.totalAmount <= 0 ||
      Math.round(session.totalAmount * 100) !== payment.amount
    ) {
      throw new Error("Payment session contains invalid order details.");
    }

    let calculatedSubtotal = 0;
    const seenProductIds = new Set();

    for (const item of session.items) {
      if (
        !item.productId ||
        typeof item.productId !== "string" ||
        seenProductIds.has(item.productId) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        typeof item.price !== "number" ||
        !Number.isFinite(item.price) ||
        item.price <= 0 ||
        !Number.isFinite(item.total) ||
        Math.abs(item.total - item.price * item.quantity) > 0.001
      ) {
        throw new Error("Payment session contains invalid product details.");
      }

      seenProductIds.add(item.productId);
      calculatedSubtotal += item.total;
    }

    if (
      Math.abs(calculatedSubtotal - session.subtotal) > 0.001 ||
      Math.abs(
        session.subtotal + session.deliveryCharge - session.totalAmount
      ) > 0.001
    ) {
      throw new Error("Payment session totals do not match.");
    }

    const productRefs = session.items.map((item) =>
      db.collection("products").doc(item.productId)
    );

    // Complete all reads before writing.
    const productSnaps = await Promise.all(
      productRefs.map((ref) => transaction.get(ref))
    );

    const quantities = {};
    const unitPrices = {};

    for (let index = 0; index < session.items.length; index++) {
      const item = session.items[index];
      const productSnap = productSnaps[index];

      if (!productSnap.exists) {
        throw new Error(`${item.name} is no longer available.`);
      }

      const stock = productSnap.data().stock;

      if (
        !Number.isInteger(stock) ||
        stock < 0 ||
        stock < item.quantity
      ) {
        throw new Error(
          `Insufficient stock for ${item.name}. Refund required.`
        );
      }

      quantities[item.productId] = item.quantity;
      unitPrices[item.productId] = item.price;
    }

    const orderRef = db.collection("orders").doc();

    const order = {
      orderId: orderRef.id,
      userId: session.userId,
      userRole: session.userRole,
      customerName: session.customerName,
      phone: session.phone,
      address: session.address,
      items: session.items,
      quantities,
      unitPrices,
      subtotal: session.subtotal,
      deliveryCharge: session.deliveryCharge,
      totalAmount: session.totalAmount,
      paymentMethod: "Razorpay",
      paymentStatus: "Paid",
      razorpayOrderId: payment.order_id,
      razorpayPaymentId: payment.id,
      status: "Pending",
      createdAt: new Date(),
    };

    transaction.set(orderRef, order);

    productRefs.forEach((ref, index) => {
      transaction.update(ref, {
        stock: productSnaps[index].data().stock -
          session.items[index].quantity,
        lastOrderId: orderRef.id,
      });
    });

    transaction.update(sessionRef, {
      status: "Paid",
      finalOrderId: orderRef.id,
      razorpayPaymentId: payment.id,
      paidAt: new Date(),
    });

    transaction.set(paymentRef, {
      orderId: orderRef.id,
      sessionId,
      userId: session.userId,
      razorpayOrderId: payment.order_id,
      razorpayPaymentId: payment.id,
      amount: payment.amount,
      currency: payment.currency,
      createdAt: new Date(),
    });

    return {
      orderId: orderRef.id,
      alreadyProcessed: false,
    };
  });
}

module.exports = { finalizePayment };
