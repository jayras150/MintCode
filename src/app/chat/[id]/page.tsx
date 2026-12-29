import { WorkspaceWorkbench } from "@/components/workspace-workbench";
import {
  DEFAULT_FRAMEWORK_ID,
  isValidFrameworkId,
} from "@/lib/frameworks";

interface ChatPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ framework?: string }>;
}

export default async function ChatPage({
  params,
  searchParams,
}: ChatPageProps) {
  const { id } = await params;
  const resolvedSearch = await searchParams;
  const fwCandidate = resolvedSearch.framework ?? "";
  const initialFrameworkId = isValidFrameworkId(fwCandidate)
    ? fwCandidate
    : DEFAULT_FRAMEWORK_ID;

  return (
    <WorkspaceWorkbench
      chatId={id}
      initialFrameworkId={initialFrameworkId}
      initialPlan="free"
    />
  );
}
