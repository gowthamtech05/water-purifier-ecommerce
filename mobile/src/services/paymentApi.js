
import { auth } from "../firebase/firebase";

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

async function authenticatedRequest(endpoint, body) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please log in again.");
  }

  if (!API_URL) {
    throw new Error("Backend URL is not configured.");
  }

  const token = await user.getIdToken();

  const response = await fetch(
    `${API_URL}/api/payments/${endpoint}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Payment request failed.");
  }

  return data;
}

export async function createPaymentOrder(cartItems, delivery) {
  return authenticatedRequest("create-order", {
    cartItems,
    delivery,
  });
}

export async function verifyPayment(paymentDetails) {
  return authenticatedRequest("verify-payment", paymentDetails);
}
