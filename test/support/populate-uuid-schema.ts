import { randomUUID } from "node:crypto";
import type { EntityManager } from "typeorm";

/** Existing-data fixture for the UUID schema immediately before migration10. */
export async function populateUuidSchema(
  manager: EntityManager,
  userId: string,
  workspaceId: string,
  roleId: string,
  sessionId: string,
) {
  const id = () => randomUUID();
  const project = id(),
    projectRole = id(),
    task = id(),
    child = id(),
    entry = id(),
    childEntry = id(),
    branch = id(),
    document = id(),
    revision = id(),
    attachment = id(),
    submission = id(),
    request = id(),
    message = id(),
    calendar = id(),
    run = id(),
    event = id();
  const statuses = {
    TODO: id(),
    IN_PROGRESS: id(),
    IN_REVIEW: id(),
    DONE: id(),
  };
  await manager.query(
    "insert into users(id,email,display_name,password_hash) values($1,$2,$3,$4)",
    [userId, "identity@example.test", "Identity", "private-hash"],
  );
  await manager.query(
    "insert into workspaces(id,name,created_by_user_id) values($1,$2,$3)",
    [workspaceId, "Existing workspace", userId],
  );
  await manager.query(
    "insert into workspace_roles(id,workspace_id,name) values($1,$2,$3)",
    [roleId, workspaceId, "Existing role"],
  );
  await manager.query(
    "insert into workspace_members(workspace_id,user_id,role_id) values($1,$2,$3)",
    [workspaceId, userId, roleId],
  );
  await manager.query(
    "insert into workspace_invites(workspace_id,email,token_hash,role_id,invited_by_user_id,intended_user_id,expires_at) values($1,$2,$3,$4,$5,$5,now()+interval '1 day')",
    [
      workspaceId,
      "identity@example.test",
      "retained-workspace-token",
      roleId,
      userId,
    ],
  );
  await manager.query(
    "insert into user_sessions(id,user_id,refresh_token_hash,expires_at) values($1,$2,$3,now()+interval '1 day')",
    [sessionId, userId, "private-refresh"],
  );
  await manager.query(
    "insert into projects(id,workspace_id,name,created_by_user_id) values($1,$2,$3,$4)",
    [project, workspaceId, "Existing project", userId],
  );
  await manager.query(
    "insert into project_roles(id,project_id,name) values($1,$2,$3)",
    [projectRole, project, "Existing role"],
  );
  await manager.query(
    "insert into project_memberships(project_id,user_id,role_id) values($1,$2,$3)",
    [project, userId, projectRole],
  );
  await manager.query(
    "insert into project_invites(project_id,email,token_hash,role_id,invited_by_user_id,intended_user_id,expires_at) values($1,$2,$3,$4,$5,$5,now()+interval '1 day')",
    [
      project,
      "identity@example.test",
      "retained-project-token",
      projectRole,
      userId,
    ],
  );
  for (const [stage, key] of Object.entries(statuses))
    await manager.query(
      "insert into project_statuses(id,project_id,name,stage,canonical) values($1,$2,$3,$3,true)",
      [key, project, stage],
    );
  const classifications: Record<string, string> = {};
  for (const table of [
    "project_task_types",
    "project_priorities",
    "project_severities",
    "project_labels",
  ]) {
    classifications[table] = id();
    await manager.query(
      `insert into ${table}(id,project_id,name) values($1,$2,$3)`,
      [classifications[table], project, "Existing classification"],
    );
  }
  await manager.query(
    "insert into tasks(id,project_id,reportee_user_id,created_by_user_id,title,task_type_id,priority_id,severity_id,description) values($1,$2,$3,$3,$4,$5,$6,$7,$8::jsonb)",
    [
      task,
      project,
      userId,
      "Existing task",
      classifications.project_task_types,
      classifications.project_priorities,
      classifications.project_severities,
      JSON.stringify({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Retained text" }],
          },
        ],
      }),
    ],
  );
  await manager.query(
    "insert into tasks(id,project_id,parent_task_id,reportee_user_id,created_by_user_id,title) values($1,$2,$3,$4,$4,$5)",
    [child, project, task, userId, "Existing child"],
  );
  await manager.query(
    "insert into task_assignees(project_id,task_id,user_id) values($1,$2,$3)",
    [project, task, userId],
  );
  await manager.query(
    "insert into task_labels(project_id,task_id,label_id) values($1,$2,$3)",
    [project, task, classifications.project_labels],
  );
  for (const [key, owner] of [
    [entry, task],
    [childEntry, child],
  ])
    await manager.query(
      "insert into checklist_entries(id,project_id,task_id,title,status_id,effective_stage) values($1,$2,$3,$4,$5,$6)",
      [key, project, owner, "Existing executable", statuses.TODO, "TODO"],
    );
  await manager.query(
    "insert into checklist_entries(id,project_id,task_id,title,linked_child_task_id) values($1,$2,$3,$4,$5)",
    [branch, project, task, "Existing branch", child],
  );
  await manager.query(
    "insert into task_dependencies(project_id,predecessor_id,successor_id,type) values($1,$2,$3,'FS')",
    [project, task, child],
  );
  await manager.query(
    "insert into checklist_dependencies(project_id,predecessor_id,successor_id,type) values($1,$2,$3,'FS')",
    [project, entry, childEntry],
  );
  const comment = id();
  await manager.query(
    "insert into task_comments(id,project_id,task_id,author_user_id,body) values($1,$2,$3,$4,'Existing comment')",
    [comment, project, task, userId],
  );
  await manager.query(
    "insert into task_comments(project_id,task_id,author_user_id,parent_comment_id,body) values($1,$2,$3,$4,'Existing reply')",
    [project, task, userId, comment],
  );
  await manager.query(
    "insert into task_documents(id,project_id,task_id,checklist_entry_id,kind,created_by_user_id) values($1,$2,$3,$4,'DELIVERABLE',$5)",
    [document, project, task, entry, userId],
  );
  await manager.query(
    "insert into task_document_revisions(id,project_id,document_id,revision_number,name,author_user_id,metadata) values($1,$2,$3,1,'Existing definition',$4,$5::jsonb)",
    [
      revision,
      project,
      document,
      userId,
      JSON.stringify({
        publicDocumentId: document,
        custom: { retained: true },
      }),
    ],
  );
  await manager.query(
    "update task_documents set current_revision_id=$1 where id=$2",
    [revision, document],
  );
  await manager.query(
    "insert into task_document_attachments(id,project_id,document_id,version_number,storage_key,file_name,content_type,byte_size,sha256,uploaded_by_user_id) values($1,$2,$3,1,'retained/object','first.pdf','application/pdf',7,'retained-hash',$4)",
    [attachment, project, document, userId],
  );
  await manager.query(
    "insert into task_document_attachments(project_id,document_id,version_number,storage_key,file_name,content_type,byte_size,sha256,uploaded_by_user_id,source_attachment_id,tombstoned_at) values($1,$2,2,'retained/reference','copy.pdf','application/pdf',7,'retained-hash',$3,$4,now())",
    [project, document, userId, attachment],
  );
  const reference = id(),
    referenceRevision = id();
  await manager.query(
    "insert into task_documents(id,project_id,task_id,kind,created_by_user_id,source_document_id) values($1,$2,$3,'REFERENCE',$4,$5)",
    [reference, project, task, userId, document],
  );
  await manager.query(
    "insert into task_document_revisions(id,project_id,document_id,revision_number,name,author_user_id) values($1,$2,$3,1,'Existing reference',$4)",
    [referenceRevision, project, reference, userId],
  );
  await manager.query(
    "update task_documents set current_revision_id=$1 where id=$2",
    [referenceRevision, reference],
  );
  await manager.query(
    "insert into checklist_submissions(id,project_id,checklist_entry_id,attempt_number,submitted_by_user_id,note) values($1,$2,$3,1,$4,$5)",
    [submission, project, entry, userId, "Retained optional note"],
  );
  await manager.query(
    "update checklist_entries set status_id=$1,effective_stage='IN_REVIEW' where id=$2",
    [statuses.IN_REVIEW, entry],
  );
  await manager.query(
    "insert into checklist_submission_evidence(project_id,submission_id,document_id,attachment_id,definition_revision_id,display_name,file_name) values($1,$2,$3,$4,$5,$6,$7)",
    [
      project,
      submission,
      document,
      attachment,
      revision,
      "Existing definition",
      "first.pdf",
    ],
  );
  await manager.query(
    "insert into checklist_review_notes(project_id,submission_id,note_id,revision_number,author_user_id,body) values($1,$2,$3,1,$4,'Retained immutable note')",
    [project, submission, id(), userId],
  );
  await manager.query(
    "update checklist_submissions set outcome='ACCEPTED',decided_by_user_id=$1,decided_at=now(),decision_reason='Retained acceptance' where id=$2",
    [userId, submission],
  );
  await manager.query(
    "update checklist_entries set status_id=$1,effective_stage='DONE' where id=$2",
    [statuses.DONE, entry],
  );
  await manager.query(
    "insert into change_requests(id,project_id,task_id,checklist_entry_id,created_by_user_id,title,reason,impact_type,proposed_changes,escalated_to_user_id) values($1,$2,$3,$4,$5,'Existing request','Existing reason','SCOPE','Retained proposal',$5)",
    [request, project, task, entry, userId],
  );
  await manager.query(
    "insert into change_request_documents(project_id,change_request_id,document_id) values($1,$2,$3)",
    [project, request, document],
  );
  await manager.query(
    "insert into change_request_thread_messages(id,project_id,change_request_id,author_user_id,body) values($1,$2,$3,$4,'Existing thread')",
    [message, project, request, userId],
  );
  await manager.query(
    "insert into change_request_message_attachments(project_id,message_id,storage_key,file_name,content_type,byte_size,sha256,uploaded_by_user_id) values($1,$2,'retained/message','message.pdf','application/pdf',7,'message-hash',$3)",
    [project, message, userId],
  );
  await manager.query(
    "insert into change_request_reviews(project_id,change_request_id,reviewer_user_id,review_round,decision,reason,decided_at) values($1,$2,$3,1,'APPROVED','Retained specialist decision',now())",
    [project, request, userId],
  );
  await manager.query(
    "insert into project_calendars(id,project_id,timezone) values($1,$2,$3)",
    [calendar, project, "Africa/Kigali"],
  );
  await manager.query(
    "insert into project_calendar_exceptions(project_id,calendar_id,date,working,reason) values($1,$2,'2026-10-28',false,'Retained exception')",
    [project, calendar],
  );
  await manager.query(
    "insert into task_schedule_calculation_runs(id,project_id,input_revision,actor_user_id,trigger,algorithm_version,status,input_snapshot,summary,finished_at) values($1,$2,7,$3,'EXISTING','retained-version','SUCCEEDED',$4::jsonb,$5::jsonb,now())",
    [
      run,
      project,
      userId,
      JSON.stringify({
        projectId: project,
        items: [{ id: task, kind: "task" }],
        retained: true,
      }),
      JSON.stringify({ publicTaskId: task }),
    ],
  );
  await manager.query(
    "insert into schedule_results(project_id,run_id,task_id,early_start_date,early_finish_date,late_start_date,late_finish_date,early_start_offset,early_finish_offset,late_start_offset,late_finish_offset,total_float,free_float,critical,explanation) values($1,$2,$3,'2026-10-27','2026-10-28','2026-10-27','2026-10-28',0,1,0,1,0,0,true,$4::jsonb)",
    [
      project,
      run,
      task,
      JSON.stringify({ drivingDependencyIds: [], publicTaskId: task }),
    ],
  );
  await manager.query(
    "update projects set schedule_input_revision=7,current_schedule_run_id=$1 where id=$2",
    [run, project],
  );
  await manager.query(
    "insert into saved_request_results(project_id,actor_user_id,operation_name,scope,idempotency_key,request_hash,result) values($1,$2,'CREATE_TASK','PROJECT','retained-key','retained-request-hash',$3::jsonb)",
    [
      project,
      userId,
      JSON.stringify({ taskId: task, runId: run, retained: true }),
    ],
  );
  await manager.query(
    "insert into audit_events(id,workspace_id,project_id,actor_user_id,event_type,resource_type,resource_id,visibility,task_id,\"after\",metadata) values($1,$2,$3,$4,'CHECKLIST_ACCEPT','CHECKLIST',$5,'TASK',$6,$7::jsonb,$8::jsonb)",
    [
      event,
      workspaceId,
      project,
      userId,
      entry,
      task,
      JSON.stringify({ itemId: entry, stage: "DONE" }),
      JSON.stringify({ submissionId: submission }),
    ],
  );
  await manager.query(
    "insert into event_deliveries(id,event_type,project_id,payload,status,delivered_at) values($1,'CHECKLIST_ACCEPT',$2,$3::jsonb,'DELIVERED',now())",
    [
      event,
      project,
      JSON.stringify({ resourceId: entry, taskId: task, actorUserId: userId }),
    ],
  );
  await manager.query(
    "insert into notifications(user_id,source_event_id,kind,project_id,task_id,title,body) values($1,$2,'CHECKLIST_ACCEPT',$3,$4,'Existing notification','Retained body')",
    [userId, event, project, task],
  );
  return {
    project,
    projectRole,
    task,
    child,
    entry,
    childEntry,
    document,
    revision,
    attachment,
    submission,
    request,
    run,
  };
}
