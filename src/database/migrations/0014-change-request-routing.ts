import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Prepared only. Preserve legacy history and all 41 tables; never auto-apply. */
export class ChangeRequestRouting1800000000014 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`alter table change_requests
      drop constraint change_requests_status_check,
      alter column status set default 'OPEN',
      add column work_required boolean not null default false,
      add column route jsonb not null default '[]'::jsonb,
      add column current_level integer not null default 0,
      add column legacy_status text,
      add column legacy_revision integer,
      add column closure_reason text`);
    // Preserve the original state/checklist linkage in immutable activity snapshots and legacy columns.
    await runner.query(`update change_requests r set
      legacy_status=r.status,legacy_revision=r.revision,
      current_level=case when r.status in ('APPROVED','REJECTED','CANCELLED') then -1 else 0 end,
      route=jsonb_build_array(jsonb_build_object('taskId',t.id,'userId',u.id)),
      status=case when r.status='APPROVED' then 'RESOLUTION_PROPOSED'
        when r.status in ('REJECTED','CANCELLED') then 'CLOSED' else 'OPEN' end,
      closure_reason=case when r.status in ('REJECTED','CANCELLED') then coalesce(r.resolution,'Legacy closed request') else null end
      from tasks t join users u on u.pkid=t.reportee_user_pkid where t.pkid=r.task_pkid`);
    await runner.query(`update change_requests r set
      route=r.route||jsonb_build_array(jsonb_build_object('taskId',parent.id,'userId',u.id)),current_level=1,status='ESCALATED'
      from tasks t join tasks parent on parent.pkid=t.parent_task_pkid and parent.deleted_at is null
      join users u on u.pkid=parent.reportee_user_pkid
      where t.pkid=r.task_pkid and r.legacy_status='ESCALATED' and r.escalated_to_user_pkid=u.pkid`);
    await runner.query(`alter table change_requests
      add constraint change_requests_status_check check(status in ('OPEN','ESCALATED','AWAITING_WORK','RESOLUTION_PROPOSED','RESOLVED','CLOSED')),
      add constraint change_request_route_shape check(jsonb_typeof(route)='array' and jsonb_array_length(route)>0 and current_level>=-1 and current_level<jsonb_array_length(route))`);
    await runner.query(`alter table tasks
      add column related_change_request_pkid integer,
      add column required_for_resolution boolean not null default false,
      add constraint task_related_change_request foreign key(project_pkid,related_change_request_pkid) references change_requests(project_pkid,pkid) on delete restrict,
      add constraint task_required_request check(not required_for_resolution or related_change_request_pkid is not null)`);
    await runner.query(
      'create index tasks_related_change_request_idx on tasks(related_change_request_pkid)',
    );
  }

  async down(runner: QueryRunner): Promise<void> {
    // Only untouched prepared upgrades can be reversed without discarding decisions or links.
    await runner.query(`do $$ begin
      if exists(select 1 from change_requests where legacy_status is null or revision<>legacy_revision or work_required)
        or exists(select 1 from tasks where related_change_request_pkid is not null)
      then raise exception 'CHANGE_REQUEST_ROUTING_ROLLBACK_REQUIRES_REVIEW'; end if;
    end $$`);
    await runner.query(`alter table tasks drop constraint task_related_change_request,drop constraint task_required_request,
      drop column related_change_request_pkid,drop column required_for_resolution`);
    await runner.query(
      `alter table change_requests drop constraint change_requests_status_check,drop constraint change_request_route_shape`,
    );
    await runner.query(`update change_requests set status=legacy_status`);
    await runner.query(`alter table change_requests alter column status set default 'NEW',
      drop column work_required,drop column route,drop column current_level,drop column closure_reason,drop column legacy_status,drop column legacy_revision,
      add constraint change_requests_status_check check(status in ('NEW','UNDER_REVIEW','ESCALATED','APPROVED','REJECTED','RETURNED_FOR_REVISION','CANCELLED'))`);
  }
}
