import { useEffect, useState } from "react";
import { View, Text, ActivityIndicator, StyleSheet } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";

import { auth, db } from "./src/firebase/firebase";
import { CartProvider } from "./src/context/CartContext";
import { ProfileProvider } from "./src/context/ProfileContext";
import AuthScreen from "./src/screens/AuthScreen";
import HomeScreen from "./src/screens/HomeScreen";
import ProductDetailsScreen from "./src/screens/ProductDetailsScreen";
import CartScreen from "./src/screens/CartScreen";
import CheckoutScreen from "./src/screens/CheckoutScreen";
import OrderConfirmationScreen from "./src/screens/OrderConfirmationScreen";
import OrderHistoryScreen from "./src/screens/OrderHistoryScreen";
import OrderDetailsScreen from "./src/screens/OrderDetailsScreen";
import ProfileScreen from "./src/screens/ProfileScreen";
import ServiceBookingScreen from "./src/screens/ServiceBookingScreen";
import ServiceHistoryScreen from "./src/screens/ServiceHistoryScreen";

import AddressesScreen from "./src/screens/AddressesScreen";

import CategoriesScreen from "./src/screens/CategoriesScreen";
import NotificationsScreen from "./src/screens/NotificationsScreen";

const Stack = createNativeStackNavigator();

export default function App() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let stopProfile = () => {};

    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopProfile();

      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      // Live listener, so approval or rejection applies immediately.
      stopProfile = onSnapshot(
        doc(db, "users", user.uid),
        (userDoc) => {
          setProfile(userDoc.exists() ? userDoc.data() : null);
          setLoading(false);
        },
        (error) => {
          console.log("Profile loading error:", error);
          setProfile(null);
          setLoading(false);
        }
      );
    });

    return () => {
      stopProfile();
      stopAuth();
    };
  }, []);

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#087EBA" />
        <Text style={styles.loadingText}>Loading your account...</Text>
      </View>
    );
  }

  return (
    <ProfileProvider profile={profile}>
      <CartProvider>
        <NavigationContainer>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            {profile ? (
              <>
                <Stack.Screen name="Home">
                  {(props) => (
                    <HomeScreen {...props} profile={profile} onLogout={() => setProfile(null)} />
                  )}
                </Stack.Screen>
                <Stack.Screen name="ProductDetails" component={ProductDetailsScreen} />
                <Stack.Screen name="Cart" component={CartScreen} />
                <Stack.Screen name="Checkout" component={CheckoutScreen} />
                <Stack.Screen name="OrderConfirmation" component={OrderConfirmationScreen} />
                <Stack.Screen name="OrderHistory" component={OrderHistoryScreen} />
                <Stack.Screen name="OrderDetails" component={OrderDetailsScreen} />
                <Stack.Screen name="Categories" component={CategoriesScreen} />
                <Stack.Screen name="Notifications" component={NotificationsScreen} />
                <Stack.Screen name="Profile" component={ProfileScreen} />
                <Stack.Screen name="Addresses" component={AddressesScreen} />
                <Stack.Screen name="ServiceBooking" component={ServiceBookingScreen} />
                <Stack.Screen name="ServiceHistory" component={ServiceHistoryScreen} />
              </>
            ) : (
              <Stack.Screen name="Authentication">
                {() => <AuthScreen onAccountCreated={setProfile} />}
              </Stack.Screen>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </CartProvider>
    </ProfileProvider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F4F8FC" },
  loadingText: { marginTop: 12, color: "#64748B" },
});