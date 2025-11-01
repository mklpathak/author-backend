/**
 * Authentication Trigger Functions
 */

import * as functions from "firebase-functions/v1";
import * as admin from "firebase-admin";

/**
 * Trigger on user creation
 */
export const onUserCreate = functions.auth.user().onCreate(async (user) => {
  const {uid, email, displayName, photoURL} = user;

  const userRef = admin.firestore().collection("users").doc(uid);

  await userRef.set({
    email: email || null,
    fullName: displayName || null,
    photoURL: photoURL || null,
    isSuspended: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  functions.logger.info(`User created: ${uid}`);
});

/**
 * Trigger on user deletion
 */
export const onUserDelete = functions.auth.user().onDelete(async (user) => {
  const {uid} = user;

  // Delete user document
  const userRef = admin.firestore().collection("users").doc(uid);
  await userRef.delete();

  // Delete user's topics
  const topicsQuery = admin.firestore().collection("topics").where("authorId", "==", uid);
  const topicsSnapshot = await topicsQuery.get();

  const deletePromises = topicsSnapshot.docs.map((doc) => doc.ref.delete());
  await Promise.all(deletePromises);

  functions.logger.info(`User deleted: ${uid}, deleted ${topicsSnapshot.size} topics`);
});
