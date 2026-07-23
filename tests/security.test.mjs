import assert from "node:assert/strict";
import test from "node:test";

import {
  isAppUrl,
  isSafeExternalUrl,
} from "../build/src-electron/security.js";

test("application navigation requires an exact origin", () => {
  assert.equal(
    isAppUrl("http://localhost:3000/members", "http://localhost:3000"),
    true,
  );
  assert.equal(
    isAppUrl("http://localhost:3000.evil.test", "http://localhost:3000"),
    false,
  );
  assert.equal(
    isAppUrl("https://localhost:3000", "http://localhost:3000"),
    false,
  );
});

test("external navigation allows HTTPS only", () => {
  assert.equal(isSafeExternalUrl("https://example.com/docs"), true);
  assert.equal(isSafeExternalUrl("http://example.com"), false);
  assert.equal(isSafeExternalUrl("file:///etc/passwd"), false);
  assert.equal(isSafeExternalUrl("javascript:alert(1)"), false);
});
