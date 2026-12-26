import { useState } from "react";
import { ScrollView, Text, TouchableOpacity, View, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { collection, doc, serverTimestamp, writeBatch, deleteDoc } from "firebase/firestore";
import { auth, db } from "../firebase/firebase";
import { useAddresses } from "../components/AddressPicker";
import { Button, Field, ui } from "../components/ui";

const fields = [
  ["name", "Full name"], ["phone", "Phone number"], ["houseNumber", "House / Flat number"],
  ["street", "Street"], ["area", "Area"], ["city", "City"], ["state", "State"], ["pincode", "PIN code"],
];
const empty = { ...Object.fromEntries(fields.map(([k]) => [k, ""])), addressType: "Home" };

export default function AddressesScreen({ navigation }) {
  const addresses = useAddresses();
  const [form, setForm] = useState(null); // null when the form is closed
  const [saving, setSaving] = useState(false);

  // Saves one address; when it becomes default, the others are cleared.
  const write = async (data, id) => {
    const ref = id ? doc(db, "addresses", id) : doc(collection(db, "addresses"));
    const batch = writeBatch(db);
    const isDefault = data.isDefault || addresses.length === 0;
    if (isDefault) {
      addresses.filter((a) => a.isDefault && a.id !== id)
        .forEach((a) => batch.update(doc(db, "addresses", a.id), { isDefault: false }));
    }
    const values = { ...data, isDefault, userId: auth.currentUser.uid, updatedAt: serverTimestamp() };
    delete values.id;
    if (id) batch.update(ref, values);
    else batch.set(ref, { ...values, createdAt: serverTimestamp() });
    await batch.commit();
  };

  const save = async () => {
    const data = { ...form };
    fields.forEach(([k]) => (data[k] = String(data[k]).trim()));
    const missing = fields.find(([k]) => !data[k]);
    const problem =
      (missing && `Enter: ${missing[1]}.`) ||
      (!/^[6-9]\d{9}$/.test(data.phone) && "Enter a valid 10-digit mobile number.") ||
      (!/^[1-9]\d{5}$/.test(data.pincode) && "Enter a valid 6-digit PIN code.");
    if (problem) return Alert.alert("Check your details", problem);

    setSaving(true);
    try {
      await write(data, form.id);
      setForm(null);
      Alert.alert("Saved", "Your address was saved.");
    } catch (error) {
      console.log("Address save error:", error);
      Alert.alert("Not saved", "Could not save the address. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const run = (task) => task.catch(() => Alert.alert("Error", "Please try again."));

  const remove = (id) =>
    Alert.alert("Delete address?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => run(deleteDoc(doc(db, "addresses", id))) },
    ]);

  return (
    <SafeAreaView style={ui.screen}>
      <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={ui.link}>← Back</Text>
        </TouchableOpacity>
        <Text style={ui.title}>My Addresses</Text>

        {form ? (
          <>
            {fields.map(([key, label]) => (
              <Field key={key} label={label} value={form[key]}
                onChangeText={(value) => setForm((f) => ({ ...f, [key]: value }))}
                keyboardType={key === "phone" || key === "pincode" ? "number-pad" : "default"} />
            ))}
            <Text style={ui.label}>Address type</Text>
            <View style={ui.chips}>
              {["Home", "Work", "Other"].map((type) => (
                <TouchableOpacity key={type} style={[ui.chip, form.addressType === type && ui.chipOn]}
                  onPress={() => setForm((f) => ({ ...f, addressType: type }))}>
                  <Text>{type}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Button title={saving ? "Saving..." : "Save address"} onPress={save} disabled={saving} />
            <Button title="Cancel" color="#64748B" onPress={() => setForm(null)} />
          </>
        ) : (
          <>
            {addresses.length === 0 && <Text style={ui.muted}>No saved addresses yet.</Text>}
            {addresses.map((a) => (
              <View key={a.id} style={ui.card}>
                <Text style={ui.bold}>{a.addressType}{a.isDefault ? " (Default)" : ""}</Text>
                <Text style={ui.muted}>{a.name}, {a.phone}</Text>
                <Text style={ui.muted}>{a.houseNumber}, {a.street}, {a.area}, {a.city}, {a.state} - {a.pincode}</Text>
                <View style={{ flexDirection: "row", gap: 20, marginTop: 10 }}>
                  <Text style={ui.link} onPress={() => setForm({ ...empty, ...a })}>Edit</Text>
                  {!a.isDefault && (
                    <Text style={ui.link} onPress={() => run(write({ ...a, isDefault: true }, a.id))}>Set default</Text>
                  )}
                  <Text style={[ui.link, { color: "#DC2626" }]} onPress={() => remove(a.id)}>Delete</Text>
                </View>
              </View>
            ))}
            <Button title="Add new address" onPress={() => setForm(empty)} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}