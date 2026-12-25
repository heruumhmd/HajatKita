import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { POST as loginPOST } from "../../src/app/api/auth/login/route.ts";

test("API Suite: Passwordless /api/auth/login Disabled (410 Gone)", async (t) => {
  await t.test("POST /api/auth/login rejects email-only login with 410 and issues no token or cookie", async () => {
    const req = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "qa-bride@example.test",
        name: "Bride QA",
        role: "BRIDE",
      }),
    });

    const res = await loginPOST();
    assert.equal(res.status, 410);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.token, undefined);
    assert.equal(res.cookies.get("hajat_workspace_token"), undefined);
  });
});
