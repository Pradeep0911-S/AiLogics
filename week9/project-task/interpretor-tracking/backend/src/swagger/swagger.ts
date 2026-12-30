const uuidExample = "6e4ee6f6-8510-4f43-ae6b-1e80bb3f0a43";
const meetingUuidExample = "4444AAAiAAAAAiAiAiiAii==";

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

const jsonContent = (schema: object, example?: unknown) => ({
  "application/json": { schema, ...(example === undefined ? {} : { example }) },
});

const meetingIdParam = {
  name: "meetingId",
  in: "path",
  required: true,
  description: "Internal meeting ID (the `id` column of the meeting, not the Zoom or Webex meeting ID).",
  schema: { type: "string", format: "uuid", example: uuidExample },
};

const invalidMeetingIdExample = (message: string, fieldMessage: string) => ({
  success: false,
  message,
  errors: [{ field: "meetingId", message: fieldMessage }],
});

const notFoundResponse = {
  description: "Meeting not found (or soft-deleted)",
  content: jsonContent(ref("Error"), { success: false, message: "Meeting not found" }),
};

export const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "Interpreter Zoom & Webex API",
    version: "1.0.0",
    description:
      "Tracks interpreter attendance in Zoom and Webex meetings (via webhooks) and generates payout billing.\n\n" +
      "**Response envelope.** Successful calls return `{ success: true, message, data }`. " +
      "Failed calls return `{ success: false, message }`, plus an `errors` array when request validation failed. " +
      "Unknown routes return 404 `Route not found: <METHOD> <url>`.",
  },
  // Paths below already include the /api prefix, so the server root is "/".
  servers: [{ url: "/", description: "Current host" }],
  tags: [
    { name: "Health", description: "Service status" },
    { name: "Interpreters", description: "Interpreter management" },
    { name: "Meetings", description: "Meeting and participant details" },
    { name: "Billing", description: "Payout billing for ended meetings" },
    { name: "Zoom", description: "Zoom webhook receiver (called by Zoom, not by clients)" },
    { name: "Webex", description: "Webex OAuth, webhook receiver and attendance report" },
  ],

  paths: {
    // -----------------------------------------------------------------------
    "/healthcheckz": {
      get: {
        tags: ["Health"],
        summary: "Health check",
        responses: {
          "200": {
            description: "Service is up",
            content: jsonContent(
              { type: "object", properties: { message: { type: "string", example: "ok" } } },
              { message: "ok" }
            ),
          },
        },
      },
    },

    // -----------------------------------------------------------------------
    "/api/interpreter": {
      get: {
        tags: ["Interpreters"],
        summary: "List active interpreters",
        description: "Returns every interpreter that is not soft-deleted.",
        responses: {
          "200": {
            description: "Active interpreters (empty array when there are none)",
            content: jsonContent({
              type: "object",
              required: ["success", "message", "data"],
              properties: {
                success: { type: "boolean", example: true },
                message: { type: "string", example: "Active interpreter details" },
                data: { type: "array", items: ref("Interpreter") },
              },
            }),
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },

      post: {
        tags: ["Interpreters"],
        summary: "Create an interpreter",
        description:
          "Creates an interpreter. The email is matched against Zoom and Webex participants to recognise the interpreter in meetings.",
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("CreateInterpreterRequest") } },
        },
        responses: {
          "201": {
            description: "Interpreter created",
            content: jsonContent({
              type: "object",
              required: ["success", "message", "data"],
              properties: {
                success: { type: "boolean", example: true },
                message: { type: "string", example: "Interpreter created successfully" },
                data: ref("Interpreter"),
              },
            }),
          },
          "400": {
            description: "Validation failed, or the email is already used by an existing / inactive interpreter",
            content: {
              "application/json": {
                schema: { anyOf: [ref("ValidationError"), ref("Error")] },
                examples: {
                  validation: {
                    summary: "Validation failed",
                    value: {
                      success: false,
                      message: "Validation failed",
                      errors: [
                        { field: "name", message: "Name is required" },
                        { field: "email", message: "Invalid email address" },
                        { field: "hourly_rate", message: "Hourly rate must be greater than 0" },
                      ],
                    },
                  },
                  duplicate: {
                    summary: "Email already exists",
                    value: { success: false, message: "Interpreter email already exists" },
                  },
                  inactive: {
                    summary: "Email belongs to a soft-deleted interpreter",
                    value: { success: false, message: "Interpreter is not active" },
                  },
                },
              },
            },
          },
          "409": {
            description:
              "Two identical requests raced and the database unique index rejected the second one",
            content: jsonContent(ref("Error"), {
              success: false,
              message: "A record with this unique value already exists",
            }),
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },

    // -----------------------------------------------------------------------
    "/api/meetings/{meetingId}/participants": {
      get: {
        tags: ["Meetings"],
        summary: "Get meeting participants",
        description:
          "Returns the meeting and every join/leave session recorded for it (hosts, clients and interpreters), oldest first. " +
          "Someone who leaves and rejoins appears once per session. `interpreter` is filled only for sessions " +
          "identified as an interpreter. `left_at` and `duration_seconds` are `null` while the person is still connected.",
        parameters: [meetingIdParam],
        responses: {
          "200": {
            description: "Meeting and its participant sessions",
            content: jsonContent({
              type: "object",
              required: ["success", "message", "data"],
              properties: {
                success: { type: "boolean", example: true },
                message: { type: "string", example: "Meeting participants retrieved successfully" },
                data: ref("MeetingParticipantsData"),
              },
            }),
          },
          "400": {
            description: "`meetingId` is not a valid UUID",
            content: jsonContent(
              ref("ValidationError"),
              invalidMeetingIdExample("Validation failed", "Invalid UUID")
            ),
          },
          "404": notFoundResponse,
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },

    // -----------------------------------------------------------------------
    "/api/meetings/{meetingId}/billing": {
      post: {
        tags: ["Billing"],
        summary: "Generate billing for an ended meeting",
        description:
          "Bills the interpreter stored on the meeting. Any interpreter session still open when the meeting ended is closed at " +
          "the meeting's actual end time, then all of that interpreter's closed sessions are added up " +
          "(`total_connected_seconds`; `payable_seconds` is the same value). " +
          "`total_amount` = payable seconds × hourly rate ÷ 3600, rounded to the cent.\n\n" +
          "Requirements: the meeting is `ENDED`, it has an active interpreter, that interpreter has some completed attendance, " +
          "and it has not been billed before. A meeting can be billed only once.",
        parameters: [meetingIdParam],
        responses: {
          "201": {
            description: "Billing generated",
            content: jsonContent({
              type: "object",
              required: ["success", "message", "data"],
              properties: {
                success: { type: "boolean", example: true },
                message: { type: "string", example: "Billing generated successfully" },
                data: ref("Billing"),
              },
            }),
          },
          "400": {
            description: "Invalid meeting ID, or the meeting is not ready to be billed",
            content: {
              "application/json": {
                schema: { anyOf: [ref("ValidationError"), ref("Error")] },
                examples: {
                  invalidId: {
                    summary: "meetingId is not a UUID",
                    value: invalidMeetingIdExample("Invalid meeting ID", "Invalid meeting ID"),
                  },
                  notEnded: {
                    summary: "Meeting has not ended",
                    value: {
                      success: false,
                      message: "Billing can only be generated after the meeting has ended",
                    },
                  },
                  noInterpreter: {
                    summary: "No (active) interpreter on the meeting",
                    value: {
                      success: false,
                      message: "No active interpreter is assigned to this meeting",
                    },
                  },
                  noAttendance: {
                    summary: "Interpreter has no completed attendance",
                    value: {
                      success: false,
                      message: "No completed interpreter attendance was found for this meeting",
                    },
                  },
                },
              },
            },
          },
          "404": notFoundResponse,
          "409": {
            description: "Billing was already generated for this meeting",
            content: jsonContent(ref("Error"), {
              success: false,
              message: "Billing has already been generated for this meeting",
            }),
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },

    // -----------------------------------------------------------------------
    "/api/zoom/webhook": {
      post: {
        tags: ["Zoom"],
        summary: "Zoom webhook receiver",
        description:
          "Called by Zoom, not by clients.\n\n" +
          "**Authentication.** Every event except `endpoint.url_validation` must be signed: `x-zm-signature` is " +
          "`v0=` + HMAC-SHA256 (hex) of `v0:{x-zm-request-timestamp}:{raw request body}` using the webhook secret token, and the " +
          "timestamp must be within 5 minutes of the server clock. Otherwise the response is 401. " +
          "`endpoint.url_validation` is answered without a signature.\n\n" +
          "**Events.** `meeting.created` saves the schedule. `meeting.started` creates/updates the meeting occurrence and stores the actual start. " +
          "`meeting.ended` stores the actual end and marks it `ENDED`. `meeting.participant_joined` / `meeting.participant_left` record a session " +
          "for every participant. A participant is recognised as an interpreter by email (active interpreter, case-insensitive), or " +
          "by name when no email is sent (the name must match exactly one active interpreter). The first interpreter who joins is stored on " +
          "the meeting and gets attendance rows used for billing.\n\n" +
          "**Notes.** The payload is validated strictly: an event type that is not listed here is rejected with 400 (Zoom will retry it), " +
          "and timestamps must be UTC ISO strings ending in `Z`. Join/leave events for a meeting we have not stored are acknowledged with 200 and ignored. " +
          "Duplicate deliveries of a join event are ignored.",
        parameters: [
          {
            name: "x-zm-signature",
            in: "header",
            required: false,
            description:
              "Required for every event except `endpoint.url_validation`. `v0=` + HMAC-SHA256 hex of `v0:{timestamp}:{rawBody}`.",
            schema: { type: "string", example: "v0=3f1c0b7d5e...e9" },
          },
          {
            name: "x-zm-request-timestamp",
            in: "header",
            required: false,
            description:
              "Required for every event except `endpoint.url_validation`. Unix time in seconds, set by Zoom; must be within 5 minutes of now.",
            schema: { type: "string", example: "1766300000" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("ZoomWebhookBody"),
              examples: {
                urlValidation: {
                  summary: "endpoint.url_validation (no signature needed)",
                  value: {
                    event: "endpoint.url_validation",
                    payload: { plainToken: "qgg8vlvZRS6UYooatFL8Aw" },
                  },
                },
                meetingCreated: {
                  summary: "meeting.created",
                  value: {
                    event: "meeting.created",
                    event_ts: 1766383200000,
                    payload: {
                      account_id: "acc123",
                      object: {
                        uuid: meetingUuidExample,
                        id: 85746065,
                        topic: "Client call",
                        start_time: "2026-12-22T18:00:00Z",
                        duration: 30,
                      },
                    },
                  },
                },
                meetingStarted: {
                  summary: "meeting.started",
                  value: {
                    event: "meeting.started",
                    event_ts: 1766383200000,
                    payload: {
                      account_id: "acc123",
                      object: {
                        uuid: meetingUuidExample,
                        id: 85746065,
                        topic: "Client call",
                        start_time: "2026-12-22T18:00:00Z",
                      },
                    },
                  },
                },
                meetingEnded: {
                  summary: "meeting.ended",
                  value: {
                    event: "meeting.ended",
                    event_ts: 1766385000000,
                    payload: {
                      account_id: "acc123",
                      object: {
                        uuid: meetingUuidExample,
                        id: 85746065,
                        end_time: "2026-12-22T18:30:00Z",
                      },
                    },
                  },
                },
                participantJoined: {
                  summary: "meeting.participant_joined",
                  value: {
                    event: "meeting.participant_joined",
                    event_ts: 1766383320000,
                    payload: {
                      account_id: "acc123",
                      object: {
                        uuid: meetingUuidExample,
                        participant: {
                          user_name: "John Smith",
                          email: "john@example.com",
                          participant_uuid: "55555AAAiAAAAAiAiAiiAii",
                          join_time: "2026-12-22T18:02:00Z",
                        },
                      },
                    },
                  },
                },
                participantLeft: {
                  summary: "meeting.participant_left",
                  value: {
                    event: "meeting.participant_left",
                    event_ts: 1766384400000,
                    payload: {
                      account_id: "acc123",
                      object: {
                        uuid: meetingUuidExample,
                        participant: {
                          user_name: "John Smith",
                          email: "john@example.com",
                          participant_uuid: "55555AAAiAAAAAiAiAiiAii",
                          leave_time: "2026-12-22T18:20:00Z",
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description:
              "Event accepted. `endpoint.url_validation` returns `{ plainToken, encryptedToken }`; every other event returns `{ success, message }`.",
            content: {
              "application/json": {
                schema: { oneOf: [ref("ZoomUrlValidationResponse"), ref("ZoomWebhookAck")] },
                examples: {
                  urlValidation: {
                    summary: "endpoint.url_validation",
                    value: {
                      plainToken: "qgg8vlvZRS6UYooatFL8Aw",
                      encryptedToken:
                        "c40b3c8c5184ab305fec230dd366b20800a0e3309ce4eac8b048f8ee9cf0ac45",
                    },
                  },
                  processed: {
                    summary: "Any other event",
                    value: { success: true, message: "Webhook processed successfully" },
                  },
                },
              },
            },
          },
          "400": {
            description:
              "Payload failed validation: unknown event type, missing required field (for example `account_id`), or a timestamp that is not UTC ISO-8601",
            content: {
              "application/json": {
                schema: ref("ValidationError"),
                examples: {
                  missingField: {
                    summary: "Missing account_id",
                    value: {
                      success: false,
                      message: "Validation failed",
                      errors: [
                        {
                          field: "payload.account_id",
                          message: "Invalid input: expected string, received undefined",
                        },
                      ],
                    },
                  },
                  badTimestamp: {
                    summary: "Timestamp with an offset instead of Z",
                    value: {
                      success: false,
                      message: "Validation failed",
                      errors: [
                        { field: "payload.object.start_time", message: "Invalid ISO datetime" },
                      ],
                    },
                  },
                  unknownEvent: {
                    summary: "Event type this API does not handle",
                    value: {
                      success: false,
                      message: "Validation failed",
                      errors: [
                        {
                          field: "event",
                          message:
                            "Invalid discriminator value. Expected 'endpoint.url_validation' | 'meeting.created' | 'meeting.started' | 'meeting.ended' | 'meeting.participant_joined' | 'meeting.participant_left'",
                        },
                      ],
                    },
                  },
                },
              },
            },
          },
          "401": {
            description:
              "Signature or timestamp headers missing, signature wrong, or the timestamp is more than 5 minutes old",
            content: jsonContent(ref("Error"), {
              success: false,
              message: "Invalid Zoom webhook signature",
            }),
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    // -----------------------------------------------------------------------
    "/api/webex/oauth/start": {
      get: {
        tags: ["Webex"],
        summary: "Start Webex OAuth",
        description:
          "Redirects to the Webex consent page. Open this URL directly in a browser; Swagger UI's \"Try it out\" cannot complete the redirect. " +
          "The generated `state` is valid for 10 minutes and is kept in server memory.",
        responses: {
          "302": {
            description: "Redirect to Webex authorization",
            headers: { Location: { schema: { type: "string", format: "uri" } } },
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },

    "/api/webex/oauth/callback": {
      get: {
        tags: ["Webex"],
        summary: "Webex OAuth callback",
        description:
          "Called by the Webex redirect. Exchanges `code` for tokens. Each `state` can be used once. " +
          "Normally either `code` and `state` are sent, or `error`.",
        parameters: [
          { name: "code", in: "query", required: false, schema: { type: "string" } },
          { name: "state", in: "query", required: false, schema: { type: "string" } },
          { name: "error", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "Tokens issued",
            content: jsonContent({
              type: "object",
              required: ["success", "message", "data"],
              properties: {
                success: { type: "boolean", example: true },
                message: {
                  type: "string",
                  example: "Webex authorization successful. Copy the tokens into your .env file.",
                },
                data: ref("WebexTokens"),
              },
            }),
          },
          "400": {
            description: "Authorization denied, or `code` / `state` missing",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["success", "message"],
                  properties: {
                    success: { type: "boolean" },
                    message: { type: "string" },
                    error: { type: "string", description: "Present only when Webex returned an error." },
                  },
                },
                examples: {
                  denied: {
                    value: { success: false, message: "Webex authorization was denied", error: "access_denied" },
                  },
                  missing: {
                    value: { success: false, message: "Authorization code or state is missing" },
                  },
                },
              },
            },
          },
          "500": {
            description: "Invalid or expired `state`, or Webex rejected the token exchange",
            content: jsonContent(ref("Error"), { success: false, message: "Internal server error" }),
          },
        },
      },
    },

    "/api/webex/webhook": {
      post: {
        tags: ["Webex"],
        summary: "Webex webhook receiver",
        description:
          "Called by Webex, not by clients. The request must be signed with the webhook secret over the raw body, " +
          "using `x-webex-signature` or the legacy `x-spark-signature`. If `x-webex-signature` is present, the legacy header is ignored.\n\n" +
          "`meetings` accepts `created`, `updated`, `deleted`, `started`, `ended`. " +
          "`meetingParticipants` accepts `joined`, `left`. Participant events for a meeting that is not stored return 200 and are ignored.",
        parameters: [
          {
            name: "x-webex-signature",
            in: "header",
            required: false,
            description: "`SHA-256=<hex>` or `SHA-512=<hex>` HMAC of the raw body. Comma-separated values are allowed.",
            schema: { type: "string" },
          },
          {
            name: "x-spark-signature",
            in: "header",
            required: false,
            description: "Legacy HMAC-SHA1 hex of the raw body.",
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("WebexWebhookBody"),
              examples: {
                meetingStarted: {
                  value: {
                    id: "webhook123",
                    resource: "meetings",
                    event: "started",
                    data: { id: "abc123_I_1", title: "Client call", start: "2026-12-22T18:00:00Z" },
                  },
                },
                participantJoined: {
                  value: {
                    id: "webhook123",
                    resource: "meetingParticipants",
                    event: "joined",
                    data: {
                      id: "participant123",
                      meetingId: "abc123_I_1",
                      email: "john@example.com",
                      displayName: "John Smith",
                      joinedTime: "2026-12-22T18:02:00Z",
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Event accepted",
            content: jsonContent(ref("ZoomWebhookAck"), {
              success: true,
              message: "Webex webhook processed successfully",
            }),
          },
          "400": {
            description: "Payload failed validation",
            content: jsonContent(ref("ValidationError")),
          },
          "401": {
            description: "Missing or invalid signature",
            content: jsonContent(ref("Error"), { success: false, message: "Invalid Webex webhook signature" }),
          },
          "500": {
            description: "Webhook secret not configured, or unexpected server error",
            content: jsonContent(ref("Error"), { success: false, message: "Webex webhook configuration is missing" }),
          },
        },
      },
    },

    "/api/meetings/{meetingId}/webex-attendance": {
      get: {
        tags: ["Webex"],
        summary: "Get the Webex attendance report",
        description:
          "Fetches the attendee report from Webex using the server's access token. " +
          "`data` is the Webex response, passed through unchanged.",
        parameters: [meetingIdParam],
        responses: {
          "200": {
            description: "Report retrieved",
            content: jsonContent({
              type: "object",
              required: ["success", "message", "data"],
              properties: {
                success: { type: "boolean", example: true },
                message: { type: "string", example: "Webex attendance report retrieved successfully" },
                data: { type: "object", additionalProperties: true },
              },
            }),
          },
          "400": {
            description: "Invalid UUID, not a Webex meeting, or Webex rejected the request",
            content: {
              "application/json": {
                schema: { anyOf: [ref("ValidationError"), ref("Error")] },
                examples: {
                  invalidId: { value: invalidMeetingIdExample("Validation failed", "Invalid UUID") },
                  notWebex: { value: { success: false, message: "This meeting is not a Webex meeting" } },
                  webexFailed: { value: { success: false, message: "Unable to retrieve Webex attendance report" } },
                },
              },
            },
          },
          "403": {
            description: "Webex returned 401 or 403 (token expired or lacking permission)",
            content: jsonContent(ref("Error"), { success: false, message: "Unable to retrieve Webex attendance report" }),
          },
          "404": notFoundResponse,
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
  },

  // -------------------------------------------------------------------------
  components: {
    responses: {
      InternalError: {
        description: "Unexpected server error",
        content: jsonContent(ref("Error"), { success: false, message: "Internal server error" }),
      },
    },

    schemas: {
      // ----- webex
      WebexTokens: {
        type: "object",
        properties: {
          access_token: { type: "string" },
          refresh_token: { type: "string" },
          expires_in: { type: "integer" },
          refresh_token_expires_in: { type: "integer" },
          token_type: { type: "string", example: "Bearer" },
        },
      },

      WebexWebhookBody: {
        oneOf: [ref("WebexMeetingEvent"), ref("WebexParticipantEvent")],
        discriminator: {
          propertyName: "resource",
          mapping: {
            meetings: "#/components/schemas/WebexMeetingEvent",
            meetingParticipants: "#/components/schemas/WebexParticipantEvent",
          },
        },
      },

      WebexMeetingEvent: {
        type: "object",
        required: ["id", "resource", "event", "data"],
        properties: {
          id: { type: "string", minLength: 1 },
          resource: { type: "string", enum: ["meetings"] },
          event: { type: "string", enum: ["created", "updated", "deleted", "started", "ended"] },
          data: {
            type: "object",
            required: ["id"],
            additionalProperties: true,
            properties: {
              id: { type: "string", minLength: 1 },
              meetingId: { type: "string" },
              meetingSeriesId: { type: "string" },
              scheduledMeetingId: { type: "string" },
              title: { type: "string" },
              topic: { type: "string" },
              start: { type: "string", format: "date-time" },
              end: { type: "string", format: "date-time" },
            },
          },
        },
      },

      WebexParticipantEvent: {
        type: "object",
        required: ["id", "resource", "event", "data"],
        properties: {
          id: { type: "string", minLength: 1 },
          resource: { type: "string", enum: ["meetingParticipants"] },
          event: { type: "string", enum: ["joined", "left"] },
          data: {
            type: "object",
            required: ["id", "meetingId"],
            additionalProperties: true,
            properties: {
              id: { type: "string", minLength: 1 },
              meetingId: { type: "string", minLength: 1 },
              meetingSeriesId: { type: "string" },
              scheduledMeetingId: { type: "string" },
              personId: { type: "string" },
              personEmail: { type: "string" },
              email: { type: "string" },
              displayName: { type: "string" },
              name: { type: "string" },
              joinedTime: { type: "string", format: "date-time" },
              joinedAt: { type: "string", format: "date-time" },
              leftTime: { type: "string", format: "date-time" },
              leftAt: { type: "string", format: "date-time" },
            },
          },
        },
      },

      // ----- shared
      Error: {
        type: "object",
        required: ["success", "message"],
        properties: {
          success: { type: "boolean", example: false },
          message: { type: "string" },
        },
      },

      ValidationError: {
        type: "object",
        required: ["success", "message", "errors"],
        properties: {
          success: { type: "boolean", example: false },
          message: { type: "string", example: "Validation failed" },
          errors: {
            type: "array",
            items: {
              type: "object",
              required: ["field", "message"],
              properties: {
                field: {
                  type: "string",
                  description: "Dot path of the invalid field (empty when the whole body is invalid).",
                  example: "email",
                },
                message: { type: "string", example: "Invalid email address" },
              },
            },
          },
        },
      },

      // ----- interpreters
      Interpreter: {
        type: "object",
        required: ["id", "name", "email", "hourly_rate"],
        properties: {
          id: { type: "string", format: "uuid", example: uuidExample },
          name: { type: "string", example: "John Smith" },
          email: { type: "string", format: "email", example: "john@example.com" },
          hourly_rate: { type: "number", format: "double", example: 25.5 },
        },
      },

      CreateInterpreterRequest: {
        type: "object",
        required: ["name", "email", "hourly_rate"],
        properties: {
          name: {
            type: "string",
            minLength: 1,
            maxLength: 150,
            example: "John Smith",
          },
          email: {
            type: "string",
            format: "email",
            maxLength: 255,
            description:
              "Must be a valid email with no leading/trailing spaces. Stored in lower case. Must be unique.",
            example: "john@example.com",
          },
          hourly_rate: {
            type: "number",
            exclusiveMinimum: true,
            minimum: 0,
            description:
              "Greater than 0. Numeric strings such as \"25.5\" are accepted. Stored with 2 decimals (extra decimals are rounded). " +
              "The database column holds at most 9,999,999,999.99.",
            example: 25.5,
          },
        },
      },

      // ----- meetings
      MeetingSummary: {
        type: "object",
        required: ["id", "platform", "platform_meeting_id", "platform_meeting_uuid", "topic"],
        properties: {
          id: { type: "string", format: "uuid", example: uuidExample },
          platform: {
            type: "string",
            enum: ["WEBEX", "TEAMS", "ZOOM", "GOOGLE_MEET", "OTHER"],
            example: "ZOOM",
          },
          platform_meeting_id: { type: "string", example: "85746065" },
          platform_meeting_uuid: { type: "string", example: meetingUuidExample },
          topic: { type: "string", nullable: true, example: "Client call" },
        },
      },

      MeetingParticipant: {
        type: "object",
        description: "One join/leave session of one person.",
        required: [
          "id",
          "participant_uuid",
          "provider_user_id",
          "participant_user_id",
          "display_name",
          "email",
          "phone_number",
          "joined_at",
          "left_at",
          "duration_seconds",
          "interpreter",
        ],
        properties: {
          id: { type: "string", format: "uuid", example: uuidExample },
          participant_uuid: { type: "string", nullable: true, example: "55555AAAiAAAAAiAiAiiAii" },
          provider_user_id: { type: "string", nullable: true },
          participant_user_id: { type: "string", nullable: true },
          display_name: { type: "string", nullable: true, example: "John Smith" },
          email: { type: "string", nullable: true, example: "john@example.com" },
          phone_number: { type: "string", nullable: true },
          joined_at: { type: "string", format: "date-time", example: "2026-12-22T18:02:00.000Z" },
          left_at: {
            type: "string",
            format: "date-time",
            nullable: true,
            description: "`null` while the person is still connected.",
          },
          duration_seconds: {
            type: "integer",
            nullable: true,
            description: "`null` while the person is still connected.",
            example: 1080,
          },
          interpreter: {
            type: "object",
            nullable: true,
            description: "Set only when this person was identified as an interpreter; otherwise `null`.",
            required: ["id", "name", "email"],
            properties: {
              id: { type: "string", format: "uuid", example: uuidExample },
              name: { type: "string", example: "John Smith" },
              email: { type: "string", format: "email", example: "john@example.com" },
            },
          },
        },
      },

      MeetingParticipantsData: {
        type: "object",
        required: ["meeting", "participants"],
        properties: {
          meeting: ref("MeetingSummary"),
          participants: { type: "array", items: ref("MeetingParticipant") },
        },
      },

      // ----- billing
      Billing: {
        type: "object",
        required: [
          "id",
          "meeting_id",
          "interpreter_id",
          "total_connected_seconds",
          "payable_seconds",
          "hourly_rate",
          "total_amount",
          "status",
          "created_at",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          meeting_id: { type: "string", format: "uuid" },
          interpreter_id: { type: "string", format: "uuid" },
          total_connected_seconds: { type: "integer", example: 1500 },
          payable_seconds: { type: "integer", example: 1500 },
          hourly_rate: { type: "number", format: "double", example: 60 },
          total_amount: { type: "number", format: "double", example: 25 },
          status: {
            type: "string",
            enum: ["PENDING", "APPROVED", "PAID", "REJECTED"],
            example: "PENDING",
          },
          created_at: { type: "string", format: "date-time" },
        },
      },

      // ----- zoom webhook
      ZoomWebhookAck: {
        type: "object",
        required: ["success", "message"],
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "Webhook processed successfully" },
        },
      },

      ZoomUrlValidationResponse: {
        type: "object",
        required: ["plainToken", "encryptedToken"],
        properties: {
          plainToken: { type: "string" },
          encryptedToken: { type: "string", description: "HMAC-SHA256 hex of plainToken." },
        },
      },

      ZoomWebhookBody: {
        description: "Zoom webhook payload; the shape depends on `event`.",
        oneOf: [
          ref("ZoomUrlValidationBody"),
          ref("ZoomMeetingCreatedBody"),
          ref("ZoomMeetingStartedBody"),
          ref("ZoomMeetingEndedBody"),
          ref("ZoomParticipantJoinedBody"),
          ref("ZoomParticipantLeftBody"),
        ],
        discriminator: {
          propertyName: "event",
          mapping: {
            "endpoint.url_validation": "#/components/schemas/ZoomUrlValidationBody",
            "meeting.created": "#/components/schemas/ZoomMeetingCreatedBody",
            "meeting.started": "#/components/schemas/ZoomMeetingStartedBody",
            "meeting.ended": "#/components/schemas/ZoomMeetingEndedBody",
            "meeting.participant_joined": "#/components/schemas/ZoomParticipantJoinedBody",
            "meeting.participant_left": "#/components/schemas/ZoomParticipantLeftBody",
          },
        },
      },

      ZoomUrlValidationBody: {
        type: "object",
        required: ["event", "payload"],
        properties: {
          event: { type: "string", enum: ["endpoint.url_validation"] },
          payload: {
            type: "object",
            required: ["plainToken"],
            properties: { plainToken: { type: "string", minLength: 1 } },
          },
        },
      },

      ZoomMeetingCreatedBody: {
        type: "object",
        required: ["event", "event_ts", "payload"],
        properties: {
          event: { type: "string", enum: ["meeting.created"] },
          event_ts: { type: "integer", format: "int64", description: "Epoch milliseconds." },
          payload: {
            type: "object",
            required: ["account_id", "object"],
            properties: {
              account_id: { type: "string", minLength: 1 },
              object: {
                type: "object",
                required: ["uuid", "id"],
                properties: {
                  uuid: { type: "string", minLength: 1 },
                  id: { oneOf: [{ type: "integer", format: "int64" }, { type: "string" }] },
                  topic: { type: "string" },
                  start_time: { type: "string", format: "date-time", description: "UTC, ends with Z." },
                  duration: { type: "number", minimum: 0, description: "Minutes. Used with start_time to compute the scheduled end." },
                },
              },
            },
          },
        },
      },

      ZoomMeetingStartedBody: {
        type: "object",
        required: ["event", "event_ts", "payload"],
        properties: {
          event: { type: "string", enum: ["meeting.started"] },
          event_ts: { type: "integer", format: "int64", description: "Epoch milliseconds. Used when start_time is missing." },
          payload: {
            type: "object",
            required: ["account_id", "object"],
            properties: {
              account_id: { type: "string", minLength: 1 },
              object: {
                type: "object",
                required: ["uuid", "id"],
                properties: {
                  uuid: { type: "string", minLength: 1 },
                  id: { oneOf: [{ type: "integer", format: "int64" }, { type: "string" }] },
                  topic: { type: "string" },
                  start_time: { type: "string", format: "date-time", description: "UTC, ends with Z. Stored as the actual start." },
                },
              },
            },
          },
        },
      },

      ZoomMeetingEndedBody: {
        type: "object",
        required: ["event", "event_ts", "payload"],
        properties: {
          event: { type: "string", enum: ["meeting.ended"] },
          event_ts: { type: "integer", format: "int64", description: "Epoch milliseconds. Used when end_time is missing." },
          payload: {
            type: "object",
            required: ["account_id", "object"],
            properties: {
              account_id: { type: "string", minLength: 1 },
              object: {
                type: "object",
                required: ["uuid", "id"],
                properties: {
                  uuid: { type: "string", minLength: 1 },
                  id: { oneOf: [{ type: "integer", format: "int64" }, { type: "string" }] },
                  end_time: { type: "string", format: "date-time", description: "UTC, ends with Z. Stored as the actual end." },
                },
              },
            },
          },
        },
      },

      ZoomParticipantJoinedBody: {
        type: "object",
        required: ["event", "event_ts", "payload"],
        properties: {
          event: { type: "string", enum: ["meeting.participant_joined"] },
          event_ts: { type: "integer", format: "int64", description: "Epoch milliseconds. Used when join_time is missing." },
          payload: {
            type: "object",
            required: ["account_id", "object"],
            properties: {
              account_id: { type: "string", minLength: 1 },
              object: {
                type: "object",
                required: ["uuid", "participant"],
                properties: {
                  uuid: { type: "string", minLength: 1, description: "Zoom meeting UUID." },
                  participant: {
                    allOf: [
                      ref("ZoomParticipant"),
                      {
                        type: "object",
                        properties: {
                          join_time: { type: "string", format: "date-time", description: "UTC, ends with Z." },
                        },
                      },
                    ],
                  },
                },
              },
            },
          },
        },
      },

      ZoomParticipantLeftBody: {
        type: "object",
        required: ["event", "event_ts", "payload"],
        properties: {
          event: { type: "string", enum: ["meeting.participant_left"] },
          event_ts: { type: "integer", format: "int64", description: "Epoch milliseconds. Used when leave_time is missing." },
          payload: {
            type: "object",
            required: ["account_id", "object"],
            properties: {
              account_id: { type: "string", minLength: 1 },
              object: {
                type: "object",
                required: ["uuid", "participant"],
                properties: {
                  uuid: { type: "string", minLength: 1, description: "Zoom meeting UUID." },
                  participant: {
                    allOf: [
                      ref("ZoomParticipant"),
                      {
                        type: "object",
                        properties: {
                          leave_time: { type: "string", format: "date-time", description: "UTC, ends with Z." },
                        },
                      },
                    ],
                  },
                },
              },
            },
          },
        },
      },

      ZoomParticipant: {
        type: "object",
        description:
          "All fields are optional. A leave event is only matched to a session when `participant_uuid` is present.",
        properties: {
          user_name: { type: "string", description: "Display name. Used to recognise an interpreter when no email is sent." },
          email: { type: "string", description: "Used to recognise an interpreter (case-insensitive)." },
          participant_uuid: { type: "string", description: "Identifies the person within the meeting." },
          user_id: { type: "string" },
          participant_user_id: { type: "string" },
          phone_number: { type: "string" },
          date_time: {
            type: "string",
            format: "date-time",
            description: "Fallback for join_time / leave_time. UTC, ends with Z.",
          },
        },
      },
    },
  },
};