import { Briefcase, Mail, MessageCircle, Newspaper, ShieldAlert, Star, Tag, Users, type LucideIcon } from "lucide-react";
import type { BucketId } from "@/lib/types";

/** One icon per bucket, shared by the sidebar and the digest card. */
export const BUCKET_ICONS: Record<BucketId, LucideIcon> = {
  priority: Star,
  team: Users,
  hr: Briefcase,
  unread: Mail,
  newsletter: Newspaper,
  social: MessageCircle,
  promotional: Tag,
  spam: ShieldAlert,
};
