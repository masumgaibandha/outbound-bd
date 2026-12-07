import { Badge, type BadgeTone } from "@/components/admin/ui/badge";
import { CLIENT_STATUS_LABELS } from "@/lib/agency-admin/clients-labels";
import type { ClientStatus } from "@/lib/models/client";

const TONES: Record<ClientStatus, BadgeTone> = {
  ACTIVE: "success",
  PAUSED: "accent",
  ENDED: "muted",
};

export function ClientStatusBadge({ status }: { status: ClientStatus }) {
  return <Badge tone={TONES[status]}>{CLIENT_STATUS_LABELS[status]}</Badge>;
}
