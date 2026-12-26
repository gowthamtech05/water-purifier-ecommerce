
import { useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { auth, db } from "../firebase/firebase";
import { ui } from "./ui";

export function useAddresses() {
  const [addresses, setAddresses] = useState([]);

  useEffect(() => {
    const user = auth.currentUser;

    if (!user) {
      setAddresses([]);
      return;
    }

    return onSnapshot(
      query(
        collection(db, "addresses"),
        where("userId", "==", user.uid)
      ),
      (snapshot) => {
        setAddresses(
          snapshot.docs.map((doc) => ({
            ...doc.data(),
            id: doc.id,
          }))
        );
      },
      (error) => console.log("Addresses error:", error)
    );
  }, []);

  return addresses;
}

export default function AddressPicker({ onSelect, onAdd }) {
  const addresses = useAddresses();
  const [selectedId, setSelectedId] = useState("");

  const choose = (address) => {
    setSelectedId(address.id);

    onSelect({
      customerName: address.name || "",
      phone: address.phone || "",
      street: [
        address.houseNumber,
        address.street,
        address.area,
      ]
        .filter(Boolean)
        .join(", "),
      city: address.city || "",
      state: address.state || "",
      pincode: address.pincode || "",
    });
  };

  useEffect(() => {
    if (addresses.length === 0) {
      setSelectedId("");
      return;
    }

    // Keep the selected address, including its latest edited values.
    const current = addresses.find((a) => a.id === selectedId);

    const preferred =
      current ||
      addresses.find((a) => a.isDefault) ||
      addresses[0];

    // Refresh checkout whenever the selected address changes in Firestore.
    choose(preferred);
  }, [addresses]);

  return (
    <View style={{ marginTop: 8 }}>
      {addresses.map((address) => (
        <TouchableOpacity
          key={address.id}
          onPress={() => choose(address)}
          style={[
            ui.card,
            selectedId === address.id && ui.chipOn,
            { borderWidth: 1 },
          ]}
        >
          <Text style={ui.bold}>
            {address.addressType || "Address"}: {address.name}
          </Text>

          <Text style={ui.muted}>
            {[
              address.houseNumber,
              address.street,
              address.area,
              address.city,
            ]
              .filter(Boolean)
              .join(", ")}{" "}
            - {address.pincode}
          </Text>
        </TouchableOpacity>
      ))}

      <Text style={ui.link} onPress={onAdd}>
        Add or manage addresses
      </Text>
    </View>
  );
}
