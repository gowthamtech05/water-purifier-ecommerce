import { useEffect, useState } from "react";
import { FlatList, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../firebase/firebase";
import { usePricing } from "../context/ProfileContext";
import { ui } from "../components/ui";

const categories = ["Water Purifier", "Water Dispenser", "Water Pump", "Filter", "Spare Parts"];

export default function CategoriesScreen({ navigation }) {
  const [category, setCategory] = useState(categories[0]);
  const [products, setProducts] = useState([]);
  const { priceOf } = usePricing();

  useEffect(() => {
    setProducts([]);
    return onSnapshot(
      query(collection(db, "products"), where("category", "==", category)),
      (s) => setProducts(s.docs.map((d) => ({ ...d.data(), id: d.id }))),
      (e) => console.log("Category error:", e)
    );
  }, [category]);

  return (
    <SafeAreaView style={ui.screen}>
      <View style={{ paddingHorizontal: 20 }}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={ui.link}>← Back</Text>
        </TouchableOpacity>
        <Text style={ui.title}>Categories</Text>
        <View style={ui.chips}>
          {categories.map((c) => (
            <TouchableOpacity key={c} onPress={() => setCategory(c)}
              style={[ui.chip, c === category && ui.chipOn]}>
              <Text>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        contentContainerStyle={ui.content}
        ListEmptyComponent={<Text style={ui.muted}>No products in this category.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity style={ui.card}
            onPress={() => navigation.navigate("ProductDetails", { product: item })}>
            <Text style={ui.bold}>{item.name}</Text>
            <Text style={ui.muted}>₹{priceOf(item).toLocaleString("en-IN")}</Text>
            <Text style={ui.muted}>
              {!(item.stock > 0) ? "Out of Stock" : item.stock <= 10 ? `Low Stock: ${item.stock}` : "In Stock"}
            </Text>
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
}