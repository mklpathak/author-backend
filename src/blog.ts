/**
 * Blog/Topic Cloud Functions
 */

import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import {validateContentBlock} from "./contentBlocks";

const TITLE_MAX_LENGTH = 200;
const DEFAULT_READ_TIME = 5;
const DEFAULT_LIMIT = 20;

interface TopicData {
  title: string;
  description: string;
  contentBlocks: Record<string, unknown>[];
  subjectId?: string;
  bannerImageUrl?: string;
  readTimeMinutes?: number;
  tags?: string[];
}

/**
 * Validate topic data
 */
function validateTopic(data: TopicData): {valid: boolean; error?: string} {
  const title = data.title?.trim();
  if (!title) {
    return {valid: false, error: "Title is required"};
  }

  if (title.length > TITLE_MAX_LENGTH) {
    return {valid: false, error: `Title must be less than ${TITLE_MAX_LENGTH} characters`};
  }

  const description = data.description?.trim();
  if (!description) {
    return {valid: false, error: "Description is required"};
  }

  if (!Array.isArray(data.contentBlocks) || data.contentBlocks.length === 0) {
    return {valid: false, error: "At least one content block is required"};
  }

  // Validate each content block
  for (let i = 0; i < data.contentBlocks.length; i++) {
    const result = validateContentBlock(data.contentBlocks[i]);
    if (!result.valid) {
      return {valid: false, error: `Content block ${i + 1}: ${result.error}`};
    }
  }

  return {valid: true};
}

/**
 * Create a new blog topic
 */
