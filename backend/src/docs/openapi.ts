import { env } from "../config/env";

const successEnvelope = (dataSchema: Record<string, unknown>, metaSchema?: Record<string, unknown>) => ({
  type: "object",
  properties: {
    success: { type: "boolean", example: true },
    data: dataSchema,
    ...(metaSchema ? { meta: metaSchema } : {}),
  },
  required: ["success", "data"],
});

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Trevo API",
    version: "1.0.0",
    description:
      "Internal, external, and public ordering APIs for the Trevo multi-tenant sales management platform.",
  },
  servers: [
    {
      url: env.APP_BASE_URL,
      description: "Current backend base URL",
    },
  ],
  tags: [
    { name: "Health", description: "Health probes for dashboards and orchestrators" },
    { name: "Internal", description: "Session-based APIs used by Trevo frontend" },
    { name: "AI Assistant", description: "Tenant-scoped assistant conversations and safe read tools" },
    { name: "Public", description: "Public storefront APIs used without login" },
    { name: "External", description: "API key-protected integration APIs" },
  ],
  components: {
    securitySchemes: {
      SessionCookie: {
        type: "apiKey",
        in: "cookie",
        name: "better-auth.session_token",
        description: "Better Auth session cookie returned after sign-in/sign-up.",
      },
      OrganizationHeader: {
        type: "apiKey",
        in: "header",
        name: "x-organization-id",
        description: "Organization scope for internal `/api/v1` endpoints.",
      },
      ExternalApiKey: {
        type: "apiKey",
        in: "header",
        name: "x-api-key",
        description: "API key for `/api/external/*` routes.",
      },
    },
    schemas: {
      HealthStatus: {
        type: "object",
        properties: {
          status: { type: "string" },
          uptime: { type: "number" },
          time: { type: "string", format: "date-time" },
          service: { type: "string" },
          components: {
            type: "object",
            nullable: true,
          },
        },
      },
      Category: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          organizationId: { type: "string" },
          name: { type: "string" },
          description: { type: "string", nullable: true },
          parentCategoryId: { type: "string", nullable: true },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
        required: ["id", "organizationId", "name"],
      },
      Product: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          organizationId: { type: "string" },
          categoryId: { type: "string", nullable: true },
          name: { type: "string" },
          sku: { type: "string", nullable: true },
          salePrice: { type: "number" },
          listPrice: { type: "number" },
          currentSellingPrice: { type: "number" },
          currentStock: { type: "number" },
          unit: { type: "string", nullable: true },
          imageUrl: { type: "string", nullable: true },
          isPublic: { type: "boolean" },
          isFeatured: { type: "boolean" },
          isActive: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
        required: ["id", "organizationId", "name", "salePrice", "currentStock", "isActive"],
      },
      Customer: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          organizationId: { type: "string" },
          name: { type: "string" },
          customerType: { type: "string", enum: ["retail", "wholesale", "distributor", "company"] },
          phone: { type: "string", nullable: true },
          email: { type: "string", nullable: true },
          address: { type: "string", nullable: true },
          currentDebt: { type: "number" },
          createdAt: { type: "string", format: "date-time" },
        },
        required: ["id", "organizationId", "name", "customerType"],
      },
      OrderItemInput: {
        type: "object",
        properties: {
          productId: { type: "string" },
          quantity: { type: "number", minimum: 1 },
          unitPrice: { type: "number", nullable: true },
        },
        required: ["productId", "quantity"],
      },
      Order: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          organizationId: { type: "string" },
          orderNumber: { type: "string" },
          status: { type: "string" },
          paymentStatus: { type: "string" },
          shippingStatus: { type: "string" },
          subtotal: { type: "number" },
          total: { type: "number" },
          createdAt: { type: "string", format: "date-time" },
        },
        required: ["id", "organizationId", "orderNumber", "status", "paymentStatus", "shippingStatus", "total"],
      },
      ApiKey: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          keyPrefix: { type: "string" },
          allowedOrigins: { type: "string", nullable: true },
          lastUsedAt: { type: "string", nullable: true, format: "date-time" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      UploadResponse: {
        type: "object",
        properties: {
          fileName: { type: "string" },
          url: { type: "string" },
          mimeType: { type: "string" },
          size: { type: "number" },
        },
        required: ["fileName", "url", "mimeType", "size"],
      },
    },
  },
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Combined health status",
        responses: {
          "200": {
            description: "Healthy",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/HealthStatus" },
              },
            },
          },
        },
      },
    },
    "/health/live": {
      get: {
        tags: ["Health"],
        summary: "Liveness probe",
        responses: { "200": { description: "Process is alive" } },
      },
    },
    "/health/ready": {
      get: {
        tags: ["Health"],
        summary: "Readiness probe",
        responses: {
          "200": { description: "Backend can reach PostgreSQL and Redis when Redis is configured" },
          "503": { description: "Backend is not ready" },
        },
      },
    },
    "/api/v1/categories": {
      get: {
        tags: ["Internal"],
        summary: "List categories",
        security: [{ SessionCookie: [] }, { OrganizationHeader: [] }],
        responses: {
          "200": {
            description: "Category list",
            content: {
              "application/json": {
                schema: successEnvelope({
                  type: "array",
                  items: { $ref: "#/components/schemas/Category" },
                }),
              },
            },
          },
        },
      },
      post: {
        tags: ["Internal"],
        summary: "Create category",
        security: [{ SessionCookie: [] }, { OrganizationHeader: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  description: { type: "string", nullable: true },
                  parentCategoryId: { type: "string", nullable: true },
                },
                required: ["name"],
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Created category",
            content: {
              "application/json": {
                schema: successEnvelope({ $ref: "#/components/schemas/Category" }),
              },
            },
          },
        },
      },
    },
    "/api/v1/products": {
      get: {
        tags: ["Internal"],
        summary: "List products",
        security: [{ SessionCookie: [] }, { OrganizationHeader: [] }],
        parameters: [
          { in: "query", name: "search", schema: { type: "string" } },
          { in: "query", name: "categoryId", schema: { type: "string" } },
          { in: "query", name: "includeInactive", schema: { type: "boolean" } },
          { in: "query", name: "page", schema: { type: "integer", minimum: 1 } },
          { in: "query", name: "limit", schema: { type: "integer", minimum: 1, maximum: 100 } },
        ],
        responses: {
          "200": {
            description: "Paginated products",
            content: {
              "application/json": {
                schema: successEnvelope(
                  {
                    type: "array",
                    items: { $ref: "#/components/schemas/Product" },
                  },
                  {
                    type: "object",
                    properties: {
                      pagination: {
                        type: "object",
                        properties: {
                          page: { type: "integer" },
                          limit: { type: "integer" },
                          total: { type: "integer" },
                          totalPages: { type: "integer" },
                        },
                      },
                    },
                  },
                ),
              },
            },
          },
        },
      },
      post: {
        tags: ["Internal"],
        summary: "Create product",
        security: [{ SessionCookie: [] }, { OrganizationHeader: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  categoryId: { type: "string", nullable: true },
                  salePrice: { type: "number" },
                  listPrice: { type: "number" },
                  costPrice: { type: "number" },
                  unit: { type: "string", nullable: true },
                  isPublic: { type: "boolean" },
                },
                required: ["name", "salePrice", "costPrice"],
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Created product",
            content: {
              "application/json": {
                schema: successEnvelope({ $ref: "#/components/schemas/Product" }),
              },
            },
          },
        },
      },
    },
    "/api/v1/customers": {
      get: {
        tags: ["Internal"],
        summary: "List customers",
        security: [{ SessionCookie: [] }, { OrganizationHeader: [] }],
        responses: {
          "200": {
            description: "Customer list",
            content: {
              "application/json": {
                schema: successEnvelope({
                  type: "array",
                  items: { $ref: "#/components/schemas/Customer" },
                }),
              },
            },
          },
        },
      },
    },
    "/api/v1/orders": {
      get: {
        tags: ["Internal"],
        summary: "List orders",
        security: [{ SessionCookie: [] }, { OrganizationHeader: [] }],
        responses: {
          "200": {
            description: "Order list",
            content: {
              "application/json": {
                schema: successEnvelope({
                  type: "array",
                  items: { $ref: "#/components/schemas/Order" },
                }),
              },
            },
          },
        },
      },
      post: {
        tags: ["Internal"],
        summary: "Create internal order/POS order",
        security: [{ SessionCookie: [] }, { OrganizationHeader: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  customerId: { type: "string", nullable: true },
                  assignedMemberId: { type: "string", nullable: true },
                  paymentMethod: { type: "string", nullable: true },
                  items: {
                    type: "array",
                    items: { $ref: "#/components/schemas/OrderItemInput" },
                  },
                },
                required: ["items"],
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Created order",
            content: {
              "application/json": {
                schema: successEnvelope({ $ref: "#/components/schemas/Order" }),
              },
            },
          },
        },
      },
    },
    "/api/v1/api-keys": {
      get: {
        tags: ["Internal"],
        summary: "List external API keys",
        security: [{ SessionCookie: [] }, { OrganizationHeader: [] }],
        responses: {
          "200": {
            description: "API key list",
            content: {
              "application/json": {
                schema: successEnvelope({
                  type: "array",
                  items: { $ref: "#/components/schemas/ApiKey" },
                }),
              },
            },
          },
        },
      },
    },
    "/api/v1/ai/chat": {
      post: {
        tags: ["AI Assistant"],
        summary: "Ask the tenant-scoped Trevo assistant",
        description:
          "The organization is resolved from the verified organization header and session membership. The request body cannot select a tenant.",
        security: [{ SessionCookie: [] }, { OrganizationHeader: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  message: { type: "string", minLength: 1, maxLength: 1000 },
                  conversationId: { type: "string", format: "uuid" },
                  pageContext: { type: "string", maxLength: 120 },
                },
                required: ["message"],
                additionalProperties: false,
              },
            },
          },
        },
        responses: {
          "200": { description: "Assistant response with conversation ID" },
          "403": { description: "The user lacks permission for the selected data tool" },
          "404": { description: "Conversation does not belong to the current user and organization" },
        },
      },
    },
    "/api/v1/ai/conversations": {
      get: {
        tags: ["AI Assistant"],
        summary: "List the current user's conversations in the active organization",
        security: [{ SessionCookie: [] }, { OrganizationHeader: [] }],
        responses: {
          "200": { description: "Tenant- and user-scoped conversation list" },
        },
      },
    },
    "/api/v1/uploads/image": {
      post: {
        tags: ["Internal"],
        summary: "Upload product/customer image",
        security: [{ SessionCookie: [] }, { OrganizationHeader: [] }],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: {
                  file: {
                    type: "string",
                    format: "binary",
                  },
                },
                required: ["file"],
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Uploaded image metadata",
            content: {
              "application/json": {
                schema: successEnvelope({ $ref: "#/components/schemas/UploadResponse" }),
              },
            },
          },
        },
      },
    },
    "/api/public/{orgSlug}/products": {
      get: {
        tags: ["Public"],
        summary: "List public storefront products by organization slug",
        parameters: [
          {
            in: "path",
            name: "orgSlug",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Public product list",
          },
        },
      },
    },
    "/api/public/{orgSlug}/orders": {
      post: {
        tags: ["Public"],
        summary: "Create public storefront order",
        parameters: [
          {
            in: "path",
            name: "orgSlug",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  customerName: { type: "string" },
                  customerPhone: { type: "string" },
                  customerAddress: { type: "string" },
                  notes: { type: "string", nullable: true },
                  items: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        productId: { type: "string" },
                        quantity: { type: "number", minimum: 1 },
                      },
                      required: ["productId", "quantity"],
                    },
                  },
                },
                required: ["customerName", "customerPhone", "customerAddress", "items"],
              },
            },
          },
        },
        responses: {
          "201": { description: "Created public order" },
        },
      },
    },
    "/api/external/products": {
      get: {
        tags: ["External"],
        summary: "List products for third-party integrations",
        security: [{ ExternalApiKey: [] }],
        parameters: [
          { in: "query", name: "search", schema: { type: "string" } },
          { in: "query", name: "categoryId", schema: { type: "string" } },
          { in: "query", name: "page", schema: { type: "integer", minimum: 1 } },
          { in: "query", name: "limit", schema: { type: "integer", minimum: 1, maximum: 100 } },
        ],
        responses: {
          "200": {
            description: "Integration-facing product list",
            content: {
              "application/json": {
                schema: successEnvelope({
                  type: "array",
                  items: { $ref: "#/components/schemas/Product" },
                }),
              },
            },
          },
        },
      },
    },
    "/api/external/categories": {
      get: {
        tags: ["External"],
        summary: "List categories for third-party integrations",
        security: [{ ExternalApiKey: [] }],
        responses: { "200": { description: "Category list" } },
      },
    },
    "/api/external/orders": {
      post: {
        tags: ["External"],
        summary: "Create order through external API key",
        security: [{ ExternalApiKey: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  recipientName: { type: "string" },
                  recipientPhone: { type: "string" },
                  recipientAddress: { type: "string" },
                  notes: { type: "string", nullable: true },
                  items: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        productId: { type: "string" },
                        quantity: { type: "number", minimum: 1 },
                      },
                      required: ["productId", "quantity"],
                    },
                  },
                },
                required: ["items"],
              },
            },
          },
        },
        responses: {
          "201": { description: "Created external order" },
        },
      },
    },
  },
} as const;
