import "reflect-metadata";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { expect, it } from "vitest";
import { PackageDto } from "../src/tasks/packages/dtos/package.dto.js";
import { validatePackage } from "../src/tasks/packages/rules/validate-package.js";
import { packageLimits } from "../src/tasks/packages/services/package-limits.js";

const parse = (value: unknown) => plainToInstance(PackageDto, value);

it("requires the nested package task and rejects extra nested state and reportee fields", async () => {
  for (const value of [
    { idempotencyKey: "valid-key" },
    { idempotencyKey: "valid-key", task: { title: "Task", status: "DONE" } },
    {
      idempotencyKey: "valid-key",
      task: {
        title: "Task",
        reporteeUserId: "c45e09dd-6eeb-4d87-9924-89e59bbdc595",
      },
    },
  ])
    expect(
      await validate(parse(value), {
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    ).not.toEqual([]);
  const valid = parse({
    idempotencyKey: "valid-key",
    task: { title: " Task " },
    checklists: [
      { localId: "one", title: "Work", deliverables: [{ name: "Definition" }] },
    ],
  });
  expect(
    await validate(valid, { whitelist: true, forbidNonWhitelisted: true }),
  ).toEqual([]);
  expect(valid.task.title).toBe("Task");
  expect(valid.checklists[0]?.deliverables[0]?.description).toBe("");
});

it("validates file references, cycles, duplicated local identities and mode-specific source fields", () => {
  const base = {
    idempotencyKey: "valid-key",
    task: { title: "Task" },
    checklists: [
      { localId: "one", title: "Work" },
      { localId: "two", title: "Other" },
    ],
  };
  expect(() =>
    validatePackage(
      parse({
        ...base,
        checklists: [
          { localId: "one", title: "A" },
          { localId: "one", title: "B" },
        ],
      }),
      [],
      packageLimits(),
    ),
  ).toThrow("DUPLICATE_LOCAL_ID");
  expect(() =>
    validatePackage(
      parse({
        ...base,
        dependencies: [
          { predecessor: "one", successor: "two", type: "FS" },
          { predecessor: "two", successor: "one", type: "SS" },
        ],
      }),
      [],
      packageLimits(),
    ),
  ).toThrow("DEPENDENCY_CYCLE");
  expect(() =>
    validatePackage(
      parse({
        ...base,
        starterDocuments: [{ mode: "UPLOAD", name: "File", fileKey: "file" }],
      }),
      [],
      packageLimits(),
    ),
  ).toThrow("FILE_PART_MISMATCH");
  expect(() =>
    validatePackage(
      parse({
        ...base,
        starterDocuments: [
          {
            mode: "UPLOAD",
            name: "File",
            fileKey: "file",
            sourceAttachmentId: "c45e09dd-6eeb-4d87-9924-89e59bbdc595",
          },
        ],
      }),
      [],
      packageLimits(),
    ),
  ).toThrow("INVALID_DOCUMENT_SOURCE");
});
