
const express = require("express");
const { Expo } = require("expo-server-sdk");
const { FieldValue } = require("firebase-admin/firestore");
const { db } = require("../firebaseAdmin");
const {
  verifyFirebaseToken,
  verifyAdmin,
} = require("../middleware/auth");

const router = express.Router();
const expo = new Expo();

// Send a push notification to one customer.
router.post("/send", verifyFirebaseToken, verifyAdmin, async (req, res) => {
  try {
    const { userId, title, body, data = {} } = req.body;

    if (
      typeof userId !== "string" ||
      !userId.trim() ||
      typeof title !== "string" ||
      !title.trim() ||
      typeof body !== "string" ||
      !body.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "User ID, title and message are required.",
      });
    }

    if (
      title.length > 100 ||
      body.length > 500 ||
      typeof data !== "object" ||
      data === null ||
      Array.isArray(data)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification details.",
      });
    }

    const userRef = db.collection("users").doc(userId.trim());
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      return res.status(404).json({
        success: false,
        message: "Customer not found.",
      });
    }

    const pushToken = userSnap.data().expoPushToken;

    if (!pushToken || !Expo.isExpoPushToken(pushToken)) {
      return res.status(400).json({
        success: false,
        message: "Customer has no valid Expo push token.",
      });
    }

    const message = {
      to: pushToken,
      sound: "default",
      title: title.trim(),
      body: body.trim(),
      data,
      priority: "high",
      channelId: "default",
    };

    const tickets = await expo.sendPushNotificationsAsync([message]);
    const ticket = tickets[0];

    if (!ticket) {
      throw new Error("Expo returned no notification ticket.");
    }

    const logData = {
      userId: userId.trim(),
      title: title.trim(),
      body: body.trim(),
      status: ticket.status === "ok" ? "AcceptedByExpo" : "SendError",
      ticketId: ticket.id || null,
      error: ticket.status === "error"
        ? {
            message: ticket.message || "Expo rejected the notification.",
            details: ticket.details || null,
          }
        : null,
      createdAt: new Date(),
    };

    await db.collection("notificationLogs").add(logData);

    if (ticket.status !== "ok") {
      // Remove an invalid token only if it has not since changed.
      if (ticket.details?.error === "DeviceNotRegistered") {
        await db.runTransaction(async (transaction) => {
          const latestUser = await transaction.get(userRef);

          if (latestUser.exists &&
              latestUser.data().expoPushToken === pushToken) {
            transaction.update(userRef, {
              expoPushToken: FieldValue.delete(),
            });
          }
        });
      }

      return res.status(502).json({
        success: false,
        message: ticket.message || "Expo rejected the notification.",
      });
    }

    return res.json({
      success: true,
      message: "Expo accepted the notification. Delivery receipt is pending.",
      ticketId: ticket.id,
    });
  } catch (error) {
    console.error("Notification error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send notification.",
    });
  }
});

// Check pending Expo receipts.
// Run this endpoint approximately 15 minutes after sending notifications.
router.post(
  "/check-receipts",
  verifyFirebaseToken,
  verifyAdmin,
  async (req, res) => {
    try {
      const logsSnap = await db
        .collection("notificationLogs")
        .where("status", "==", "AcceptedByExpo")
        .limit(1000)
        .get();

      if (logsSnap.empty) {
        return res.json({
          success: true,
          checked: 0,
          pending: 0,
          message: "No pending notification receipts.",
        });
      }

      const logs = logsSnap.docs.filter(
        (document) => document.data().ticketId
      );

      if (logs.length === 0) {
        return res.json({
          success: true,
          checked: 0,
          pending: 0,
          message: "No valid receipt IDs found.",
        });
      }

      const receiptIds = logs.map(
        (document) => document.data().ticketId
      );

      const receipts = await expo.getPushNotificationReceiptsAsync(
        receiptIds
      );

      let checked = 0;
      let pending = 0;
      let failed = 0;

      for (const log of logs) {
        const logData = log.data();
        const receipt = receipts[logData.ticketId];

        // Expo may not have generated the receipt yet.
        if (!receipt) {
          pending++;
          continue;
        }

        checked++;

        if (receipt.status === "ok") {
          await log.ref.update({
            status: "HandedToPushProvider",
            receiptCheckedAt: new Date(),
          });
          continue;
        }

        failed++;

        await log.ref.update({
          status: "DeliveryError",
          receiptError: {
            message: receipt.message || "Push delivery error.",
            details: receipt.details || null,
          },
          receiptCheckedAt: new Date(),
        });

        if (receipt.details?.error === "DeviceNotRegistered") {
          const userRef = db.collection("users").doc(logData.userId);

          await db.runTransaction(async (transaction) => {
            const userSnap = await transaction.get(userRef);

            // Do not delete a newer token registered by the customer.
            if (
              userSnap.exists &&
              userSnap.data().expoPushToken
            ) {
              const token = userSnap.data().expoPushToken;

              if (Expo.isExpoPushToken(token)) {
                // This log records the token's original recipient.
                // Only remove it when it still matches that token.
                const originalToken = logData.pushToken;

                if (originalToken && token === originalToken) {
                  transaction.update(userRef, {
                    expoPushToken: FieldValue.delete(),
                  });
                }
              }
            }
          });
        }
      }

      return res.json({
        success: true,
        checked,
        pending,
        failed,
        message: "Notification receipt check completed.",
      });
    } catch (error) {
      console.error("Receipt check error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to check notification receipts.",
      });
    }
  }
);

module.exports = router;
