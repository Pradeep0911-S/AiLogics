import { z } from "zod";

const teamsNotificationSchema = z.object({
  id: z.string().optional(),
  subscriptionId: z.string().min(1),
  subscriptionExpirationDateTime: z.string().optional(),
  changeType: z.string().optional(),
  resource: z.string().min(1),
  clientState: z.string().optional(),
  tenantId: z.string().optional(),

  lifecycleEvent: z.string().optional(),

  resourceData: z.object({
    id: z.string().optional(),
    "@odata.type": z.string().optional(),
    "@odata.id": z.string().optional(),
  }).loose().optional(),

  encryptedContent: z.object({
    data: z.string(),
    dataSignature: z.string(),
    dataKey: z.string(),
    encryptionCertificateId: z.string(),
    encryptionCertificateThumbprint: z.string(),
  }).optional(),
}).loose();

export const teamsWebhookSchema = z.object({
  value: z.array(teamsNotificationSchema),
  validationTokens: z.array(z.string()).optional(),
}).loose();

export type TeamsWebhookBody =
  z.infer<typeof teamsWebhookSchema>;

export type TeamsNotification =
  z.infer<typeof teamsNotificationSchema>;