import { collection, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";

// Security rules allow only a limited number of lookups per order.
const MAX_DEALER_PRODUCTS = 15;

// Saves the order and reduces stock together: both happen, or neither does.
export async function placeOrder({ cartItems, delivery, deliveryCharge }) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please log in again.");
  if (cartItems.length === 0) throw new Error("Your cart is empty.");

  const orderRef = doc(collection(db, "orders"));

  return runTransaction(db, async (transaction) => {
    // Role and approval come from Firestore, not from the app's memory.
    const userSnap = await transaction.get(doc(db, "users", user.uid));
    if (!userSnap.exists()) throw new Error("Account profile not found.");

    const { role, dealerStatus } = userSnap.data();
    const approved = role === "dealer" && dealerStatus === "approved";

    if (approved && cartItems.length > MAX_DEALER_PRODUCTS) {
      throw new Error(
        `One order can have up to ${MAX_DEALER_PRODUCTS} different products. Please split it.`
      );
    }

    const productRefs = cartItems.map((item) => doc(db, "products", item.id));

    // A transaction must finish all reads before it writes.
    const products = await Promise.all(
      productRefs.map((ref) => transaction.get(ref))
    );
    const wholesale = approved
      ? await Promise.all(
          cartItems.map((item) =>
            transaction.get(doc(db, "dealerPrices", item.id))
          )
        )
      : [];

    const fresh = [];
    let priceChanged = false;

    const items = cartItems.map((item, index) => {
      const snapshot = products[index];

      if (!snapshot.exists()) {
        throw new Error(`${item.name} is no longer available.`);
      }

      const product = snapshot.data();

      if (typeof product.stock !== "number") {
        throw new Error(`${item.name} has an invalid stock value.`);
      }
      if (product.stock < item.quantity) {
        throw new Error(
          `Only ${product.stock} left of ${item.name}. Please update your cart.`
        );
      }

      const price = wholesale[index]?.exists()
        ? wholesale[index].data().price
        : product.retailPrice;

      if (!(price > 0)) throw new Error(`${item.name} has no valid price.`);
      if (price !== item.cartPrice) priceChanged = true;

      fresh.push({
        id: item.id,
        retailPrice: product.retailPrice,
        stock: product.stock,
      });

      return {
        productId: item.id,
        name: item.name || "",
        image: item.image || "",
        category: item.category || "",
        price,
        quantity: item.quantity,
        total: price * item.quantity,
      };
    });

    if (priceChanged) {
      const error = new Error(
        "Prices have changed. Check the new total, then place the order again."
      );
      error.code = "price-changed";
      error.products = fresh;
      throw error;
    }

    const subtotal = items.reduce((sum, item) => sum + item.total, 0);
    const byProduct = (field) =>
      Object.fromEntries(items.map((item) => [item.productId, item[field]]));

    const order = {
      orderId: orderRef.id,
      userId: user.uid,
      userRole: role,
      customerName: delivery.customerName.trim(),
      phone: delivery.phone,
      address: {
        street: delivery.street.trim(),
        city: delivery.city.trim(),
        state: delivery.state.trim(),
        pincode: delivery.pincode,
      },
      items,
      quantities: byProduct("quantity"), // checked by security rules
      unitPrices: byProduct("price"), // checked by security rules
      subtotal,
      deliveryCharge,
      totalAmount: subtotal + deliveryCharge,
      paymentMethod: "COD",
      paymentStatus: "Pending",
      status: "Pending",
    };

    transaction.set(orderRef, { ...order, createdAt: serverTimestamp() });

    productRefs.forEach((ref, index) => {
      transaction.update(ref, {
        stock: products[index].data().stock - items[index].quantity,
        lastOrderId: orderRef.id,
      });
    });

    return order;
  });
}