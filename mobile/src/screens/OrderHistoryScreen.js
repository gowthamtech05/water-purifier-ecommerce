import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebase/firebase";

export const formatPrice = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

export const formatDate = (timestamp) =>
  timestamp?.toDate
    ? timestamp.toDate().toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "Date pending";

export default function OrderHistoryScreen({ navigation }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const ordersQuery = query(
      collection(db, "orders"),
      where("userId", "==", auth.currentUser?.uid || "")
    );

    return onSnapshot(
      ordersQuery,
      (snapshot) => {
        const list = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        // Newest first. Sorting here avoids needing a Firestore index.
        list.sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() ?? 0) -
            (a.createdAt?.toMillis?.() ?? 0)
        );

        setOrders(list);
        setError("");
        setLoading(false);
      },
      (snapshotError) => {
        console.log("Orders loading error:", snapshotError);
        setError("Could not load your orders. Please try again.");
        setLoading(false);
      }
    );
  }, []);

  const renderOrder = ({ item }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigation.navigate("OrderDetails", { orderId: item.id })}
    >
      <Text style={styles.orderId}>
        Order ID: {item.orderId || item.id}
      </Text>
      <Text style={styles.muted}>{formatDate(item.createdAt)}</Text>

      <View style={styles.items}>
        {item.items?.map((product) => (
          <Text key={product.productId} style={styles.itemText}>
            {product.name} × {product.quantity}
          </Text>
        ))}
      </View>

      <Text style={styles.total}>{formatPrice(item.totalAmount)}</Text>
      <Text style={styles.muted}>
        Payment: {item.paymentMethod} ({item.paymentStatus})
      </Text>
      <Text style={styles.status}>Order Status: {item.status}</Text>
      <Text style={styles.link}>View details →</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.link}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>My Orders</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#087EBA" />
      ) : error ? (
        <Text style={styles.empty}>{error}</Text>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          renderItem={renderOrder}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View>
              <Text style={styles.empty}>You have no orders yet.</Text>
              <TouchableOpacity
                style={styles.button}
                onPress={() => navigation.popTo("Home")}
              >
                <Text style={styles.buttonText}>Start Shopping</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc" },
  header: { paddingHorizontal: 20, paddingTop: 10 },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#172033",
    marginTop: 14,
    marginBottom: 14,
  },
  list: { paddingHorizontal: 20, paddingBottom: 30 },
  card: { backgroundColor: "#fff", borderRadius: 12, padding: 16, marginBottom: 14 },
  orderId: { fontWeight: "bold", color: "#172033" },
  muted: { color: "#64748b", marginTop: 5 },
  items: { marginTop: 10 },
  itemText: { color: "#475569", marginTop: 3 },
  total: { fontSize: 19, fontWeight: "bold", color: "#0f766e", marginTop: 10 },
  status: { fontWeight: "600", color: "#172033", marginTop: 5 },
  link: { color: "#2563eb", fontSize: 15, fontWeight: "600", marginTop: 8 },
  empty: { textAlign: "center", color: "#64748b", marginTop: 50, paddingHorizontal: 20 },
  button: {
    backgroundColor: "#2563eb",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 20,
  },
  buttonText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
});