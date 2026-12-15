import { type PrismaClient } from "@gestionale/db";
import { describe, expect, it, vi } from "vitest";

import { findUserIdByLoginEmail, normalizeEmail } from "@/lib/services/login-email";
import { registerSubscriber } from "@/lib/services/user-service";

function mockPrisma(exact: unknown, insensitive: unknown[]) {
  return {
    user: {
      findUnique: vi.fn().mockResolvedValue(exact),
      findMany: vi.fn().mockResolvedValue(insensitive)
    }
  } as unknown as PrismaClient;
}

describe("email di login senza distinguere maiuscole", () => {
  it("normalizza in minuscolo e senza spazi", () => {
    expect(normalizeEmail("  Mario.Rossi@Example.COM ")).toBe("mario.rossi@example.com");
  });

  it("match esatto: vince sempre (anche se esiste un gemello con maiuscole diverse)", async () => {
    const prisma = mockPrisma({ id: "u1" }, [{ id: "u1" }, { id: "u2" }]);
    expect(await findUserIdByLoginEmail(prisma, "mario@x.it")).toBe("u1");
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });

  it("maiuscole diverse con un solo candidato → trovato", async () => {
    const prisma = mockPrisma(null, [{ id: "u7" }]);
    expect(await findUserIdByLoginEmail(prisma, "mario@x.it")).toBe("u7");
    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: { email: { equals: "mario@x.it", mode: "insensitive" } },
      select: { id: true },
      take: 2
    });
  });

  it("due account che collidono ignorando le maiuscole → nessuno (non li scambiamo)", async () => {
    const prisma = mockPrisma(null, [{ id: "u1" }, { id: "u2" }]);
    expect(await findUserIdByLoginEmail(prisma, "MARIO@x.it")).toBeNull();
  });

  it("registrazione: email salvata in minuscolo, duplicati controllati ignorando le maiuscole", async () => {
    const create = vi.fn().mockResolvedValue({ id: "new" });
    const prisma = {
      user: { findFirst: vi.fn().mockResolvedValue({ id: "old" }), create }
    } as unknown as PrismaClient;
    await expect(
      registerSubscriber(prisma, {
        firstName: "Mario",
        lastName: "Rossi",
        email: "Mario@X.it",
        password: "Password123!",
        phoneNumber: "3331234567"
      })
    ).rejects.toMatchObject({ code: "EMAIL_EXISTS" });
    expect(create).not.toHaveBeenCalled();
  });
});
