import type { EntityManager } from "typeorm";
import { requireFound } from "../../common/errors/domain-error.js";
import { TaskDocumentRevision } from "../entities/task-document-revision.entity.js";

/** Definition content plus identity-only relations; no related user's security fields. */
export function documentRevisionQuery(manager: EntityManager) {
  return manager
    .createQueryBuilder(TaskDocumentRevision, "revision")
    .leftJoin("revision.project", "revisionProject")
    .addSelect(["revisionProject.pkid", "revisionProject.id"])
    .leftJoin("revision.document", "revisionDocument")
    .addSelect(["revisionDocument.pkid", "revisionDocument.id"])
    .leftJoin("revision.author", "revisionAuthor")
    .addSelect(["revisionAuthor.pkid", "revisionAuthor.id"]);
}

export function revisionResponse(revision: TaskDocumentRevision) {
  return {
    id: revision.id,
    projectId: requireFound(revision.project).id,
    documentId: requireFound(revision.document).id,
    authorUserId: requireFound(revision.author).id,
    revisionNumber: revision.revisionNumber,
    name: revision.name,
    description: revision.description,
    metadata: revision.metadata,
    createdAt: revision.createdAt,
  };
}
