
import { useEffect, useState } from "react";
import { FlatList, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  collection,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "../firebase/firebase";
import { ui } from "../components/ui";

export default function NotificationsScreen({ navigation }) {
  const [list, setList] = useState([]);
  const [message, setMessage] = useState("Loading...");

  useEffect(() => {
    const user = auth.currentUser;

    if (!user) {
      setList([]);
      setMessage("Please log in to view notifications.");
      return;
    }

    return onSnapshot(
      query(
        collection(db, "notifications"),
        where("userId", "==", user.uid)
      ),
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({
          ...d.data(),
          id: d.id,
        }));

        items.sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() || 0) -
            (a.createdAt?.toMillis?.() || 0)
        );

        setList(items);
        setMessage("You have no notifications yet.");
      },
      (error) => {
        console.log("Notifications error:", error);
        setMessage("Could not load notifications.");
      }
    );
  }, []);

  const open = (item) => {
    if (!item.read) {
      updateDoc(doc(db, "notifications", item.id), {
        read: true,
      }).catch((error) =>
        console.log("Mark read error:", error)
      );
    }

    // Admin notifications store navigation details inside data.
    const data = item.data || {};
    const type = data.type || item.type;
    const targetId = data.targetId || item.targetId;

    if (type === "order") {
      if (targetId) {
        navigation.navigate("OrderDetails", {
          orderId: targetId,
        });
      } else {
        navigation.navigate("OrderHistory");
      }
    } else if (type === "service") {
      navigation.navigate("ServiceHistory");
    }
  };

  return (
    <SafeAreaView style={ui.screen}>
      <View style={{ paddingHorizontal: 20 }}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={ui.link}>← Back</Text>
        </TouchableOpacity>

        <Text style={ui.title}>Notifications</Text>
      </View>

      <FlatList
        data={list}
        keyExtractor={(item) => item.id}
        contentContainerStyle={ui.content}
        ListEmptyComponent={
          <Text style={ui.muted}>{message}</Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[
              ui.card,
              !item.read && ui.chipOn,
            ]}
            onPress={() => open(item)}
          >
            <Text style={ui.bold}>
              {item.title || "Notification"}
              {item.read ? "" : " (New)"}
            </Text>

            <Text style={ui.muted}>
              {item.body || item.message || ""}
            </Text>

            <Text style={ui.muted}>
              {item.data?.type || item.type || "General"},{" "}
              {item.createdAt?.toDate?.().toLocaleString("en-IN") ||
                "Just now"}
            </Text>
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
}
