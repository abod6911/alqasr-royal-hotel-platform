import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

interface UploadRequestBody {
  hotelSlug?: unknown;
  roomNumber?: unknown;
  stayToken?: unknown;
  contentType?: unknown;
  fileSizeBytes?: unknown;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  let body: UploadRequestBody;
  try {
    body = (await req.json()) as UploadRequestBody;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const hotelSlug = typeof body.hotelSlug === "string" ? body.hotelSlug.trim() : "";
  const roomNumber = typeof body.roomNumber === "string" ? body.roomNumber.trim() : "";
  const stayToken = typeof body.stayToken === "string" ? body.stayToken.trim() : "";
  const contentType = typeof body.contentType === "string" ? body.contentType.trim().toLowerCase() : "";
  const fileSizeBytes = typeof body.fileSizeBytes === "number" ? body.fileSizeBytes : NaN;

  if (!hotelSlug || !roomNumber || !stayToken) {
    return jsonResponse({ error: "Missing required stay credentials" }, 400);
  }

  const ext = ALLOWED_MIME_EXTENSIONS[contentType];
  if (!ext) {
    return jsonResponse({ error: "Unsupported image content type" }, 400);
  }

  if (!Number.isInteger(fileSizeBytes) || fileSizeBytes <= 0) {
    return jsonResponse({ error: "Invalid file size" }, 400);
  }

  if (fileSizeBytes > MAX_FILE_SIZE_BYTES) {
    return jsonResponse({ error: "File exceeds 5 MB limit" }, 413);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Server storage configuration missing" }, 500);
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
      return jsonResponse({ error: "Unauthorized or expired stay session" }, 401);
    }

    const hotelId = String((sessionData as Record<string, unknown>).hotel_id ?? "");
    const staySessionId = String((sessionData as Record<string, unknown>).stay_session_id ?? "");

    if (!hotelId || !staySessionId) {
      return jsonResponse({ error: "Unauthorized or expired stay session" }, 401);
    }

    const objectPath = `${hotelId}/maintenance/${staySessionId}/${crypto.randomUUID()}.${ext}`;

    const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
      .from("maintenance-photos")
      .createSignedUploadUrl(objectPath);

    if (uploadError || !uploadData) {
      return jsonResponse({ error: "Unable to create signed upload URL" }, 500);
    }

    return jsonResponse(
      {
        path: uploadData.path,
        token: uploadData.token,
        signedUrl: uploadData.signedUrl,
        bucket: "maintenance-photos",
      },
      200
    );
  } catch {
    return jsonResponse({ error: "Unexpected server error" }, 500);
  }
});
