import { createContext, useContext, useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase/firebase";

const ProfileContext = createContext(null);

export const isApprovedDealer = (profile) =>
  profile?.role === "dealer" && profile?.dealerStatus === "approved";

// Wholesale prices are downloaded only for approved dealers.
export function ProfileProvider({ profile, children }) {
  const approved = isApprovedDealer(profile);
  const [dealerPrices, setDealerPrices] = useState(null);

  useEffect(() => {
    setDealerPrices(null);
    if (!approved) return;

    return onSnapshot(
      collection(db, "dealerPrices"),
      (snapshot) => {
        setDealerPrices(
          Object.fromEntries(snapshot.docs.map((d) => [d.id, d.data().price]))
        );
      },
      (error) => {
        console.log("Dealer prices error:", error);
        setDealerPrices({});
      }
    );
  }, [approved, profile?.uid]);

  // The only place that decides which price is shown.
  const priceOf = (product) =>
    Number(
      (approved && dealerPrices?.[product.id]) || product.retailPrice
    ) || 0;

  const value = {
    profile,
    priceOf,
    pricesLoading: approved && dealerPrices === null,
  };

  return (
    <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
  );
}

export const usePricing = () => useContext(ProfileContext);