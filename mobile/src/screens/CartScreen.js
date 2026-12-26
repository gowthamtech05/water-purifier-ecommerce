import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCart } from "../context/CartContext";

const fallbackImages = {
  "Water Purifier": "https://placehold.co/300x300/png?text=Water+Purifier",
  "Water Dispenser": "https://placehold.co/300x300/png?text=Dispenser",
  "Water Pump": "https://placehold.co/300x300/png?text=Water+Pump",
  Filter: "https://placehold.co/300x300/png?text=Water+Filter",
  "Spare Parts": "https://placehold.co/300x300/png?text=Spare+Parts",
};

// Lets dealers type a bulk quantity instead of tapping + many times.
function QuantityInput({ item, onChange }) {
  const [text, setText] = useState(String(item.quantity));

  useEffect(() => {
    setText(String(item.quantity));
  }, [item.quantity]);

  const commit = () => {
    const stock = Number(item.stock || 0);
    let quantity = parseInt(text, 10);

    if (!(quantity >= 1)) {
      setText(String(item.quantity));
      return;
    }

    if (quantity > stock) {
      Alert.alert("Stock Limit", `Only ${stock} available.`);
      quantity = stock;
    }

    setText(String(quantity));
    onChange(item.id, quantity);
  };

  return (
    <TextInput
      style={styles.quantityInput}
      value={text}
      onChangeText={(value) => setText(value.replace(/\D/g, ""))}
      onEndEditing={commit}
      keyboardType="number-pad"
      maxLength={4}
      selectTextOnFocus
    />
  );
}

export default function CartScreen({ navigation }) {
  const {
    cartItems,
    removeFromCart,
    updateQuantity,
    totalItems,
    totalPrice,
    stockIssues,
  } = useCart();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>My Cart</Text>

        {cartItems.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>Your Cart is Empty</Text>
            <Text style={styles.emptyText}>
              Add products to your cart to see them here.
            </Text>

            <TouchableOpacity
              style={styles.shopButton}
              onPress={() => navigation.popTo("Home")}
            >
              <Text style={styles.buttonText}>Continue Shopping</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {cartItems.map((item) => (
              <View key={item.id} style={styles.card}>
                <Image
                  source={{
                    uri:
                      item.image &&
                      item.image.startsWith("http") &&
                      !item.image.includes("loremflickr.com")
                        ? item.image
                        : fallbackImages[item.category] ||
                          "https://placehold.co/300x300/png?text=Product",
                  }}
                  style={styles.image}
                  resizeMode="contain"
                />

                <View style={styles.details}>
                  <Text style={styles.name}>{item.name}</Text>

                  <Text style={styles.price}>
                    ₹
                    {Number(
                      item.cartPrice ?? item.retailPrice
                    ).toLocaleString("en-IN")}
                  </Text>

                  <View style={styles.quantityRow}>
                    <TouchableOpacity
                      style={styles.quantityButton}
                      onPress={() =>
                        updateQuantity(item.id, item.quantity - 1)
                      }
                      disabled={item.quantity <= 1}
                    >
                      <Text style={styles.quantityText}>−</Text>
                    </TouchableOpacity>

                    <QuantityInput item={item} onChange={updateQuantity} />

                    <TouchableOpacity
                      style={styles.quantityButton}
                      onPress={() =>
                        updateQuantity(
                          item.id,
                          Math.min(item.quantity + 1, item.stock)
                        )
                      }
                      disabled={item.quantity >= item.stock}
                    >
                      <Text style={styles.quantityText}>+</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.lineTotal}>
                    Item total: ₹
                    {(item.cartPrice * item.quantity).toLocaleString("en-IN")}
                  </Text>

                  <TouchableOpacity
                    onPress={() => removeFromCart(item.id)}
                  >
                    <Text style={styles.remove}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            <View style={styles.summary}>
              <Text style={styles.totalLabel}>Total Quantity</Text>
              <Text style={styles.totalLabel}>{totalItems}</Text>
            </View>

            <View style={styles.summary}>
              <Text style={styles.totalLabel}>Total Amount</Text>
              <Text style={styles.totalPrice}>
                ₹{totalPrice.toLocaleString("en-IN")}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.checkoutButton}
              onPress={() =>
                stockIssues.length
                  ? Alert.alert(
                      "Stock changed",
                      stockIssues
                        .map((i) => `${i.name}: ${i.stock} available`)
                        .join("\n") +
                        "\nReduce the quantity or remove the item."
                    )
                  : navigation.navigate("Checkout")
              }
            >
              <Text style={styles.buttonText}>Proceed to Checkout</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.continueButton}
              onPress={() => navigation.popTo("Home")}
            >
              <Text style={styles.continueText}>Continue Shopping</Text>
            </TouchableOpacity>
          </>
        )}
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
    paddingBottom: 40,
  },
  backButton: {
    alignSelf: "flex-start",
    paddingVertical: 8,
    marginBottom: 8,
  },
  backText: {
    color: "#2563eb",
    fontSize: 16,
    fontWeight: "600",
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#172033",
    marginBottom: 20,
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 70,
  },
  emptyTitle: {
    fontSize: 21,
    fontWeight: "bold",
    color: "#172033",
  },
  emptyText: {
    color: "#64748b",
    marginTop: 10,
    textAlign: "center",
  },
  shopButton: {
    backgroundColor: "#2563eb",
    padding: 15,
    borderRadius: 10,
    marginTop: 25,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    marginBottom: 15,
    flexDirection: "row",
    elevation: 2,
  },
  image: {
    width: 110,
    height: 130,
    backgroundColor: "#f8fafc",
  },
  details: {
    flex: 1,
    paddingLeft: 15,
    justifyContent: "center",
  },
  name: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#172033",
  },
  price: {
    fontSize: 19,
    fontWeight: "bold",
    color: "#0f766e",
    marginTop: 8,
  },
  quantityRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
  },
  quantityButton: {
    backgroundColor: "#e2e8f0",
    width: 32,
    height: 32,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  quantityText: {
    fontSize: 20,
    fontWeight: "bold",
  },
  quantityInput: {
    marginHorizontal: 10,
    minWidth: 56,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 7,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "bold",
    color: "#172033",
  },
  lineTotal: {
    marginTop: 8,
    color: "#475569",
    fontWeight: "600",
  },
  remove: {
    color: "#dc2626",
    marginTop: 10,
    fontWeight: "600",
  },
  summary: {
    backgroundColor: "#fff",
    padding: 18,
    borderRadius: 12,
    marginTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  totalLabel: {
    fontSize: 17,
    fontWeight: "600",
    color: "#172033",
  },
  totalPrice: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#0f766e",
  },
  checkoutButton: {
    backgroundColor: "#2563eb",
    padding: 17,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 20,
  },
  continueButton: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#2563eb",
    alignItems: "center",
    marginTop: 12,
  },
  continueText: {
    color: "#2563eb",
    fontSize: 16,
    fontWeight: "bold",
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});