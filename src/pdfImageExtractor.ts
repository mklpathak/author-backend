/**
 * PDF Image Extraction Module
 * 
 * Extracts images from PDF files and uploads them to Firebase Storage
 */

import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import * as fs from "fs";
import {PDFDocument} from "pdf-lib";

export interface ExtractedImage {
  url: string;
  pageNumber: number;
  imageIndex: number;
  width?: number;
  height?: number;
}

/**
 * Extract images from a PDF file
 * 
 * @param pdfPath Path to the PDF file on disk
 * @param maxPages Maximum number of pages to process
 * @returns Array of page numbers that contain images (for reference)
 */
export async function extractImagesFromPdf(
  pdfPath: string,
  maxPages = 50
): Promise<number[]> {
  try {
    const pdfBytes = fs.readFileSync(pdfPath);
    const pdfDoc = await PDFDocument.load(pdfBytes);
    
    const totalPages = Math.min(pdfDoc.getPageCount(), maxPages);
    const pagesWithImages: number[] = [];

    for (let i = 0; i < totalPages; i++) {
      const page = pdfDoc.getPage(i);
      
      // Check if page has images by inspecting resources
      // Note: pdf-lib doesn't provide direct image extraction API
      // We'll use a heuristic: check if page has XObject resources
      const resources = page.node.Resources();
      if (resources && resources.lookup(pdfDoc.context.obj("XObject"))) {
        pagesWithImages.push(i + 1);
      }
    }

    functions.logger.info(`Found images on pages: ${pagesWithImages.join(", ")}`);
    return pagesWithImages;
  } catch (error) {
    functions.logger.error("Error extracting images from PDF:", error);
    throw error;
  }
}

/**
 * Upload extracted images to Firebase Storage
 * 
 * @param images Array of image buffers with metadata
 * @param topicId The topic ID to organize images
 * @param userId User ID for folder organization
 * @returns Array of uploaded image metadata with URLs
 */
export async function uploadImagesToStorage(
  images: Array<{buffer: Buffer; pageNumber: number; imageIndex: number}>,
  topicId: string,
  userId: string
): Promise<ExtractedImage[]> {
  const bucket = admin.storage().bucket();
  const uploadedImages: ExtractedImage[] = [];

  for (const image of images) {
    try {
      const fileName = `topics/${topicId}/images/page${image.pageNumber}_img${image.imageIndex}.png`;
      const file = bucket.file(fileName);

      await file.save(image.buffer, {
        metadata: {
          contentType: "image/png",
          metadata: {
            uploadedBy: userId,
            pageNumber: image.pageNumber.toString(),
            imageIndex: image.imageIndex.toString(),
          },
        },
      });

      // Make the file publicly readable
      await file.makePublic();

      const publicUrl = `https://storage.googleapis.com/${bucket.name}/${fileName}`;

      uploadedImages.push({
        url: publicUrl,
        pageNumber: image.pageNumber,
        imageIndex: image.imageIndex,
      });

      functions.logger.info(`Uploaded image: ${fileName}`);
    } catch (error) {
      functions.logger.error(`Failed to upload image from page ${image.pageNumber}:`, error);
      // Continue with other images even if one fails
    }
  }

  return uploadedImages;
}

/**
 * Process PDF and extract + upload images
 * 
 * This is a simplified version that identifies pages with images
 * For actual image extraction, we'd need additional libraries like pdf2pic or pdf.js
 * 
 * @param pdfPath Path to PDF file
 * @param topicId Topic ID for storage organization
 * @param userId User ID
 * @param maxPages Maximum pages to process
 * @returns Object with pages containing images and placeholder for future image URLs
 */
export async function processPdfImages(
  pdfPath: string,
  topicId: string,
  userId: string,
  maxPages = 50
): Promise<{
  pagesWithImages: number[];
  imageCount: number;
  message: string;
}> {
  try {
    const pagesWithImages = await extractImagesFromPdf(pdfPath, maxPages);
    
    return {
      pagesWithImages,
      imageCount: pagesWithImages.length,
      message: pagesWithImages.length > 0 
        ? `Found images on ${pagesWithImages.length} page(s). Note: Automatic image extraction requires additional setup. Please manually extract and upload images from these pages.`
        : "No images found in PDF",
    };
  } catch (error) {
    functions.logger.error("Error processing PDF images:", error);
    throw error;
  }
}

/**
 * Generate image context for Gemini prompt
 * 
 * @param pagesWithImages Array of page numbers containing images
 * @returns String describing image locations for the AI
 */
export function generateImageContext(pagesWithImages: number[]): string {
  if (pagesWithImages.length === 0) {
    return "";
  }

  return `\n\n## Note on Images:\nThe PDF contains images on the following pages: ${pagesWithImages.join(", ")}. 
When appropriate, add 'image' content blocks with placeholder URLs and descriptive alt text based on the surrounding content. 
Use the format: {"type": "image", "url": "PLACEHOLDER", "alt": "Description of the image based on context", "caption": "Relevant caption"}`;
}

