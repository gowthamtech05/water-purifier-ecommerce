import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase/firebase";
import { formatPrice, formatDate } from "./OrderHistoryScreen";

function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} selectable>
        {value}
      </Text>
    </View>
  );
}

export default function OrderDetailsScreen({ route, navigation }) {
  const orderId = route.params?.orderId;
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      return;
    }

    return onSnapshot(
      doc(db, "orders", orderId),
      (snapshot) => {
        setOrder(snapshot.exists() ? snapshot.data() : null);
        setLoading(false);
      },
      (error) => {
        console.log("Order loading error:", error);
        setLoading(false);
      }
    );
  }, [orderId]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.link}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Order Details</Text>

        {loading ? (
          <ActivityIndicator size="large" color="#087EBA" />
        ) : !order ? (
          <Text style={styles.label}>Order could not be loaded.</Text>
        ) : (
          <>
            <View style={styles.card}>
              <Row label="Order ID" value={order.orderId || orderId} />
              <Row label="Order Date" value={formatDate(order.createdAt)} />
              <Row label="Order Status" value={order.status} />
              <Row label="Payment Method" value={order.paymentMethod} />
              <Row label="Payment Status" value={order.paymentStatus} />
            </View>

            <Text style={styles.heading}>Products</Text>
            <View style={styles.card}>
              {order.items?.map((item) => (
                <Row
                  key={item.productId}
                  label={`${item.name} (${item.quantity} × ${formatPrice(item.price)})`}
                  value={formatPrice(item.total)}
                />
              ))}
              <Row label="Subtotal" value={formatPrice(order.subtotal)} />
              <Row label="Delivery Charge" value={formatPrice(order.deliveryCharge)} />
              <Row label="Total Amount" value={formatPrice(order.totalAmount)} />
            </View>

            <Text style={styles.heading}>Delivery Address</Text>
            <View style={styles.card}>
              <Text style={styles.value}>
                {order.customerName}, {order.phone}
                {"\n"}
                {order.address?.street}
                {"\n"}
                {order.address?.city}, {order.address?.state} -{" "}
                {order.address?.pincode}
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc" },
  content: { padding: 20, paddingBottom: 40 },
  link: { color: "#2563eb", fontSize: 16, fontWeight: "600" },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#172033",
    marginTop: 14,
    marginBottom: 14,
  },
  heading: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#172033",
    marginTop: 20,
    marginBottom: 10,
  },
  card: { backgroundColor: "#fff", borderRadius: 12, padding: 16 },
  row: { paddingVertical: 7 },
  label: { color: "#64748b", fontSize: 13 },
  value: { color: "#172033", fontSize: 15, fontWeight: "600", marginTop: 3 },
});