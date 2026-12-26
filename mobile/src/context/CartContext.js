import React, { createContext, useContext, useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase/firebase";
import { usePricing } from "./ProfileContext";

const CartContext = createContext();

export function CartProvider({ children }) {
  const [items, setCartItems] = useState([]);
  const { priceOf } = usePricing();
  const hasItems = items.length > 0;

  // Keeps each cart item's stock up to date while the cart has items.
  useEffect(() => {
    if (!hasItems) return;
    return onSnapshot(
      collection(db, "products"),
      (snapshot) => {
        const stock = Object.fromEntries(snapshot.docs.map((d) => [d.id, d.data().stock]));
        setCartItems((previous) => previous.map((item) => ({ ...item, stock: stock[item.id] ?? 0 })));
      },
      (error) => console.log("Cart stock error:", error)
    );
  }, [hasItems]);

  // Prices follow the user's current approval status.
  const cartItems = items.map((item) => ({ ...item, cartPrice: priceOf(item) }));
  const stockIssues = cartItems.filter((item) => item.quantity > Number(item.stock || 0));

  // Returns false when the stock limit stops the product being added.
  const addToCart = (product) => {
    const stock = Number(product.stock || 0);
    const current = items.find((item) => item.id === product.id);
    if ((current?.quantity || 0) >= stock) return false;

    setCartItems((previous) => {
      if (previous.some((item) => item.id === product.id)) {
        return previous.map((item) =>
          item.id === product.id
            ? { ...item, stock: product.stock, quantity: Math.min(item.quantity + 1, stock) }
            : item
        );
      }
      return [...previous, { ...product, quantity: 1 }];
    });
    return true;
  };

  const removeFromCart = (productId) =>
    setCartItems((previous) => previous.filter((item) => item.id !== productId));

  const updateQuantity = (productId, quantity) => {
    if (quantity < 1) return;
    setCartItems((previous) =>
      previous.map((item) =>
        item.id === productId
          ? { ...item, quantity: Math.max(1, Math.min(quantity, Number(item.stock || 0))) }
          : item
      )
    );
  };

  // Applies the latest retail price and stock found at checkout.
  const refreshProducts = (products) =>
    setCartItems((previous) =>
      previous.map((item) => ({ ...item, ...products.find((p) => p.id === item.id) }))
    );

  const clearCart = () => setCartItems([]);

  const totalItems = cartItems.reduce((total, item) => total + item.quantity, 0);
  const totalPrice = cartItems.reduce((total, item) => total + item.cartPrice * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{ cartItems, stockIssues, addToCart, removeFromCart, updateQuantity,
        clearCart, refreshProducts, totalItems, totalPrice }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}