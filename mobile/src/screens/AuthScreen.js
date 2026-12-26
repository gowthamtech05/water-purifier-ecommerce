import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase/firebase";
import { registerForPushNotifications } from "../services/pushNotifications";

export default function AuthScreen({ onAccountCreated }) {
  const [isRegister, setIsRegister] = useState(false);
  const [role, setRole] = useState("customer");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim() || !password.trim() || (isRegister && !name.trim())) {
      Alert.alert("Missing details", "Please fill in all required fields.");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Invalid password", "Password must contain at least 6 characters.");
      return;
    }

    if (isRegister && role === "dealer" && !/^[6-9]\d{9}$/.test(phone)) {
      Alert.alert("Invalid phone", "Enter a valid 10-digit mobile number.");
      return;
    }

    setLoading(true);

    try {
      if (isRegister) {
        const result = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );

        const profile = {
          uid: result.user.uid,
          name: name.trim(),
          email: email.trim(),
          role,
          dealerStatus: role === "dealer" ? "pending" : "approved",
          createdAt: new Date(),
          ...(role === "dealer" && { phone }),
        };

        await setDoc(doc(db, "users", result.user.uid), profile);

        await registerForPushNotifications();

        onAccountCreated(profile);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);

        // Register this device for push notifications
        await registerForPushNotifications();
      }
    } catch (error) {
      console.log("Authentication error:", error);
      Alert.alert("Authentication failed", error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.logo}>
        <Text style={styles.logoText}>AQUA</Text>
      </View>

      <Text style={styles.title}>
        {isRegister ? "Create Account" : "Welcome Back"}
      </Text>
      <Text style={styles.subtitle}>
        {isRegister
          ? "Register to explore our water purification products."
          : "Sign in to continue to your account."}
      </Text>

      {isRegister && (
        <>
          <TextInput
            style={styles.input}
            placeholder="Full name"
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>Account type</Text>
          <View style={styles.roleContainer}>
            {["customer", "dealer"].map((item) => (
              <TouchableOpacity
                key={item}
                style={[
                  styles.roleButton,
                  role === item && styles.selectedRole,
                ]}
                onPress={() => setRole(item)}
              >
                <Text
                  style={[
                    styles.roleText,
                    role === item && styles.selectedRoleText,
                  ]}
                >
                  {item === "customer" ? "Customer" : "Dealer"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {role === "dealer" && (
            <TextInput
              style={styles.input}
              placeholder="10-digit mobile number"
              value={phone}
              onChangeText={(value) => setPhone(value.replace(/\D/g, ""))}
              keyboardType="number-pad"
              maxLength={10}
            />
          )}
        </>
      )}

      <TextInput
        style={styles.input}
        placeholder="Email address"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <TouchableOpacity
        style={styles.submitButton}
        onPress={handleSubmit}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitText}>
            {isRegister ? "Create Account" : "Login"}
          </Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => setIsRegister(!isRegister)}
        style={styles.switchButton}
      >
        <Text style={styles.switchText}>
          {isRegister
            ? "Already have an account? Login"
            : "New here? Create an account"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 26,
    backgroundColor: "#F4F8FC",
  },
  logo: {
    alignSelf: "center",
    backgroundColor: "#087EBA",
    paddingHorizontal: 25,
    paddingVertical: 14,
    borderRadius: 14,
    marginBottom: 28,
  },
  logoText: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "bold",
    letterSpacing: 2,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#123047",
  },
  subtitle: {
    color: "#64748B",
    marginTop: 8,
    marginBottom: 25,
    lineHeight: 21,
  },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#DCE5ED",
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    fontSize: 15,
  },
  label: {
    fontWeight: "600",
    color: "#334155",
    marginBottom: 9,
  },
  roleContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 17,
  },
  roleButton: {
    flex: 1,
    padding: 13,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  selectedRole: {
    backgroundColor: "#E0F2FE",
    borderColor: "#0284C7",
  },
  roleText: {
    color: "#475569",
    fontWeight: "600",
    textTransform: "capitalize",
  },
  selectedRoleText: {
    color: "#0369A1",
  },
  submitButton: {
    backgroundColor: "#087EBA",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 5,
  },
  submitText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  switchButton: {
    alignItems: "center",
    marginTop: 22,
  },
  switchText: {
    color: "#087EBA",
    fontWeight: "600",
  },
});