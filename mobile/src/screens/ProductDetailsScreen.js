import React from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCart } from "../context/CartContext";
import { isApprovedDealer, usePricing } from "../context/ProfileContext";

const fallbackImages = {
  "Water Purifier":
    "https://placehold.co/600x400/png?text=Water+Purifier",
  "Water Dispenser":
    "https://placehold.co/600x400/png?text=Water+Dispenser",
  "Water Pump":
    "https://placehold.co/600x400/png?text=Water+Pump",
  Filter:
    "https://placehold.co/600x400/png?text=Water+Filter",
  "Spare Parts":
    "https://placehold.co/600x400/png?text=Spare+Parts",
};

export default function ProductDetailsScreen({ route, navigation }) {
  const product = route.params?.product;
  const { profile, priceOf } = usePricing();
  const isDealer = isApprovedDealer(profile);

  const { addToCart } = useCart();

  if (!product) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Text style={styles.error}>Product information not found.</Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>Back to Products</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const price = priceOf(product);

  const handleAddToCart = () => {
    if (Number(product.stock) <= 0) {
      Alert.alert("Out of Stock", "This product is currently unavailable.");
      return;
    }

    const added = addToCart(product);

    if (!added) {
      Alert.alert(
        "Stock Limit",
        "Your cart already has all the available stock of this product."
      );
      return;
    }

    Alert.alert("Success", "Product added to your cart!");
  };

  const imageUri =
    product.image &&
    product.image.startsWith("http") &&
    !product.image.includes("loremflickr.com")
      ? product.image
      : fallbackImages[product.category] ||
        "https://placehold.co/600x400/png?text=Product";

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backText}>← Back to Products</Text>
        </TouchableOpacity>

        <Image
          source={{ uri: imageUri }}
          style={styles.productImage}
          resizeMode="contain"
        />

        <View style={styles.details}>
          <Text style={styles.category}>{product.category}</Text>

          <Text style={styles.name}>{product.name}</Text>

          <Text style={styles.price}>
            ₹{price.toLocaleString("en-IN")}
          </Text>

          {isDealer ? (
            <Text style={styles.dealerLabel}>
              Dealer Wholesale Price
            </Text>
          ) : null}

          <Text
  style={[
    styles.stock,
    Number(product.stock || 0) <= 10 && { color: "#B45309" },
    Number(product.stock || 0) <= 0 && styles.outOfStock,
  ]}
>
  {!(product.stock > 0)
    ? "Out of Stock"
    : product.stock <= 10
      ? `Low Stock: ${product.stock}`
      : `In Stock: ${product.stock}`}
</Text>

          <Text style={styles.heading}>Product Description</Text>

          <Text style={styles.description}>
            {product.description || "No description available."}
          </Text>

          <Text style={styles.heading}>Product Information</Text>

          <Text style={styles.info}>
            Category: {product.category}
          </Text>

          <Text style={styles.info}>
            Product: {product.name}
          </Text>

          <Text style={styles.info}>
            Available Stock: {product.stock}
          </Text>

          <TouchableOpacity
            style={[
              styles.addToCartButton,
              Number(product.stock) <= 0 && styles.disabledButton,
            ]}
            onPress={handleAddToCart}
            disabled={Number(product.stock) <= 0}
          >
            <Text style={styles.buttonText}>Add to Cart</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.continueButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.buttonText}>Continue Shopping</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#fff",
  },
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 40,
  },
  backButton: {
    paddingVertical: 16,
  },
  backText: {
    color: "#2563eb",
    fontSize: 16,
    fontWeight: "600",
  },
  productImage: {
    width: "100%",
    height: 280,
    backgroundColor: "#f8fafc",
  },
  details: {
    paddingTop: 20,
  },
  category: {
    color: "#64748b",
    fontSize: 14,
  },
  name: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#172033",
    marginTop: 8,
  },
  price: {
    fontSize: 25,
    fontWeight: "bold",
    color: "#0f766e",
    marginTop: 12,
  },
  dealerLabel: {
    color: "#2563eb",
    marginTop: 5,
  },
  stock: {
    color: "#15803d",
    marginTop: 12,
    fontWeight: "600",
  },
  outOfStock: {
    color: "#dc2626",
  },
  heading: {
    fontSize: 17,
    fontWeight: "bold",
    marginTop: 24,
    marginBottom: 8,
    color: "#172033",
  },
  description: {
    fontSize: 15,
    color: "#475569",
    lineHeight: 23,
  },
  info: {
    fontSize: 15,
    color: "#475569",
    marginTop: 6,
  },
  addToCartButton: {
    backgroundColor: "#0f766e",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 25,
  },
  disabledButton: {
    backgroundColor: "#94a3b8",
  },
  continueButton: {
    backgroundColor: "#2563eb",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 15,
    marginBottom: 30,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  error: {
    fontSize: 18,
    margin: 20,
  },
});