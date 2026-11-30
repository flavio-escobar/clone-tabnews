import orchestrator from "tests/orchestrator";
import webserver from "infra/webserver.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

describe("POST api/v1/migrations", () => {
  describe("Anonymous user", () => {
    test("Running pending migrations", async () => {
      const response = await fetch(`${webserver.origin}/api/v1/migrations`, {
        method: "POST",
      });
      expect(response.status).toBe(403);
      const responseBody = await response.json();
      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "Você não possui permissão para executar essa ação",
        action: 'verifique se seu usuario possui a feature "create:migration"',
        statusCode: 403,
      });
    });
  });

  describe("Default user", () => {
    test("Running pending migrations", async () => {
      const defaultUser = await orchestrator.createUser();
      const activatedDefaultUser = await orchestrator.activateUser(defaultUser);
      const defaultUserSession = await orchestrator.createSession(
        activatedDefaultUser.id,
      );
      const response = await fetch(`${webserver.origin}/api/v1/migrations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session_id=${defaultUserSession.token}`,
        },
      });
      expect(response.status).toBe(403);
      const responseBody = await response.json();
      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "Você não possui permissão para executar essa ação",
        action: 'verifique se seu usuario possui a feature "create:migration"',
        statusCode: 403,
      });
    });
  });

  describe("Privileged user", () => {
    test("With `create:migration`", async () => {
      const privilegedUser = await orchestrator.createUser();
      const activatedPrivilegedUser =
        await orchestrator.activateUser(privilegedUser);
      const privilegedUserSession = await orchestrator.createSession(
        activatedPrivilegedUser.id,
      );
      await orchestrator.addFeaturesToUser(privilegedUser, [
        "create:migration",
      ]);

      const response1 = await fetch(`${webserver.origin}/api/v1/migrations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session_id=${privilegedUserSession.token}`,
        },
      });
      expect(response1.status).toBe(200);
      const responseBody = await response1.json();
      expect(Array.isArray(responseBody)).toBe(true);
    });
  });
});
