import { ProjectGone } from "@/components/studio/project-gone";

/** Any /studio/[id]/… page whose project doesn't exist (deleted, or a wrong link). */
export default function ProjectNotFound() {
  return <ProjectGone />;
}
