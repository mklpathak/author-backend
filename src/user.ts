/**
 * User Cloud Functions
 */

import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

/**
 * Get user profile
 */
export const getUserProfile = functions.https.onCall(async (request) => {
  if (!request.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }

  const data = request.data as {userId?: string};
  const userId = data.userId || request.auth.uid;

  const userRef = admin.firestore().collection("users").doc(userId);
  const userDoc = await userRef.get();

  if (!userDoc.exists) {
    throw new functions.https.HttpsError("not-found", "User not found");
  }

  const userData = userDoc.data()!;

  return {
    success: true,
    user: {
      id: userDoc.id,
      ...userData,
    },
  };
});
