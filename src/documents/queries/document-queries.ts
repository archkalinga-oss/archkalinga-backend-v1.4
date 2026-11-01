import { taskDocumentAttachmentRead } from './relation-reads.js';
import {
  documentRevisionQuery,
  revisionResponse,
} from './document-revisions.js';
import { resolveProject } from '../../projects/queries/resolve-project.js';
import { Task } from '../../tasks/entities/task.entity.js';
import { requireFound } from '../../common/errors/domain-error.js';
import { IsNull, type EntityManager } from 'typeorm';
import { TaskDocument } from '../entities/task-document.entity.js';
import { TaskDocumentAttachment } from '../entities/task-document-attachment.entity.js';
import { documentAccess, documentResponse } from './document-access.js';
import { requireTaskAccess } from '../../tasks/queries/shared/access.js';
import type { DocumentListDto } from '../dtos/document.dto.js';

function publicAttachment(file: TaskDocumentAttachment) {
  return {
    id: file.id,
    version: file.versionNumber,
    fileName: file.fileName,
    contentType: file.contentType,
    byteSize: Number(file.byteSize),
    tombstonedAt: file.tombstonedAt,
    createdAt: file.createdAt,
  };
}

export async function listTaskDocuments(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  input: DocumentListDto,
) {
  await requireTaskAccess(manager, projectId, taskId, userId);
  const project = await resolveProject(manager, projectId);
  const task = requireFound(
    await manager
      .createQueryBuilder(Task, 'task')
      .where('task.id=:taskId and task.project_pkid=:projectPkid', {
        taskId,
        projectPkid: project.pkid,
      })
      .getOne(),
  );
  const query = manager
    .createQueryBuilder(TaskDocument, 'document')
    .leftJoin('document.project', 'documentProject')
    .addSelect(['documentProject.id', 'documentProject.pkid'])
    .leftJoin('document.task', 'documentTask')
    .addSelect(['documentTask.id', 'documentTask.pkid'])
    .leftJoin('document.createdBy', 'documentCreator')
    .addSelect(['documentCreator.id', 'documentCreator.pkid'])
    .leftJoin('document.checklistEntry', 'documentEntry')
    .addSelect(['documentEntry.id', 'documentEntry.pkid'])
    .leftJoin('document.sourceDocument', 'sourceDocument')
    .addSelect(['sourceDocument.id', 'sourceDocument.pkid'])
    .innerJoinAndSelect('document.currentRevision', 'definition')
    .leftJoin('definition.author', 'definitionAuthor')
    .addSelect(['definitionAuthor.id', 'definitionAuthor.pkid'])
    .where(
      'document.project_pkid=:projectPkid and document.task_pkid=:taskPkid and document.deleted_at is null',
      { projectPkid: project.pkid, taskPkid: task.pkid },
    );
  if (input.search)
    query.andWhere("definition.name ilike :search escape '\\'", {
      search: `%${input.search.replace(/[\\%_]/g, '\\$&')}%`,
    });
  query
    .orderBy(
      input.sortBy === 'name' ? 'definition.name' : 'document.createdAt',
      input.sortOrder === 'asc' ? 'ASC' : 'DESC',
    )
    .addOrderBy('document.id', 'ASC')
    .skip(input.offset)
    .take(input.limit);
  const documents = await query.getMany();
  return documents.map((document) => {
    const definition = requireFound(document.currentRevision);
    return {
      document: documentResponse(document),
      definition: revisionResponse({
        ...definition,
        project: document.project,
        document,
      }),
    };
  });
}

export async function documentHistory(
  manager: EntityManager,
  projectId: string,
  id: string,
  userId: string,
  input: DocumentListDto,
) {
  const { document } = await documentAccess(
    manager,
    projectId,
    id,
    userId,
    true,
  );
  const versions = await manager.find(TaskDocumentAttachment, {
    ...taskDocumentAttachmentRead,

    where: { document: { id: id } },
    order: { versionNumber: 'DESC' },
    skip: input.offset,
    take: input.limit,
  });
  const currentVersion = await manager.findOne(TaskDocumentAttachment, {
    ...taskDocumentAttachmentRead,

    where: { document: { id: id }, tombstonedAt: IsNull() },
    order: { versionNumber: 'DESC' },
  });
  const revisions = await documentRevisionQuery(manager)
    .where('revision.document_pkid=:documentPkid', {
      documentPkid: document.pkid,
    })
    .orderBy('revision.revisionNumber', 'DESC')
    .skip(input.offset)
    .take(input.limit)
    .getMany();
  return {
    document: documentResponse(document),
    versions: versions.map(publicAttachment),
    revisions: revisions.map(revisionResponse),
    currentVersion:
      document.deletedAt || !currentVersion
        ? null
        : publicAttachment(currentVersion),
    offset: input.offset,
    limit: input.limit,
  };
}
