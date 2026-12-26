import { useState } from "react";
import { ScrollView, Text, TouchableOpacity, Image, Alert, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { signOut, updateProfile } from "firebase/auth";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { auth, db } from "../firebase/firebase";
import { useCart } from "../context/CartContext";
import { usePricing } from "../context/ProfileContext";
import { Button, Field, ui } from "../components/ui";

export default function ProfileScreen({ navigation }) {
  const { profile } = usePricing();
  const { clearCart } = useCart();
  const [form, setForm] = useState(null); // null when not editing
  const [saving, setSaving] = useState(false);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    const name = form.name.trim();
    const phone = form.phone.trim();
    const photoURL = form.photoURL.trim();
    if (name.length < 2) return Alert.alert("Check your details", "Enter your name.");
    if (phone && !/^[6-9]\d{9}$/.test(phone))
      return Alert.alert("Check your details", "Enter a valid 10-digit mobile number.");
    if (photoURL && !photoURL.startsWith("https://"))
      return Alert.alert("Check your details", "The image URL must start with https://");

    setSaving(true);
    try {
      await updateDoc(doc(db, "users", auth.currentUser.uid), {
        name, phone, photoURL, updatedAt: serverTimestamp(),
      });
      await updateProfile(auth.currentUser, { displayName: name, photoURL: photoURL || null });
      setForm(null);
      Alert.alert("Saved", "Your profile was updated.");
    } catch (error) {
      console.log("Profile update error:", error);
      Alert.alert("Not saved", "Could not update your profile. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      clearCart();
    } catch (error) {
      Alert.alert("Logout failed", "Please try again.");
    }
  };

  const created = profile?.createdAt?.toDate?.().toLocaleDateString("en-IN") || "—";

  return (
    <SafeAreaView style={ui.screen}>
      <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={ui.link}>← Back</Text>
        </TouchableOpacity>
        <Text style={ui.title}>My Profile</Text>

        {form ? (
          <>
            <Field label="Name" value={form.name} onChangeText={set("name")} />
            <Field label="Phone" value={form.phone} onChangeText={set("phone")} keyboardType="number-pad" maxLength={10} />
            <Field label="Profile image URL" value={form.photoURL} onChangeText={set("photoURL")} autoCapitalize="none" />
            <Button title={saving ? "Saving..." : "Save profile"} onPress={save} disabled={saving} />
            <Button title="Cancel" color="#64748B" onPress={() => setForm(null)} disabled={saving} />
          </>
        ) : (
          <>
            <View style={ui.card}>
              {profile?.photoURL ? (
                <Image source={{ uri: profile.photoURL }} style={{ width: 80, height: 80, borderRadius: 40, marginBottom: 10 }} />
              ) : null}
              <Text style={ui.bold}>{profile?.name}</Text>
              <Text style={ui.muted}>{profile?.email}</Text>
              <Text style={ui.muted}>Phone: {profile?.phone || "Not added"}</Text>
              <Text style={ui.muted}>Member since: {created}</Text>
            </View>
            <Button title="Edit profile" onPress={() => setForm({
              name: profile?.name || "", phone: profile?.phone || "", photoURL: profile?.photoURL || "",
            })} />
            <Button title="My orders" onPress={() => navigation.navigate("OrderHistory")} />
            <Button title="My addresses" onPress={() => navigation.navigate("Addresses")} />
            <Button title="Notifications" onPress={() => navigation.navigate("Notifications")} />
            <Button title="Book a service" onPress={() => navigation.navigate("ServiceBooking")} />
            <Button title="Service history" onPress={() => navigation.navigate("ServiceHistory")} />
            <Button title="Logout" color="#123047" onPress={logout} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}