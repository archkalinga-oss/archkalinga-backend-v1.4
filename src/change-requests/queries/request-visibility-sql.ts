/** Shared list/activity boundary; alias request and bind userPkid/userId in the transaction. */
export const requestVisibilitySql = `exists(select 1 from tasks origin where origin.pkid=request.task_pkid
      and origin.project_pkid=request.project_pkid and origin.deleted_at is null
      and (request.current_level=-1 or exists(select 1 from tasks current_task where current_task.id=(request.route->request.current_level->>'taskId')::uuid and current_task.project_pkid=request.project_pkid and current_task.deleted_at is null))
      and ((request.created_by_user_pkid=:userPkid and (origin.reportee_user_pkid=:userPkid or exists(select 1 from task_assignees a where a.task_pkid=origin.pkid and a.user_pkid=:userPkid and a.status='ACCEPTED')))
      or exists(select 1 from jsonb_array_elements(request.route) level where level->>'userId'=:userId)
      or (request.current_level>=0 and exists(select 1 from tasks current_task where current_task.id=(request.route->request.current_level->>'taskId')::uuid and current_task.project_pkid=request.project_pkid and current_task.reportee_user_pkid=:userPkid and current_task.deleted_at is null))))`;
