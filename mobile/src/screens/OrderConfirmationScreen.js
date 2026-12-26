
import React from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const formatPrice = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

export default function OrderConfirmationScreen({ route, navigation }) {
  const order = route.params?.order;

  const paymentMethod = order?.paymentMethod || "COD";

  const address =
    typeof order?.address === "object" && order.address
      ? order.address
      : null;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {order ? (
          <>
            <Text style={styles.icon}>✅</Text>

            <Text style={styles.title}>
              Order Placed Successfully!
            </Text>

            <Text style={styles.subtitle}>
              Thank you for shopping with Califnco.
            </Text>

            <View style={styles.card}>
              <Text style={styles.label}>Order ID</Text>
              <Text style={styles.value} selectable>
                {order.orderId}
              </Text>

              <Text style={styles.label}>Total Amount</Text>
              <Text style={styles.amount}>
                {formatPrice(order.totalAmount)}
              </Text>

              <Text style={styles.label}>Payment Method</Text>
              <Text style={styles.value}>
                {paymentMethod === "Razorpay"
                  ? "Online Payment (Razorpay)"
                  : "Cash on Delivery"}
              </Text>

              <Text style={styles.label}>Payment Status</Text>
              <Text style={styles.value}>
                {order.paymentStatus ||
                  (paymentMethod === "Razorpay" ? "Paid" : "Pending")}
              </Text>

              {order.customerName || address ? (
                <>
                  <Text style={styles.label}>Delivery Address</Text>
                  <Text style={styles.value}>
                    {order.customerName || ""}
                    {order.phone ? `, ${order.phone}` : ""}
                    {address?.street
                      ? `\n${address.street}`
                      : ""}
                    {address?.city || address?.state
                      ? `\n${address.city || ""}${
                          address.city && address.state ? ", " : ""
                        }${address.state || ""}`
                      : ""}
                    {address?.pincode
                      ? ` - ${address.pincode}`
                      : ""}
                  </Text>
                </>
              ) : null}
            </View>

            <TouchableOpacity
              style={styles.button}
              onPress={() =>
                navigation.navigate("OrderDetails", {
                  orderId: order.orderId,
                })
              }
            >
              <Text style={styles.buttonText}>View Order</Text>
            </TouchableOpacity>
          </>
        ) : (
          <Text style={styles.title}>
            Order information not found.
          </Text>
        )}

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => navigation.popTo("Home")}
        >
          <Text style={styles.buttonText}>Continue Shopping</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  content: {
    padding: 20,
    paddingTop: 40,
  },
  icon: {
    fontSize: 54,
    textAlign: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#172033",
    textAlign: "center",
    marginTop: 14,
  },
  subtitle: {
    color: "#64748b",
    textAlign: "center",
    marginTop: 8,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 18,
    marginTop: 24,
  },
  label: {
    color: "#64748b",
    fontSize: 13,
    marginTop: 14,
  },
  value: {
    color: "#172033",
    fontSize: 16,
    fontWeight: "600",
    marginTop: 4,
    lineHeight: 23,
  },
  amount: {
    color: "#0f766e",
    fontSize: 22,
    fontWeight: "bold",
    marginTop: 4,
  },
  button: {
    backgroundColor: "#2563eb",
    padding: 17,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 25,
  },
  secondaryButton: {
    backgroundColor: "#475569",
    padding: 17,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 14,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});
