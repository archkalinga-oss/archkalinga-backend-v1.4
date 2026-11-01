import {
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import type { JsonValue } from '../../../database/interfaces/json-value.js';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function json(value: unknown): boolean {
  const pending: unknown[] = [value];
  const seen = new Set<object>();
  while (pending.length) {
    const entry = pending.pop();
    if (
      entry === null ||
      typeof entry === 'string' ||
      typeof entry === 'boolean'
    )
      continue;
    if (typeof entry === 'number') {
      if (!Number.isFinite(entry)) return false;
      continue;
    }
    if (!Array.isArray(entry) && !record(entry)) return false;
    if (seen.has(entry)) continue;
    seen.add(entry);
    pending.push(...Object.values(entry));
  }
  return true;
}

function attributes(value: unknown): boolean {
  return value === undefined || (record(value) && json(value));
}

function typed(value: unknown): value is Record<string, unknown> {
  return (
    record(value) &&
    typeof value.type === 'string' &&
    value.type.length > 0 &&
    value.type.length <= 100
  );
}

function keys(value: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

export function validTaskDescription(value: unknown): value is JsonValue {
  if (typeof value === 'string') return value.length <= 20000;
  if (
    !record(value) ||
    value.type !== 'doc' ||
    !keys(value, ['type', 'content', 'attrs']) ||
    !attributes(value.attrs) ||
    !Array.isArray(value.content)
  )
    return false;
  try {
    if (JSON.stringify(value).length > 20000) return false;
  } catch {
    return false;
  }
  const pending = value.content.map((node) => ({ node, depth: 1 }));
  let count = 0;
  while (pending.length) {
    const item = pending.pop();
    if (!item) return false;
    if (
      ++count > 1000 ||
      item.depth > 20 ||
      !typed(item.node) ||
      !keys(item.node, ['type', 'text', 'attrs', 'marks', 'content']) ||
      !attributes(item.node.attrs)
    )
      return false;
    const node = item.node;
    if (
      node.type === 'text'
        ? typeof node.text !== 'string' || node.content !== undefined
        : node.text !== undefined
    )
      return false;
    if (
      node.marks !== undefined &&
      (!Array.isArray(node.marks) ||
        node.marks.length > 50 ||
        !node.marks.every(
          (mark) =>
            typed(mark) &&
            keys(mark, ['type', 'attrs']) &&
            attributes(mark.attrs),
        ))
    )
      return false;
    if (node.content !== undefined) {
      if (!Array.isArray(node.content)) return false;
      for (const child of node.content)
        pending.push({ node: child, depth: item.depth + 1 });
    }
  }
  return true;
}

@ValidatorConstraint({ name: 'taskDescription', async: false })
export class TaskDescriptionValidator implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return validTaskDescription(value);
  }

  defaultMessage(): string {
    return 'description must be plain text or a bounded valid rich-text document (maximum 20000 characters)';
  }
}

export function normalizeTaskDescription(value: unknown): unknown {
  return record(value) && value.type === 'doc' && value.content === undefined
    ? { ...value, content: [] }
    : value;
}
