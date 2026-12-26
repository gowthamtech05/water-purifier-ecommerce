import { useEffect, useState } from "react";
import { FlatList, Text, TouchableOpacity, View, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { auth, db } from "../firebase/firebase";
import { ui } from "../components/ui";

const colors = {
  Pending: "#B45309", Confirmed: "#4338CA", Assigned: "#7E22CE",
  "In Progress": "#0369A1", Completed: "#15803D", Cancelled: "#B91C1C",
};

export default function ServiceHistoryScreen({ navigation }) {
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState("");

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "services"), where("userId", "==", auth.currentUser.uid)),
        (snapshot) => {
          const list = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }));
          list.sort((a, b) => (b.createdAt?.toMillis?.() ?? Date.now()) - (a.createdAt?.toMillis?.() ?? Date.now()));
          setRequests(list);
        },
        (e) => {
          console.log("Service history error:", e);
          setError("Could not load your service requests.");
        }
      ),
    []
  );

  return (
    <SafeAreaView style={ui.screen}>
      <View style={{ paddingHorizontal: 20 }}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={ui.link}>← Back</Text>
        </TouchableOpacity>
        <Text style={ui.title}>Service History</Text>
      </View>
      {error ? (
        <Text style={ui.content}>{error}</Text>
      ) : !requests ? (
        <ActivityIndicator size="large" color="#087EBA" />
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => item.id}
          contentContainerStyle={ui.content}
          ListEmptyComponent={<Text style={ui.muted}>You have no service requests yet.</Text>}
          renderItem={({ item }) => (
            <View style={ui.card}>
              <Text style={ui.bold}>{item.serviceType}</Text>
              <Text style={{ color: colors[item.status], fontWeight: "bold", marginTop: 5 }}>{item.status}</Text>
              <Text style={ui.muted} selectable>Request ID: {item.id}</Text>
              <Text style={ui.muted}>Preferred: {item.preferredDate}, {item.preferredTime}</Text>
              <Text style={ui.muted}>{item.address}</Text>
              <Text style={ui.muted}>Booked: {item.createdAt?.toDate?.().toLocaleDateString("en-IN") || "Just now"}</Text>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}