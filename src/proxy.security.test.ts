import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";

import { proxy } from "./proxy";

function request(pathname: string) {
	return new NextRequest(`http://localhost:3001${pathname}`);
}

test("redirects logged-out requests for all admin paths to the login page", async () => {
	for (const pathname of ["/admin", "/admin/guests", "/en/admin"]) {
		const response = await proxy(request(pathname));
		assert.equal(response.status, 307);
		assert.equal(response.headers.get("location"), "http://localhost:3001/admin/login");
	}
});

test("leaves the admin login route available to prevent a redirect loop", async () => {
	const bareLoginResponse = await proxy(request("/admin/login"));
	assert.equal(bareLoginResponse.status, 307);
	assert.equal(bareLoginResponse.headers.get("location"), "http://localhost:3001/en/admin/login");

	for (const pathname of ["/en/admin/login"]) {
		const response = await proxy(request(pathname));
		assert.equal(response.status, 200);
		assert.equal(response.headers.get("x-middleware-next"), "1");
	}
});

test("redirects legacy Arabic routes to their English equivalent", async () => {
	const response = await proxy(request("/ar/admin/login"));
	assert.equal(response.status, 307);
	assert.equal(response.headers.get("location"), "http://localhost:3001/en/admin/login");
});
