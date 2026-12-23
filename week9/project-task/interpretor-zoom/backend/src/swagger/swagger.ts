// OpenAPI 3.0 spec for the Interpreter Zoom API.
// Served by swagger-ui-express at /api-docs (UI) and /api-docs.json (raw spec).

const uuidExample = "6e4ee6f6-8510-4f43-ae6b-1e80bb3f0a43";

export const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "Interpreter Zoom API",
    version: "1.0.0",
    description:
      "Tracks interpreter attendance in Zoom meetings (via Zoom webhooks) and generates payout billing.",
  },
  // Paths below already include the /api prefix, so the server root is "/".
  servers: [{ url: "/", description: "Current host" }],
  tags: [
    { name: "Health", description: "Service status" },
    { name: "Interpreters", description: "Interpreter management" },
    { name: "Billing", description: "Payout billing for ended meetings" },
    { name: "Zoom", description: "Zoom webhook receiver" },
    { name: "Meetings", description: "Meeting and participant details" },
  ],

  paths: {
    "/healthcheckz": {
      get: {
        tags: ["Health"],
        summary: "Health check",
        responses: {
          "200": {
            description: "Service is up",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { message: { type: "string", example: "ok" } },
                },
              },
            },
          },
        },
      },
    },

    "/api/interpreter": {
      get: {
        tags: ["Interpreters"],
        summary: "List active interpreters",
        description: "Returns all interpreters that are not soft-deleted.",
        responses: {
          "200": {
            description: "Active interpreters",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["success", "message", "data"],
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string", example: "Active interpreter details" },
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Interpreter" },
                    },
                  },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
      post: {
        tags: ["Interpreters"],
        summary: "Create an interpreter",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateInterpreterRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Interpreter created",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["success", "message", "data"],
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string", example: "Interpreter created successfully" },
                    data: { $ref: "#/components/schemas/Interpreter" },
                  },
                },
              },
            },
          },
          "400": {
            description:
              "Validation failed, or the email already exists / belongs to an inactive interpreter",
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    { $ref: "#/components/schemas/ValidationError" },
                    { $ref: "#/components/schemas/Error" },
                  ],
                },
                examples: {
                  validation: {
                    summary: "Validation failed",
                    value: {
                      success: false,
                      message: "Validation failed",
                      errors: [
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
                    summary: "Soft-deleted interpreter",
                    value: { success: false, message: "Interpreter is not active" },
                  },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },

    "/api/meetings/{meetingId}/billing": {
      post: {
        tags: ["Billing"],
        summary: "Generate billing for an ended meeting",
        description:
          "Sums the interpreter's closed attendance sessions for the meeting and multiplies by the interpreter's hourly rate. " +
          "The meeting must be ENDED, must have an assigned interpreter, and must not already have a billing record.",
        parameters: [
          {
            name: "meetingId",
            in: "path",
            required: true,
            description: "Internal meeting ID (not the Zoom meeting ID).",
            schema: { type: "string", format: "uuid", example: uuidExample },
          },
        ],
        responses: {
          "201": {
            description: "Billing generated",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["success", "message", "data"],
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string", example: "Billing generated successfully" },
                    data: { $ref: "#/components/schemas/Billing" },
                  },
                },
              },
            },
          },
          "400": {
            description:
              "Meeting not found, no interpreter assigned, billing already generated, or meeting not ended",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
                examples: {
                  notFound: {
                    summary: "Meeting not found",
                    value: { success: false, message: "Meeting not found" },
                  },
                  noInterpreter: {
                    summary: "No interpreter",
                    value: {
                      success: false,
                      message:
                        "Cannot generate billing because no interpreter is assigned to this meeting",
                    },
                  },
                  duplicate: {
                    summary: "Already billed",
                    value: {
                      success: false,
                      message: "Billing has already been generated for this meeting",
                    },
                  },
                  notEnded: {
                    summary: "Meeting not ended",
                    value: {
                      success: false,
                      message: "Billing can only be generated for ended meetings",
                    },
                  },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/api/meetings/{meetingId}/participants": {
      get: {
        tags: ["Meetings"],
        summary: "Get meeting participants",
        description:
          "Returns all participants who joined a specific meeting, including their name, email, participant UUID, join time, and leave time.",
        parameters: [
          {
            name: "meetingId",
            in: "path",
            required: true,
            description: "Internal meeting ID (not the Zoom meeting ID).",
            schema: {
              type: "string",
              format: "uuid",
              example: uuidExample,
            },
          },
        ],
        responses: {
          "200": {
            description: "Meeting participants retrieved successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["success", "message", "data"],
                  properties: {
                    success: {
                      type: "boolean",
                      example: true,
                    },
                    message: {
                      type: "string",
                      example: "Meeting participants retrieved successfully",
                    },
                    data: {
                      type: "array",
                      items: {
                        $ref: "#/components/schemas/MeetingParticipant",
                      },
                    },
                  },
                },
              },
            },
          },
          "400": {
            description: "Invalid meeting ID",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
                example: {
                  success: false,
                  message: "Invalid meeting ID",
                },
              },
            },
          },
          "404": {
            description: "Meeting not found",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Error",
                },
                example: {
                  success: false,
                  message: "Meeting not found",
                },
              },
            },
          },
          "500": {
            $ref: "#/components/responses/InternalError",
          },
        },
      },
    },

    "/api/zoom/webhook": {
      post: {
        tags: ["Zoom"],
        summary: "Zoom webhook receiver",
        description:
          "Called by Zoom, not by clients. Every request must carry a valid `x-zm-signature` computed from " +
          "`v0:{timestamp}:{rawBody}` with the webhook secret token (HMAC-SHA256, hex, prefixed `v0=`). " +
          "Handles `endpoint.url_validation`, `meeting.created`, `meeting.started`, `meeting.ended`, " +
          "`meeting.participant_joined` and `meeting.participant_left`.",
        parameters: [
          {
            name: "x-zm-signature",
            in: "header",
            required: true,
            description: "`v0=` + HMAC-SHA256 hex of `v0:{timestamp}:{rawBody}`.",
            schema: { type: "string", example: "v0=3f1c...e9" },
          },
          {
            name: "x-zm-request-timestamp",
            in: "header",
            required: true,
            description: "Unix timestamp (seconds) of the request, supplied by Zoom.",
            schema: { type: "string", example: "1766300000" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ZoomWebhookBody" },
              examples: {
                urlValidation: {
                  summary: "endpoint.url_validation",
                  value: {
                    event: "endpoint.url_validation",
                    payload: { plainToken: "qgg8vlvZRS6UYooatFL8Aw" },
                  },
                },
                meetingCreated: {
                  summary: "meeting.created",
                  value: {
                    event: "meeting.created",
                    event_ts: 1766300000000,
                    payload: {
                      account_id: "acc123",
                      object: {
                        uuid: "4444AAAiAAAAAiAiAiiAii==",
                        id: 85746065,
                        topic: "Client call",
                        start_time: "2026-12-21T10:00:00Z",
                        duration: 60,
                      },
                    },
                  },
                },
                participantJoined: {
                  summary: "meeting.participant_joined",
                  value: {
                    event: "meeting.participant_joined",
                    event_ts: 1766300600000,
                    payload: {
                      account_id: "acc123",
                      object: {
                        uuid: "4444AAAiAAAAAiAiAiiAii==",
                        participant: {
                          email: "john@example.com",
                          participant_uuid: "55555AAAiAAAAAiAiAiiAii",
                          date_time: "2026-12-21T10:03:00Z",
                        },
                      },
                    },
                  },
                },
                participantLeft: {
                  summary: "meeting.participant_left",
                  value: {
                    event: "meeting.participant_left",
                    event_ts: 1766303600000,
                    payload: {
                      account_id: "acc123",
                      object: {
                        uuid: "4444AAAiAAAAAiAiAiiAii==",
                        participant: {
                          email: "john@example.com",
                          participant_uuid: "55555AAAiAAAAAiAiAiiAii",
                          leave_time: "2026-12-21T11:00:00Z",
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
              "Event accepted. For `endpoint.url_validation` the body is `{ plainToken, encryptedToken }`; for all other events it is `{ success, message }`.",
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    { $ref: "#/components/schemas/ZoomUrlValidationResponse" },
                    {
                      type: "object",
                      properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string", example: "Webhook processed successfully" },
                      },
                    },
                  ],
                },
              },
            },
          },
          "400": {
            description: "Missing `plainToken` in a url_validation event",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
                example: { success: false, message: "Invalid validation token" },
              },
            },
          },
          "401": {
            description: "Signature header missing or invalid",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
                example: { success: false, message: "Invalid Zoom webhook signature" },
              },
            },
          },
          "500": {
            description: "Webhook secret not configured, or event processing failed (Zoom will retry)",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
                example: { success: false, message: "Failed to process Zoom webhook" },
              },
            },
          },
        },
      },
    },
  },

  components: {
    responses: {
      InternalError: {
        description: "Unexpected server error",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
            example: { success: false, message: "Internal server error" },
          },
        },
      },
    },

    schemas: {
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
                field: { type: "string", example: "email" },
                message: { type: "string", example: "Invalid email address" },
              },
            },
          },
        },
      },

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
          name: { type: "string", minLength: 1, maxLength: 150, example: "John Smith" },
          email: {
            type: "string",
            format: "email",
            maxLength: 255,
            description: "Trimmed and lower-cased before saving. Must be unique.",
            example: "john@example.com",
          },
          hourly_rate: {
            type: "number",
            exclusiveMinimum: true,
            minimum: 0,
            description: "Must be greater than 0. Numeric strings are coerced.",
            example: 25.5,
          },
        },
      },

      Billing: {
        type: "object",
        required: [
          "id", "meeting_id", "interpreter_id", "total_connected_seconds",
          "payable_seconds", "hourly_rate", "total_amount", "status", "created_at",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          meeting_id: { type: "string", format: "uuid" },
          interpreter_id: { type: "string", format: "uuid" },
          total_connected_seconds: { type: "integer", example: 3420 },
          payable_seconds: { type: "integer", example: 3420 },
          hourly_rate: { type: "number", format: "double", example: 25.5 },
          total_amount: { type: "number", format: "double", example: 24.23 },
          status: {
            type: "string",
            enum: ["PENDING", "APPROVED", "PAID", "REJECTED"],
            example: "PENDING",
          },
          created_at: { type: "string", format: "date-time" },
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

      ZoomParticipant: {
        type: "object",
        properties: {
          email: { type: "string", format: "email" },
          participant_uuid: { type: "string" },
          date_time: { type: "string", format: "date-time", description: "Join time (joined events)." },
          leave_time: { type: "string", format: "date-time", description: "Leave time (left events)." },
        },
      },

      ZoomWebhookBody: {
        description: "Zoom webhook payload; the shape depends on `event`.",
        oneOf: [
          { $ref: "#/components/schemas/ZoomUrlValidationBody" },
          { $ref: "#/components/schemas/ZoomMeetingCreatedBody" },
          { $ref: "#/components/schemas/ZoomMeetingStateBody" },
          { $ref: "#/components/schemas/ZoomParticipantBody" },
        ],
      },

      ZoomUrlValidationBody: {
        type: "object",
        required: ["event", "payload"],
        properties: {
          event: { type: "string", enum: ["endpoint.url_validation"] },
          payload: {
            type: "object",
            required: ["plainToken"],
            properties: { plainToken: { type: "string" } },
          },
        },
      },

      ZoomMeetingCreatedBody: {
        type: "object",
        required: ["event", "event_ts", "payload"],
        properties: {
          event: { type: "string", enum: ["meeting.created"] },
          event_ts: { type: "integer", format: "int64" },
          payload: {
            type: "object",
            required: ["account_id", "object"],
            properties: {
              account_id: { type: "string" },
              operator: { type: "string" },
              operator_id: { type: "string" },
              operation: { type: "string" },
              object: {
                type: "object",
                required: ["uuid", "id", "start_time", "duration"],
                properties: {
                  uuid: { type: "string" },
                  id: { type: "integer", format: "int64" },
                  host_id: { type: "string" },
                  topic: { type: "string" },
                  type: { type: "integer" },
                  start_time: { type: "string", format: "date-time" },
                  duration: { type: "integer", description: "Minutes" },
                  timezone: { type: "string" },
                  join_url: { type: "string" },
                },
              },
            },
          },
        },
      },

      ZoomMeetingStateBody: {
        type: "object",
        description: "`meeting.started` or `meeting.ended`.",
        required: ["event", "event_ts", "payload"],
        properties: {
          event: { type: "string", enum: ["meeting.started", "meeting.ended"] },
          event_ts: { type: "integer", format: "int64" },
          payload: {
            type: "object",
            required: ["account_id", "object"],
            properties: {
              account_id: { type: "string" },
              object: {
                type: "object",
                required: ["uuid", "id"],
                properties: {
                  uuid: { type: "string" },
                  id: { type: "integer", format: "int64" },
                },
              },
            },
          },
        },
      },

      ZoomParticipantBody: {
        type: "object",
        description: "`meeting.participant_joined` or `meeting.participant_left`.",
        required: ["event", "event_ts", "payload"],
        properties: {
          event: {
            type: "string",
            enum: ["meeting.participant_joined", "meeting.participant_left"],
          },
          event_ts: { type: "integer", format: "int64" },
          payload: {
            type: "object",
            required: ["account_id", "object"],
            properties: {
              account_id: { type: "string" },
              object: {
                type: "object",
                required: ["uuid", "participant"],
                properties: {
                  uuid: { type: "string" },
                  participant: { $ref: "#/components/schemas/ZoomParticipant" },
                },
              },
            },
          },
        },
      },
    },
  },
};