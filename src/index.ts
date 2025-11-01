/**
 * AiTutor Firebase Cloud Functions
 *
 * Main entry point for all Firebase Functions.
 */

import * as admin from "firebase-admin";

// Initialize Firebase Admin SDK
admin.initializeApp();

// Export all functions
export * from "./blog";
export * from "./user";
export * from "./auth";
export * from "./contentBlocks";
export * from "./pdfToTopics";
