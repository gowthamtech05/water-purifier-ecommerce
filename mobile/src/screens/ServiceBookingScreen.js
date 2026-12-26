import { useState } from "react";
import { ScrollView, Text, TouchableOpacity, View, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../firebase/firebase";
import { usePricing } from "../context/ProfileContext";
import { Button, Field, ui } from "../components/ui";

const types = ["General Maintenance", "Filter Replacement", "Water Leakage", "Installation", "Repair", "Other"];

// Accepts YYYY-MM-DD for a real day that is today or later.
const isValidDate = (text) => {
  const [y, m, d] = text.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && date.getMonth() === m - 1 &&
    date.getDate() === d && date >= new Date(new Date().setHours(0, 0, 0, 0));
};

export default function ServiceBookingScreen({ navigation }) {
  const { profile } = usePricing();
  const [form, setForm] = useState({
    serviceType: "", productModel: "", customerName: profile?.name || "", phone: profile?.phone || "",
    address: "", pincode: "", preferredDate: "", preferredTime: "", description: "",
  });
  const [saving, setSaving] = useState(false);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async () => {
    const v = Object.fromEntries(Object.entries(form).map(([k, x]) => [k, x.trim()]));
    const problem =
      (!v.serviceType && "Choose a service type.") ||
      (!v.productModel && "Enter the product or model.") ||
      (v.customerName.length < 2 && "Enter your name.") ||
      (!/^[6-9]\d{9}$/.test(v.phone) && "Enter a valid 10-digit mobile number.") ||
      (v.address.length < 10 && "Enter your full service address.") ||
      (!/^[1-9]\d{5}$/.test(v.pincode) && "Enter a valid 6-digit PIN code.") ||
      (!isValidDate(v.preferredDate) && "Enter today or a later date as YYYY-MM-DD.") ||
      (!v.preferredTime && "Enter your preferred time.") ||
      (!v.description && "Describe the problem.");
    if (problem) return Alert.alert("Check your details", problem);

    setSaving(true);
    try {
      const { pincode, ...details } = v;
      const ref = await addDoc(collection(db, "services"), {
        ...details,
        address: `${v.address} - ${pincode}`,
        userId: auth.currentUser.uid,
        email: auth.currentUser.email,
        status: "Pending",
        createdAt: serverTimestamp(),
      });
      Alert.alert("Service booked", `Request ID: ${ref.id}`, [
        { text: "View history", onPress: () => navigation.replace("ServiceHistory") },
      ], { cancelable: false });
    } catch (error) {
      console.log("Service booking error:", error);
      Alert.alert("Not booked", "Could not book the service. Try again.");
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={ui.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={ui.link}>← Back</Text>
          </TouchableOpacity>
          <Text style={ui.title}>Book a Service</Text>

          <Text style={ui.label}>Service type</Text>
          <View style={ui.chips}>
            {types.map((t) => (
              <TouchableOpacity key={t} onPress={() => set("serviceType")(t)}
                style={[ui.chip, form.serviceType === t && ui.chipOn]}>
                <Text>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Field label="Product / model" value={form.productModel} onChangeText={set("productModel")} />
          <Field label="Your name" value={form.customerName} onChangeText={set("customerName")} />
          <Field label="Phone" value={form.phone} onChangeText={set("phone")} keyboardType="number-pad" maxLength={10} />
          <Field label="Service address" value={form.address} onChangeText={set("address")} multiline />
          <Field label="PIN code" value={form.pincode} onChangeText={set("pincode")} keyboardType="number-pad" maxLength={6} />
          <Field label="Preferred date" value={form.preferredDate} onChangeText={set("preferredDate")} placeholder="YYYY-MM-DD" maxLength={10} />
          <Field label="Preferred time" value={form.preferredTime} onChangeText={set("preferredTime")} placeholder="Example: 10 AM to 12 PM" />
          <Field label="Problem description" value={form.description} onChangeText={set("description")} multiline />
          <Button title={saving ? "Booking..." : "Book service"} onPress={submit} disabled={saving} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}