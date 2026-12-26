import { View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";

export function Field({ label, ...props }) {
  return (
    <View>
      <Text style={ui.label}>{label}</Text>
      <TextInput style={[ui.input, props.multiline && ui.multiline]} {...props} />
    </View>
  );
}

export function Button({ title, onPress, disabled, color = "#087EBA" }) {
  return (
    <TouchableOpacity
      style={[ui.button, { backgroundColor: color }, disabled && { opacity: 0.6 }]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={ui.buttonText}>{title}</Text>
    </TouchableOpacity>
  );
}

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F4F8FC" },
  content: { padding: 20, paddingBottom: 40 },
  link: { color: "#087EBA", fontWeight: "600", fontSize: 16 },
  title: { fontSize: 26, fontWeight: "bold", color: "#123047", marginVertical: 14 },
  label: { fontWeight: "600", color: "#334155", marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#DCE5ED", borderRadius: 10, padding: 14, fontSize: 15 },
  multiline: { minHeight: 80, textAlignVertical: "top" },
  button: { padding: 15, borderRadius: 10, alignItems: "center", marginTop: 16 },
  buttonText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  card: { backgroundColor: "#fff", borderRadius: 12, padding: 16, marginBottom: 12 },
  bold: { fontWeight: "bold", color: "#123047" },
  muted: { color: "#64748B", marginTop: 5 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 20, borderWidth: 1, borderColor: "#CBD5E1", backgroundColor: "#fff" },
  chipOn: { backgroundColor: "#E0F2FE", borderColor: "#087EBA" },
});