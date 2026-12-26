import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import RazorpayCheckout from "react-native-razorpay";
import { useCart } from "../context/CartContext";
import { placeOrder } from "../firebase/orders";
import AddressPicker from "../components/AddressPicker";
import {
  createPaymentOrder,
  verifyPayment,
} from "../services/paymentApi";

const DELIVERY_CHARGE = 0;

const emptyForm = {
  customerName: "",
  phone: "",
  street: "",
  city: "",
  state: "",
  pincode: "",
};

const formatPrice = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

// Returns one message for each invalid field.
const validate = (form) => {
  const errors = {};

  if (form.customerName.trim().length < 2) {
    errors.customerName = "Enter your full name.";
  }
  if (!/^[6-9]\d{9}$/.test(form.phone)) {
    errors.phone = "Enter a valid 10-digit mobile number.";
  }
  if (form.street.trim().length < 5) {
    errors.street = "Enter your house number, street and area.";
  }
  if (form.city.trim().length < 2) {
    errors.city = "Enter your city.";
  }
  if (form.state.trim().length < 2) {
    errors.state = "Enter your state.";
  }
  if (!/^[1-9]\d{5}$/.test(form.pincode)) {
    errors.pincode = "Enter a valid 6-digit PIN code.";
  }

  return errors;
};

