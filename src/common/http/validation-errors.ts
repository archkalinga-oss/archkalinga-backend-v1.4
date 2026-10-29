import type { ValidationError } from 'class-validator';

export function validationIssues(
  errors: ValidationError[],
  parent = '',
): Array<{ path: string; message: string }> {
  return errors.flatMap((error) => {
    const path = parent ? `${parent}.${error.property}` : error.property;
    return [
      ...Object.values(error.constraints ?? {}).map((message) => ({
        path,
        message,
      })),
      ...validationIssues(error.children ?? [], path),
    ];
  });
}