export const createTopic = functions.https.onCall(async (request) => {
  if (!request.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }

  const userId = request.auth.uid;
  const data = request.data as TopicData;

  // Validate topic data
  const validation = validateTopic(data);
  if (!validation.valid) {
    throw new functions.https.HttpsError("invalid-argument", validation.error!);
  }

  // Check user exists and is not suspended
  const userRef = admin.firestore().collection("users").doc(userId);
  const userDoc = await userRef.get();

  if (!userDoc.exists) {
    throw new functions.https.HttpsError("not-found", "User not found");
  }

  const userData = userDoc.data()!;
  if (userData.isSuspended) {
    throw new functions.https.HttpsError("permission-denied", "Suspended users cannot create topics");
  }

  // Create topic document
  const topicRef = admin.firestore().collection("topics").doc();
  const timestamp = admin.firestore.FieldValue.serverTimestamp();

  const topic = {
    id: topicRef.id,
    subjectId: data.subjectId || null,
    title: data.title.trim(),
    description: data.description.trim(),
    bannerImageUrl: data.bannerImageUrl || null,
    contentBlocks: data.contentBlocks,
    authorId: userId,
    authorName: userData.fullName || userData.email || "Anonymous",
    readTimeMinutes: data.readTimeMinutes || DEFAULT_READ_TIME,
    tags: data.tags || [],
    viewCount: 0,
    likeCount: 0,
    order: 0,
    isPublished: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  await topicRef.set(topic);
  functions.logger.info(`Topic created: ${topicRef.id} by user: ${userId}`);

  return {success: true, topicId: topicRef.id};
});

/**
 * Update an existing topic
 */
export const updateTopic = functions.https.onCall(async (request) => {
  if (!request.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }

  const userId = request.auth.uid;
  const data = request.data as TopicData & {topicId: string};
  const {topicId, ...updates} = data;

  if (!topicId) {
    throw new functions.https.HttpsError("invalid-argument", "Topic ID required");
  }

  const topicRef = admin.firestore().collection("topics").doc(topicId);
  const topicDoc = await topicRef.get();

  if (!topicDoc.exists) {
    throw new functions.https.HttpsError("not-found", "Topic not found");
  }

  const topicData = topicDoc.data()!;

  if (topicData.authorId !== userId) {
    throw new functions.https.HttpsError("permission-denied", "No permission to edit this topic");
  }

  // Update topic
  await topicRef.update({
    ...updates,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  functions.logger.info(`Topic updated: ${topicId} by user: ${userId}`);
  return {success: true, topicId};
});

/**
 * Publish a topic
 */
export const publishTopic = functions.https.onCall(async (request) => {
  if (!request.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }

  const userId = request.auth.uid;
  const data = request.data as {topicId: string};
  const {topicId} = data;

  if (!topicId) {
    throw new functions.https.HttpsError("invalid-argument", "Topic ID required");
  }

  const topicRef = admin.firestore().collection("topics").doc(topicId);

  // Retry logic for eventual consistency
  const maxAttempts = 3;
  const delayMs = 100;
  let topicDoc;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    topicDoc = await topicRef.get();
    if (topicDoc.exists) {
      break;
    }

    if (attempt < maxAttempts - 1) {
      functions.logger.warn(`Topic ${topicId} not found (attempt ${attempt + 1}/${maxAttempts}), retrying...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
    }
  }

  if (!topicDoc || !topicDoc.exists) {
    functions.logger.error(`Topic ${topicId} not found after ${maxAttempts} attempts`);
    throw new functions.https.HttpsError("not-found", "Topic not found");
  }

  const topicData = topicDoc.data()!;
  if (topicData.authorId !== userId) {
    throw new functions.https.HttpsError("permission-denied", "Only author can publish this topic");
  }

  await topicRef.update({
    isPublished: true,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  // Fetch the updated topic to return
  const updatedTopicDoc = await topicRef.get();
  const updatedTopicData = updatedTopicDoc.data()!;

  functions.logger.info(`Topic published: ${topicId} by user: ${userId}`);
  return {
    success: true,
    topic: {
      id: updatedTopicDoc.id,
      ...updatedTopicData,
    },
  };
});

/**
 * Delete a topic
 */
export const deleteTopic = functions.https.onCall(async (request) => {
  if (!request.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }

  const userId = request.auth.uid;
  const data = request.data as {topicId: string};
  const {topicId} = data;

  if (!topicId) {
    throw new functions.https.HttpsError("invalid-argument", "Topic ID required");
  }

  const topicRef = admin.firestore().collection("topics").doc(topicId);
  const topicDoc = await topicRef.get();

  if (!topicDoc.exists) {
    throw new functions.https.HttpsError("not-found", "Topic not found");
  }

  const topicData = topicDoc.data()!;

  if (topicData.authorId !== userId) {
    throw new functions.https.HttpsError("permission-denied", "No permission to delete this topic");
  }

  await topicRef.delete();
  functions.logger.info(`Topic deleted: ${topicId} by user: ${userId}`);

  return {success: true, topicId};
});

/**
 * Get a topic by ID
 * No authentication required for published topics
 * Authentication required for unpublished topics (drafts)
 */
export const getTopicById = functions.https.onCall(async (request) => {
  // Require authentication for ALL topics
  if (!request.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required to view topics");
  }

  const data = request.data as {topicId: string};
  const {topicId} = data;

  if (!topicId) {
    throw new functions.https.HttpsError("invalid-argument", "Topic ID required");
  }

  const topicRef = admin.firestore().collection("topics").doc(topicId);
  const topicDoc = await topicRef.get();

  if (!topicDoc.exists) {
    throw new functions.https.HttpsError("not-found", "Topic not found");
  }

  const topicData = topicDoc.data()!;
  const userId = request.auth.uid;

  // For unpublished topics, require ownership
  if (!topicData.isPublished && topicData.authorId !== userId) {
    throw new functions.https.HttpsError("permission-denied", "You can only view your own unpublished topics");
  }

  // Return topic
  return {
    success: true,
    topic: {
      id: topicDoc.id,
      ...topicData,
    },
  };
});

/**
 * Get published topics with pagination
 * Requires authentication
 */
export const getPublishedTopics = functions.https.onCall(async (request) => {
  // Require authentication
  if (!request.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required to view topics");
  }

  const data = request.data as {
    limit?: number;
    lastCreatedAt?: admin.firestore.Timestamp;
  };
  const limit = data.limit || DEFAULT_LIMIT;
  const lastCreatedAt = data.lastCreatedAt;

  let query = admin.firestore()
    .collection("topics")
    .where("isPublished", "==", true)
    .orderBy("createdAt", "desc")
    .limit(limit);

  if (lastCreatedAt) {
    query = query.startAfter(lastCreatedAt);
  }

  const snapshot = await query.get();
  const topics = snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));

  return {
    success: true,
    topics,
    hasMore: topics.length === limit,
  };
});

/**
 * Increment view count
 */
export const incrementViewCount = functions.https.onCall(async (request) => {
  const data = request.data as {topicId: string};
  const {topicId} = data;

  if (!topicId) {
    throw new functions.https.HttpsError("invalid-argument", "Topic ID required");
  }

  const topicRef = admin.firestore().collection("topics").doc(topicId);
  await topicRef.update({
    viewCount: admin.firestore.FieldValue.increment(1),
  });

  return {success: true};
});

/**
 * Batch create topics from PDF conversion
 * Takes the array of topics returned by convertPdfToTopics and creates them all
 */
export const batchCreateTopics = functions.https.onCall(async (request) => {
  if (!request.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }

  const userId = request.auth.uid;
  const data = request.data as {
    topics: TopicData[];
    subjectId?: string;
    autoPublish?: boolean;
  };

  const {topics, subjectId = "general", autoPublish = false} = data;

  if (!Array.isArray(topics) || topics.length === 0) {
    throw new functions.https.HttpsError("invalid-argument", "Topics array is required and must not be empty");
  }

  // Check user exists and is not suspended
  const userRef = admin.firestore().collection("users").doc(userId);
  const userDoc = await userRef.get();

  if (!userDoc.exists) {
    throw new functions.https.HttpsError("not-found", "User not found");
  }

  const userData = userDoc.data()!;
  if (userData.isSuspended) {
    throw new functions.https.HttpsError("permission-denied", "Suspended users cannot create topics");
  }

  const authorName = userData.fullName || userData.email || "Anonymous";
  const timestamp = admin.firestore.FieldValue.serverTimestamp();
  const createdTopics: {topicId: string; title: string; success: boolean; error?: string}[] = [];

  // Create each topic
  for (let idx = 0; idx < topics.length; idx++) {
    const topicData = topics[idx];

    try {
      // Validate topic data
      const validation = validateTopic(topicData);
      if (!validation.valid) {
        createdTopics.push({
          topicId: "",
          title: topicData.title || `Topic ${idx + 1}`,
          success: false,
          error: validation.error,
        });
        continue;
      }

      // Create topic document
      const topicRef = admin.firestore().collection("topics").doc();

      const topic = {
        id: topicRef.id,
        subjectId: topicData.subjectId || subjectId,
        title: topicData.title.trim(),
        description: topicData.description.trim(),
        bannerImageUrl: topicData.bannerImageUrl || null,
        contentBlocks: topicData.contentBlocks,
        authorId: userId,
        authorName,
        readTimeMinutes: topicData.readTimeMinutes || DEFAULT_READ_TIME,
        tags: topicData.tags || [],
        viewCount: 0,
        likeCount: 0,
        order: idx,
        isPublished: autoPublish,
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      await topicRef.set(topic);
      functions.logger.info(`Topic created: ${topicRef.id} - ${topic.title}`);

      createdTopics.push({
        topicId: topicRef.id,
        title: topic.title,
        success: true,
      });
    } catch (error) {
      functions.logger.error(`Error creating topic ${idx + 1}:`, error);
      createdTopics.push({
        topicId: "",
        title: topicData.title || `Topic ${idx + 1}`,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const successCount = createdTopics.filter((t) => t.success).length;
  const failureCount = createdTopics.filter((t) => !t.success).length;

  functions.logger.info(
    `Batch topic creation complete: ${successCount} succeeded, ${failureCount} failed`
  );

  return {
    success: true,
    totalTopics: topics.length,
    successCount,
    failureCount,
    topics: createdTopics,
  };
});