// Defined outside the screen so the keyboard stays open while typing.
function Field({ label, error, style, ...inputProps }) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, style, error && styles.inputError]}
        placeholderTextColor="#94a3b8"
        {...inputProps}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export default function CheckoutScreen({ navigation }) {
  const {
    cartItems,
    totalItems,
    totalPrice,
    clearCart,
    refreshProducts,
  } = useCart();

  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [paymentMethod, setPaymentMethod] = useState("COD");

  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false); // blocks a second tap immediately

  const totalAmount = totalPrice + DELIVERY_CHARGE;

  // Stop the swipe-back gesture while the order is being saved.
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !submitting });
  }, [navigation, submitting]);

  const submitOrder = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);

    try {
      const order = await placeOrder({
        cartItems,
        delivery: form,
        deliveryCharge: DELIVERY_CHARGE,
      });

      // Reached only after Firestore has confirmed the save.
      navigation.reset({
        index: 1,
        routes: [
          { name: "Home" },
          { name: "OrderConfirmation", params: { order } },
        ],
      });
      clearCart();
    } catch (error) {
      console.log("Order error:", error);
      if (error.products) refreshProducts(error.products);
      Alert.alert(
        "Order Not Placed",
        error.code === "permission-denied"
          ? "Permission denied. Check the Firestore security rules."
          : error.message
      );
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const submitRazorpayOrder = async () => {
    if (submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);

    let paymentCompleted = false;

    try {
      // Ask backend to calculate the actual amount and create Razorpay order.
      const paymentOrder = await createPaymentOrder(
        cartItems.map((item) => ({
          id: item.id,
          quantity: item.quantity,
        })),
        form
      );

      // Open Razorpay checkout.
      const paymentResult = await RazorpayCheckout.open({
        key: paymentOrder.keyId,
        amount: paymentOrder.amount,
        currency: paymentOrder.currency,
        name: "Califnco Water Purifier",
        description: "Water purifier order",
        order_id: paymentOrder.razorpayOrderId,
        prefill: {
          name: paymentOrder.customerName || form.customerName,
          contact: paymentOrder.phone || form.phone,
        },
        theme: {
          color: "#2563eb",
        },
      });

      paymentCompleted = true;

      // Verify payment securely through our backend.
      const verification = await verifyPayment({
        sessionId: paymentOrder.sessionId,
        razorpay_order_id: paymentResult.razorpay_order_id,
        razorpay_payment_id: paymentResult.razorpay_payment_id,
        razorpay_signature: paymentResult.razorpay_signature,
      });

      if (verification.refunded) {
        Alert.alert(
          "Refund Initiated",
          `Payment was received, but stock is unavailable. Your refund status is: ${
            verification.refundStatus || "pending"
          }. Please check your payment status before trying again.`
        );

        refreshProducts();
        submittingRef.current = false;
        setSubmitting(false);
        return;
      }

      const order = {
        orderId: verification.orderId,
        customerName: form.customerName,
        phone: form.phone,
        address: {
          street: form.street,
          city: form.city,
          state: form.state,
          pincode: form.pincode,
        },
        totalAmount: paymentOrder.amount / 100,
        paymentMethod: "Razorpay",
        paymentStatus: "Paid",
        status: "Pending",
      };

      navigation.reset({
        index: 1,
        routes: [
          { name: "Home" },
          {
            name: "OrderConfirmation",
            params: { order },
          },
        ],
      });

      clearCart();
    } catch (error) {
      console.log("Razorpay payment error:", error);

      if (paymentCompleted) {
        Alert.alert(
          "Payment Confirmation Pending",
          "The payment may have succeeded, but order verification could not be completed. Do not pay again. Please check your order history or contact support."
        );
      } else if (error.code === 0 || error.code === 2) {
        Alert.alert("Payment Cancelled", "You cancelled the payment.");
      } else {
        Alert.alert(
          "Payment Failed",
          error.message || "Unable to complete payment."
        );
      }

      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const setField = (name, value) => {
    setForm((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: undefined }));
  };

  const handlePlaceOrder = () => {
    if (cartItems.length === 0) {
      Alert.alert("Empty Cart", "Please add products first.");
      return;
    }

    const newErrors = validate(form);
    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      Alert.alert("Check Your Details", Object.values(newErrors)[0]);
      return;
    }

    Alert.alert(
      "Confirm Order",
      `${form.customerName.trim()}, ${form.phone}\n` +
        `${form.street.trim()}, ${form.city.trim()}, ` +
        `${form.state.trim()} - ${form.pincode}\n\n` +
        `Items: ${totalItems}\n` +
        `Total: ${formatPrice(totalAmount)}\n` +
        `Payment: ${
          paymentMethod === "COD" ? "Cash on Delivery" : "Razorpay"
        }`,
      [
        { text: "Edit", style: "cancel" },
        {
          text: "Confirm",
          onPress:
            paymentMethod === "COD"
              ? submitOrder
              : submitRazorpayOrder,
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            disabled={submitting}
          >
            <Text style={styles.backText}>← Back to Cart</Text>
          </TouchableOpacity>

          <Text style={styles.title}>Checkout</Text>

          {cartItems.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.heading}>Your Cart is Empty</Text>
              <TouchableOpacity
                style={styles.placeButton}
                onPress={() => navigation.popTo("Home")}
              >
                <Text style={styles.buttonText}>Continue Shopping</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={styles.heading}>Delivery Details</Text>

              <AddressPicker
                onSelect={(values) => {
                  setForm(values);
                  setErrors({});
                }}
                onAdd={() => navigation.navigate("Addresses")}
              />

              <Field
                label="Full Name"
                placeholder="Your full name"
                value={form.customerName}
                onChangeText={(value) => setField("customerName", value)}
                error={errors.customerName}
                autoCapitalize="words"
              />
              <Field
                label="Mobile Number"
                placeholder="10-digit mobile number"
                value={form.phone}
                onChangeText={(value) =>
                  setField("phone", value.replace(/\D/g, ""))
                }
                error={errors.phone}
                keyboardType="number-pad"
                maxLength={10}
              />
              <Field
                label="Delivery Address"
                placeholder="House no., street, area"
                value={form.street}
                onChangeText={(value) => setField("street", value)}
                error={errors.street}
                multiline
                style={styles.addressInput}
              />
              <Field
                label="City"
                placeholder="City"
                value={form.city}
                onChangeText={(value) => setField("city", value)}
                error={errors.city}
                autoCapitalize="words"
              />
              <Field
                label="State"
                placeholder="State"
                value={form.state}
                onChangeText={(value) => setField("state", value)}
                error={errors.state}
                autoCapitalize="words"
              />
              <Field
                label="PIN Code"
                placeholder="6-digit PIN code"
                value={form.pincode}
                onChangeText={(value) =>
                  setField("pincode", value.replace(/\D/g, ""))
                }
                error={errors.pincode}
                keyboardType="number-pad"
                maxLength={6}
              />

              <Text style={styles.heading}>Payment Method</Text>

              <TouchableOpacity
                style={[
                  styles.paymentOption,
                  paymentMethod === "COD" && styles.paymentOptionSelected,
                ]}
                onPress={() => setPaymentMethod("COD")}
                disabled={submitting}
              >
                <Text style={styles.paymentText}>Cash on Delivery</Text>
                {paymentMethod === "COD" && (
                  <Text style={styles.paymentSelected}>Selected</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.paymentOption,
                  paymentMethod === "Razorpay" && styles.paymentOptionSelected,
                ]}
                onPress={() => setPaymentMethod("Razorpay")}
                disabled={submitting}
              >
                <Text style={styles.paymentText}>Pay Online (Razorpay)</Text>
                {paymentMethod === "Razorpay" && (
                  <Text style={styles.paymentSelected}>Selected</Text>
                )}
              </TouchableOpacity>

              <Text style={styles.heading}>Order Summary</Text>

              {cartItems.map((item) => {
                const price = Number(item.cartPrice ?? item.retailPrice ?? 0);

                return (
                  <View key={item.id} style={styles.summaryRow}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      <Text style={styles.itemQuantity}>
                        {item.quantity} × {formatPrice(price)}
                      </Text>
                    </View>
                    <Text style={styles.itemPrice}>
                      {formatPrice(price * item.quantity)}
                    </Text>
                  </View>
                );
              })}

              <View style={styles.totals}>
                <View style={styles.totalRow}>
                  <Text style={styles.itemName}>
                    Subtotal ({totalItems} items)
                  </Text>
                  <Text style={styles.itemPrice}>
                    {formatPrice(totalPrice)}
                  </Text>
                </View>
                <View style={styles.totalRow}>
                  <Text style={styles.itemName}>Delivery Charge</Text>
                  <Text style={styles.itemPrice}>
                    {DELIVERY_CHARGE === 0
                      ? "Free"
                      : formatPrice(DELIVERY_CHARGE)}
                  </Text>
                </View>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total Amount</Text>
                  <Text style={styles.totalPrice}>
                    {formatPrice(totalAmount)}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.placeButton}
                onPress={handlePlaceOrder}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>Place Order</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: "#f8fafc" },
  content: { padding: 20, paddingBottom: 40 },
  backButton: { alignSelf: "flex-start", paddingVertical: 8, marginBottom: 8 },
  backText: { color: "#2563eb", fontSize: 16, fontWeight: "600" },
  title: { fontSize: 27, fontWeight: "bold", color: "#172033" },
  emptyContainer: { alignItems: "center", paddingVertical: 60 },
  heading: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#172033",
    marginTop: 22,
    marginBottom: 6,
  },
  label: { color: "#334155", fontWeight: "600", marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    padding: 14,
    fontSize: 15,
    color: "#172033",
  },
  addressInput: { minHeight: 80, textAlignVertical: "top" },
  inputError: { borderColor: "#dc2626" },
  error: { color: "#dc2626", fontSize: 12, marginTop: 5 },
  paymentOption: {
    borderWidth: 1,
    borderColor: "#0f766e",
    backgroundColor: "#f0fdfa",
    borderRadius: 10,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  paymentOptionSelected: {
    borderColor: "#0f766e",
    backgroundColor: "#f0fdfa",
    marginBottom: 10,
  },
  paymentText: { fontWeight: "600", color: "#172033" },
  paymentSelected: { color: "#0f766e" },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  itemInfo: { flex: 1, paddingRight: 10 },
  itemName: { color: "#475569" },
  itemQuantity: { color: "#64748b", fontSize: 12, marginTop: 4 },
  itemPrice: { fontWeight: "600", color: "#172033" },
  totals: {
    marginTop: 20,
    padding: 16,
    backgroundColor: "#fff",
    borderRadius: 10,
    gap: 10,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: { fontSize: 17, fontWeight: "bold", color: "#172033" },
  totalPrice: { fontSize: 20, fontWeight: "bold", color: "#0f766e" },
  placeButton: {
    alignSelf: "stretch",
    backgroundColor: "#2563eb",
    padding: 17,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 25,
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
});