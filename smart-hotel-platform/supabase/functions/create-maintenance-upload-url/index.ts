import { createClient } from "npm:@supabase/supabase-js@2";
import { buildCorsHeaders, isOriginAllowed, jsonResponse } from "../_shared/cors.ts";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_UPLOADS_PER_SESSION = 5;

interface DetectedImageType {
  mime: "image/jpeg" | "image/png" | "image/webp";
  ext: "jpg" | "png" | "webp";
}

/**
 * Inspect real binary magic bytes — never trust client-provided MIME type or filename extension.
 */
function detectImageMagicBytes(bytes: Uint8Array): DetectedImageType | null {
  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }

  // WebP: "RIFF" (0..3) + size (4..7) + "WEBP" (8..11)
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  return null;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (!isOriginAllowed(origin)) {
    return new Response(JSON.stringify({ error: "Origin not allowed" }), {
      status: 403,
      headers: { "Content-Type": "application/json", Vary: "Origin" },
    });
  }

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: buildCorsHeaders(req) });
  }

  if (req.method !== "POST") {
    return jsonResponse(req, { error: "Method not allowed" }, 405);
  }

  const contentTypeHeader = req.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentTypeHeader.includes("multipart/form-data")) {
    return jsonResponse(req, { error: "Expected multipart/form-data upload" }, 400);
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return jsonResponse(req, { error: "Invalid multipart form data" }, 400);
  }

  const hotelSlug = String(formData.get("hotelSlug") ?? "").trim();
  const roomNumber = String(formData.get("roomNumber") ?? "").trim();
  const stayToken = String(formData.get("stayToken") ?? "").trim();
  const fileEntry = formData.get("file");

  if (!hotelSlug || !roomNumber || !stayToken) {
    return jsonResponse(req, { error: "Missing required stay credentials" }, 400);
  }

  if (!(fileEntry instanceof File || fileEntry instanceof Blob)) {
    return jsonResponse(req, { error: "Missing image file" }, 400);
  }

  if (fileEntry.size <= 0) {
    return jsonResponse(req, { error: "Empty image file" }, 400);
  }

  if (fileEntry.size > MAX_FILE_SIZE_BYTES) {
    return jsonResponse(req, { error: "File exceeds 5 MB limit" }, 413);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(req, { error: "Server storage configuration missing" }, 500);
  }

  try {
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // Server-side validation: never trust client-supplied hotel_id or storage path
    const { data: sessionData, error: sessionError } = await supabaseAdmin.rpc(
      "validate_guest_stay_token",
      {
        p_hotel_slug: hotelSlug,
        p_room_number: roomNumber,
        p_stay_token: stayToken,
      }
    );

    if (sessionError || !sessionData || typeof sessionData !== "object") {
      return jsonResponse(req, { error: "Unauthorized or expired stay session" }, 401);
    }

    const hotelId = String((sessionData as Record<string, unknown>).hotel_id ?? "");
    const staySessionId = String((sessionData as Record<string, unknown>).stay_session_id ?? "");

    if (!hotelId || !staySessionId) {
      return jsonResponse(req, { error: "Unauthorized or expired stay session" }, 401);
    }

    // Per-session upload quota: cap at 5 maintenance photos per stay session
    const sessionPrefix = `${hotelId}/maintenance/${staySessionId}`;
    const { data: existingFiles, error: listError } = await supabaseAdmin.storage
      .from("maintenance-photos")
      .list(sessionPrefix, { limit: MAX_UPLOADS_PER_SESSION + 5 });

    if (listError) {
      return jsonResponse(req, { error: "Unable to verify upload quota" }, 500);
    }

    if ((existingFiles?.length ?? 0) >= MAX_UPLOADS_PER_SESSION) {
      return jsonResponse(
        req,
        { error: "Maximum maintenance photo uploads reached for this stay session" },
        429
      );
    }

    // Read real binary bytes and enforce exact magic-byte signature + size check
    const bytes = new Uint8Array(await fileEntry.arrayBuffer());
    if (bytes.byteLength <= 0) {
      return jsonResponse(req, { error: "Empty image file" }, 400);
    }
    if (bytes.byteLength > MAX_FILE_SIZE_BYTES) {
      return jsonResponse(req, { error: "File exceeds 5 MB limit" }, 413);
    }

    const detected = detectImageMagicBytes(bytes);
    if (!detected) {
      return jsonResponse(req, { error: "Invalid image binary signature" }, 400);
    }

    const objectPath = `${sessionPrefix}/${crypto.randomUUID()}.${detected.ext}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from("maintenance-photos")
      .upload(objectPath, bytes, {
        contentType: detected.mime,
        upsert: false,
      });

    if (uploadError) {
      return jsonResponse(req, { error: "Unable to store maintenance photo" }, 500);
    }

    return jsonResponse(
      {
        path: objectPath,
        bucket: "maintenance-photos",
        contentType: detected.mime,
        sizeBytes: bytes.byteLength,
      },
      200
    );
  } catch {
    return jsonResponse(req, { error: "Unexpected server error" }, 500);
  }
});
