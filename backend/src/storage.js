import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand, PutBucketCorsCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config, r2Enabled } from './config.js';

// Cloudflare R2 through its S3-compatible API. The bucket must stay PRIVATE;
// files are only reachable through short-lived signed URLs handed out by the
// API after the user is authenticated.
const client = r2Enabled
  ? new S3Client({
      region: 'auto',
      // R2_ENDPOINT is optional (e.g. a local S3-compatible server for testing)
      endpoint: process.env.R2_ENDPOINT || `https://${config.r2.accountId}.r2.cloudflarestorage.com`,
      forcePathStyle: Boolean(process.env.R2_ENDPOINT),
      credentials: {
        accessKeyId: config.r2.accessKeyId,
        secretAccessKey: config.r2.secretAccessKey,
      },
    })
  : null;

export const storageEnabled = r2Enabled;

function ensure() {
  if (!client) {
    const err = new Error('Cloud storage is not configured. Add the R2_* variables on Railway.');
    err.status = 503;
    throw err;
  }
}

export async function putObject(key, body, contentType) {
  ensure();
  await client.send(
    new PutObjectCommand({ Bucket: config.r2.bucket, Key: key, Body: body, ContentType: contentType })
  );
  return key;
}

export async function deleteObject(key) {
  ensure();
  await client.send(new DeleteObjectCommand({ Bucket: config.r2.bucket, Key: key }));
}

/** Short-lived link for showing an image/video inline (product images, previews). */
export async function signedViewUrl(key, seconds = 3600) {
  if (!client || !key) return null;
  return getSignedUrl(client, new GetObjectCommand({ Bucket: config.r2.bucket, Key: key }), { expiresIn: seconds });
}

export async function signedDownloadUrl(key, filename, seconds = 300) {
  ensure();
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: config.r2.bucket,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${encodeURIComponent(filename)}"`,
    }),
    { expiresIn: seconds }
  );
}

/** Pre-signed PUT so the browser uploads large files straight to R2 (needs a bucket CORS rule). */
export async function signedUploadUrl(key, contentType, seconds = 3600) {
  ensure();
  return getSignedUrl(client, new PutObjectCommand({ Bucket: config.r2.bucket, Key: key, ContentType: contentType }), { expiresIn: seconds });
}

/**
 * Lets the app's own pages upload straight to the bucket: sets the bucket's CORS rule to the
 * CORS_ORIGINS list. Needs an R2 token with "Admin Read & Write"; with a narrower token this
 * fails quietly and uploads go through the server instead (see streamToStorage).
 */
export async function applyBucketCors(origins) {
  if (!client || !origins?.length) return false;
  try {
    await client.send(new PutBucketCorsCommand({
      Bucket: config.r2.bucket,
      CORSConfiguration: { CORSRules: [{ AllowedOrigins: origins, AllowedMethods: ['PUT', 'GET', 'HEAD'], AllowedHeaders: ['*'], ExposeHeaders: ['ETag'], MaxAgeSeconds: 3600 }] },
    }));
    console.log(`[storage] bucket CORS rule set for ${origins.join(', ')}`);
    return true;
  } catch (e) {
    console.warn(`[storage] could not set the bucket CORS rule (${e.name || e.message}); large uploads will go through the server.`);
    return false;
  }
}

/** Streams an upload into the bucket in parts, without holding the whole file in memory. */
export async function streamToStorage(key, body, contentType) {
  ensure();
  await new Upload({ client, params: { Bucket: config.r2.bucket, Key: key, Body: body, ContentType: contentType }, queueSize: 3, partSize: 10 * 1024 * 1024 }).done();
  return key;
}

export async function headObject(key) {
  ensure();
  try {
    return await client.send(new HeadObjectCommand({ Bucket: config.r2.bucket, Key: key }));
  } catch {
    return null;
  }
}
