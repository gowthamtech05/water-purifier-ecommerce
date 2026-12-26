import { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
} from "react-native";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase/firebase";
import { useCart } from "../context/CartContext";
import { isApprovedDealer, usePricing } from "../context/ProfileContext";

const categories = [
  "All",
  "Water Purifier",
  "Water Dispenser",
  "Water Pump",
  "Filter",
  "Spare Parts",
];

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

export default function ProductScreen({ profile, navigation }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const { totalItems } = useCart();
  const { priceOf, pricesLoading } = usePricing();

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "products"),
      (snapshot) => {
        const productList = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        setProducts(productList);
        setLoading(false);
      },
      (error) => {
        console.log("Products loading error:", error);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch =
        product.name?.toLowerCase().includes(search.toLowerCase()) ||
        product.category?.toLowerCase().includes(search.toLowerCase());

      const matchesCategory =
        selectedCategory === "All" ||
        product.category === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, selectedCategory]);

  const approvedDealer = isApprovedDealer(profile);

  const renderProduct = ({ item }) => {
    const price = priceOf(item);

    return (
      <TouchableOpacity
        style={styles.productCard}
        onPress={() =>
          navigation.navigate("ProductDetails", { product: item })
        }
      >
        <Image
          source={{
            uri:
              item.image &&
              item.image.startsWith("http") &&
              !item.image.includes("loremflickr.com")
                ? item.image
                : fallbackImages[item.category] ||
                  "https://placehold.co/600x400/png?text=Product",
          }}
          style={styles.productImage}
          resizeMode="contain"
        />

        <View style={styles.productInfo}>
          <Text style={styles.productCategory}>
            {item.category}
          </Text>

          <Text style={styles.productName} numberOfLines={2}>
            {item.name}
          </Text>

          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>

          <Text style={styles.price}>
            ₹{Number(price || 0).toLocaleString("en-IN")}
          </Text>

          <Text
  style={[
    styles.stock,
    Number(item.stock || 0) <= 10 && { color: "#B45309" },
  ]}
>
  {!(item.stock > 0)
    ? "Out of Stock"
    : item.stock <= 10
      ? `Low Stock: ${item.stock}`
      : `In Stock: ${item.stock}`}
</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>AQUA</Text>
          <Text style={styles.welcome}>
            Hello, {profile?.name || "User"}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <Text style={styles.role}>
            {approvedDealer ? "DEALER" : "CUSTOMER"}
          </Text>

          <TouchableOpacity
            style={styles.cartButton}
            onPress={() => navigation.navigate("Cart")}
          >
            <Text style={styles.cartButtonText}>🛒 Cart</Text>

            {totalItems > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{totalItems}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {profile?.role === "dealer" &&
        profile?.dealerStatus !== "approved" && (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>
              {profile?.dealerStatus === "rejected"
                ? "Your dealer application was not approved. Retail prices apply."
                : "Your dealer account is awaiting admin approval. Wholesale pricing will be available after approval."}
            </Text>
          </View>
        )}

      <Text style={styles.heading}>Explore Products</Text>

      <TextInput
        style={styles.search}
        placeholder="Search water purifiers, filters..."
        value={search}
        onChangeText={setSearch}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoryList}
      >
        {categories.map((category) => (
          <TouchableOpacity
            key={category}
            onPress={() => setSelectedCategory(category)}
            style={[
              styles.categoryButton,
              selectedCategory === category &&
                styles.selectedCategory,
            ]}
          >
            <Text
              style={[
                styles.categoryText,
                selectedCategory === category &&
                  styles.selectedCategoryText,
              ]}
            >
              {category}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading || pricesLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#087EBA" />
          <Text style={styles.loadingText}>Loading products...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id}
          renderItem={renderProduct}
          numColumns={2}
          columnWrapperStyle={styles.productRow}
          contentContainerStyle={styles.productList}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>
                No products found
              </Text>
              <Text style={styles.emptyText}>
                Try another search or category.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F8FC",
    paddingTop: 48,
  },
  header: {
    paddingHorizontal: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#087EBA",
    letterSpacing: 2,
  },
  welcome: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 4,
  },
  role: {
    color: "#087EBA",
    fontWeight: "bold",
    fontSize: 12,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cartButton: {
    backgroundColor: "#087EBA",
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 20,
  },
  cartButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 13,
  },
  badge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: "#DC2626",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "bold",
  },
  notice: {
    margin: 16,
    backgroundColor: "#FEF3C7",
    padding: 12,
    borderRadius: 10,
  },
  noticeText: {
    color: "#92400E",
    lineHeight: 19,
  },
  heading: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#123047",
    marginHorizontal: 18,
    marginTop: 22,
  },
  search: {
    backgroundColor: "#fff",
    marginHorizontal: 18,
    marginTop: 15,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    fontSize: 14,
  },
  categoryList: {
    height: 58,
    marginTop: 15,
    marginBottom: 12,
    paddingLeft: 18,
  },
  categoryButton: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: "#fff",
    borderRadius: 20,
    marginRight: 9,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  selectedCategory: {
    backgroundColor: "#087EBA",
    borderColor: "#087EBA",
  },
  categoryText: {
    color: "#475569",
    fontSize: 12,
    fontWeight: "600",
  },
  selectedCategoryText: {
    color: "#fff",
  },
  productList: {
    paddingHorizontal: 12,
    paddingBottom: 30,
  },
  productRow: {
    justifyContent: "space-between",
  },
  productCard: {
    width: "48%",
    backgroundColor: "#fff",
    borderRadius: 13,
    marginBottom: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E8EEF4",
  },
  productImage: {
    width: "100%",
    height: 135,
    backgroundColor: "#fff",
  },
  productInfo: {
    padding: 11,
  },
  productCategory: {
    color: "#087EBA",
    fontSize: 10,
    fontWeight: "bold",
  },
  productName: {
    color: "#123047",
    fontSize: 14,
    fontWeight: "bold",
    marginTop: 5,
    minHeight: 36,
  },
  description: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 5,
    minHeight: 30,
  },
  price: {
    fontSize: 17,
    color: "#087EBA",
    fontWeight: "bold",
    marginTop: 9,
  },
  stock: {
    fontSize: 11,
    color: "#15803D",
    marginTop: 5,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },
  loadingText: {
    marginTop: 12,
    color: "#64748B",
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#123047",
  },
  emptyText: {
    color: "#64748B",
    marginTop: 7,
  },
});