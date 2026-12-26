import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import ProductScreen from "./ProductScreen";

const links = [
  ["Home", "Home"],
  ["Categories", "Categories"],
  ["Cart", "Cart"],
  ["OrderHistory", "My Orders"],
  ["Profile", "Profile"],
];

// Logout now lives on the Profile screen.
export default function HomeScreen({ profile, navigation }) {
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <ProductScreen profile={profile} navigation={navigation} />
      </View>
      <View style={styles.bar}>
        {links.map(([route, label]) => (
          <TouchableOpacity key={route} style={styles.tab} onPress={() => navigation.navigate(route)}>
            <Text style={styles.text}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8FC" },
  content: { flex: 1 },
  bar: { flexDirection: "row", backgroundColor: "#123047", paddingBottom: 14 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 14 },
  text: { color: "#fff", fontWeight: "bold" },
});