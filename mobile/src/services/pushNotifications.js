
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase/firebase";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPushNotifications() {
  try {
    if (!Device.isDevice) {
      console.log("Push notifications require a physical device.");
      return null;
    }

    // Create Android notification channel
    if (Device.osName === "Android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Default Notifications",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        sound: "default",
      });
    }

    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();

    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.log("Push notification permission not granted.");
      return null;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ||
      Constants.easConfig?.projectId;

    if (!projectId) {
      throw new Error("Expo EAS project ID is missing.");
    }

    const token = (
      await Notifications.getExpoPushTokenAsync({ projectId })
    ).data;

    const user = auth.currentUser;

    if (user) {
      await setDoc(
        doc(db, "users", user.uid),
        { expoPushToken: token },
        { merge: true }
      );
    }

    console.log("Expo push token registered:", token);

    return token;
  } catch (error) {
    console.error("Push notification registration failed:", error);
    return null;
  }
}
