import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/layout/container";
import { ChatThread } from "@/components/domain/chat-thread";
import { ServerApiError } from "@/lib/server/api";
import { requireViewer } from "@/lib/server/auth";
import { getConversation } from "@/lib/server/data";

export const metadata: Metadata = { title: "گفت‌وگو" };
export const dynamic = "force-dynamic";

export default async function ChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireViewer();
  let conversation;
  try {
    conversation = await getConversation(id, user.id);
  } catch (error) {
    if (error instanceof ServerApiError && (error.status === 404 || error.status === 403)) {
      notFound();
    }
    throw error;
  }

  return (
    <Container size="reading" className="py-4 md:py-6">
      <ChatThread conversation={conversation} viewerId={user.id} />
    </Container>
  );
}
