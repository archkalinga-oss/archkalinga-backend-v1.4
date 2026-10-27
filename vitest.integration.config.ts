import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.integration.spec.ts"],
    testTimeout: 60000,
    hookTimeout: 120000,
    fileParallelism: false,
    env: {
      NODE_ENV: "test",
      SECRET_KEY: "isolated-test-signing-key-at-least-32-characters",
      EMAIL_PROVIDER: "test",
      S3_BUCKET: "isolated-tests",
      S3_ENDPOINT: "http://127.0.0.1:9",
      AWS_ACCESS_KEY_ID: "isolated-tests",
      AWS_SECRET_ACCESS_KEY: "isolated-tests",
      AWS_SESSION_TOKEN: "isolated-tests",
      AWS_PROFILE: "",
      AWS_EC2_METADATA_DISABLED: "true",
    },
  },
});
